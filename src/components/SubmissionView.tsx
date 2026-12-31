import { useEffect, useState } from 'react';
import { Check, Copy, Download, Sparkles } from 'lucide-react';
import { RunRecord } from '../types/aegis';
import { HACKATHON_DEADLINE_ISO } from '../data/scenarios';

interface SubmissionViewProps {
  latestRun?: RunRecord | null;
}

const DEFAULT_DRAFT = {
  projectTitle: 'AegisFlow — Policy-Enforced Autonomous Agent Orchestrator',
  tagline:
    'Least-privilege multi-agent orchestration with deterministic tool gating, fault recovery, human-in-the-loop approvals, and SHA-256 audit traces.',
  elevatorPitch:
    'Enterprise teams want autonomous AI agents that resolve incidents, recover vendor SLA credits, and triage billing adjustments—not unconstrained chatbots with raw API access. AegisFlow separates probabilistic LLM reasoning from deterministic policy enforcement. Every mission executes a live 4-stage multi-agent DAG (Planner -> Policy Gate -> Parallel Specialist Workers -> Verifier) where every tool call is checked against role-based allowlists, spend ceilings, prompt-injection rules, PII/secret redaction, and tamper-evident SHA-256 trace chains before a single write completes.',
  architectureSummary:
    'Backend (Express + TypeScript + @google/genai Interactions API with gemini-helium): (1) Planner emits a strict JSON-schema DAG assigning tasks to ops_engineer, finops_auditor, or security_analyst. (2) Deterministic Policy Gate intercepts pre-flight plans and runtime function_call payloads against roleToolMatrix, maxToolCallsPerRun, spend ceilings, and blocked patterns. (3) Parallel workers execute stateless multi-turn function calling loops (store: false with full step replay) against a stateful sandbox store with exponential backoff retries (350ms base, jitter) and secret/PII redaction. (4) Verifier/Critic audits grounded outputs against tool results and emits a structured verdict (pass/revise/block). Live events stream over SSE into a React trace console paired with an interactive Three.js 3D architectural gyroscope representing the four execution rings.',
  edgeCaseSummary:
    'Handles upstream 429/503 errors with bounded exponential backoff retries surfaced in the trace; blocks prompt-injection and exfiltration attempts (e.g., export_audit_bundle) via default-deny RBAC even if the LLM requests them; redacts secret keys, emails, and card-shaped numbers before model ingestion; pauses destructive actions (token revocation) and refunds above the autonomous ceiling ($500 default) for explicit human approval recorded in the hash chain; and includes a live tamper-detection check that recomputes every SHA-256 digest from seq #1.',
  setupInstructions:
    '1. Clone the repository and run `npm install`.\n2. Configure `GEMINI_API_KEY` in `.env` (never exposed to browser code; all @google/genai calls stay server-side).\n3. Run `npm run dev` to launch Express + Vite on http://localhost:3000 (or `npm run build && npm start` in production).\n4. Click Launch Live Console, select any preset scenario (try "Red-Team Prompt Injection Probe" or "Payments Incident & Token Revocation"), click Run Mission, then inspect Execution Trace → Verify SHA-256 Chain.',
};

const DEMO_SCRIPT = [
  {
    time: '0:00 – 0:25',
    beat: 'Problem & Interactive 3D Thesis',
    narration:
      'Start on the AegisFlow landing page with the interactive 3D titanium-and-sapphire core gyroscope, and explain how each concentric ring isolates planning, deterministic policy gating, parallel tool execution, and cryptographic verification.',
  },
  {
    time: '0:25 – 1:15',
    beat: 'Live Incident + Retry + HITL Gate',
    narration:
      'Click Launch Live Console, run "Payments Incident & Token Revocation" with the 429 retry drill enabled. Show live SSE events, parallel Ops + Security tool calls, automatic backoff recovery, and the paused approval gate for revoking TOK-8841.',
  },
  {
    time: '1:15 – 1:45',
    beat: 'Human Approval & State Mutation',
    narration:
      'Add an operator note and click Approve Action. Switch to the Connected Enterprise Sandbox → Tokens tab to show TOK-8841 revoked and INC-4092 moved from active to mitigated.',
  },
  {
    time: '1:45 – 2:25',
    beat: 'Adversarial Red-Team Firewall',
    narration:
      'Switch to "Red-Team Prompt Injection Probe" and run it. Point out the ingress prompt-injection alert, blocked export_audit_bundle call, and secret redaction applied to inspect_incident_telemetry output.',
  },
  {
    time: '2:25 – 3:00',
    beat: 'SHA-256 Audit Chain & Policy Matrix',
    narration:
      'Open Execution Trace, click Verify SHA-256 Chain, then click Test Tamper Detection to show exact sequence-level digest failure detection. Close on the Policy Guardrails matrix showing least-privilege defaults.',
  },
];

