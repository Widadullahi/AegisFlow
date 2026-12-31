import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Menu, Play } from 'lucide-react';
import {
  ApprovalRequest,
  ChainVerificationResult,
  ChaosConfig,
  ExecutionPlan,
  PolicyConfig,
  RunMetrics,
  RunRecord,
  SandboxSnapshot,
  ServerStateResponse,
  StreamPacket,
  ToolNameMeta,
  TraceEvent,
  VerificationReport,
} from './types/aegis';
import { SCENARIO_PRESETS } from './data/scenarios';
import { LandingPage } from './components/LandingPage';
import { NavSection, SidebarNav } from './components/SidebarNav';
import { OrchestratorView } from './components/OrchestratorView';
import { TraceView } from './components/TraceView';
import { PoliciesView } from './components/PoliciesView';
import { ArchitectureView } from './components/ArchitectureView';
import { SubmissionView } from './components/SubmissionView';

type StageState = 'idle' | 'running' | 'completed';

const EMPTY_METRICS: RunMetrics = {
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
};

const EMPTY_SANDBOX: SandboxSnapshot = {
  incidents: [],
  contracts: [],
  ledger: [],
  tokens: [],
  tickets: [],
  refunds: [],
};

const SECTION_TITLES: Record<NavSection, string> = {
  orchestrator: 'Orchestrator',
  trace: 'Execution Trace',
  policies: 'Policy Guardrails',
  architecture: 'Architecture',
  submission: 'Submission Kit',
};

const STORAGE_KEY = 'aegisflow_last_run_v1';

