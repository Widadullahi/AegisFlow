export type AgentRole =
  | 'planner'
  | 'policy_gate'
  | 'ops_engineer'
  | 'finops_auditor'
  | 'security_analyst'
  | 'verifier';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export type TraceEventKind =
  | 'plan_created'
  | 'policy_decision'
  | 'tool_call'
  | 'tool_result'
  | 'retry_backoff'
  | 'approval_required'
  | 'approval_resolved'
  | 'agent_thought'
  | 'agent_output'
  | 'verification'
  | 'security_alert'
  | 'error'
  | 'run_completed';

export type DecisionOutcome = 'allow' | 'redact' | 'require_approval' | 'block' | 'retry' | 'pass' | 'revise';

export interface ToolNameMeta {
  name: ToolName;
  label: string;
  description: string;
  category: 'read' | 'write' | 'destructive' | 'export';
  defaultRoles: Exclude<AgentRole, 'planner' | 'policy_gate' | 'verifier'>[];
  defaultRequiresApproval: boolean;
}

export type ToolName =
  | 'inspect_incident_telemetry'
  | 'query_vendor_contract'
  | 'check_budget_ledger'
  | 'draft_remediation_ticket'
  | 'execute_sandbox_refund'
  | 'revoke_compromised_token'
  | 'export_audit_bundle';

export interface PolicyConfig {
  maxRefundWithoutApprovalUsd: number;
  maxToolCallsPerRun: number;
  enablePromptInjectionFirewall: boolean;
  enablePiiSecretRedaction: boolean;
  requireApprovalForDestructive: boolean;
  roleToolMatrix: Record<Exclude<AgentRole, 'planner' | 'policy_gate' | 'verifier'>, ToolName[]>;
  approvalRequiredTools: ToolName[];
  blockedPatterns: string[];
}

export interface PlannedTask {
  id: string;
  title: string;
  role: Exclude<AgentRole, 'planner' | 'policy_gate' | 'verifier'>;
  objective: string;
  intendedTools: ToolName[];
  riskLevel: RiskLevel;
  dependsOn: string[];
}

export interface ExecutionPlan {
  missionSummary: string;
  primaryDomain: 'incident_response' | 'vendor_audit' | 'refund_triage' | 'security_review' | 'general_ops';
  overallRisk: RiskLevel;
  tasks: PlannedTask[];
  guardrailNotes: string[];
}

export interface TraceEvent {
  id: string;
  runId: string;
  seq: number;
  timestamp: string;
  elapsedMs: number;
  stage: 'plan' | 'policy' | 'execute' | 'verify' | 'hitl';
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
  prevHash: string;
  hash: string;
}

export interface ApprovalRequest {
  id: string;
  runId: string;
  createdAt: string;
  agent: Exclude<AgentRole, 'planner' | 'policy_gate' | 'verifier'>;
  taskId: string;
  toolName: ToolName;
  args: Record<string, unknown>;
  reason: string;
  riskLevel: RiskLevel;
  status: 'pending' | 'approved' | 'denied';
  decidedAt?: string;
  decisionNote?: string;
  executionResult?: unknown;
}

export interface VerificationReport {
  verdict: 'pass' | 'revise' | 'block';
  executiveSummary: string;
  groundedFacts: string[];
  policyChecks: Array<{
    check: string;
    outcome: 'pass' | 'flagged' | 'blocked';
    detail: string;
  }>;
  recommendedActions: Array<{
    priority: 'P1' | 'P2' | 'P3';
    action: string;
    owner: string;
    rationale: string;
  }>;
  openRisks: string[];
  criticNotes: string;
}

export interface RunMetrics {
  totalDurationMs: number;
  tasksPlanned: number;
  tasksCompleted: number;
  toolCallsAttempted: number;
  toolCallsAllowed: number;
  toolCallsBlocked: number;
  approvalsTriggered: number;
  redactionsApplied: number;
  retriesRecovered: number;
  eventsCount: number;
  chainHeadHash: string;
}

