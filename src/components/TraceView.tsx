import { useMemo, useState } from 'react';
import { CheckCircle2, Download, Search, ShieldCheck, XCircle } from 'lucide-react';
import { ChainVerificationResult, TraceEvent } from '../types/aegis';
import { formatMs, formatTimeShort, ROLE_LABELS, shortHash } from '../data/scenarios';

interface TraceViewProps {
  runId?: string;
  events: TraceEvent[];
  onVerifyChain: (eventsOverride?: TraceEvent[]) => Promise<ChainVerificationResult>;
  onGoToOrchestrator: () => void;
}

export function TraceView({ runId, events, onVerifyChain, onGoToOrchestrator }: TraceViewProps) {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | TraceEvent['stage']>('all');
  const [selectedEvent, setSelectedEvent] = useState<TraceEvent | null>(null);
  const [verificationResult, setVerificationResult] = useState<ChainVerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (stageFilter !== 'all' && ev.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.summary.toLowerCase().includes(q) ||
        ev.agent.toLowerCase().includes(q) ||
        (ev.toolName ?? '').toLowerCase().includes(q) ||
        (ev.decision ?? '').toLowerCase().includes(q)
      );
    });
  }, [events, search, stageFilter]);

  const handleVerify = async (tamperTest = false) => {
    setVerifying(true);
    try {
      if (tamperTest && events.length > 0) {
        const tampered = events.map((ev, idx) =>
          idx === 0 ? { ...ev, summary: `${ev.summary} [TAMPERED]` } : ev,
        );
        const result = await onVerifyChain(tampered);
        setVerificationResult(result);
      } else {
        const result = await onVerifyChain();
        setVerificationResult(result);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['seq', 'elapsed_ms', 'stage', 'agent', 'kind', 'decision', 'tool', 'title', 'hash'];
    const escape = (v: string | number | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = events.map((ev) =>
      [ev.seq, ev.elapsedMs, ev.stage, ev.agent, ev.kind, ev.decision ?? '', ev.toolName ?? '', ev.title, ev.hash]
        .map(escape)
        .join(','),
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${runId ?? 'aegisflow'}-trace.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stageButtons: Array<{ id: 'all' | TraceEvent['stage']; label: string }> = [
    { id: 'all', label: 'All Stages' },
    { id: 'plan', label: 'Plan' },
    { id: 'policy', label: 'Policy' },
    { id: 'execute', label: 'Execute' },
    { id: 'hitl', label: 'HITL' },
    { id: 'verify', label: 'Verify' },
  ];

  const activeEvent = selectedEvent ?? filtered[0] ?? null;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-white">
            Execution Trace & Audit Chain
          </h1>
          <p className="text-[14px] text-slate-400 mt-1">
            Inspect every planning step, tool argument, policy decision, retry backoff, and SHA-256 link.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleVerify(false)}
            disabled={events.length === 0 || verifying}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
          >
            <ShieldCheck className="h-4 w-4" />
            {verifying ? 'Verifying…' : 'Verify SHA-256 Chain'}
          </button>
          <button
            type="button"
            onClick={() => handleVerify(true)}
            disabled={events.length === 0 || verifying}
            className="px-3.5 py-2 text-[13px] font-medium text-slate-200 bg-white/[0.04] border border-white/[0.12] rounded-md hover:bg-white/[0.08] disabled:opacity-50 whitespace-nowrap"
          >
            Test Tamper Detection
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={events.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-slate-200 bg-white/[0.04] border border-white/[0.12] rounded-md hover:bg-white/[0.08] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
        </div>
      </section>

      {verificationResult && (
        <section
          className={`rounded-xl border p-4 flex items-start gap-3 ${
            verificationResult.valid
              ? 'bg-[#064E3B]/25 border-[#34D399]/35'
              : 'bg-[#7F1D1D]/25 border-[#F87171]/35'
          }`}
        >
          {verificationResult.valid ? (
            <CheckCircle2 className="h-5 w-5 text-[#34D399] shrink-0 mt-0.5" />
          ) : (
            <XCircle className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 text-[13px]">
            <div
              className={`font-semibold ${
                verificationResult.valid ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
              }`}
            >
              {verificationResult.valid ? 'Cryptographic integrity verified' : 'Tampering detected'}
            </div>
            <p className={verificationResult.valid ? 'text-emerald-100/80 mt-0.5' : 'text-red-100/80 mt-0.5'}>
              {verificationResult.reason} Head hash:{' '}
              <span className="font-mono-num">{shortHash(verificationResult.headHash)}</span>
            </p>
          </div>
        </section>
      )}

      {events.length === 0 ? (
        <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
          <h2 className="text-[16px] font-semibold text-white">No execution trace recorded yet</h2>
          <p className="text-[13.5px] text-slate-400 max-w-md mx-auto">
            Launch any operational scenario in the Orchestrator to stream live agent thoughts, tool invocations,
            policy evaluations, and hash-chained audit events.
          </p>
          <button
            type="button"
            onClick={onGoToOrchestrator}
            className="mt-2 px-4 py-2 text-[13px] font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8]"
          >
            Open Orchestrator
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-8 bg-[#0B101B] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-1 overflow-x-auto">
                {stageButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setStageFilter(btn.id)}
                    className={`px-2.5 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      stageFilter === btn.id
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[200px] flex-1 max-w-[280px]">
                <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter events or tools..."
                  className="w-full rounded-md border border-white/[0.1] bg-[#070A10] pl-8 pr-3 py-1.5 text-[12.5px] text-white placeholder:text-slate-500 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[11.5px] font-medium text-slate-400">
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Agent</th>
                    <th className="py-2.5 px-3">Event</th>
                    <th className="py-2.5 px-3">Decision</th>
                    <th className="py-2.5 px-4 text-right">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filtered.map((ev) => {
                    const isSelected = activeEvent?.id === ev.id;
                    return (
                      <tr
                        key={ev.id}
                        onClick={() => setSelectedEvent(ev)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#2563EB]/14' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono-num text-slate-500 whitespace-nowrap">
                          {ev.seq}
                        </td>
                        <td className="py-2.5 px-3 font-mono-num text-slate-400 whitespace-nowrap">
                          +{formatMs(ev.elapsedMs)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                          {ROLE_LABELS[ev.agent] ?? ev.agent}
                        </td>
                        <td className="py-2.5 px-3 text-white min-w-[200px]">
                          <div className="font-medium truncate max-w-[300px]">{ev.title}</div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                          {ev.decision === 'block' ? (
                            <span className="text-[#F87171]">block</span>
                          ) : ev.decision === 'require_approval' || ev.decision === 'revise' ? (
                            <span className="text-[#FBBF24]">{ev.decision}</span>
                          ) : ev.decision === 'retry' ? (
                            <span className="text-[#60A5FA]">retry</span>
                          ) : ev.decision === 'redact' ? (
                            <span className="text-[#FBBF24]">redact</span>
                          ) : ev.decision === 'allow' || ev.decision === 'pass' ? (
                            <span className="text-[#34D399]">{ev.decision}</span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-slate-500 whitespace-nowrap">
                          {ev.hash.slice(0, 8)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="xl:col-span-4 bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 space-y-4 sticky top-20">
            {activeEvent ? (
              <>
                <div className="space-y-1">
                  <div className="text-[12px] font-mono-num text-slate-400">
                    Event #{activeEvent.seq} · {formatTimeShort(activeEvent.timestamp)} · {activeEvent.stage}
                  </div>
                  <h2 className="text-[15px] font-semibold text-white">{activeEvent.title}</h2>
                  <p className="text-[13px] leading-relaxed text-slate-300">{activeEvent.summary}</p>
                </div>

                <dl className="space-y-2 border-t border-white/[0.07] pt-3 text-[12px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Agent</dt>
                    <dd className="text-white font-medium">
                      {ROLE_LABELS[activeEvent.agent] ?? activeEvent.agent}
                    </dd>
                  </div>
                  {activeEvent.toolName && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">Tool</dt>
                      <dd className="font-mono-num text-slate-200">{activeEvent.toolName}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Previous Hash</dt>
                    <dd className="font-mono-num text-slate-300">{shortHash(activeEvent.prevHash)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Event Hash</dt>
                    <dd className="font-mono-num text-white">{shortHash(activeEvent.hash)}</dd>
                  </div>
                </dl>

                {activeEvent.payload !== undefined && (
                  <div className="space-y-1.5 border-t border-white/[0.07] pt-3">
                    <div className="text-[12px] font-medium text-slate-300">Structured Payload</div>
                    <pre className="bg-[#070A10] border border-white/[0.08] rounded-md p-3 text-[11.5px] font-mono-num text-slate-300 overflow-auto max-h-[340px]">
                      {JSON.stringify(activeEvent.payload, null, 2)}
                    </pre>
                  </div>
                )}
              </>
            ) : (
              <p className="text-[13px] text-slate-400">Select an event row to inspect details.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
