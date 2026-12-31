import { motion } from 'framer-motion';
import { ArrowRight, Play, ShieldCheck } from 'lucide-react';
import { SCENARIO_PRESETS } from '../data/scenarios';
import { BrandLogo } from './BrandLogo';
import { AegisCore3D } from './AegisCore3D';

interface LandingPageProps {
  onLaunchConsole: (scenarioId?: string, autoStart?: boolean) => void;
  onOpenSection: (section: 'trace' | 'policies' | 'architecture' | 'submission') => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function LandingPage({ onLaunchConsole, onOpenSection }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#070A10] text-[#F1F5F9] overflow-x-clip">
      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#070A10]/90 backdrop-blur-md">
        <div className="max-w-[1360px] h-full mx-auto px-6 lg:px-10 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-[18px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded"
          >
            <BrandLogo size={30} />
            <span>AegisFlow</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-slate-300">
            <a
              href="#architecture"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#capabilities"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Guardrails
            </a>
            <a
              href="#scenarios"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Scenarios
            </a>
            <button
              type="button"
              onClick={() => onOpenSection('submission')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Submission Kit
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onLaunchConsole()}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070A10] focus-visible:ring-[#3B82F6]"
          >
            Launch Console
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <main id="top">
        {/* Cinematic Split Hero + Live Interactive 3D Aegis Core */}
        <section className="relative bg-obsidian-grid hero-cobalt-wash border-b border-white/[0.07]">
          <div className="max-w-[1360px] mx-auto px-6 lg:px-10 pt-10 pb-12 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch min-h-[calc(100vh-4rem)] max-h-[920px]">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-7 py-4">
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: EASE_OUT }}
                className="text-[13px] font-medium text-slate-400 tracking-wide"
              >
                Zyrelyx Global AI Hackathon · Autonomous Systems
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.06, ease: EASE_OUT }}
                className="text-[clamp(2.5rem,4.6vw,4.25rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-white [text-wrap:balance] max-w-xl"
              >
                Autonomous agents that never outrun your rules.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.14, ease: EASE_OUT }}
                className="text-[16px] lg:text-[17px] leading-relaxed text-slate-300 max-w-lg"
              >
                AegisFlow separates probabilistic multi-agent planning from deterministic least-privilege access
                control, spend ceilings, human approval gates, and tamper-evident SHA-256 execution traces.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.22, ease: EASE_OUT }}
                className="flex flex-wrap items-center gap-5 pt-2"
              >
                <button
                  type="button"
                  onClick={() => onLaunchConsole('payments-incident', false)}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-[14px] font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-all hover:translate-y-[-1px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070A10] focus-visible:ring-[#3B82F6]"
                >
                  <Play className="h-4 w-4" />
                  Launch Live Console
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchConsole('red-team-injection', false)}
                  className="inline-flex items-center gap-2 text-[14px] font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  <ShieldCheck className="h-4 w-4 text-[#60A5FA]" />
                  Run Red-Team Probe
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.7, delay: 0.34 }}
                className="grid grid-cols-3 gap-6 pt-8 mt-2 border-t border-white/[0.08] max-w-lg"
              >
                <div>
                  <div className="font-mono-num text-[20px] font-semibold text-white">4 Stages</div>
                  <div className="text-[12px] text-slate-400 mt-0.5">Plan · Gate · Work · Verify</div>
                </div>
                <div>
                  <div className="font-mono-num text-[20px] font-semibold text-white">Default Deny</div>
                  <div className="text-[12px] text-slate-400 mt-0.5">Role-scoped tool access</div>
                </div>
                <div>
                  <div className="font-mono-num text-[20px] font-semibold text-white">SHA-256</div>
                  <div className="text-[12px] text-slate-400 mt-0.5">Signed event audit chain</div>
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.1, ease: EASE_OUT }}
              className="lg:col-span-6 relative flex items-stretch"
            >
              <AegisCore3D />
            </motion.div>
          </div>
        </section>

        {/* Mechanism Sequence — Four-Stage Execution Architecture */}
        <section id="architecture" className="max-w-[1360px] mx-auto px-6 lg:px-10 py-20 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="max-w-2xl space-y-3 mb-12"
          >
            <h2 className="text-[clamp(1.75rem,3vw,2.6rem)] font-semibold tracking-[-0.025em] text-white [text-wrap:balance]">
              Built like an operating system, not a prompt wrapper.
            </h2>
            <p className="text-[15.5px] leading-relaxed text-slate-400">
              Every mission executes across four decoupled layers so reasoning models can operate at speed while
              policy enforcement remains strictly deterministic.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                idx: '01.',
                title: 'Planner Agent',
                copy: 'Decomposes any operational prompt into a structured task DAG declaring specialist roles, intended tools, and risk tiers.',
              },
              {
                idx: '02.',
                title: 'Policy Firewall',
                copy: 'Non-LLM middleware inspects every call against RBAC allowlists, injection patterns, run budgets, and refund ceilings.',
              },
              {
                idx: '03.',
                title: 'Parallel Workers',
                copy: 'Concurrent Ops, FinOps, and Security specialists run live Gemini function calling with exponential backoff and PII redaction.',
              },
              {
                idx: '04.',
                title: 'Verifier & Chain',
                copy: 'Audits every claim strictly against tool outputs, pauses destructive actions for human sign-off, and links every event by SHA-256.',
              },
            ].map((item, i) => (
              <motion.div
                key={item.idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: i * 0.08, ease: EASE_OUT }}
                className="group p-6 rounded-xl border border-white/[0.08] bg-[#0B101B] hover:border-[#3B82F6]/45 transition-colors"
              >
                <div className="font-mono-num text-[13px] font-medium text-[#60A5FA]">{item.idx}</div>
                <h3 className="text-[17px] font-semibold text-white mt-3">{item.title}</h3>
                <p className="text-[13.5px] leading-relaxed text-slate-400 mt-2.5">{item.copy}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Asymmetric Capabilities Bento Grid with Generated Industrial Photography */}
        <section id="capabilities" className="max-w-[1360px] mx-auto px-6 lg:px-10 pb-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Hero Bento Photo Card 1 */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
              className="lg:col-span-7 relative min-h-[340px] rounded-xl border border-white/[0.09] overflow-hidden group bg-[#0B101B]"
            >
              <img
                src="/src/assets/images/bento_policy_vault_1798719946233.jpg"
                alt="Precision anodized aluminum interlock plates representing deterministic policy gating"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover absolute inset-0 transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070A10]/95 via-[#070A10]/55 to-[#070A10]/15" />
              <div className="relative z-10 h-full p-7 lg:p-9 flex flex-col justify-end max-w-xl">
                <div className="font-mono-num text-[12px] text-[#93C5FD]">01. Deterministic Access Control</div>
                <h3 className="text-[24px] font-semibold tracking-tight text-white mt-2">
                  Hard tool boundaries that prompt injections cannot cross.
                </h3>
                <p className="text-[14px] leading-relaxed text-slate-300 mt-2">
                  Even when a hostile instruction tells an agent to exfiltrate credentials via{' '}
                  <span className="font-mono-num text-white">export_audit_bundle</span>, default-deny RBAC blocks
                  execution before the handler is ever invoked.
                </p>
              </div>
            </motion.div>

            {/* Typography Bento Card 2 */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT }}
              className="lg:col-span-5 min-h-[340px] rounded-xl border border-white/[0.09] bg-[#0B101B] p-7 lg:p-9 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="font-mono-num text-[12px] text-[#93C5FD]">02. Live Fault Tolerance</div>
                <h3 className="text-[22px] font-semibold tracking-tight text-white">
                  Built-in retry backoff and secret redaction.
                </h3>
                <p className="text-[14px] leading-relaxed text-slate-400">
                  Simulate upstream HTTP 429 rate limits mid-run and watch exponential backoff recover cleanly,
                  while secret keys and emails are scrubbed before LLM ingestion.
                </p>
              </div>
              <div className="border-t border-white/[0.08] pt-5 grid grid-cols-2 gap-4 font-mono-num">
                <div>
                  <div className="text-[22px] font-semibold text-white">350 ms</div>
                  <div className="text-[12px] text-slate-400 font-sans mt-0.5">Base jittered backoff</div>
                </div>
                <div>
                  <div className="text-[22px] font-semibold text-white">3× Max</div>
                  <div className="text-[12px] text-slate-400 font-sans mt-0.5">Bounded retry ceiling</div>
                </div>
              </div>
            </motion.div>

            {/* Typography Bento Card 3 */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
              className="lg:col-span-5 min-h-[340px] rounded-xl border border-white/[0.09] bg-[#0B101B] p-7 lg:p-9 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="font-mono-num text-[12px] text-[#93C5FD]">03. Spend & IAM Approval Gates</div>
                <h3 className="text-[22px] font-semibold tracking-tight text-white">
                  Pause high-impact mutations for explicit sign-off.
                </h3>
                <p className="text-[14px] leading-relaxed text-slate-400">
                  Refunds exceeding your autonomous reserve cap or token revocation commands halt in-flight and
                  surface inline Approve or Deny controls tied to an operator justification note.
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-white/[0.08] pt-5">
                <span className="font-mono-num text-[22px] font-semibold text-white">$500 Cap</span>
                <button
                  type="button"
                  onClick={() => onOpenSection('policies')}
                  className="text-[13px] font-medium text-[#60A5FA] hover:text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Edit Policies
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>

            {/* Hero Bento Photo Card 4 */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT }}
              className="lg:col-span-7 relative min-h-[340px] rounded-xl border border-white/[0.09] overflow-hidden group bg-[#0B101B]"
            >
              <img
                src="/src/assets/images/bento_trace_prism_1798719946741.jpg"
                alt="Optical sapphire prisms chained together representing cryptographic SHA-256 verification"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover absolute inset-0 transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070A10]/95 via-[#070A10]/50 to-[#070A10]/15" />
              <div className="relative z-10 h-full p-7 lg:p-9 flex flex-col justify-end max-w-xl">
                <div className="font-mono-num text-[12px] text-[#93C5FD]">04. Tamper-Evident Audit Chain</div>
                <h3 className="text-[24px] font-semibold tracking-tight text-white mt-2">
                  Every decision linked cryptographically end-to-end.
                </h3>
                <p className="text-[14px] leading-relaxed text-slate-300 mt-2">
                  Verify the full SHA-256 chain from sequence #1 or trigger live tamper testing to watch digest
                  mismatch pinpoint modified audit payloads immediately.
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Live Scenarios Launchpad */}
        <section
          id="scenarios"
          className="border-t border-white/[0.08] bg-[#0A0E17] py-20 lg:py-24"
        >
          <div className="max-w-[1360px] mx-auto px-6 lg:px-10 space-y-10">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              className="flex flex-wrap items-end justify-between gap-6"
            >
              <div className="max-w-xl space-y-2">
                <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-[-0.025em] text-white">
                  Inspect live workflows in one click.
                </h2>
                <p className="text-[15px] text-slate-400">
                  No login required. Select any operational scenario to launch directly inside the console.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onLaunchConsole()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold text-white bg-[#2563EB] rounded-md hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                Open Full Workbench
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {SCENARIO_PRESETS.map((preset, i) => (
                <motion.button
                  key={preset.id}
                  type="button"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: i * 0.06, ease: EASE_OUT }}
                  onClick={() => onLaunchConsole(preset.id, false)}
                  className="text-left group p-6 rounded-xl border border-white/[0.08] bg-[#0E1420] hover:border-[#3B82F6]/50 hover:bg-[#111927] transition-all"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-medium text-[#60A5FA]">{preset.domain}</span>
                    <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h3 className="text-[18px] font-semibold text-white mt-2">{preset.title}</h3>
                  <p className="text-[13.5px] leading-relaxed text-slate-400 mt-2">{preset.description}</p>
                </motion.button>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-white/[0.08] bg-[#070A10]">
        <div className="max-w-[1360px] mx-auto px-6 lg:px-10 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-slate-400">
          <div className="inline-flex items-center gap-2.5 text-white font-semibold">
            <BrandLogo size={24} />
            <span>AegisFlow</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => onLaunchConsole()} className="hover:text-white transition-colors">
              Orchestrator
            </button>
            <button type="button" onClick={() => onOpenSection('trace')} className="hover:text-white transition-colors">
              Execution Trace
            </button>
            <button
              type="button"
              onClick={() => onOpenSection('policies')}
              className="hover:text-white transition-colors"
            >
              Policy Guardrails
            </button>
            <button
              type="button"
              onClick={() => onOpenSection('submission')}
              className="hover:text-white transition-colors"
            >
              Submission Kit
            </button>
          </div>
          <div className="text-slate-500">Zyrelyx Global AI Hackathon · 2026</div>
        </div>
      </footer>
    </div>
  );
}