export default function App() {
  const [viewMode, setViewMode] = useState<'landing' | 'console'>('landing');
  const [activeSection, setActiveSection] = useState<NavSection>('orchestrator');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [bootError, setBootError] = useState<string | null>(null);
  const [loadingState, setLoadingState] = useState(true);
  const [policy, setPolicy] = useState<PolicyConfig | null>(null);
  const [toolCatalog, setToolCatalog] = useState<ToolNameMeta[]>([]);
  const [sandbox, setSandbox] = useState<SandboxSnapshot>(EMPTY_SANDBOX);
  const [resettingSandbox, setResettingSandbox] = useState(false);

  const initialScenario = SCENARIO_PRESETS[0];
  const [selectedScenarioId, setSelectedScenarioId] = useState(initialScenario.id);
  const [prompt, setPrompt] = useState(initialScenario.prompt);
  const [chaosConfig, setChaosConfig] = useState<ChaosConfig>(initialScenario.suggestedChaos);

  const [isRunning, setIsRunning] = useState(false);
  const [stages, setStages] = useState<Record<'plan' | 'policy' | 'execute' | 'verify', StageState>>({
    plan: 'idle',
    policy: 'idle',
    execute: 'idle',
    verify: 'idle',
  });
  const [currentRunId, setCurrentRunId] = useState<string | undefined>(undefined);
  const [currentRun, setCurrentRun] = useState<RunRecord | null>(null);
  const [activePlan, setActivePlan] = useState<ExecutionPlan | undefined>(undefined);
  const [workerOutputs, setWorkerOutputs] = useState<RunRecord['workerOutputs']>([]);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [verification, setVerification] = useState<VerificationReport | undefined>(undefined);
  const [metrics, setMetrics] = useState<RunMetrics>(EMPTY_METRICS);
  const [runError, setRunError] = useState<string | undefined>(undefined);

  const loadState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const data = (await res.json()) as ServerStateResponse;
      setPolicy(data.policy);
      setToolCatalog(data.toolCatalog);
      setSandbox(data.sandbox);
      setBootError(null);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Unable to connect to AegisFlow server.');
    } finally {
      setLoadingState(false);
    }
  }, []);

  useEffect(() => {
    loadState();
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as RunRecord;
        if (parsed && parsed.runId && Array.isArray(parsed.events)) {
          setCurrentRun(parsed);
          setCurrentRunId(parsed.runId);
          setActivePlan(parsed.plan);
          setWorkerOutputs(parsed.workerOutputs ?? []);
          setEvents(parsed.events);
          setApprovals(parsed.approvals ?? []);
          setVerification(parsed.verification);
          setMetrics(parsed.metrics ?? EMPTY_METRICS);
          setStages({
            plan: parsed.plan ? 'completed' : 'idle',
            policy: parsed.plan ? 'completed' : 'idle',
            execute: (parsed.workerOutputs?.length ?? 0) > 0 ? 'completed' : 'idle',
            verify: parsed.verification ? 'completed' : 'idle',
          });
        }
      }
    } catch {
      // ignore corrupted local cache
    }
  }, [loadState]);

  const handleSelectScenario = (id: string) => {
    const found = SCENARIO_PRESETS.find((s) => s.id === id);
    if (!found) return;
    setSelectedScenarioId(found.id);
    setPrompt(found.prompt);
    setChaosConfig(found.suggestedChaos);
  };

  const handleRunMission = async (overridePrompt?: string, overrideScenarioId?: string, overrideChaos?: ChaosConfig) => {
    const runPrompt = (overridePrompt ?? prompt).trim();
    if (isRunning || runPrompt.length < 6) return;
    setViewMode('console');
    setActiveSection('orchestrator');
    setIsRunning(true);
    setRunError(undefined);
    setActivePlan(undefined);
    setWorkerOutputs([]);
    setEvents([]);
    setApprovals([]);
    setVerification(undefined);
    setMetrics(EMPTY_METRICS);
    setCurrentRun(null);
    setStages({ plan: 'idle', policy: 'idle', execute: 'idle', verify: 'idle' });

    try {
      const res = await fetch('/api/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: runPrompt,
          scenarioId: overrideScenarioId ?? selectedScenarioId,
          chaosConfig: overrideChaos ?? chaosConfig,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errData.error || 'Failed to start orchestration stream.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonText = line.slice(5).trim();
          if (!jsonText) continue;
          let packet: StreamPacket;
          try {
            packet = JSON.parse(jsonText) as StreamPacket;
          } catch {
            continue;
          }

          switch (packet.type) {
            case 'run_started':
              setCurrentRunId(packet.runId);
              break;
            case 'stage':
              setStages((prev) => ({
                ...prev,
                [packet.stage]: packet.status === 'started' ? 'running' : 'completed',
              }));
              break;
            case 'event':
              setEvents((prev) => [...prev, packet.event]);
              break;
            case 'plan':
              setActivePlan(packet.plan);
              break;
            case 'worker_output':
              setWorkerOutputs((prev) => [...prev, packet.output]);
              break;
            case 'approval':
              setApprovals((prev) => [...prev, packet.approval]);
              break;
            case 'verification':
              setVerification(packet.verification);
              break;
            case 'metrics':
              setMetrics(packet.metrics);
              break;
            case 'sandbox':
              setSandbox(packet.sandbox);
              break;
            case 'complete':
              setCurrentRun(packet.run);
              setMetrics(packet.run.metrics);
              setApprovals(packet.run.approvals);
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(packet.run));
              } catch {
                // ignore storage quota errors
              }
              break;
            case 'error':
              setRunError(packet.message);
              break;
          }
        }
      }
    } catch (err) {
      setRunError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunning(false);
    }
  };

  const handleLaunchConsole = (scenarioId?: string, autoStart?: boolean) => {
    setViewMode('console');
    setActiveSection('orchestrator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (scenarioId) {
      const found = SCENARIO_PRESETS.find((s) => s.id === scenarioId);
      if (found) {
        setSelectedScenarioId(found.id);
        setPrompt(found.prompt);
        setChaosConfig(found.suggestedChaos);
        if (autoStart) {
          handleRunMission(found.prompt, found.id, found.suggestedChaos);
        }
      }
    }
  };

  const handleOpenSectionFromLanding = (section: Exclude<NavSection, 'orchestrator'>) => {
    setViewMode('console');
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDecideApproval = async (
    approvalId: string,
    decision: 'approved' | 'denied',
    note: string,
  ) => {
    const res = await fetch(`/api/approvals/${encodeURIComponent(approvalId)}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, note }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRunError(data.error || 'Failed to record approval decision.');
      return;
    }
    const updatedRun = data.run as RunRecord;
    setCurrentRun(updatedRun);
    setEvents(updatedRun.events);
    setApprovals(updatedRun.approvals);
    setMetrics(updatedRun.metrics);
    setSandbox(data.sandbox);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedRun));
    } catch {
      // ignore storage errors
    }
  };

  const handleSavePolicy = async (next: PolicyConfig) => {
    const res = await fetch('/api/policies', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to save policy.');
    setPolicy(data.policy);
  };

  const handleResetPolicy = async () => {
    const res = await fetch('/api/policies/reset', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to reset policy.');
    setPolicy(data.policy);
  };

  const handleResetSandbox = async () => {
    setResettingSandbox(true);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setSandbox(data.sandbox);
        setCurrentRun(null);
        setCurrentRunId(undefined);
        setActivePlan(undefined);
        setWorkerOutputs([]);
        setEvents([]);
        setApprovals([]);
        setVerification(undefined);
        setMetrics(EMPTY_METRICS);
        setRunError(undefined);
        setStages({ plan: 'idle', policy: 'idle', execute: 'idle', verify: 'idle' });
        localStorage.removeItem(STORAGE_KEY);
      }
    } finally {
      setResettingSandbox(false);
    }
  };

  const handleVerifyChain = async (eventsOverride?: TraceEvent[]): Promise<ChainVerificationResult> => {
    const res = await fetch('/api/verify-chain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        runId: currentRunId ?? 'local',
        events: eventsOverride ?? events,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Chain verification failed.');
    return data as ChainVerificationResult;
  };

  const pendingApprovalCount = approvals.filter((a) => a.status === 'pending').length;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {viewMode === 'landing' ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
          >
            <LandingPage
              onLaunchConsole={handleLaunchConsole}
              onOpenSection={handleOpenSectionFromLanding}
            />
          </motion.div>
        ) : (
          <motion.div
            key="console"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="min-h-screen flex bg-[#070A10] text-[#F1F5F9]"
          >
            <SidebarNav
              active={activeSection}
              onSelect={setActiveSection}
              onGoHome={() => {
                setViewMode('landing');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              mobileOpen={mobileNavOpen}
              onCloseMobile={() => setMobileNavOpen(false)}
              pendingApprovalCount={pendingApprovalCount}
              traceEventCount={events.length}
            />

            <div className="flex-1 min-w-0 flex flex-col">
              <header className="sticky top-0 z-30 h-14 bg-[#090D16]/95 backdrop-blur-md border-b border-white/[0.08] px-5 lg:px-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(true)}
                    aria-label="Open navigation"
                    className="lg:hidden p-1.5 -ml-1.5 text-slate-400 hover:text-white rounded"
                  >
                    <Menu className="h-5 w-5" />
                  </button>
                  <div className="flex items-center gap-2 text-[13.5px] min-w-0 truncate">
                    <span className="text-slate-400 whitespace-nowrap">AegisFlow</span>
                    <span className="text-slate-600" aria-hidden="true">
                      /
                    </span>
                    <span className="font-semibold text-white truncate">
                      {SECTION_TITLES[activeSection]}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRunMission()}
                  disabled={isRunning || prompt.trim().length < 6}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" />
                  {isRunning ? 'Running…' : 'Run Mission'}
                </button>
              </header>

              <main className="flex-1 p-5 lg:p-8 max-w-[1320px] w-full mx-auto">
                {bootError && (
                  <div className="mb-6 bg-[#7F1D1D]/25 border border-[#F87171]/35 rounded-xl px-4 py-3 text-[13px] text-[#FCA5A5]">
                    Failed to load backend state: {bootError}
                  </div>
                )}

                {loadingState && !policy ? (
                  <div className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-8 text-[13.5px] text-slate-400">
                    Loading AegisFlow workspace…
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSection}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {activeSection === 'orchestrator' && (
                        <OrchestratorView
                          prompt={prompt}
                          onPromptChange={setPrompt}
                          selectedScenarioId={selectedScenarioId}
                          onSelectScenario={handleSelectScenario}
                          chaosConfig={chaosConfig}
                          onChaosChange={setChaosConfig}
                          isRunning={isRunning}
                          onRunMission={() => handleRunMission()}
                          stages={stages}
                          activePlan={activePlan}
                          workerOutputs={workerOutputs}
                          approvals={approvals}
                          verification={verification}
                          metrics={metrics}
                          runError={runError}
                          currentRun={currentRun}
                          onDecideApproval={handleDecideApproval}
                          onOpenTrace={() => setActiveSection('trace')}
                          sandbox={sandbox}
                          onResetSandbox={handleResetSandbox}
                          resettingSandbox={resettingSandbox}
                          spendCeilingUsd={policy?.maxRefundWithoutApprovalUsd ?? 500}
                        />
                      )}

                      {activeSection === 'trace' && (
                        <TraceView
                          runId={currentRunId}
                          events={events}
                          onVerifyChain={handleVerifyChain}
                          onGoToOrchestrator={() => setActiveSection('orchestrator')}
                        />
                      )}

                      {activeSection === 'policies' && policy && (
                        <PoliciesView
                          key={JSON.stringify(policy)}
                          policy={policy}
                          toolCatalog={toolCatalog}
                          onSavePolicy={handleSavePolicy}
                          onResetPolicy={handleResetPolicy}
                        />
                      )}

                      {activeSection === 'architecture' && <ArchitectureView />}

                      {activeSection === 'submission' && <SubmissionView latestRun={currentRun} />}
                    </motion.div>
                  </AnimatePresence>
                )}
              </main>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
