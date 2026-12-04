import {
  AudioWaveform,
  LayoutDashboard,
  PhoneCall,
  History,
  FileText,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  Radio,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const navigation = [
  {
    label: "Overview",
    icon: LayoutDashboard,
    path: "/",
  },
  {
    label: "Call monitor",
    icon: PhoneCall,
    path: "/calls/live",
  },
  {
    label: "Call history",
    icon: History,
    path: "/calls/history",
  },
  {
    label: "Claims",
    icon: FileText,
    path: "/claims",
  },
  {
    label: "Analytics",
    icon: ChartNoAxesCombined,
    path: "/analytics",
  },
];

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggle: () => void;
  onCloseMobile: () => void;
}

export default function Sidebar({
  collapsed,
  mobileOpen,
  onToggle,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col
          bg-[#111111] text-white
          transition-all duration-200
          lg:sticky lg:top-0 lg:h-screen lg:translate-x-0
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          ${collapsed ? "lg:w-[76px]" : "lg:w-[248px]"}
          w-[248px] shrink-0
        `}
      >
        {/* Brand */}
        <div className="flex h-[88px] items-center gap-3 px-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F97316]">
            <AudioWaveform size={23} strokeWidth={2.5} />
          </div>

          <div className={collapsed ? "lg:hidden" : ""}>
            <div className="text-[25px] font-extrabold leading-none tracking-[-1.5px]">
              relay<span className="text-orange-500">.</span>
            </div>
            <p className="mt-1 text-[10px] tracking-wide text-neutral-500">
              VOICE INTELLIGENCE
            </p>
          </div>

          <button
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="ml-auto text-neutral-400 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Workspace */}
        <div className="px-3">
          <div
            className={`
              mb-7 flex items-center gap-3 rounded-xl
              border border-white/10 bg-white/5 p-3
              ${collapsed ? "lg:justify-center lg:p-2" : ""}
            `}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
              <Radio size={17} className="text-orange-400" />
            </div>

            <div className={collapsed ? "lg:hidden" : ""}>
              <p className="text-xs font-semibold">
                Payer Operations
              </p>
              <p className="mt-1 text-[11px] text-neutral-500">
                Demo workspace
              </p>
            </div>
          </div>

          <p
            className={`
              mb-3 px-3 text-[10px] font-semibold
              tracking-[1.5px] text-neutral-500
              ${collapsed ? "lg:hidden" : ""}
            `}
          >
            WORKSPACE
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                title={item.label}
                onClick={onCloseMobile}
                className={({ isActive }) => `
                  group relative flex h-11 items-center gap-3
                  rounded-lg px-3 text-[13px] font-medium
                  transition-colors
                  ${collapsed ? "lg:justify-center" : ""}
                  ${
                    isActive
                      ? "bg-orange-500/10 text-orange-400"
                      : "text-neutral-400 hover:bg-white/5 hover:text-white"
                  }
                `}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 h-5 w-[3px] rounded-r bg-orange-500" />
                    )}

                    <item.icon
                      size={18}
                      strokeWidth={1.8}
                      className="shrink-0"
                    />

                    <span className={collapsed ? "lg:hidden" : ""}>
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom section */}
        <div className="mt-auto p-3">
          <div
            className={`
              mb-3 rounded-xl border border-white/10 p-3
              ${collapsed ? "lg:hidden" : ""}
            `}
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              <span className="text-xs font-medium">
                Simulation mode
              </span>
            </div>

            <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
              Explore the voice agent without initiating real calls.
            </p>
          </div>

          <button
            onClick={onToggle}
            className="hidden w-full items-center justify-center gap-2 rounded-lg py-3 text-xs text-neutral-500 hover:bg-white/5 hover:text-white lg:flex"
          >
            {collapsed ? (
              <ChevronRight size={18} />
            ) : (
              <>
                <ChevronLeft size={17} />
                Collapse sidebar
              </>
            )}
          </button>

          <div
            className={`
              mt-2 border-t border-white/10 pt-4 text-center
              text-[10px] text-neutral-600
              ${collapsed ? "lg:hidden" : ""}
            `}
          >
            Relay · Developer Preview v0.1
          </div>
        </div>
      </aside>
    </>
  );
}