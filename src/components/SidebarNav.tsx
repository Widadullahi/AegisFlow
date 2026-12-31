import {
  Activity,
  FileText,
  Home,
  Layers,
  ListChecks,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export type NavSection = 'orchestrator' | 'trace' | 'policies' | 'architecture' | 'submission';

interface SidebarNavProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  onGoHome: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingApprovalCount: number;
  traceEventCount: number;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Play;
}> = [
  { id: 'orchestrator', label: 'Orchestrator', icon: Play },
  { id: 'trace', label: 'Execution Trace', icon: ListChecks },
  { id: 'policies', label: 'Policy Guardrails', icon: ShieldCheck },
  { id: 'architecture', label: 'Architecture', icon: Layers },
  { id: 'submission', label: 'Submission Kit', icon: FileText },
];

export function SidebarNav({
  active,
  onSelect,
  onGoHome,
  mobileOpen,
  onCloseMobile,
  pendingApprovalCount,
  traceEventCount,
}: SidebarNavProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-[#090D16] border-r border-white/[0.08]">
      <div className="flex h-14 items-center justify-between px-5 border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => {
            onGoHome();
            onCloseMobile();
          }}
          className="inline-flex items-center gap-2.5 text-[16.5px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded"
        >
          <BrandLogo size={26} />
          <span>AegisFlow</span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace sections">
        <button
          type="button"
          onClick={() => {
            onGoHome();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-[13.5px] font-medium rounded-md text-slate-400 hover:bg-white/[0.05] hover:text-white transition-colors whitespace-nowrap shrink-0 mb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <Home className="h-4 w-4 shrink-0" />
          <span>Overview</span>
        </button>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          const countLabel =
            item.id === 'orchestrator' && pendingApprovalCount > 0
              ? `${pendingApprovalCount}`
              : item.id === 'trace' && traceEventCount > 0
                ? `${traceEventCount}`
                : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-[13.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                isActive
                  ? 'bg-[#2563EB]/18 text-[#93C5FD]'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {countLabel && (
                <span
                  className={`font-mono-num text-[12px] ${
                    item.id === 'orchestrator' && pendingApprovalCount > 0
                      ? 'text-[#FBBF24] font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {countLabel}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.08] px-5 py-4 space-y-2">
        <div className="flex items-center gap-2 text-[12px] font-medium text-slate-300">
          <Activity className="h-3.5 w-3.5 text-[#60A5FA] shrink-0" />
          <span className="whitespace-nowrap">Zyrelyx Entry</span>
        </div>
        <p className="text-[12px] leading-relaxed text-slate-500">
          Autonomous multi-agent runtime with least-privilege tool gating and SHA-256 audit traces.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[244px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[85vw] h-full shadow-2xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
