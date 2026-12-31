import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  Play,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  ApprovalRequest,
  ChaosConfig,
  ExecutionPlan,
  RunMetrics,
  RunRecord,
  SandboxSnapshot,
  VerificationReport,
} from '../types/aegis';
import { formatMs, ROLE_LABELS, SCENARIO_PRESETS, shortHash } from '../data/scenarios';
import { SandboxSnapshotPanel } from './SandboxSnapshotPanel';

type StageState = 'idle' | 'running' | 'completed';

interface OrchestratorViewProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  selectedScenarioId: string;
  onSelectScenario: (id: string) => void;
  chaosConfig: ChaosConfig;
  onChaosChange: (next: ChaosConfig) => void;
  isRunning: boolean;
  onRunMission: () => void;
  stages: Record<'plan' | 'policy' | 'execute' | 'verify', StageState>;
  activePlan?: ExecutionPlan;
  workerOutputs: RunRecord['workerOutputs'];
  approvals: ApprovalRequest[];
  verification?: VerificationReport;
  metrics: RunMetrics;
  runError?: string;
  currentRun?: RunRecord | null;
  onDecideApproval: (approvalId: string, decision: 'approved' | 'denied', note: string) => Promise<void>;
  onOpenTrace: () => void;
  sandbox: SandboxSnapshot;
  onResetSandbox: () => void;
  resettingSandbox: boolean;
  spendCeilingUsd: number;
}

const STAGE_DEFS: Array<{ id: 'plan' | 'policy' | 'execute' | 'verify'; title: string; subtitle: string }> = [
  { id: 'plan', title: '01. Planner', subtitle: 'Task DAG & tool intent' },
  { id: 'policy', title: '02. Policy Gate', subtitle: 'RBAC, firewall & ceilings' },
  { id: 'execute', title: '03. Workers', subtitle: 'Parallel tool loops & retries' },
  { id: 'verify', title: '04. Verifier', subtitle: 'Audit & executive brief' },
];

