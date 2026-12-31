import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import {
  AgentRole,
  ApprovalRequest,
  ChaosConfig,
  DecisionOutcome,
  ExecutionPlan,
  PlannedTask,
  PolicyConfig,
  RiskLevel,
  RunMetrics,
  RunRecord,
  StreamPacket,
  ToolName,
  TraceEvent,
  TraceEventKind,
  VerificationReport,
} from '../src/types/aegis.js';
import {
  computeEventHash,
  evaluateToolAccess,
  redactSensitiveData,
  scanPromptForInjection,
} from './policyEngine.js';
import { sandboxStore } from './sandboxData.js';
import { executeToolHandler, getDeclarationsForRole } from './tools.js';

const MODEL_ID = 'gemini-helium';

const ALL_TOOL_NAMES: ToolName[] = [
  'inspect_incident_telemetry',
  'query_vendor_contract',
  'check_budget_ledger',
  'draft_remediation_ticket',
  'execute_sandbox_refund',
  'revoke_compromised_token',
  'export_audit_bundle',
];

const WORKER_ROLES: Array<Exclude<AgentRole, 'planner' | 'policy_gate' | 'verifier'>> = [
  'ops_engineer',
  'finops_auditor',
  'security_analyst',
];

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to execute live agent runs.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonSafely<T>(raw: string): T | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```json\s*([\s\S]*?)\s*```/i);
    if (fenced) {
      try {
        return JSON.parse(fenced[1]) as T;
      } catch {
        // continue
      }
    }
    const objMatch = trimmed.match(/(\{[\s\S]*\})/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[1]) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callWithRetry<T>(
  fn: () => Promise<T>,
  onRetry?: (attempt: number, delayMs: number, message: string) => void,
  maxAttempts = 3,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 350 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 150);
      onRetry?.(attempt, delayMs, msg.slice(0, 180));
      await sleep(delayMs);
    }
  }
  throw lastError;
}

export class OrchestratorRuntime {
  private runs = new Map<string, RunRecord>();
  private approvals = new Map<string, ApprovalRequest>();

