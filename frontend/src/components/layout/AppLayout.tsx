import { useState } from "react";

import {
  Outlet,
  Link,
  useLocation,
} from "react-router-dom";

import { useQueryClient } from
  "@tanstack/react-query";

import { Construction } from "lucide-react";

import Sidebar from "./Sidebar";
import Header from "./Header";

import LiveCallHistory from "@/pages/LiveCallHistory";
import LiveClaims from "@/pages/LiveClaims";

import { useDashboardStore } from
  "@/features/dashboard/dashboardStore";

import LiveCallMonitor from "@/pages/LiveCallMonitor";

import { useDashboardRealtime } from
  "@/features/dashboard/useDashboardRealtime";

import LiveAnalytics from "@/pages/LiveAnalytics";

export default function AppLayout() {
  useDashboardRealtime(); 
  
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const location = useLocation();
  const queryClient = useQueryClient();

  const mode = useDashboardStore((s) => s.mode);

  const disconnect = useDashboardStore(
    (s) => s.disconnect
  );

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  async function returnToSimulation() {
    disconnect();

    await queryClient.cancelQueries({
      queryKey: ["dashboard"],
    });

    queryClient.removeQueries({
      queryKey: ["dashboard"],
    });
  }

  return (
    <div className="flex min-h-screen bg-[#F8F9FA]">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggle={() =>
          setCollapsed((value) => !value)
        }
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onOpenSidebar={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 xl:p-8">
          <div className="mx-auto max-w-[1600px]">
            {mode === "simulation" ? (
              <Outlet />
            ) : location.pathname === "/" ? (
              <LiveAnalytics
                key={authVersion}
                variant="overview"
              />
            ) : location.pathname === "/analytics" ? (
              <LiveAnalytics
                key={authVersion}
                variant="analytics"
              />
            ) : location.pathname === "/calls/live" ? (
              <LiveCallMonitor key={authVersion} />
            ) : location.pathname === "/calls/history" ? (
              <LiveCallHistory key={authVersion} />
            ) : location.pathname === "/claims" ? (
              <LiveClaims key={authVersion} />
            ) : (
              <section className="rounded-xl border border-neutral-200 bg-white p-12 text-center">
                <Construction
                  size={32}
                  className="mx-auto text-orange-500"
                />

                <h2 className="mt-5 text-lg font-semibold">
                  Live integration in progress
                </h2>

                <p className="mt-3 text-xs text-neutral-500">
                  This page is not connected to the
                  backend yet. Live call history and
                  claims are currently available.
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/calls/history"
                    className="rounded-lg bg-[#111111] px-4 py-3 text-xs text-white"
                  >
                    Open call history
                  </Link>

                  <Link
                    to="/claims"
                    className="rounded-lg border border-neutral-200 px-4 py-3 text-xs"
                  >
                    Open claims
                  </Link>

                  <button
                    onClick={() =>
                      void returnToSimulation()
                    }
                    className="rounded-lg border border-neutral-200 px-4 py-3 text-xs"
                  >
                    Return to simulation
                  </button>
                </div>
              </section>
            )}
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 px-6 py-4 text-[11px] text-neutral-400">
          <span>
            Relay · Healthcare Voice Intelligence
          </span>

          <span>
            {mode === "simulation"
              ? "Developer preview · Synthetic data"
              : "Developer preview · Backend records"}
          </span>
        </footer>
      </div>
    </div>
  );
}