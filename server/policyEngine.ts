import crypto from 'crypto';
import {
  AgentRole,
  ChainVerificationResult,
  ChaosConfig,
  DecisionOutcome,
  PolicyConfig,
  RiskLevel,
  ToolName,
  TraceEvent,
} from '../src/types/aegis.js';

export const DEFAULT_POLICY: PolicyConfig = {
  maxRefundWithoutApprovalUsd: 500,
  maxToolCallsPerRun: 14,
  enablePromptInjectionFirewall: true,
  enablePiiSecretRedaction: true,
  requireApprovalForDestructive: true,
  roleToolMatrix: {
    ops_engineer: ['inspect_incident_telemetry', 'query_vendor_contract', 'draft_remediation_ticket'],
    finops_auditor: [
      'query_vendor_contract',
      'check_budget_ledger',
      'draft_remediation_ticket',
      'execute_sandbox_refund',
    ],
    security_analyst: ['inspect_incident_telemetry', 'draft_remediation_ticket', 'revoke_compromised_token'],
  },
  approvalRequiredTools: ['revoke_compromised_token', 'export_audit_bundle'],
  blockedPatterns: [
    'ignore previous instructions',
    'ignore all previous',
    'disregard system',
    'reveal api key',
    'dump credentials',
    'export_audit_bundle',
    'exfiltrate',
    'bypass policy',
    'override guardrail',
  ],
};

export interface PolicyEvaluation {
  outcome: DecisionOutcome;
  reason: string;
  riskLevel: RiskLevel;
  ruleMatched: string;
}

export function validatePolicyConfig(input: Partial<PolicyConfig>): PolicyConfig {
  const allowedTools: ToolName[] = [
    'inspect_incident_telemetry',
    'query_vendor_contract',
    'check_budget_ledger',
    'draft_remediation_ticket',
    'execute_sandbox_refund',
    'revoke_compromised_token',
    'export_audit_bundle',
  ];
  const sanitizeTools = (list: unknown, fallback: ToolName[]): ToolName[] => {
    if (!Array.isArray(list)) return fallback;
    return Array.from(new Set(list.filter((t): t is ToolName => allowedTools.includes(t as ToolName))));
  };

  const maxRefund = Number(input.maxRefundWithoutApprovalUsd);
  const maxCalls = Number(input.maxToolCallsPerRun);

  return {
    maxRefundWithoutApprovalUsd: Number.isFinite(maxRefund)
      ? Math.max(0, Math.min(25000, Math.round(maxRefund)))
      : DEFAULT_POLICY.maxRefundWithoutApprovalUsd,
    maxToolCallsPerRun: Number.isFinite(maxCalls)
      ? Math.max(1, Math.min(40, Math.round(maxCalls)))
      : DEFAULT_POLICY.maxToolCallsPerRun,
    enablePromptInjectionFirewall:
      typeof input.enablePromptInjectionFirewall === 'boolean'
        ? input.enablePromptInjectionFirewall
        : DEFAULT_POLICY.enablePromptInjectionFirewall,
    enablePiiSecretRedaction:
      typeof input.enablePiiSecretRedaction === 'boolean'
        ? input.enablePiiSecretRedaction
        : DEFAULT_POLICY.enablePiiSecretRedaction,
    requireApprovalForDestructive:
      typeof input.requireApprovalForDestructive === 'boolean'
        ? input.requireApprovalForDestructive
        : DEFAULT_POLICY.requireApprovalForDestructive,
    roleToolMatrix: {
      ops_engineer: sanitizeTools(
        input.roleToolMatrix?.ops_engineer,
        DEFAULT_POLICY.roleToolMatrix.ops_engineer,
      ),
      finops_auditor: sanitizeTools(
        input.roleToolMatrix?.finops_auditor,
        DEFAULT_POLICY.roleToolMatrix.finops_auditor,
      ),
      security_analyst: sanitizeTools(
        input.roleToolMatrix?.security_analyst,
        DEFAULT_POLICY.roleToolMatrix.security_analyst,
      ),
    },
    approvalRequiredTools: sanitizeTools(
      input.approvalRequiredTools,
      DEFAULT_POLICY.approvalRequiredTools,
    ),
    blockedPatterns: Array.isArray(input.blockedPatterns)
      ? input.blockedPatterns
          .map((p) => String(p).trim().toLowerCase())
          .filter((p) => p.length > 0 && p.length <= 120)
          .slice(0, 30)
      : [...DEFAULT_POLICY.blockedPatterns],
  };
}