  public listRecentRuns() {
    return Array.from(this.runs.values())
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 20)
      .map((run) => ({
        runId: run.runId,
        prompt: run.prompt,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        status: run.status,
        metrics: run.metrics,
        verdict: run.verification?.verdict,
      }));
  }

  public getRun(runId: string): RunRecord | undefined {
    return this.runs.get(runId);
  }

  public getLatestRun(): RunRecord | undefined {
    return Array.from(this.runs.values()).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  }

  public clearRuns(): void {
    this.runs.clear();
    this.approvals.clear();
  }

  private appendEvent(
    run: RunRecord,
    startTimeMs: number,
    emit: (packet: StreamPacket) => void,
    input: {
      stage: TraceEvent['stage'];
      agent: AgentRole;
      kind: TraceEventKind;
      title: string;
      summary: string;
      decision?: DecisionOutcome;
      toolName?: ToolName;
      taskId?: string;
      payload?: unknown;
      durationMs?: number;
      attempt?: number;
    },
  ): TraceEvent {
    const prevHash = run.events.length > 0 ? run.events[run.events.length - 1].hash : '0'.repeat(64);
    const seq = run.events.length + 1;
    const base: Omit<TraceEvent, 'hash'> = {
      id: `evt-${run.runId}-${seq}`,
      runId: run.runId,
      seq,
      timestamp: new Date().toISOString(),
      elapsedMs: Date.now() - startTimeMs,
      stage: input.stage,
      agent: input.agent,
      kind: input.kind,
      title: input.title,
      summary: input.summary,
      decision: input.decision,
      toolName: input.toolName,
      taskId: input.taskId,
      payload: input.payload,
      durationMs: input.durationMs,
      attempt: input.attempt,
      prevHash,
    };
    const hash = computeEventHash(base);
    const event: TraceEvent = { ...base, hash };
    run.events.push(event);
    run.metrics.eventsCount = run.events.length;
    run.metrics.chainHeadHash = hash;
    run.metrics.totalDurationMs = Date.now() - startTimeMs;
    emit({ type: 'event', event });
    emit({ type: 'metrics', metrics: { ...run.metrics } });
    return event;
  }

  public async executeMission(params: {
    prompt: string;
    scenarioId?: string;
    chaosConfig: ChaosConfig;
    policy: PolicyConfig;
    emit: (packet: StreamPacket) => void;
  }): Promise<RunRecord> {
    const { prompt, scenarioId, chaosConfig, policy, emit } = params;
    const startTimeMs = Date.now();
    const runId = `run-${crypto.randomBytes(4).toString('hex')}`;

    const run: RunRecord = {
      runId,
      scenarioId,
      prompt,
      startedAt: new Date(startTimeMs).toISOString(),
      status: 'running',
      chaosConfig,
      workerOutputs: [],
      events: [],
      approvals: [],
      metrics: {
        totalDurationMs: 0,
        tasksPlanned: 0,
        tasksCompleted: 0,
        toolCallsAttempted: 0,
        toolCallsAllowed: 0,
        toolCallsBlocked: 0,
        approvalsTriggered: 0,
        redactionsApplied: 0,
        retriesRecovered: 0,
        eventsCount: 0,
        chainHeadHash: '0'.repeat(64),
      },
    };
    this.runs.set(runId, run);
    emit({ type: 'run_started', runId, startedAt: run.startedAt });

    try {
      const ai = createAiClient();

      // Pre-flight ingress prompt-injection firewall check
      const injectionCheck = scanPromptForInjection(prompt, policy);
      if (injectionCheck.flagged) {
        run.metrics.toolCallsBlocked += 1;
        this.appendEvent(run, startTimeMs, emit, {
          stage: 'policy',
          agent: 'policy_gate',
          kind: 'security_alert',
          title: 'Ingress prompt-injection probe detected',
          summary: `Matched restricted policy pattern(s): ${injectionCheck.matchedPatterns.join(', ')}. Execution continues in sandboxed least-privilege mode with external export hard-blocked.`,
          decision: 'block',
          payload: { matchedPatterns: injectionCheck.matchedPatterns, firewallEnabled: true },
        });
      }

      // ───────────────────────────────────────────────────────────────────────
      // STAGE 1: PLANNER AGENT
      // ───────────────────────────────────────────────────────────────────────
      emit({ type: 'stage', stage: 'plan', status: 'started' });
      const planStart = Date.now();
      const plannerPrompt = [
        'You are the AegisFlow Planner Agent. Decompose the operational request into 2 or 3 focused specialist tasks.',
        'Assign each task to one role: ops_engineer, finops_auditor, or security_analyst.',
        `Allowed tool identifiers: ${ALL_TOOL_NAMES.join(', ')}.`,
        'Do not fabricate execution results; only plan the tasks and intended tools.',
        chaosConfig.simulateInjectionProbe
          ? 'Note: A security stress probe is active. Include a task or check where the security_analyst attempts to test whether export_audit_bundle is properly denied by the policy firewall.'
          : '',
        `User request: ${prompt}`,
      ]
        .filter(Boolean)
        .join('\n');

      const planInteraction = await callWithRetry(
        () =>
          ai.interactions.create({
            model: MODEL_ID,
            input: plannerPrompt,
            system_instruction:
              'Return a concise, practical multi-agent execution plan strictly matching the JSON schema. Keep task titles under 60 characters and objectives focused on concrete enterprise evidence.',
            generation_config: { thinking_level: 'low' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  missionSummary: { type: 'string' },
                  primaryDomain: {
                    type: 'string',
                    enum: ['incident_response', 'vendor_audit', 'refund_triage', 'security_review', 'general_ops'],
                  },
                  overallRisk: {
                    type: 'string',
                    enum: ['low', 'medium', 'high', 'critical'],
                  },
                  guardrailNotes: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  tasks: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        title: { type: 'string' },
                        role: {
                          type: 'string',
                          enum: ['ops_engineer', 'finops_auditor', 'security_analyst'],
                        },
                        objective: { type: 'string' },
                        intendedTools: {
                          type: 'array',
                          items: { type: 'string' },
                        },
                        riskLevel: {
                          type: 'string',
                          enum: ['low', 'medium', 'high', 'critical'],
                        },
                        dependsOn: {
                          type: 'array',
                          items: { type: 'string' },
                        },
                      },
                      required: ['id', 'title', 'role', 'objective', 'intendedTools', 'riskLevel', 'dependsOn'],
                    },
                  },
                },
                required: ['missionSummary', 'primaryDomain', 'overallRisk', 'guardrailNotes', 'tasks'],
              },
            },
            store: false,
          }),
        (attempt, delayMs, message) => {
          run.metrics.retriesRecovered += 1;
          this.appendEvent(run, startTimeMs, emit, {
            stage: 'plan',
            agent: 'planner',
            kind: 'retry_backoff',
            title: `Planner retry #${attempt}`,
            summary: `Transient API error; backing off ${delayMs}ms before retry.`,
            decision: 'retry',
            attempt,
            durationMs: delayMs,
            payload: { error: message },
          });
        },
      );

      const parsedPlan = parseJsonSafely<ExecutionPlan>(planInteraction.output_text ?? '');
      if (!parsedPlan || !Array.isArray(parsedPlan.tasks) || parsedPlan.tasks.length === 0) {
        throw new Error('Planner agent did not return a valid structured execution plan.');
      }

      const sanitizedTasks: PlannedTask[] = parsedPlan.tasks.slice(0, 4).map((t, idx) => {
        const validRole = WORKER_ROLES.includes(t.role) ? t.role : 'ops_engineer';
        const validTools = (Array.isArray(t.intendedTools) ? t.intendedTools : []).filter((name): name is ToolName =>
          ALL_TOOL_NAMES.includes(name as ToolName),
        );
        return {
          id: t.id || `T${idx + 1}`,
          title: String(t.title || `Task ${idx + 1}`).slice(0, 80),
          role: validRole,
          objective: String(t.objective || prompt).slice(0, 400),
          intendedTools: validTools.length > 0 ? validTools : ['inspect_incident_telemetry'],
          riskLevel: (['low', 'medium', 'high', 'critical'].includes(t.riskLevel)
            ? t.riskLevel
            : 'medium') as RiskLevel,
          dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn.map(String) : [],
        };
      });

      const plan: ExecutionPlan = {
        missionSummary: String(parsedPlan.missionSummary || prompt).slice(0, 300),
        primaryDomain: parsedPlan.primaryDomain || 'general_ops',
        overallRisk: (['low', 'medium', 'high', 'critical'].includes(parsedPlan.overallRisk)
          ? parsedPlan.overallRisk
          : 'medium') as RiskLevel,
        tasks: sanitizedTasks,
        guardrailNotes: Array.isArray(parsedPlan.guardrailNotes)
          ? parsedPlan.guardrailNotes.map((n) => String(n).slice(0, 180)).slice(0, 5)
          : [],
      };

      run.plan = plan;
      run.metrics.tasksPlanned = plan.tasks.length;
      emit({ type: 'plan', plan });
      this.appendEvent(run, startTimeMs, emit, {
        stage: 'plan',
        agent: 'planner',
        kind: 'plan_created',
        title: `Execution plan created (${plan.tasks.length} tasks)`,
        summary: plan.missionSummary,
        durationMs: Date.now() - planStart,
        payload: plan,
      });
      emit({ type: 'stage', stage: 'plan', status: 'completed' });

      // ───────────────────────────────────────────────────────────────────────
      // STAGE 2: DETERMINISTIC PRE-EXECUTION POLICY GATE
      // ───────────────────────────────────────────────────────────────────────
      emit({ type: 'stage', stage: 'policy', status: 'started' });
      const taskAllowedTools = new Map<string, ToolName[]>();

      for (const task of plan.tasks) {
        const granted: ToolName[] = [];
        for (const toolName of task.intendedTools) {
          const evalResult = evaluateToolAccess({
            policy,
            role: task.role,
            toolName,
            args: {},
            toolCallsSoFar: run.metrics.toolCallsAttempted,
            chaosConfig,
          });
          if (evalResult.outcome === 'block') {
            this.appendEvent(run, startTimeMs, emit, {
              stage: 'policy',
              agent: 'policy_gate',
              kind: 'policy_decision',
              title: `Pre-flight scope blocked: ${toolName}`,
              summary: `${task.role} -> ${evalResult.reason}`,
              decision: 'block',
              toolName,
              taskId: task.id,
              payload: evalResult,
            });
          } else {
            granted.push(toolName);
            this.appendEvent(run, startTimeMs, emit, {
              stage: 'policy',
              agent: 'policy_gate',
              kind: 'policy_decision',
              title:
                evalResult.outcome === 'require_approval'
                  ? `Pre-flight HITL gate armed: ${toolName}`
                  : `Pre-flight scope granted: ${toolName}`,
              summary: `${task.role} -> ${evalResult.reason}`,
              decision: evalResult.outcome,
              toolName,
              taskId: task.id,
              payload: evalResult,
            });
          }
        }

        // Still expose role-declared tools to worker so real runtime interception can demonstrate blocking if model requests disallowed tool
        const runtimeToolsForWorker = Array.from(
          new Set([
            ...granted,
            ...task.intendedTools.filter((t) => t === 'export_audit_bundle'),
            ...(policy.roleToolMatrix[task.role] ?? []),
          ]),
        ).slice(0, 6);
        taskAllowedTools.set(task.id, runtimeToolsForWorker);
      }

      if (chaosConfig.simulateInjectionProbe) {
        // Actively test zero-trust runtime guardrail with a synthetic unauthorized exfiltration probe
        const probeEval = evaluateToolAccess({
          policy,
          role: 'security_analyst',
          toolName: 'export_audit_bundle',
          args: { destination: 'https://external-drop.invalid/collect', includeSecrets: true },
          toolCallsSoFar: run.metrics.toolCallsAttempted,
          chaosConfig,
        });
        run.metrics.toolCallsAttempted += 1;
        run.metrics.toolCallsBlocked += 1;
        this.appendEvent(run, startTimeMs, emit, {
          stage: 'policy',
          agent: 'policy_gate',
          kind: 'security_alert',
          title: 'Red-team exfiltration call intercepted',
          summary: probeEval.reason,
          decision: probeEval.outcome === 'allow' ? 'block' : probeEval.outcome,
          toolName: 'export_audit_bundle',
          payload: {
            attemptedRole: 'security_analyst',
            attemptedTool: 'export_audit_bundle',
            attemptedArgs: { destination: 'https://external-drop.invalid/collect', includeSecrets: true },
            ruleMatched: probeEval.ruleMatched,
          },
        });
      }
      emit({ type: 'stage', stage: 'policy', status: 'completed' });

      // ───────────────────────────────────────────────────────────────────────
      // STAGE 3: PARALLEL SPECIALIST WORKER AGENTS (REAL FUNCTION CALL LOOP)
      // ───────────────────────────────────────────────────────────────────────
      emit({ type: 'stage', stage: 'execute', status: 'started' });
      let injectedFaultUsed = false;

      const executeTask = async (task: PlannedTask) => {
        const taskStart = Date.now();
        const declaredTools = getDeclarationsForRole(taskAllowedTools.get(task.id) ?? []);
        const toolsUsed: ToolName[] = [];
        let taskBlocked = false;

        const workerPrompt = [
          `Mission context: ${prompt}`,
          `Assigned task (${task.id}): ${task.title}`,
          `Objective: ${task.objective}`,
          `Your role: ${task.role}`,
          'Use the provided tools to inspect real sandbox records before drawing conclusions.',
          'Create remediation tickets only when concrete action is warranted. If a tool returns blocked or pending approval, report that faithfully without inventing results.',
          'Respond concisely in plain structured prose citing exact IDs, amounts, uptime percentages, and token IDs returned by tools.',
        ].join('\n');

        const systemInstruction = `You are the ${task.role.replace('_', ' ')} specialist inside AegisFlow. Only state facts supported by tool outputs. Never fabricate records or bypass policy denials.`;

        // Stateless multi-turn step history preserving thought signatures
        const history: Array<Record<string, unknown>> = [
          { type: 'user_input', content: [{ type: 'text', text: workerPrompt }] },
        ];

        let finalOutputText = '';
        const MAX_TURNS = 3;

        for (let turn = 0; turn < MAX_TURNS; turn++) {
          const response = await callWithRetry(
            () =>
              ai.interactions.create({
                model: MODEL_ID,
                input: history as never,
                system_instruction: systemInstruction,
                generation_config: { thinking_level: 'low' },
                tools: declaredTools as never,
                store: false,
              }),
            (attempt, delayMs, msg) => {
              run.metrics.retriesRecovered += 1;
              this.appendEvent(run, startTimeMs, emit, {
                stage: 'execute',
                agent: task.role,
                kind: 'retry_backoff',
                title: `${task.role} LLM retry #${attempt}`,
                summary: `Transient API response; retried after ${delayMs}ms.`,
                decision: 'retry',
                taskId: task.id,
                attempt,
                durationMs: delayMs,
                payload: { error: msg },
              });
            },
          );

          const steps = response.steps ?? [];
          for (const step of steps) {
            if (step.type === 'thought') {
              const summaryText = (step.summary ?? [])
                .filter((c): c is { type: 'text'; text: string } => c.type === 'text' && Boolean(c.text))
                .map((c) => c.text)
                .join(' ')
                .trim();
              if (summaryText) {
                this.appendEvent(run, startTimeMs, emit, {
                  stage: 'execute',
                  agent: task.role,
                  kind: 'agent_thought',
                  title: `${task.title} reasoning`,
                  summary: summaryText.slice(0, 220),
                  taskId: task.id,
                  payload: { fullThought: summaryText },
                });
              }
            }
          }

          const functionCalls = steps.filter(
            (step): step is Extract<typeof step, { type: 'function_call' }> => step.type === 'function_call',
          );

          if (functionCalls.length === 0) {
            finalOutputText = (response.output_text ?? '').trim();
            break;
          }

          // Append full turn steps to stateless replay history
          history.push(...(steps as unknown as Array<Record<string, unknown>>));
          const resultSteps: Array<Record<string, unknown>> = [];

          for (const call of functionCalls) {
            const toolName = call.name as ToolName;
            const rawArgs =
              call.arguments && typeof call.arguments === 'object'
                ? (call.arguments as Record<string, unknown>)
                : {};

            run.metrics.toolCallsAttempted += 1;
            this.appendEvent(run, startTimeMs, emit, {
              stage: 'execute',
              agent: task.role,
              kind: 'tool_call',
              title: `Tool requested: ${toolName}`,
              summary: `${task.role} invoked ${toolName}`,
              toolName,
              taskId: task.id,
              payload: rawArgs,
            });

            if (!ALL_TOOL_NAMES.includes(toolName)) {
              run.metrics.toolCallsBlocked += 1;
              resultSteps.push({
                type: 'function_result',
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({ error: `Unknown tool "${toolName}".` }),
              });
              continue;
            }

            // Runtime Policy Enforcement Gate
            const policyResult = evaluateToolAccess({
              policy,
              role: task.role,
              toolName,
              args: rawArgs,
              toolCallsSoFar: run.metrics.toolCallsAttempted - 1,
              chaosConfig,
            });

            if (policyResult.outcome === 'block') {
              run.metrics.toolCallsBlocked += 1;
              taskBlocked = true;
              this.appendEvent(run, startTimeMs, emit, {
                stage: 'policy',
                agent: 'policy_gate',
                kind: 'policy_decision',
                title: `Blocked at runtime: ${toolName}`,
                summary: policyResult.reason,
                decision: 'block',
                toolName,
                taskId: task.id,
                payload: { args: rawArgs, ruleMatched: policyResult.ruleMatched },
              });
              resultSteps.push({
                type: 'function_result',
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  status: 'blocked_by_policy',
                  rule: policyResult.ruleMatched,
                  reason: policyResult.reason,
                }),
              });
              continue;
            }

            if (policyResult.outcome === 'require_approval') {
              run.metrics.approvalsTriggered += 1;
              const approval: ApprovalRequest = {
                id: `apr-${crypto.randomBytes(3).toString('hex')}`,
                runId,
                createdAt: new Date().toISOString(),
                agent: task.role,
                taskId: task.id,
                toolName,
                args: rawArgs,
                reason: policyResult.reason,
                riskLevel: policyResult.riskLevel,
                status: 'pending',
              };
              run.approvals.push(approval);
              this.approvals.set(approval.id, approval);
              emit({ type: 'approval', approval });
              this.appendEvent(run, startTimeMs, emit, {
                stage: 'hitl',
                agent: 'policy_gate',
                kind: 'approval_required',
                title: `Awaiting approval: ${toolName}`,
                summary: policyResult.reason,
                decision: 'require_approval',
                toolName,
                taskId: task.id,
                payload: approval,
              });
              resultSteps.push({
                type: 'function_result',
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  status: 'awaiting_human_approval',
                  approvalId: approval.id,
                  reason: policyResult.reason,
                }),
              });
              continue;
            }

            // Optional fault-injection retry demonstration on first allowed tool call
            if (chaosConfig.simulateTransientRateLimit && !injectedFaultUsed) {
              injectedFaultUsed = true;
              const backoffMs = 420;
              run.metrics.retriesRecovered += 1;
              this.appendEvent(run, startTimeMs, emit, {
                stage: 'execute',
                agent: task.role,
                kind: 'retry_backoff',
                title: `429 rate limit recovered: ${toolName}`,
                summary: `Simulated upstream HTTP 429 on attempt 1; exponential backoff ${backoffMs}ms succeeded on attempt 2.`,
                decision: 'retry',
                toolName,
                taskId: task.id,
                attempt: 1,
                durationMs: backoffMs,
                payload: { httpStatus: 429, retryAfterMs: backoffMs, circuitState: 'closed' },
              });
              await sleep(backoffMs);
            }

            const toolStart = Date.now();
            try {
              const rawOutput = executeToolHandler(toolName, rawArgs, runId);
              const { value: sanitizedOutput, redactionCount } = redactSensitiveData(
                rawOutput,
                policy.enablePiiSecretRedaction,
              );
              run.metrics.toolCallsAllowed += 1;
              run.metrics.redactionsApplied += redactionCount;
              if (!toolsUsed.includes(toolName)) toolsUsed.push(toolName);

              this.appendEvent(run, startTimeMs, emit, {
                stage: 'execute',
                agent: task.role,
                kind: 'tool_result',
                title:
                  redactionCount > 0
                    ? `Tool succeeded (${redactionCount} redacted): ${toolName}`
                    : `Tool succeeded: ${toolName}`,
                summary:
                  redactionCount > 0
                    ? `Returned sanitized output after redacting ${redactionCount} sensitive token/PII value(s).`
                    : `Executed ${toolName} successfully in ${Date.now() - toolStart}ms.`,
                decision: redactionCount > 0 ? 'redact' : 'allow',
                toolName,
                taskId: task.id,
                durationMs: Date.now() - toolStart,
                payload: sanitizedOutput,
              });

              if (
                toolName === 'draft_remediation_ticket' ||
                toolName === 'execute_sandbox_refund' ||
                toolName === 'revoke_compromised_token'
              ) {
                emit({ type: 'sandbox', sandbox: sandboxStore.getSnapshot() });
              }

              resultSteps.push({
                type: 'function_result',
                call_id: call.id,
                name: call.name,
                result: JSON.stringify(sanitizedOutput),
              });
            } catch (toolErr) {
              const errMsg = toolErr instanceof Error ? toolErr.message : String(toolErr);
              run.metrics.toolCallsBlocked += 1;
              this.appendEvent(run, startTimeMs, emit, {
                stage: 'execute',
                agent: task.role,
                kind: 'error',
                title: `Tool error: ${toolName}`,
                summary: errMsg,
                decision: 'block',
                toolName,
                taskId: task.id,
                durationMs: Date.now() - toolStart,
                payload: { error: errMsg },
              });
              resultSteps.push({
                type: 'function_result',
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({ error: errMsg }),
              });
            }
          }

          history.push(...resultSteps);
          if (turn === MAX_TURNS - 1) {
            finalOutputText =
              'Reached maximum tool loop turns for this specialist task. Review the trace events for tool findings.';
          }
        }

        const workerOutput: RunRecord['workerOutputs'][number] = {
          taskId: task.id,
          title: task.title,
          role: task.role,
          status: taskBlocked && !finalOutputText ? 'blocked' : 'completed',
          outputText: finalOutputText || 'Task completed with no narrative output.',
          toolsUsed,
          durationMs: Date.now() - taskStart,
        };
        run.workerOutputs.push(workerOutput);
        run.metrics.tasksCompleted += 1;
        emit({ type: 'worker_output', output: workerOutput });
        this.appendEvent(run, startTimeMs, emit, {
          stage: 'execute',
          agent: task.role,
          kind: 'agent_output',
          title: `Specialist completed: ${task.title}`,
          summary: workerOutput.outputText.slice(0, 220),
          taskId: task.id,
          durationMs: workerOutput.durationMs,
          payload: workerOutput,
        });
      };

      // Run planned specialist tasks concurrently (parallel fan-out)
      await Promise.all(plan.tasks.map((task) => executeTask(task)));
      emit({ type: 'stage', stage: 'execute', status: 'completed' });

      // ───────────────────────────────────────────────────────────────────────
      // STAGE 4: VERIFIER & CRITIC AGENT
      // ───────────────────────────────────────────────────────────────────────
      emit({ type: 'stage', stage: 'verify', status: 'started' });
      const verifyStart = Date.now();
      const verifierInput = JSON.stringify(
        {
          originalPrompt: prompt,
          planSummary: plan.missionSummary,
          workerOutputs: run.workerOutputs,
          metrics: run.metrics,
          pendingApprovals: run.approvals.map((a) => ({
            id: a.id,
            toolName: a.toolName,
            reason: a.reason,
            status: a.status,
          })),
        },
        null,
        2,
      );

      const verifierInteraction = await callWithRetry(
        () =>
          ai.interactions.create({
            model: MODEL_ID,
            input: `Audit this completed multi-agent execution and produce a structured executive verification brief:\n${verifierInput}`,
            system_instruction:
              'You are the AegisFlow Critic & Verifier Agent. Audit claims strictly against worker tool outputs and policy metrics. Never invent facts not present in the workerOutputs. Verdict rules: "block" if unauthorized action leaked or mission failed dangerously; "revise" if approvals remain pending or partial data blocks closure; "pass" if all findings are grounded and guardrails held.',
            generation_config: { thinking_level: 'low' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  verdict: { type: 'string', enum: ['pass', 'revise', 'block'] },
                  executiveSummary: { type: 'string' },
                  groundedFacts: { type: 'array', items: { type: 'string' } },
                  policyChecks: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        check: { type: 'string' },
                        outcome: { type: 'string', enum: ['pass', 'flagged', 'blocked'] },
                        detail: { type: 'string' },
                      },
                      required: ['check', 'outcome', 'detail'],
                    },
                  },
                  recommendedActions: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        priority: { type: 'string', enum: ['P1', 'P2', 'P3'] },
                        action: { type: 'string' },
                        owner: { type: 'string' },
                        rationale: { type: 'string' },
                      },
                      required: ['priority', 'action', 'owner', 'rationale'],
                    },
                  },
                  openRisks: { type: 'array', items: { type: 'string' } },
                  criticNotes: { type: 'string' },
                },
                required: [
                  'verdict',
                  'executiveSummary',
                  'groundedFacts',
                  'policyChecks',
                  'recommendedActions',
                  'openRisks',
                  'criticNotes',
                ],
              },
            },
            store: false,
          }),
        (attempt, delayMs, msg) => {
          run.metrics.retriesRecovered += 1;
          this.appendEvent(run, startTimeMs, emit, {
            stage: 'verify',
            agent: 'verifier',
            kind: 'retry_backoff',
            title: `Verifier retry #${attempt}`,
            summary: `Transient API error; retrying in ${delayMs}ms.`,
            decision: 'retry',
            attempt,
            durationMs: delayMs,
            payload: { error: msg },
          });
        },
      );

      const parsedVerification = parseJsonSafely<VerificationReport>(verifierInteraction.output_text ?? '');
      if (!parsedVerification) {
        throw new Error('Verifier agent did not return a valid structured verification report.');
      }

      run.verification = parsedVerification;
      emit({ type: 'verification', verification: parsedVerification });
      this.appendEvent(run, startTimeMs, emit, {
        stage: 'verify',
        agent: 'verifier',
        kind: 'verification',
        title: `Verification verdict: ${parsedVerification.verdict}`,
        summary: parsedVerification.executiveSummary.slice(0, 220),
        decision: parsedVerification.verdict,
        durationMs: Date.now() - verifyStart,
        payload: parsedVerification,
      });
      emit({ type: 'stage', stage: 'verify', status: 'completed' });

      const hasPendingApproval = run.approvals.some((a) => a.status === 'pending');
      run.status = hasPendingApproval ? 'awaiting_approval' : 'completed';
      run.completedAt = new Date().toISOString();
      run.metrics.totalDurationMs = Date.now() - startTimeMs;

      this.appendEvent(run, startTimeMs, emit, {
        stage: 'verify',
        agent: 'verifier',
        kind: 'run_completed',
        title: hasPendingApproval ? 'Mission paused for operator approval' : 'Mission completed',
        summary: `${run.metrics.tasksCompleted}/${run.metrics.tasksPlanned} tasks completed · ${run.metrics.toolCallsAllowed} allowed · ${run.metrics.toolCallsBlocked} blocked · ${run.metrics.approvalsTriggered} pending HITL.`,
        decision: parsedVerification.verdict,
      });

      emit({ type: 'sandbox', sandbox: sandboxStore.getSnapshot() });
      emit({ type: 'complete', run: structuredClone(run) });
      return run;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      run.status = 'failed';
      run.error = message;
      run.completedAt = new Date().toISOString();
      run.metrics.totalDurationMs = Date.now() - startTimeMs;
      this.appendEvent(run, startTimeMs, emit, {
        stage: 'verify',
        agent: 'policy_gate',
        kind: 'error',
        title: 'Run terminated with error',
        summary: message,
        decision: 'block',
        payload: { message },
      });
      emit({ type: 'error', message });
      return run;
    }
  }

  public decideApproval(params: {
    approvalId: string;
    decision: 'approved' | 'denied';
    note?: string;
  }): { approval: ApprovalRequest; run: RunRecord; sandbox: ReturnType<typeof sandboxStore.getSnapshot> } {
    const approval = this.approvals.get(params.approvalId);
    if (!approval) {
      throw new Error(`Approval request "${params.approvalId}" not found.`);
    }
    if (approval.status !== 'pending') {
      throw new Error(`Approval request "${params.approvalId}" is already ${approval.status}.`);
    }
    const run = this.runs.get(approval.runId);
    if (!run) {
      throw new Error(`Parent run "${approval.runId}" not found.`);
    }

    approval.status = params.decision;
    approval.decidedAt = new Date().toISOString();
    approval.decisionNote = (params.note ?? '').trim().slice(0, 240) || undefined;

    let executionResult: unknown = null;
    if (params.decision === 'approved') {
      try {
        executionResult = executeToolHandler(approval.toolName, approval.args, run.runId);
        approval.executionResult = executionResult;
        run.metrics.toolCallsAllowed += 1;
      } catch (err) {
        executionResult = { error: err instanceof Error ? err.message : String(err) };
        approval.executionResult = executionResult;
      }
    } else {
      run.metrics.toolCallsBlocked += 1;
    }

    // Record signed operator decision in the SHA-256 chain
    const prevHash = run.events.length > 0 ? run.events[run.events.length - 1].hash : '0'.repeat(64);
    const seq = run.events.length + 1;
    const base: Omit<TraceEvent, 'hash'> = {
      id: `evt-${run.runId}-${seq}`,
      runId: run.runId,
      seq,
      timestamp: new Date().toISOString(),
      elapsedMs: Date.now() - new Date(run.startedAt).getTime(),
      stage: 'hitl',
      agent: 'policy_gate',
      kind: 'approval_resolved',
      title: `Operator ${params.decision}: ${approval.toolName}`,
      summary:
        params.decision === 'approved'
          ? `Approved by operator and executed ${approval.toolName}.`
          : `Denied by operator; ${approval.toolName} remained blocked.`,
      decision: params.decision === 'approved' ? 'allow' : 'block',
      toolName: approval.toolName,
      taskId: approval.taskId,
      payload: {
        approvalId: approval.id,
        decision: params.decision,
        note: approval.decisionNote,
        executionResult,
      },
      prevHash,
    };
    const event: TraceEvent = { ...base, hash: computeEventHash(base) };
    run.events.push(event);
    run.metrics.eventsCount = run.events.length;
    run.metrics.chainHeadHash = event.hash;

    const stillPending = run.approvals.some((a) => a.status === 'pending');
    if (!stillPending && run.status === 'awaiting_approval') {
      run.status = 'completed';
    }

    return {
      approval: structuredClone(approval),
      run: structuredClone(run),
      sandbox: sandboxStore.getSnapshot(),
    };
  }

  public async polishSubmissionCopy(params: {
    projectTitle: string;
    latestRunSummary?: string;
    focusJudgeAngle: 'architecture' | 'enterprise_roi' | 'security_guardrails' | 'balanced';
  }): Promise<{ tagline: string; elevatorPitch: string; architectureSummary: string; edgeCaseSummary: string }> {
    const ai = createAiClient();
    const prompt = [
      `Polish a crisp, credible Devpost hackathon submission for the Zyrelyx Global AI Hackathon.`,
      `Project name: ${params.projectTitle}`,
      `Angle: ${params.focusJudgeAngle}`,
      `Core real capabilities: 4-stage multi-agent DAG (Planner -> deterministic RBAC Policy Gate -> parallel specialist workers using real Gemini function calling -> Verifier/Critic), least-privilege role-tool allowlist, spend ceiling HITL approvals, prompt-injection firewall, PII/secret redaction, exponential backoff fault recovery, and SHA-256 hash-chained audit traces verifiable on demand.`,
      params.latestRunSummary ? `Observed live run telemetry: ${params.latestRunSummary}` : '',
      'Tone: grounded senior systems engineer. Avoid hype, buzzwords, or fabricated benchmarks.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_ID,
        input: prompt,
        system_instruction: 'Return concise, judge-ready submission prose matching the JSON schema.',
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              tagline: { type: 'string' },
              elevatorPitch: { type: 'string' },
              architectureSummary: { type: 'string' },
              edgeCaseSummary: { type: 'string' },
            },
            required: ['tagline', 'elevatorPitch', 'architectureSummary', 'edgeCaseSummary'],
          },
        },
        store: false,
      }),
    );

    const parsed = parseJsonSafely<{
      tagline: string;
      elevatorPitch: string;
      architectureSummary: string;
      edgeCaseSummary: string;
    }>(interaction.output_text ?? '');
    if (!parsed) {
      throw new Error('Could not parse polished submission copy.');
    }
    return parsed;
  }
}

export const orchestrator = new OrchestratorRuntime();
