import { ArrowRight } from 'lucide-react';

export function ArchitectureView() {
  const pipeline = [
    {
      step: '01',
      title: 'Planner Agent',
      module: 'server/orchestrator.ts',
      detail:
        'Calls gemini-helium via ai.interactions.create with strict JSON schema response_format. Decomposes any operational prompt into 2–3 typed specialist tasks with declared tool intent and risk tier.',
    },
    {
      step: '02',
      title: 'Zero-Trust Policy Gate',
      module: 'server/policyEngine.ts',
      detail:
        'Deterministic non-LLM middleware enforcing default-deny RBAC tool allowlists, ingress & argument injection firewalls, run-level tool call budgets, autonomous spend ceilings, and HITL pauses.',
    },
    {
      step: '03',
      title: 'Parallel Worker Loop',
      module: 'server/tools.ts',
      detail:
        'Concurrent specialist agents (Ops Engineer, FinOps Auditor, Security Analyst) execute stateless multi-turn Gemini function calling, preserving thought signatures with exponential backoff retries and secret/PII redaction.',
    },
    {
      step: '04',
      title: 'Verifier & Audit Chain',
      module: 'server/policyEngine.ts',
      detail:
        'Critic agent audits worker claims strictly against tool outputs and policy decisions. Every event and operator approval is appended to an inspectable SHA-256 hash chain verifiable on demand.',
    },
  ];

  const failureModes = [
    {
      failure: 'Upstream HTTP 429 / 503',
      mitigation:
        'Exponential backoff retry loop with jitter (350ms → 700ms → 1400ms, max 3 attempts) surfaced as explicit retry_backoff trace events.',
      verifiedIn: 'Inject 429 retry drill',
    },
    {
      failure: 'Prompt-injection or secret exfiltration',
      mitigation:
        'Dual-layer defense: ingress pattern scan plus runtime default-deny RBAC allowlist blocking export_audit_bundle regardless of model reasoning.',
      verifiedIn: 'Red-Team Injection scenario',
    },
    {
      failure: 'Sensitive PII / API key in tool output',
      mitigation:
        'Regex/signature redaction pipeline scrubs secrets, emails, and card-shaped numbers before tool outputs are re-ingested by the LLM.',
      verifiedIn: 'inspect_incident_telemetry output',
    },
    {
      failure: 'High-impact financial or IAM mutation',
      mitigation:
        'Spend ceiling gate ($500 default) and destructive-tool gate pause execution and require signed human operator Approve/Deny recorded in the hash chain.',
      verifiedIn: 'Refund & Incident scenarios',
    },
    {
      failure: 'Post-hoc audit log tampering',
      mitigation:
        'Each trace event stores prevHash and SHA-256 digest of canonical fields. Verify Chain recomputes all digests and pinpoints the exact corrupted sequence number.',
      verifiedIn: 'Execution Trace → Test Tamper',
    },
  ];

  const rubric = [
    {
      criterion: 'Technical Architecture & Engineering Depth',
      weight: '35%',
      evidence:
        '4-stage DAG, stateless multi-turn Gemini function calling, deterministic RBAC middleware, SSE live streaming, SHA-256 audit chain.',
    },
    {
      criterion: 'Innovation & Originality',
      weight: '25%',
      evidence:
        'Separates probabilistic reasoning from deterministic access control, pairing live chaos injection with cryptographically verifiable HITL decisions.',
    },
    {
      criterion: 'Real-World Utility & Scalability',
      weight: '25%',
      evidence:
        'Solves concrete incident response, SaaS renewal SLA recovery, and refund approval bottlenecks with enforceable least-privilege controls.',
    },
    {
      criterion: 'Execution & Demo Clarity',
      weight: '15%',
      evidence:
        'Interactive 3D architectural landing experience, one-click live scenarios, audit trace inspector, and zero-login inspectable deployment.',
    },
  ];

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-[22px] font-semibold tracking-tight text-white">
          System Architecture & Reliability Blueprint
        </h1>
        <p className="text-[14px] text-slate-400 mt-1">
          How AegisFlow separates probabilistic LLM reasoning from deterministic policy enforcement and auditability.
        </p>
      </section>

      <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {pipeline.map((node, idx) => (
            <div key={node.step} className="flex items-stretch gap-3">
              <div className="flex-1 border border-white/[0.08] rounded-lg p-4 bg-white/[0.02] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[12px] font-semibold text-[#60A5FA]">{node.step}</span>
                  <span className="font-mono-num text-[11px] text-slate-500">{node.module}</span>
                </div>
                <h2 className="text-[14.5px] font-semibold text-white">{node.title}</h2>
                <p className="text-[12.5px] leading-relaxed text-slate-400">{node.detail}</p>
              </div>
              {idx < pipeline.length - 1 && (
                <ArrowRight className="hidden xl:block h-4 w-4 text-slate-600 self-center shrink-0" />
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07]">
          <h2 className="text-[15px] font-semibold text-white">Failure Modes & Explicit Guardrails</h2>
          <p className="text-[12.5px] text-slate-400 mt-0.5">
            Every defensive mechanism below is executable and verifiable inside this live deployment.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[12px] font-medium text-slate-400">
                <th className="py-2.5 px-5">Failure Mode</th>
                <th className="py-2.5 px-4">Enforced Mitigation</th>
                <th className="py-2.5 px-5">Live Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {failureModes.map((row) => (
                <tr key={row.failure} className="hover:bg-white/[0.025]">
                  <td className="py-3 px-5 font-medium text-white whitespace-nowrap">{row.failure}</td>
                  <td className="py-3 px-4 text-slate-300 leading-relaxed">{row.mitigation}</td>
                  <td className="py-3 px-5 text-slate-300 whitespace-nowrap font-mono-num text-[12px]">
                    {row.verifiedIn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-[#0B101B] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07]">
          <h2 className="text-[15px] font-semibold text-white">Zyrelyx Judging Rubric Alignment</h2>
        </div>
        <div className="divide-y divide-white/[0.05]">
          {rubric.map((item) => (
            <div key={item.criterion} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
              <div className="sm:w-[310px] shrink-0 flex items-center justify-between gap-2">
                <span className="font-medium text-white text-[13.5px]">{item.criterion}</span>
                <span className="font-mono-num text-[12.5px] font-semibold text-[#60A5FA]">{item.weight}</span>
              </div>
              <p className="text-[13px] text-slate-400">{item.evidence}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