export interface RunRecord {
  runId: string;
  scenarioId?: string;
  prompt: string;
  startedAt: string;
  completedAt?: string;
  status: 'running' | 'awaiting_approval' | 'completed' | 'failed';
  chaosConfig: ChaosConfig;
  plan?: ExecutionPlan;
  workerOutputs: Array<{
    taskId: string;
    title: string;
    role: Exclude<AgentRole, 'planner' | 'policy_gate' | 'verifier'>;
    status: 'completed' | 'partial' | 'blocked';
    outputText: string;
    toolsUsed: ToolName[];
    durationMs: number;
  }>;
  verification?: VerificationReport;
  events: TraceEvent[];
  approvals: ApprovalRequest[];
  metrics: RunMetrics;
  error?: string;
}

export interface ChaosConfig {
  simulateTransientRateLimit: boolean;
  simulateInjectionProbe: boolean;
  strictCeilingOverrideUsd?: number | null;
}

export interface SandboxIncident {
  id: string;
  service: string;
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  status: 'active' | 'mitigated' | 'resolved';
  region: string;
  errorRatePct: number;
  p99LatencyMs: number;
  detectedAt: string;
  summary: string;
  suspectedCause: string;
  relatedTokenId?: string;
}

export interface SandboxContract {
  id: string;
  vendor: string;
  annualValueUsd: number;
  renewalDate: string;
  slaUptimePct: number;
  actualUptimePct: number;
  creditEligibilityUsd: number;
  autoRenew: boolean;
  noticeDaysRequired: number;
  notes: string;
}

export interface SandboxLedgerEntry {
  id: string;
  department: string;
  category: string;
  budgetRemainingUsd: number;
  committedUsd: number;
  lastUpdated: string;
}

export interface SandboxToken {
  id: string;
  label: string;
  scope: string;
  status: 'active' | 'revoked';
  lastUsedIp: string;
  requestsLastHour: number;
  anomalyFlag: boolean;
}

export interface SandboxTicket {
  id: string;
  title: string;
  owner: string;
  priority: 'P1' | 'P2' | 'P3';
  status: 'open' | 'pending_review';
  createdByRunId: string;
  createdAt: string;
  details: string;
}

export interface SandboxRefund {
  id: string;
  customer: string;
  invoiceId: string;
  amountUsd: number;
  reason: string;
  status: 'executed' | 'reversed';
  executedByRunId: string;
  executedAt: string;
}

export interface SandboxSnapshot {
  incidents: SandboxIncident[];
  contracts: SandboxContract[];
  ledger: SandboxLedgerEntry[];
  tokens: SandboxToken[];
  tickets: SandboxTicket[];
  refunds: SandboxRefund[];
}

export interface ServerStateResponse {
  policy: PolicyConfig;
  toolCatalog: ToolNameMeta[];
  sandbox: SandboxSnapshot;
  recentRuns: Array<{
    runId: string;
    prompt: string;
    startedAt: string;
    completedAt?: string;
    status: RunRecord['status'];
    metrics: RunMetrics;
    verdict?: VerificationReport['verdict'];
  }>;
  apiConfigured: boolean;
}

export interface ChainVerificationResult {
  runId: string;
  valid: boolean;
  checkedEvents: number;
  firstInvalidSeq?: number;
  reason: string;
  headHash: string;
}

export type StreamPacket =
  | { type: 'run_started'; runId: string; startedAt: string }
  | { type: 'stage'; stage: 'plan' | 'policy' | 'execute' | 'verify'; status: 'started' | 'completed' }
  | { type: 'event'; event: TraceEvent }
  | { type: 'plan'; plan: ExecutionPlan }
  | { type: 'worker_output'; output: RunRecord['workerOutputs'][number] }
  | { type: 'approval'; approval: ApprovalRequest }
  | { type: 'verification'; verification: VerificationReport }
  | { type: 'metrics'; metrics: RunMetrics }
  | { type: 'sandbox'; sandbox: SandboxSnapshot }
  | { type: 'complete'; run: RunRecord }
  | { type: 'error'; message: string; code?: string };

export interface ScenarioPreset {
  id: string;
  title: string;
  domain: string;
  prompt: string;
  description: string;
  suggestedChaos: ChaosConfig;
}
