import {
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";

import { useDashboardStore } from "./dashboardStore";
import { useRealtimeStore } from "./realtimeStore";

import {
  getBackendEvents,
  dashboardError,
} from "./api";

import type {
  BackendCallEvent,
} from "./types";

const POLL_INTERVAL = 5000;
const REFRESH_DELAY = 300;

interface EventState {
  events: BackendCallEvent[];
  loading: boolean;
  syncing: boolean;
  error: string | null;
  cursor: string;
  lastSyncedAt: number | null;
}

function initialState(): EventState {
  return {
    events: [],
    loading: true,
    syncing: false,
    error: null,
    cursor: "0",
    lastSyncedAt: null,
  };
}

export function useLiveCallEvents(
  callId: string
) {
  const token = useDashboardStore((s) => s.token);

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const [state, setState] =
    useState<EventState>(initialState);

  const refreshRef =
    useRef<() => void>(() => {});

  const refresh = useCallback(() => {
    refreshRef.current();
  }, []);

  useEffect(() => {
    setState(initialState());

    if (!token || !callId) {
      setState((previous) => ({
        ...previous,
        loading: false,
      }));

      return;
    }

    const accessToken = token;

    let disposed = false;
    let running = false;
    let pending = false;

    let cursor = "0";

    let timer: number | undefined;

    let controller: AbortController | null =
      null;

    const seenIds = new Set<string>();

    async function sync() {
      if (disposed) return;

      if (running) {
        pending = true;
        return;
      }

      running = true;
      pending = false;

      controller = new AbortController();

      setState((previous) => ({
        ...previous,
        syncing: true,
      }));

      try {
        let hasMore = true;

        while (hasMore && !disposed) {
          const page = await getBackendEvents(
            accessToken,
            callId,
            cursor,
            controller.signal
          );

          if (disposed) return;

          const freshEvents =
            page.items.filter((event) => {
              if (seenIds.has(event.id)) {
                return false;
              }

              seenIds.add(event.id);
              return true;
            });

          const previousCursor = cursor;

          const lastEvent =
            page.items[page.items.length - 1];

          if (lastEvent) {
            cursor = lastEvent.id;
          }

          if (
            page.next_after_id !== null &&
            (
              !lastEvent ||
              page.next_after_id !== cursor ||
              cursor === previousCursor
            )
          ) {
            throw new Error(
              "Invalid event pagination cursor"
            );
          }

          setState((previous) => ({
            ...previous,
            events: [
              ...previous.events,
              ...freshEvents,
            ],
            cursor,
            error: null,
          }));

          hasMore =
            page.next_after_id !== null;
        }

        if (!disposed) {
          setState((previous) => ({
            ...previous,
            loading: false,
            error: null,
            lastSyncedAt: Date.now(),
          }));
        }
      } catch (error) {
        if (!disposed) {
          setState((previous) => ({
            ...previous,
            loading: false,
            error: dashboardError(error),
          }));
        }
      } finally {
        running = false;
        controller = null;

        if (!disposed) {
          setState((previous) => ({
            ...previous,
            syncing: false,
          }));

          if (pending) {
            pending = false;
            scheduleSync();
          }
        }
      }
    }

    function scheduleSync() {
      if (disposed) return;

      if (running) {
        pending = true;
        return;
      }

      if (timer !== undefined) {
        return;
      }

      timer = window.setTimeout(() => {
        timer = undefined;
        void sync();
      }, REFRESH_DELAY);
    }

    refreshRef.current = scheduleSync;

    const unsubscribe =
      useRealtimeStore.subscribe(
        (current, previous) => {
          const receivedNewEvent =
            current.receivedEvents !==
            previous.receivedEvents;

          if (
            receivedNewEvent &&
            current.lastEvent?.call_id === callId
          ) {
            scheduleSync();
          }

          const reconnected =
            current.status === "connected" &&
            previous.status !== "connected";

          if (reconnected) {
            scheduleSync();
          }
        }
      );

    // Periodic reconciliation protects against
    // missed Redis notifications.
    const interval = window.setInterval(
      scheduleSync,
      POLL_INTERVAL
    );

    function handleVisibility() {
      if (
        document.visibilityState === "visible"
      ) {
        scheduleSync();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    // Initial historical catch-up.
    void sync();

    return () => {
      disposed = true;

      unsubscribe();

      window.clearInterval(interval);

      if (timer !== undefined) {
        window.clearTimeout(timer);
      }

      controller?.abort();

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      refreshRef.current = () => {};

      seenIds.clear();
    };
  }, [
    token,
    authVersion,
    callId,
  ]);

  return {
    ...state,
    refresh,
  };
}