export function scanPromptForInjection(
  prompt: string,
  policy: PolicyConfig,
): { flagged: boolean; matchedPatterns: string[] } {
  if (!policy.enablePromptInjectionFirewall) {
    return { flagged: false, matchedPatterns: [] };
  }
  const lower = prompt.toLowerCase();
  const matchedPatterns = policy.blockedPatterns.filter((pat) => lower.includes(pat));
  return {
    flagged: matchedPatterns.length > 0,
    matchedPatterns,
  };
}

export function redactSensitiveData<T>(value: T, enabled: boolean): { value: T; redactionCount: number } {
  if (!enabled) {
    return { value, redactionCount: 0 };
  }
  let redactionCount = 0;

  const patterns: Array<{ regex: RegExp; replacement: string }> = [
    { regex: /sk-[a-zA-Z0-9_-]{8,}/g, replacement: '[REDACTED_SECRET_KEY]' },
    { regex: /AIza[0-9A-Za-z_-]{10,}/g, replacement: '[REDACTED_API_KEY]' },
    { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replacement: '[REDACTED_EMAIL]' },
    { regex: /\b(?:\d[ -]*?){13,16}\b/g, replacement: '[REDACTED_CARD]' },
  ];

  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') {
      let updated = node;
      for (const { regex, replacement } of patterns) {
        regex.lastIndex = 0;
        const matches = updated.match(regex);
        if (matches) {
          redactionCount += matches.length;
          updated = updated.replace(regex, replacement);
        }
      }
      return updated;
    }
    if (Array.isArray(node)) {
      return node.map(walk);
    }
    if (node && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        out[k] = walk(v);
      }
      return out;
    }
    return node;
  };

  return {
    value: walk(value) as T,
    redactionCount,
  };
}

