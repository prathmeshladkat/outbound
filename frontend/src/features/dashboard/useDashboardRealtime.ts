import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useDashboardStore } from "./dashboardStore";

import {
  useRealtimeStore,
  type DashboardNotification,
} from "./realtimeStore";

const HEARTBEAT_TIMEOUT = 30000;
const CONNECTION_TIMEOUT = 10000;
const MAX_RECONNECT_DELAY = 30000;
const MAX_SEEN_EVENTS = 2000;
const REFRESH_DELAY = 500;
const RECONCILE_INTERVAL = 30000;

function websocketUrl() {
  const protocol =
    window.location.protocol === "https:"
      ? "wss:"
      : "ws:";

  return `${protocol}//${window.location.host}/dashboard/ws`;
}

function isNotification(
  value: unknown
): value is DashboardNotification {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Record<string, unknown>;

  return (
    event.type === "call_event" &&
    typeof event.call_id === "string" &&
    typeof event.event_type === "string" &&
    (
      event.event_id === undefined ||
      typeof event.event_id === "string"
    )
  );
}

export function useDashboardRealtime() {
  const mode = useDashboardStore((s) => s.mode);
  const token = useDashboardStore((s) => s.token);

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const queryClient = useQueryClient();

  useEffect(() => {
    const store = useRealtimeStore.getState();

    store.reset();

    if (mode !== "live" || !token) {
      return;
    }

    let disposed = false;
    let socket: WebSocket | null = null;

    let reconnectAttempts = 0;
    let lastMessageAt = Date.now();
    let ready = false;

    let reconnectTimer: number | undefined;
    let connectionTimer: number | undefined;
    let refreshTimer: number | undefined;

    const seenEvents = new Set<string>();

    const queryPrefix = [
      "dashboard",
      authVersion,
    ];

    function refreshRecords() {
      if (disposed) return;

      if (refreshTimer !== undefined) {
        return;
      }

      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined;

        if (disposed) return;

        void queryClient.invalidateQueries(
          {
            queryKey: queryPrefix,
            refetchType: "active",
          },
          {
            cancelRefetch: false,
          }
        );
      }, REFRESH_DELAY);
    }

    function clearConnectionTimer() {
      if (connectionTimer !== undefined) {
        window.clearTimeout(connectionTimer);
        connectionTimer = undefined;
      }
    }

    function rememberEvent(eventId: string) {
      if (seenEvents.has(eventId)) {
        return false;
      }

      seenEvents.add(eventId);

      if (seenEvents.size > MAX_SEEN_EVENTS) {
        const oldest = seenEvents.values().next().value;

        if (oldest !== undefined) {
          seenEvents.delete(oldest);
        }
      }

      return true;
    }

    function scheduleReconnect() {
      if (
        disposed ||
        reconnectTimer !== undefined
      ) {
        return;
      }

      reconnectAttempts += 1;

      store.setReconnectAttempts(
        reconnectAttempts
      );

      store.setStatus("reconnecting");

      const exponentialDelay = Math.min(
        1000 * 2 ** Math.min(
          reconnectAttempts - 1,
          10
        ),
        MAX_RECONNECT_DELAY
      );

      const jitter = Math.random() * 500;

      const delay = Math.min(
        exponentialDelay + jitter,
        MAX_RECONNECT_DELAY
      );

      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, delay);
    }

    function connect() {
      if (disposed) return;

      ready = false;
      lastMessageAt = Date.now();

      store.setStatus(
        reconnectAttempts > 0
          ? "reconnecting"
          : "connecting"
      );

      let ws: WebSocket;

      try {
        ws = new WebSocket(websocketUrl());
      } catch {
        scheduleReconnect();
        return;
      }

      socket = ws;

      connectionTimer = window.setTimeout(() => {
        if (
          !disposed &&
          socket === ws &&
          !ready
        ) {
          ws.close();
        }
      }, CONNECTION_TIMEOUT);

      ws.onopen = () => {
        if (disposed || socket !== ws) {
          ws.close();
          return;
        }

        ws.send(
          JSON.stringify({
            type: "auth",
            token,
          })
        );
      };

      ws.onmessage = (message) => {
        if (disposed || socket !== ws) {
          return;
        }

        let data: unknown;

        try {
          data = JSON.parse(message.data);
        } catch {
          return;
        }

        if (!data || typeof data !== "object") {
          return;
        }

        const event = data as Record<
          string,
          unknown
        >;

        lastMessageAt = Date.now();

        if (event.type === "ready") {
          ready = true;

          clearConnectionTimer();

          reconnectAttempts = 0;

          store.setReconnectAttempts(0);
          store.setStatus("connected");
          store.markHeartbeat();

          // Recover persisted updates missed
          // while the connection was unavailable.
          refreshRecords();

          return;
        }

        if (!ready) return;

        if (event.type === "heartbeat") {
          store.markHeartbeat();
          return;
        }

        if (event.type === "resync") {
          refreshRecords();
          return;
        }

        if (isNotification(data)) {
          if (
            data.event_id &&
            !rememberEvent(data.event_id)
          ) {
            return;
          }

          store.receiveEvent(data);

          // Batch notifications rather than
          // refetching for every single event.
          refreshRecords();
        }
      };

      ws.onerror = () => {
        if (disposed || socket !== ws) {
          return;
        }

        ws.close();
      };

      ws.onclose = (event) => {
        if (disposed || socket !== ws) {
          return;
        }

        socket = null;
        ready = false;

        clearConnectionTimer();

        if (event.code === 1008) {
          // Authentication or origin rejected.
          // Do not retry indefinitely.
          store.setStatus("disconnected");
          return;
        }

        scheduleReconnect();
      };
    }

    const heartbeatMonitor =
      window.setInterval(() => {
        if (
          socket &&
          ready &&
          Date.now() - lastMessageAt >
            HEARTBEAT_TIMEOUT
        ) {
          socket.close();
        }
      }, 5000);

    // Redis Pub/Sub is not durable.
    // Periodic reconciliation also covers
    // missed notifications without a disconnect.
    const reconcileTimer =
      window.setInterval(() => {
        refreshRecords();
      }, RECONCILE_INTERVAL);

    function handleOnline() {
      if (
        disposed ||
        socket ||
        useRealtimeStore.getState().status ===
          "disconnected"
      ) {
        return;
      }

      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
      }

      connect();
    }

    function handleVisibility() {
      if (
        document.visibilityState === "visible"
      ) {
        refreshRecords();
      }
    }

    window.addEventListener(
      "online",
      handleOnline
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    connect();

    return () => {
      disposed = true;

      window.clearInterval(heartbeatMonitor);
      window.clearInterval(reconcileTimer);

      clearConnectionTimer();

      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
      }

      if (refreshTimer !== undefined) {
        window.clearTimeout(refreshTimer);
      }

      window.removeEventListener(
        "online",
        handleOnline
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;

        socket.close();
        socket = null;
      }

      seenEvents.clear();

      store.reset();
    };
  }, [
    mode,
    token,
    authVersion,
    queryClient,
  ]);
}