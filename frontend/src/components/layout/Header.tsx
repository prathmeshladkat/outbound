import {
  ChevronRight,
  Menu,
  PhoneOutgoing,
} from "lucide-react";

import { Link, useLocation } from "react-router-dom";

import ModeSelector from
  "@/features/dashboard/ModeSelector";

import { useDashboardStore } from
  "@/features/dashboard/dashboardStore";

import ConnectionStatus from
  "@/features/dashboard/ConnectionStatus";

import LiveDialButton from
  "@/features/dashboard/components/LiveDialButton";

const pageNames: Record<string, string> = {
  "/": "Overview",
  "/calls/live": "Call monitor",
  "/calls/history": "Call history",
  "/claims": "Claims",
  "/analytics": "Analytics",
};

interface HeaderProps {
  onOpenSidebar: () => void;
}

export default function Header({
  onOpenSidebar,
}: HeaderProps) {
  const location = useLocation();
  const mode = useDashboardStore((s) => s.mode);

  const pageName =
    pageNames[location.pathname] ?? "Workspace";

  return (
    <header className="sticky top-0 z-30 flex min-h-[72px] flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-7">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          aria-label="Open navigation"
          className="rounded-lg p-2 hover:bg-neutral-100 lg:hidden"
        >
          <Menu size={20} />
        </button>

        <div className="flex items-center gap-2 text-[13px]">
          <span className="hidden text-neutral-400 sm:inline">
            Workspace
          </span>

          <ChevronRight
            size={14}
            className="hidden text-neutral-300 sm:block"
          />

          <span className="font-semibold text-neutral-900">
            {pageName}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <ConnectionStatus />
        
        <ModeSelector />

        {mode === "simulation" ? (
          <Link
            to="/calls/live"
            className="flex items-center gap-2 rounded-lg bg-[#111111] px-3 py-2.5 text-xs font-semibold text-white"
          >
            <PhoneOutgoing size={15} />
            New call
          </Link>
        ) : (
          <LiveDialButton key={
            useDashboardStore.getState().authVersion
          } />
        )}

        <div className="hidden h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 text-xs font-semibold sm:flex">
          DEV
        </div>
      </div>
    </header>
  );
}