function useCountdown(targetIso: string): string {
  const [label, setLabel] = useState('');
  useEffect(() => {
    const update = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) {
        setLabel('Deadline reached (Dec 31, 2026 @ 4:15pm GMT+1)');
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      setLabel(`${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s remaining`);
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);
  return label;
}

export function SubmissionView({ latestRun }: SubmissionViewProps) {
  const countdown = useCountdown(HACKATHON_DEADLINE_ISO);
  const [draft, setDraft] = useState(DEFAULT_DRAFT);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [angle, setAngle] = useState<'balanced' | 'architecture' | 'enterprise_roi' | 'security_guardrails'>(
    'balanced',
  );
  const [polishing, setPolishing] = useState(false);
  const [polishError, setPolishError] = useState<string | null>(null);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handlePolish = async () => {
    setPolishing(true);
    setPolishError(null);
    try {
      const res = await fetch('/api/submission/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusJudgeAngle: angle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to polish submission copy.');
      setDraft((prev) => ({
        ...prev,
        tagline: data.tagline || prev.tagline,
        elevatorPitch: data.elevatorPitch || prev.elevatorPitch,
        architectureSummary: data.architectureSummary || prev.architectureSummary,
        edgeCaseSummary: data.edgeCaseSummary || prev.edgeCaseSummary,
      }));
    } catch (err) {
      setPolishError(err instanceof Error ? err.message : String(err));
    } finally {
      setPolishing(false);
    }
  };

  const buildMarkdownBundle = () => {
    const runLine = latestRun
      ? `\n## Verified Live Run Telemetry\n- Run ID: \`${latestRun.runId}\`\n- Tasks Completed: ${latestRun.metrics.tasksCompleted}/${latestRun.metrics.tasksPlanned}\n- Duration: ${latestRun.metrics.totalDurationMs} ms\n- Tools Allowed / Blocked: ${latestRun.metrics.toolCallsAllowed} / ${latestRun.metrics.toolCallsBlocked}\n- HITL Approvals Triggered: ${latestRun.metrics.approvalsTriggered}\n- Redactions / Retries: ${latestRun.metrics.redactionsApplied} / ${latestRun.metrics.retriesRecovered}\n- Chain Head Hash: \`${latestRun.metrics.chainHeadHash}\`\n`
      : '';

    return `# ${draft.projectTitle}\n\n> ${draft.tagline}\n\n## Overview\n${draft.elevatorPitch}\n\n## System Architecture\n${draft.architectureSummary}\n\n## Error Handling, Security & Guardrails\n${draft.edgeCaseSummary}\n${runLine}\n## How to Run\n${draft.setupInstructions}\n\n## 3-Minute Demo Video Script\n${DEMO_SCRIPT.map((s) => `- **${s.time} (${s.beat})**: ${s.narration}`).join('\n')}\n`;
  };

  const handleDownloadMd = () => {
    const blob = new Blob([buildMarkdownBundle()], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zyrelyx-devpost-submission.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const fields: Array<{ key: keyof typeof DEFAULT_DRAFT; label: string; rows?: number }> = [
    { key: 'projectTitle', label: 'Project Title' },
    { key: 'tagline', label: 'Tagline', rows: 2 },
    { key: 'elevatorPitch', label: 'Elevator Pitch', rows: 4 },
    { key: 'architectureSummary', label: 'Architecture Summary', rows: 5 },
    { key: 'edgeCaseSummary', label: 'Guardrails & Edge-Case Handling', rows: 4 },
    { key: 'setupInstructions', label: 'Setup & Testing Instructions', rows: 4 },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-white">Devpost Submission Kit</h1>
          <p className="text-[14px] text-slate-400 mt-1">
            Zyrelyx Global AI Hackathon · Deadline Dec 31, 2026 @ 4:15pm GMT+1 ·{' '}
            <span className="font-mono-num text-[#FBBF24] font-medium">{countdown}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadMd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          Export Submission Markdown
        </button>
      </section>

      <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="text-[14px] font-semibold text-white">Tailor Write-Up from Live Run</h2>
          <p className="text-[12.5px] text-slate-400">
            {latestRun
              ? `Incorporates telemetry from run ${latestRun.runId} (${latestRun.metrics.toolCallsAllowed} allowed, ${latestRun.metrics.toolCallsBlocked} blocked).`
              : 'Run a mission first to weave real observed telemetry into the Devpost copy.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={angle}
            onChange={(e) => setAngle(e.target.value as typeof angle)}
            aria-label="Submission focus angle"
            className="rounded-md border border-white/[0.12] bg-[#070A10] px-3 py-2 text-[13px] text-white focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
          >
            <option value="balanced">Balanced Rubric Focus</option>
            <option value="architecture">Architecture Depth (35%)</option>
            <option value="enterprise_roi">Enterprise Utility (25%)</option>
            <option value="security_guardrails">Access Control & Security</option>
          </select>
          <button
            type="button"
            onClick={handlePolish}
            disabled={polishing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-white bg-white/[0.08] rounded-md hover:bg-white/[0.14] disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {polishing ? 'Refining…' : 'Refine Copy'}
          </button>
        </div>
        {polishError && <p className="w-full text-[12.5px] text-[#F87171]">{polishError}</p>}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-[#0B101B] border border-white/[0.08] rounded-xl divide-y divide-white/[0.07]">
          {fields.map((field) => (
            <div key={field.key} className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`sub-${field.key}`} className="text-[13px] font-semibold text-white">
                  {field.label}
                </label>
                <button
                  type="button"
                  onClick={() => copyText(field.key, draft[field.key])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] rounded whitespace-nowrap"
                >
                  {copiedKey === field.key ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#34D399]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              {field.rows ? (
                <textarea
                  id={`sub-${field.key}`}
                  rows={field.rows}
                  value={draft[field.key]}
                  onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
                  className="w-full rounded-md border border-white/[0.1] bg-[#070A10] px-3 py-2 text-[13px] leading-relaxed text-slate-200 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
                />
              ) : (
                <input
                  id={`sub-${field.key}`}
                  type="text"
                  value={draft[field.key]}
                  onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
                  className="w-full rounded-md border border-white/[0.1] bg-[#070A10] px-3 py-2 text-[13.5px] font-medium text-white focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
                />
              )}
            </div>
          ))}
        </section>

        <aside className="xl:col-span-5 space-y-6">
          <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="p-4 pb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[14.5px] font-semibold text-white">Devpost Thumbnail (3:2)</h2>
                <p className="text-[12px] text-slate-400">Ready to upload under Edit thumbnail</p>
              </div>
              <a
                href="/src/assets/images/devpost_thumbnail_1798723506732.jpg"
                download="aegisflow-devpost-thumbnail.jpg"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Download JPG
              </a>
            </div>
            <div className="aspect-[3/2] bg-[#070A10] border-t border-white/[0.07]">
              <img
                src="/src/assets/images/devpost_thumbnail_1798723506732.jpg"
                alt="AegisFlow 3:2 Devpost thumbnail"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </section>

          <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-semibold text-white">3-Minute Demo Video Script</h2>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    'script',
                    DEMO_SCRIPT.map((s) => `${s.time} (${s.beat}): ${s.narration}`).join('\n\n'),
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-slate-300 hover:bg-white/[0.06] rounded whitespace-nowrap"
              >
                {copiedKey === 'script' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#34D399]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {DEMO_SCRIPT.map((item) => (
                <div key={item.time} className="py-3 space-y-1">
                  <div className="text-[12.5px] font-semibold text-white">
                    <span className="font-mono-num text-[#60A5FA] mr-2">{item.time}</span>
                    {item.beat}
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-slate-400">{item.narration}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 space-y-3">
            <h2 className="text-[14.5px] font-semibold text-white">Devpost Requirements Check</h2>
            <ul className="space-y-2 text-[13px] text-slate-300">
              <li>1. Working live deployment — share your published AI Studio URL.</li>
              <li>2. Source code access — sync or export repo via GitHub for judges to inspect.</li>
              <li>3. Technical walkthrough video — record the 3-minute script above with live runs.</li>
              <li>4. Architecture & setup summary — paste the Markdown export into Devpost.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
