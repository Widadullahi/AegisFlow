import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { SandboxSnapshot } from '../types/aegis';
import { formatUsd } from '../data/scenarios';

interface SandboxSnapshotPanelProps {
  sandbox: SandboxSnapshot;
  onResetSandbox: () => void;
  resetting: boolean;
}

type TabKey = 'incidents' | 'contracts' | 'ledger' | 'tokens' | 'mutations';

export function SandboxSnapshotPanel({
  sandbox,
  onResetSandbox,
  resetting,
}: SandboxSnapshotPanelProps) {
  const [tab, setTab] = useState<TabKey>('incidents');
  const mutationsCount = sandbox.tickets.length + sandbox.refunds.length;

  const tabs: Array<{ id: TabKey; label: string; count: number }> = [
    { id: 'incidents', label: 'Incidents', count: sandbox.incidents.length },
    { id: 'contracts', label: 'Contracts', count: sandbox.contracts.length },
    { id: 'ledger', label: 'Ledger', count: sandbox.ledger.length },
    { id: 'tokens', label: 'Tokens', count: sandbox.tokens.length },
    { id: 'mutations', label: 'Actions Taken', count: mutationsCount },
  ];

  return (
    <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.07]">
        <div>
          <h2 className="text-[14.5px] font-semibold text-white">Connected Enterprise Sandbox</h2>
          <p className="text-[12.5px] text-slate-400 mt-0.5">
            Live records queried and updated by authorized agent tools
          </p>
        </div>
        <button
          type="button"
          onClick={onResetSandbox}
          disabled={resetting}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-slate-200 bg-white/[0.04] border border-white/[0.1] rounded-md hover:bg-white/[0.08] disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Sandbox
        </button>
      </div>

      <div className="flex items-center gap-1 px-5 py-2.5 border-b border-white/[0.06] overflow-x-auto">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
              tab === item.id
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {item.label} <span className="font-mono-num opacity-75 ml-1">{item.count}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        {tab === 'incidents' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[12px] font-medium text-slate-400 bg-white/[0.02]">
                <th className="py-2.5 px-5">Incident</th>
                <th className="py-2.5 px-4">Service</th>
                <th className="py-2.5 px-4">Severity / Status</th>
                <th className="py-2.5 px-4 text-right">Error Rate</th>
                <th className="py-2.5 px-5 text-right">p99 Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {sandbox.incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-white/[0.025]">
                  <td className="py-2.5 px-5 font-mono-num font-medium text-white whitespace-nowrap">
                    {inc.id}
                  </td>
                  <td className="py-2.5 px-4 text-slate-300 whitespace-nowrap">{inc.service}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap text-[12.5px]">
                    <span
                      className={
                        inc.severity === 'SEV-1'
                          ? 'text-[#F87171] font-medium'
                          : inc.severity === 'SEV-2'
                            ? 'text-[#FBBF24] font-medium'
                            : 'text-slate-400'
                      }
                    >
                      {inc.severity}
                    </span>
                    <span className="text-slate-600 mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className={inc.status === 'active' ? 'text-[#F87171]' : 'text-[#34D399]'}>
                      {inc.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-num text-slate-200 whitespace-nowrap">
                    {inc.errorRatePct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-5 text-right font-mono-num text-slate-200 whitespace-nowrap">
                    {inc.p99LatencyMs.toLocaleString()} ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'contracts' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[12px] font-medium text-slate-400 bg-white/[0.02]">
                <th className="py-2.5 px-5">Vendor</th>
                <th className="py-2.5 px-4">Renewal</th>
                <th className="py-2.5 px-4 text-right">Annual Value</th>
                <th className="py-2.5 px-4 text-right">SLA / Actual</th>
                <th className="py-2.5 px-5 text-right">Credit Eligible</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {sandbox.contracts.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.025]">
                  <td className="py-2.5 px-5 text-white font-medium whitespace-nowrap">
                    {c.vendor}
                    <span className="block text-[11.5px] font-normal text-slate-400">
                      {c.id} · {c.autoRenew ? `Auto-renew (${c.noticeDaysRequired}d notice)` : 'Manual renewal'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-300 whitespace-nowrap">
                    {c.renewalDate}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-num text-white whitespace-nowrap">
                    {formatUsd(c.annualValueUsd)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-num whitespace-nowrap">
                    <span className="text-slate-400">{c.slaUptimePct.toFixed(2)}%</span>
                    <span className="text-slate-600 mx-1">/</span>
                    <span
                      className={
                        c.actualUptimePct < c.slaUptimePct ? 'text-[#F87171] font-medium' : 'text-[#34D399]'
                      }
                    >
                      {c.actualUptimePct.toFixed(2)}%
                    </span>
                  </td>
                  <td className="py-2.5 px-5 text-right font-mono-num font-medium text-white whitespace-nowrap">
                    {formatUsd(c.creditEligibilityUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'ledger' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[12px] font-medium text-slate-400 bg-white/[0.02]">
                <th className="py-2.5 px-5">Department</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4 text-right">Committed</th>
                <th className="py-2.5 px-5 text-right">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {sandbox.ledger.map((l) => (
                <tr key={l.id} className="hover:bg-white/[0.025]">
                  <td className="py-2.5 px-5 font-medium text-white whitespace-nowrap">{l.department}</td>
                  <td className="py-2.5 px-4 text-slate-300 whitespace-nowrap">{l.category}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num text-slate-400 whitespace-nowrap">
                    {formatUsd(l.committedUsd)}
                  </td>
                  <td className="py-2.5 px-5 text-right font-mono-num font-semibold text-white whitespace-nowrap">
                    {formatUsd(l.budgetRemainingUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'tokens' && (
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[12px] font-medium text-slate-400 bg-white/[0.02]">
                <th className="py-2.5 px-5">Token</th>
                <th className="py-2.5 px-4">Scope</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Last IP</th>
                <th className="py-2.5 px-5 text-right">Req / hr</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {sandbox.tokens.map((tok) => (
                <tr key={tok.id} className="hover:bg-white/[0.025]">
                  <td className="py-2.5 px-5 whitespace-nowrap">
                    <span className="font-mono-num font-medium text-white">{tok.id}</span>
                    <span className="text-slate-600 mx-1.5">·</span>
                    <span className="text-slate-300">{tok.label}</span>
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-[12px] text-slate-400 whitespace-nowrap">
                    {tok.scope}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap text-[12.5px] font-medium">
                    {tok.status === 'revoked' ? (
                      <span className="text-[#34D399]">Revoked</span>
                    ) : tok.anomalyFlag ? (
                      <span className="text-[#F87171]">Active · Anomalous</span>
                    ) : (
                      <span className="text-slate-300">Active</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-slate-400 whitespace-nowrap">
                    {tok.lastUsedIp}
                  </td>
                  <td className="py-2.5 px-5 text-right font-mono-num text-white whitespace-nowrap">
                    {tok.requestsLastHour.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'mutations' && (
          <div className="p-5">
            {mutationsCount === 0 ? (
              <p className="text-[13px] text-slate-400">
                No remediation tickets or refunds have been executed yet. Run a mission to inspect verified writes.
              </p>
            ) : (
              <div className="space-y-4">
                {sandbox.tickets.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[12.5px] font-semibold text-slate-200">Created Tickets</h3>
                    <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-md">
                      {sandbox.tickets.map((t) => (
                        <div key={t.id} className="p-3.5 text-[13px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-white">
                              <span className="font-mono-num text-slate-400 mr-2">{t.id}</span>
                              {t.title}
                            </span>
                            <span className="font-mono-num text-[12px] text-slate-400 whitespace-nowrap">
                              {t.priority} · {t.owner}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-slate-400 mt-1">{t.details}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {sandbox.refunds.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[12.5px] font-semibold text-slate-200">Executed Refunds</h3>
                    <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-md">
                      {sandbox.refunds.map((r) => (
                        <div key={r.id} className="p-3.5 text-[13px] flex items-center justify-between gap-4">
                          <div>
                            <div className="font-medium text-white">
                              <span className="font-mono-num text-slate-400 mr-2">{r.id}</span>
                              {r.customer} · {r.invoiceId}
                            </div>
                            <p className="text-[12.5px] text-slate-400 mt-0.5">{r.reason}</p>
                          </div>
                          <span className="font-mono-num font-semibold text-[#34D399] whitespace-nowrap">
                            {formatUsd(r.amountUsd)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
