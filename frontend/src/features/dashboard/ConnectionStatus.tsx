import { Radio } from "lucide-react";

import { useRealtimeStore } from "./realtimeStore";
import { useDashboardStore } from "./dashboardStore";

const configs = {
  idle: {
    label: "Offline",
    color: "bg-neutral-400",
    text: "text-neutral-500",
  },

  connecting: {
    label: "Connecting",
    color: "bg-orange-500",
    text: "text-orange-600",
  },

  connected: {
    label: "Connected",
    color: "bg-green-500",
    text: "text-green-700",
  },

  reconnecting: {
    label: "Reconnecting",
    color: "bg-amber-500",
    text: "text-amber-700",
  },

  disconnected: {
    label: "Disconnected",
    color: "bg-red-500",
    text: "text-red-600",
  },
};

export default function ConnectionStatus() {
  const mode = useDashboardStore((s) => s.mode);

  const status = useRealtimeStore(
    (s) => s.status
  );

  const receivedEvents = useRealtimeStore(
    (s) => s.receivedEvents
  );

  const reconnectAttempts = useRealtimeStore(
    (s) => s.reconnectAttempts
  );

  const lastHeartbeatAt = useRealtimeStore(
    (s) => s.lastHeartbeatAt
  );

  const lastEvent = useRealtimeStore(
    (s) => s.lastEvent
  );

  if (mode !== "live") {
    return null;
  }

  const config = configs[status];

  const diagnostics = [
    `WebSocket: ${config.label}`,
    `Notifications: ${receivedEvents}`,
    `Reconnect attempts: ${reconnectAttempts}`,
    `Last heartbeat: ${
      lastHeartbeatAt
        ? new Date(
            lastHeartbeatAt
          ).toLocaleTimeString()
        : "—"
    }`,
    `Last event: ${
      lastEvent?.event_type ?? "—"
    }`,
  ].join("\n");

  return (
    <div
      title={diagnostics}
      role="status"
      className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2"
    >
      <span
        className={`h-2 w-2 rounded-full ${
          config.color
        } ${
          status === "connecting" ||
          status === "reconnecting"
            ? "animate-pulse"
            : ""
        }`}
      />

      <span
        className={`text-[10px] font-semibold ${
          config.text
        }`}
      >
        {config.label}
      </span>

      <Radio
        size={13}
        className="hidden text-neutral-400 sm:block"
      />

      <span className="hidden border-l border-neutral-200 pl-2 font-mono text-[10px] text-neutral-500 xl:inline">
        {receivedEvents}
      </span>
    </div>
  );
}