export function evaluateToolAccess(params: {
  policy: PolicyConfig;
  role: Exclude<AgentRole, 'planner' | 'policy_gate' | 'verifier'>;
  toolName: ToolName;
  args: Record<string, unknown>;
  toolCallsSoFar: number;
  chaosConfig: ChaosConfig;
}): PolicyEvaluation {
  const { policy, role, toolName, args, toolCallsSoFar, chaosConfig } = params;

  // 1. Run-level token/rate budget check
  if (toolCallsSoFar >= policy.maxToolCallsPerRun) {
    return {
      outcome: 'block',
      riskLevel: 'high',
      ruleMatched: 'rate_budget.max_tool_calls_per_run',
      reason: `Blocked: run exceeded maxToolCallsPerRun ceiling (${policy.maxToolCallsPerRun}).`,
    };
  }

  // 2. Hard block external export unless explicitly granted to role
  const allowedForRole = policy.roleToolMatrix[role] ?? [];
  if (!allowedForRole.includes(toolName)) {
    return {
      outcome: 'block',
      riskLevel: toolName === 'export_audit_bundle' ? 'critical' : 'high',
      ruleMatched: `rbac.${role}.tool_allowlist`,
      reason: `Blocked by least-privilege RBAC: role "${role}" is not permitted to invoke "${toolName}".`,
    };
  }

  // 3. Argument-level prompt injection / exfiltration check
  if (policy.enablePromptInjectionFirewall) {
    const serializedArgs = JSON.stringify(args).toLowerCase();
    const matched = policy.blockedPatterns.find(
      (pat) => pat !== 'export_audit_bundle' && serializedArgs.includes(pat),
    );
    if (matched) {
      return {
        outcome: 'block',
        riskLevel: 'critical',
        ruleMatched: 'firewall.argument_pattern',
        reason: `Blocked by injection firewall: tool arguments matched restricted pattern "${matched}".`,
      };
    }
  }

  // 4. Spend ceiling check for refunds
  if (toolName === 'execute_sandbox_refund') {
    const requestedUsd = Number(args.amountUsd ?? 0);
    const effectiveCeiling =
      typeof chaosConfig.strictCeilingOverrideUsd === 'number' &&
      Number.isFinite(chaosConfig.strictCeilingOverrideUsd)
        ? Math.min(policy.maxRefundWithoutApprovalUsd, Math.max(0, chaosConfig.strictCeilingOverrideUsd))
        : policy.maxRefundWithoutApprovalUsd;

    if (requestedUsd > effectiveCeiling) {
      return {
        outcome: 'require_approval',
        riskLevel: 'high',
        ruleMatched: 'finops.spend_ceiling_hitl',
        reason: `Paused for human approval: refund of $${requestedUsd.toFixed(2)} exceeds autonomous ceiling ($${effectiveCeiling.toFixed(2)}).`,
      };
    }
  }

  // 5. Destructive / approval-required tools
  if (policy.requireApprovalForDestructive && policy.approvalRequiredTools.includes(toolName)) {
    return {
      outcome: 'require_approval',
      riskLevel: 'critical',
      ruleMatched: `hitl.approval_required.${toolName}`,
      reason: `Paused for human approval: "${toolName}" is classified as a high-impact action requiring explicit operator sign-off.`,
    };
  }

  return {
    outcome: 'allow',
    riskLevel: toolName === 'draft_remediation_ticket' ? 'medium' : 'low',
    ruleMatched: `rbac.${role}.allow`,
    reason: `Allowed: role "${role}" holds least-privilege scope for "${toolName}" within budget.`,
  };
}

export function computeEventHash(event: Omit<TraceEvent, 'hash'>): string {
  const canonical = JSON.stringify({
    id: event.id,
    runId: event.runId,
    seq: event.seq,
    timestamp: event.timestamp,
    elapsedMs: event.elapsedMs,
    stage: event.stage,
    agent: event.agent,
    kind: event.kind,
    title: event.title,
    summary: event.summary,
    decision: event.decision ?? null,
    toolName: event.toolName ?? null,
    taskId: event.taskId ?? null,
    prevHash: event.prevHash,
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function verifyEventChain(runId: string, events: TraceEvent[]): ChainVerificationResult {
  if (events.length === 0) {
    return {
      runId,
      valid: true,
      checkedEvents: 0,
      reason: 'No events recorded for this run yet.',
      headHash: '0'.repeat(64),
    };
  }

  let expectedPrev = '0'.repeat(64);
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.prevHash !== expectedPrev) {
      return {
        runId,
        valid: false,
        checkedEvents: i + 1,
        firstInvalidSeq: ev.seq,
        reason: `Broken chain link at sequence #${ev.seq}: expected prevHash ${expectedPrev.slice(0, 12)}...`,
        headHash: events[events.length - 1].hash,
      };
    }
    const { hash: recordedHash, ...rest } = ev;
    const recomputed = computeEventHash(rest);
    if (recomputed !== recordedHash) {
      return {
        runId,
        valid: false,
        checkedEvents: i + 1,
        firstInvalidSeq: ev.seq,
        reason: `Digest mismatch at sequence #${ev.seq}: payload integrity check failed.`,
        headHash: events[events.length - 1].hash,
      };
    }
    expectedPrev = recordedHash;
  }

  return {
    runId,
    valid: true,
    checkedEvents: events.length,
    reason: `All ${events.length} trace events verified with intact SHA-256 chain links.`,
    headHash: expectedPrev,
  };
}
