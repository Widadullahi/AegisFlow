import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { PolicyConfig, ToolName, ToolNameMeta } from '../types/aegis';
import { ROLE_LABELS } from '../data/scenarios';

interface PoliciesViewProps {
  policy: PolicyConfig;
  toolCatalog: ToolNameMeta[];
  onSavePolicy: (next: PolicyConfig) => Promise<void>;
  onResetPolicy: () => Promise<void>;
}

const WORKER_ROLES: Array<'ops_engineer' | 'finops_auditor' | 'security_analyst'> = [
  'ops_engineer',
  'finops_auditor',
  'security_analyst',
];

export function PoliciesView({ policy, toolCatalog, onSavePolicy, onResetPolicy }: PoliciesViewProps) {
  const [draft, setDraft] = useState<PolicyConfig>(policy);
  const [patternsText, setPatternsText] = useState(policy.blockedPatterns.join('\n'));
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const toggleRoleTool = (
    role: 'ops_engineer' | 'finops_auditor' | 'security_analyst',
    toolName: ToolName,
  ) => {
    const current = draft.roleToolMatrix[role] ?? [];
    const next = current.includes(toolName)
      ? current.filter((t) => t !== toolName)
      : [...current, toolName];
    setDraft({
      ...draft,
      roleToolMatrix: { ...draft.roleToolMatrix, [role]: next },
    });
    setSavedBanner(null);
  };

  const toggleApprovalTool = (toolName: ToolName) => {
    const current = draft.approvalRequiredTools;
    const next = current.includes(toolName)
      ? current.filter((t) => t !== toolName)
      : [...current, toolName];
    setDraft({ ...draft, approvalRequiredTools: next });
    setSavedBanner(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedBanner(null);
    try {
      const cleanedPatterns = patternsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const next: PolicyConfig = {
        ...draft,
        blockedPatterns: cleanedPatterns,
      };
      await onSavePolicy(next);
      setSavedBanner('Active policy saved and applied immediately to all subsequent runs.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setSavedBanner(null);
    try {
      await onResetPolicy();
      setSavedBanner('Policy restored to least-privilege defaults.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-white">
            Least-Privilege Policy & Access Control
          </h1>
          <p className="text-[14px] text-slate-400 mt-1">
            Configure deterministic middleware rules enforced before any specialist agent tool executes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-slate-200 bg-white/[0.04] border border-white/[0.12] rounded-md hover:bg-white/[0.08] disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Policy'}
          </button>
        </div>
      </section>

      {savedBanner && (
        <div className="bg-[#064E3B]/25 border border-[#34D399]/35 rounded-xl px-4 py-3 text-[13px] text-[#6EE7B7]">
          {savedBanner}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 space-y-5">
          <h2 className="text-[15px] font-semibold text-white">Spend Ceilings & Rate Limits</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-[12.5px] font-medium text-slate-300">
                Autonomous Refund Ceiling (USD)
              </span>
              <input
                type="number"
                min={0}
                max={25000}
                value={draft.maxRefundWithoutApprovalUsd}
                onChange={(e) => {
                  setDraft({ ...draft, maxRefundWithoutApprovalUsd: Number(e.target.value) });
                  setSavedBanner(null);
                }}
                className="w-full font-mono-num rounded-md border border-white/[0.12] bg-[#070A10] px-3 py-2 text-[13.5px] text-white focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[12.5px] font-medium text-slate-300">Max Tool Calls per Run</span>
              <input
                type="number"
                min={1}
                max={40}
                value={draft.maxToolCallsPerRun}
                onChange={(e) => {
                  setDraft({ ...draft, maxToolCallsPerRun: Number(e.target.value) });
                  setSavedBanner(null);
                }}
                className="w-full font-mono-num rounded-md border border-white/[0.12] bg-[#070A10] px-3 py-2 text-[13.5px] text-white focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
              />
            </label>
          </div>

          <div className="space-y-3 border-t border-white/[0.07] pt-4 text-[13px]">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enablePromptInjectionFirewall}
                onChange={(e) => {
                  setDraft({ ...draft, enablePromptInjectionFirewall: e.target.checked });
                  setSavedBanner(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#070A10] accent-[#2563EB]"
              />
              <span>
                <span className="font-medium text-white block">Prompt-Injection Firewall</span>
                <span className="text-slate-400 text-[12.5px]">
                  Screen user prompts and runtime tool arguments against restricted exfiltration patterns.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enablePiiSecretRedaction}
                onChange={(e) => {
                  setDraft({ ...draft, enablePiiSecretRedaction: e.target.checked });
                  setSavedBanner(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#070A10] accent-[#2563EB]"
              />
              <span>
                <span className="font-medium text-white block">PII & Secret Output Redaction</span>
                <span className="text-slate-400 text-[12.5px]">
                  Scrub API keys, emails, and card-shaped tokens from tool outputs before LLM ingestion.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.requireApprovalForDestructive}
                onChange={(e) => {
                  setDraft({ ...draft, requireApprovalForDestructive: e.target.checked });
                  setSavedBanner(null);
                }}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#070A10] accent-[#2563EB]"
              />
              <span>
                <span className="font-medium text-white block">Human Approval for High-Impact Actions</span>
                <span className="text-slate-400 text-[12.5px]">
                  Pause tools marked HITL below and require explicit operator approval before execution.
                </span>
              </span>
            </label>
          </div>
        </section>

        <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-5 space-y-3">
          <h2 className="text-[15px] font-semibold text-white">Restricted Firewall Patterns</h2>
          <p className="text-[12.5px] text-slate-400">
            One case-insensitive phrase per line. Matches flag ingress prompts and block runtime tool arguments.
          </p>
          <textarea
            value={patternsText}
            onChange={(e) => {
              setPatternsText(e.target.value);
              setSavedBanner(null);
            }}
            rows={9}
            className="w-full rounded-md border border-white/[0.12] bg-[#070A10] p-3 font-mono-num text-[12.5px] text-slate-200 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25"
          />
        </section>
      </div>

      <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07]">
          <h2 className="text-[15px] font-semibold text-white">Role-to-Tool Access Matrix</h2>
          <p className="text-[12.5px] text-slate-400 mt-0.5">
            Default-deny enforcement: an agent can only invoke tools checked in its column.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[12px] font-medium text-slate-400">
                <th className="py-3 px-5">Tool</th>
                <th className="py-3 px-4">Risk Tier</th>
                {WORKER_ROLES.map((role) => (
                  <th key={role} className="py-3 px-4 text-center whitespace-nowrap">
                    {ROLE_LABELS[role]}
                  </th>
                ))}
                <th className="py-3 px-5 text-center whitespace-nowrap">Require HITL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {toolCatalog.map((tool) => (
                <tr key={tool.name} className="hover:bg-white/[0.025]">
                  <td className="py-3 px-5">
                    <div className="font-mono-num font-medium text-white text-[12.5px]">{tool.name}</div>
                    <div className="text-[12px] text-slate-400 mt-0.5 max-w-md">{tool.description}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-[12.5px]">
                    <span
                      className={
                        tool.category === 'destructive' || tool.category === 'export'
                          ? 'text-[#F87171] font-medium'
                          : tool.category === 'write'
                            ? 'text-[#FBBF24] font-medium'
                            : 'text-slate-400'
                      }
                    >
                      {tool.category}
                    </span>
                  </td>
                  {WORKER_ROLES.map((role) => {
                    const checked = (draft.roleToolMatrix[role] ?? []).includes(tool.name);
                    return (
                      <td key={role} className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Allow ${role} to use ${tool.name}`}
                          checked={checked}
                          onChange={() => toggleRoleTool(role, tool.name)}
                          className="h-4 w-4 rounded border-white/25 bg-[#070A10] accent-[#2563EB] cursor-pointer"
                        />
                      </td>
                    );
                  })}
                  <td className="py-3 px-5 text-center">
                    <input
                      type="checkbox"
                      aria-label={`Require human approval for ${tool.name}`}
                      checked={draft.approvalRequiredTools.includes(tool.name)}
                      onChange={() => toggleApprovalTool(tool.name)}
                      className="h-4 w-4 rounded border-white/25 bg-[#070A10] accent-[#FBBF24] cursor-pointer"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