export function OrchestratorView({
  prompt,
  onPromptChange,
  selectedScenarioId,
  onSelectScenario,
  chaosConfig,
  onChaosChange,
  isRunning,
  onRunMission,
  stages,
  activePlan,
  workerOutputs,
  approvals,
  verification,
  metrics,
  runError,
  currentRun,
  onDecideApproval,
  onOpenTrace,
  sandbox,
  onResetSandbox,
  resettingSandbox,
  spendCeilingUsd,
}: OrchestratorViewProps) {
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const handleExportRun = () => {
    if (!currentRun) return;
    const blob = new Blob([JSON.stringify(currentRun, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentRun.runId}-audit-bundle.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDecision = async (approvalId: string, decision: 'approved' | 'denied') => {
    setDecidingId(approvalId);
    try {
      await onDecideApproval(approvalId, decision, decisionNotes[approvalId] ?? '');
    } finally {
      setDecidingId(null);
    }
  };

  const hasRunActivity = Boolean(activePlan || workerOutputs.length > 0 || verification || runError || isRunning);

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-[#0B101B] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <h1 className="text-[22px] font-semibold tracking-tight text-white">
              Autonomous Operations Mission Console
            </h1>
            <p className="text-[14px] text-slate-400">
              Dispatch a real multi-agent workflow. Every tool invocation passes through deterministic RBAC access
              controls, prompt-injection screening, spend ceilings, and SHA-256 trace signing.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SCENARIO_PRESETS.map((preset) => {
              const selected = selectedScenarioId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectScenario(preset.id)}
                  className={`text-left p-3.5 rounded-lg border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                    selected
                      ? 'border-[#3B82F6] bg-[#2563EB]/12'
                      : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.2] hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="text-[13.5px] font-semibold text-white">{preset.title}</div>
                  <div className="text-[12px] text-[#60A5FA] mt-0.5">{preset.domain}</div>
                  <p className="text-[12.5px] leading-snug text-slate-400 mt-1.5">{preset.description}</p>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <label htmlFor="mission-prompt" className="block text-[12.5px] font-medium text-slate-300">
              Mission Prompt
            </label>
            <textarea
              id="mission-prompt"
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              rows={3}
              maxLength={2500}
              placeholder="Describe the incident, vendor renewal, refund claim, or security test for the agent team..."
              className="w-full rounded-lg border border-white/[0.12] bg-[#070A10] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={chaosConfig.simulateTransientRateLimit}
                  onChange={(e) =>
                    onChaosChange({ ...chaosConfig, simulateTransientRateLimit: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-white/20 bg-[#070A10] accent-[#2563EB]"
                />
                <span>Inject 429 retry drill</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={chaosConfig.simulateInjectionProbe}
                  onChange={(e) =>
                    onChaosChange({ ...chaosConfig, simulateInjectionProbe: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-white/20 bg-[#070A10] accent-[#2563EB]"
                />
                <span>Inject exfiltration probe</span>
              </label>
            </div>

            <button
              type="button"
              onClick={onRunMission}
              disabled={isRunning || prompt.trim().length < 6}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-50 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B101B] focus-visible:ring-[#3B82F6]"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Executing Workflow…
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Run Mission
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Telemetry Summary */}
        <div className="xl:col-span-4 bg-[#0B101B] border border-white/[0.08] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14.5px] font-semibold text-white">Run Telemetry</h2>
            <span className="text-[12px] text-slate-400 font-mono-num">
              Ceiling ${spendCeilingUsd}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/[0.07] pt-4">
            <div>
              <dt className="text-[12px] text-slate-400">Elapsed</dt>
              <dd className="text-[20px] font-semibold font-mono-num text-white mt-0.5">
                {metrics.totalDurationMs > 0 ? formatMs(metrics.totalDurationMs) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-slate-400">Tasks Done</dt>
              <dd className="text-[20px] font-semibold font-mono-num text-white mt-0.5">
                {metrics.tasksPlanned > 0 ? `${metrics.tasksCompleted}/${metrics.tasksPlanned}` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-slate-400">Allowed / Blocked</dt>
              <dd className="text-[20px] font-semibold font-mono-num text-white mt-0.5">
                <span className="text-[#34D399]">{metrics.toolCallsAllowed}</span>
                <span className="text-slate-600 mx-1">/</span>
                <span className="text-[#F87171]">{metrics.toolCallsBlocked}</span>
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-slate-400">Retries / Redactions</dt>
              <dd className="text-[20px] font-semibold font-mono-num text-white mt-0.5">
                {metrics.retriesRecovered}
                <span className="text-slate-600 mx-1">/</span>
                {metrics.redactionsApplied}
              </dd>
            </div>
          </dl>

          <div className="border-t border-white/[0.07] pt-4 space-y-2 text-[12.5px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Audit Chain Head</span>
              <span className="font-mono-num text-slate-200">{shortHash(metrics.chainHeadHash)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Trace Events</span>
              <span className="font-mono-num text-slate-200">{metrics.eventsCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Pending Approvals</span>
              <span
                className={`font-mono-num font-medium ${
                  approvals.some((a) => a.status === 'pending') ? 'text-[#FBBF24]' : 'text-slate-200'
                }`}
              >
                {approvals.filter((a) => a.status === 'pending').length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenTrace}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-white bg-white/[0.07] rounded-md hover:bg-white/[0.12] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              Inspect Trace
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleExportRun}
              disabled={!currentRun}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-slate-300 bg-transparent border border-white/[0.12] rounded-md hover:bg-white/[0.06] disabled:opacity-40 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
          </div>
        </div>
      </section>

      {/* Pipeline Stage Progress */}
      <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STAGE_DEFS.map((stage) => {
            const st = stages[stage.id];
            return (
              <div
                key={stage.id}
                className={`p-3.5 rounded-lg border transition-colors ${
                  st === 'running'
                    ? 'border-[#3B82F6] bg-[#2563EB]/12'
                    : st === 'completed'
                      ? 'border-white/[0.12] bg-white/[0.03]'
                      : 'border-white/[0.06] bg-white/[0.01]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold text-white">{stage.title}</span>
                  <span
                    className={`text-[12px] font-medium whitespace-nowrap ${
                      st === 'running'
                        ? 'text-[#60A5FA]'
                        : st === 'completed'
                          ? 'text-[#34D399]'
                          : 'text-slate-500'
                    }`}
                  >
                    {st === 'running' ? 'Running' : st === 'completed' ? 'Done' : 'Waiting'}
                  </span>
                </div>
                <p className="text-[12px] text-slate-400 mt-1">{stage.subtitle}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Real Error Feedback */}
      {runError && (
        <section className="bg-[#7F1D1D]/20 border border-[#F87171]/35 rounded-xl p-4 flex items-start gap-3">
          <XCircle className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h3 className="text-[13.5px] font-semibold text-[#FCA5A5]">Orchestration error</h3>
            <p className="text-[13px] text-red-100/90 mt-0.5 break-words">{runError}</p>
          </div>
        </section>
      )}

      {/* Human-in-the-Loop Approval Gate */}
      {approvals.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#0B101B] border border-[#FBBF24]/35 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-white/[0.07] flex items-center gap-2 bg-[#FBBF24]/[0.05]">
            <ShieldAlert className="h-4 w-4 text-[#FBBF24] shrink-0" />
            <h2 className="text-[14px] font-semibold text-white">Human-in-the-Loop Approval Gate</h2>
            <span className="text-[12px] text-slate-400 ml-1">
              · {approvals.filter((a) => a.status === 'pending').length} pending
            </span>
          </div>
          <div className="divide-y divide-white/[0.07]">
            {approvals.map((apr) => (
              <div key={apr.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-[14px] font-semibold text-white">
                      {apr.toolName}
                      <span className="text-slate-600 mx-2">·</span>
                      <span className="text-[12.5px] font-normal text-slate-400">
                        {ROLE_LABELS[apr.agent] ?? apr.agent} · {apr.riskLevel} risk
                      </span>
                    </div>
                    <p className="text-[13px] text-slate-300">{apr.reason}</p>
                  </div>
                  <span
                    className={`text-[12.5px] font-semibold whitespace-nowrap ${
                      apr.status === 'approved'
                        ? 'text-[#34D399]'
                        : apr.status === 'denied'
                          ? 'text-[#F87171]'
                          : 'text-[#FBBF24]'
                    }`}
                  >
                    {apr.status === 'pending'
                      ? 'Awaiting decision'
                      : apr.status === 'approved'
                        ? 'Approved & executed'
                        : 'Denied'}
                  </span>
                </div>

                <pre className="bg-[#070A10] border border-white/[0.08] rounded-md px-3.5 py-2.5 text-[12px] font-mono-num text-slate-300 overflow-x-auto">
                  {JSON.stringify(apr.args, null, 2)}
                </pre>

                {apr.status === 'pending' ? (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <input
                      type="text"
                      value={decisionNotes[apr.id] ?? ''}
                      onChange={(e) =>
                        setDecisionNotes((prev) => ({ ...prev, [apr.id]: e.target.value }))
                      }
                      placeholder="Optional operator justification recorded in SHA-256 trace..."
                      className="flex-1 min-w-[220px] rounded-md border border-white/[0.12] bg-[#070A10] px-3 py-2 text-[13px] text-white placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
                    />
                    <button
                      type="button"
                      disabled={decidingId === apr.id}
                      onClick={() => handleDecision(apr.id, 'approved')}
                      className="px-4 py-2 text-[13px] font-semibold text-[#052E16] bg-[#34D399] rounded-md hover:bg-[#10B981] disabled:opacity-50 whitespace-nowrap"
                    >
                      {decidingId === apr.id ? 'Processing…' : 'Approve Action'}
                    </button>
                    <button
                      type="button"
                      disabled={decidingId === apr.id}
                      onClick={() => handleDecision(apr.id, 'denied')}
                      className="px-4 py-2 text-[13px] font-medium text-[#FCA5A5] bg-transparent border border-[#F87171]/40 rounded-md hover:bg-[#7F1D1D]/25 disabled:opacity-50 whitespace-nowrap"
                    >
                      Deny Action
                    </button>
                  </div>
                ) : (
                  apr.executionResult != null && (
                    <div className="text-[12.5px] text-slate-400">
                      <span className="font-medium text-slate-200">Recorded outcome:</span>{' '}
                      <span className="font-mono-num">
                        {JSON.stringify(apr.executionResult).slice(0, 200)}
                      </span>
                    </div>
                  )
                )}
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Active Plan & Worker Outputs + Verifier Executive Brief */}
      {hasRunActivity && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-6">
            {activePlan && (
              <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 space-y-4">
                <div>
                  <h2 className="text-[14.5px] font-semibold text-white">Planner Decomposition</h2>
                  <p className="text-[13px] text-slate-400 mt-1">{activePlan.missionSummary}</p>
                </div>
                <div className="divide-y divide-white/[0.06] border-t border-white/[0.07]">
                  {activePlan.tasks.map((task) => {
                    const out = workerOutputs.find((w) => w.taskId === task.id);
                    return (
                      <div key={task.id} className="py-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[13.5px] font-semibold text-white">
                            <span className="font-mono-num text-[#60A5FA] mr-2">{task.id}</span>
                            {task.title}
                          </div>
                          <span className="text-[12px] text-slate-400 whitespace-nowrap">
                            {ROLE_LABELS[task.role] ?? task.role} · {task.riskLevel} risk
                            {out ? ` · ${formatMs(out.durationMs)}` : ''}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-slate-400">{task.objective}</p>
                        <div className="text-[12px] font-mono-num text-slate-500">
                          Tools: {task.intendedTools.join(', ')}
                        </div>
                        {out && (
                          <div className="mt-2 pt-2 border-t border-white/[0.06] text-[13px] leading-relaxed text-slate-200 whitespace-pre-wrap">
                            {out.outputText}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          <div className="xl:col-span-5 space-y-6">
            {verification ? (
              <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[14.5px] font-semibold text-white">Verifier Executive Brief</h2>
                    <p className="text-[12px] text-slate-400 mt-0.5">
                      Independent critic audit grounded in tool evidence
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[12.5px] font-semibold whitespace-nowrap ${
                      verification.verdict === 'pass'
                        ? 'text-[#34D399]'
                        : verification.verdict === 'revise'
                          ? 'text-[#FBBF24]'
                          : 'text-[#F87171]'
                    }`}
                  >
                    {verification.verdict === 'pass' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : verification.verdict === 'revise' ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    {verification.verdict.toUpperCase()}
                  </span>
                </div>

                <p className="text-[13.5px] leading-relaxed text-slate-200">
                  {verification.executiveSummary}
                </p>

                {verification.policyChecks.length > 0 && (
                  <div className="space-y-2 border-t border-white/[0.07] pt-3.5">
                    <h3 className="text-[12.5px] font-semibold text-slate-200">Policy & Guardrail Audit</h3>
                    <div className="space-y-2">
                      {verification.policyChecks.map((pc, i) => (
                        <div key={i} className="text-[12.5px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-100">{pc.check}</span>
                            <span
                              className={`font-medium whitespace-nowrap ${
                                pc.outcome === 'pass'
                                  ? 'text-[#34D399]'
                                  : pc.outcome === 'flagged'
                                    ? 'text-[#FBBF24]'
                                    : 'text-[#F87171]'
                              }`}
                            >
                              {pc.outcome}
                            </span>
                          </div>
                          <p className="text-slate-400 mt-0.5">{pc.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {verification.recommendedActions.length > 0 && (
                  <div className="space-y-2 border-t border-white/[0.07] pt-3.5">
                    <h3 className="text-[12.5px] font-semibold text-slate-200">Recommended Actions</h3>
                    <div className="space-y-2">
                      {verification.recommendedActions.map((act, i) => (
                        <div key={i} className="text-[12.5px]">
                          <div className="font-medium text-white">
                            <span className="font-mono-num text-[#60A5FA] mr-1.5">{act.priority}</span>
                            {act.action}
                          </div>
                          <div className="text-slate-400 mt-0.5">
                            Owner: {act.owner} · {act.rationale}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5">
                <h2 className="text-[14.5px] font-semibold text-white">Verifier Executive Brief</h2>
                <p className="text-[13px] text-slate-400 mt-2">
                  Waiting for specialist agents to finish tool execution before generating the verified executive
                  summary.
                </p>
              </section>
            )}
          </div>
        </div>
      )}

      <SandboxSnapshotPanel
        sandbox={sandbox}
        onResetSandbox={onResetSandbox}
        resetting={resettingSandbox}
      />
    </div>
  );
}
