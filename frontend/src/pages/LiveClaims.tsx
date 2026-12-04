import { useState, useEffect } from "react";

import {
  useQuery,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useNavigate } from "react-router-dom";

import {
  Database,
  Search,
  RefreshCw,
  FileText,
  Clock3,
  Wallet,
  ChevronRight,
  ArrowUpRight,
  CircleCheck,
  X,
} from "lucide-react";

import { useDashboardStore } from
  "@/features/dashboard/dashboardStore";

import {
  getBackendClaims,
  getBackendClaim,
  getBackendFollowups,
} from "@/features/dashboard/claimsApi";

import type {
  BackendClaimFollowup,
} from "@/features/dashboard/claimTypes";

import { dashboardError } from
  "@/features/dashboard/api";

import { formatLabel } from
  "@/features/calls/utils/historyAnalytics";

const statuses = [
  "submitted",
  "under_review",
  "pending",
  "approved",
  "paid",
  "denied",
  "rejected",
  "not_found",
  "unknown",
];

function formatAmount(value: string | number) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return String(value);
  }

  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }
  );
}

function ClaimStatusBadge({
  status,
}: {
  status: string;
}) {
  const colors: Record<string, string> = {
    submitted: "bg-neutral-100 text-neutral-600",
    under_review: "bg-amber-50 text-amber-700",
    pending: "bg-amber-50 text-amber-700",
    approved: "bg-green-50 text-green-700",
    paid: "bg-green-50 text-green-700",
    denied: "bg-red-50 text-red-700",
    rejected: "bg-red-50 text-red-700",
    not_found: "bg-red-50 text-red-700",
    unknown: "bg-neutral-100 text-neutral-500",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${
        colors[status] ??
        "bg-neutral-100 text-neutral-600"
      }`}
    >
      {formatLabel(status)}
    </span>
  );
}

function FollowupCard({
  followup,
  onInspect,
}: {
  followup: BackendClaimFollowup;
  onInspect: (callId: string) => void;
}) {
  const successful =
    followup.call_status === "completed" &&
    followup.call_outcome ===
      "claim_followup_completed";

  return (
    <div className="rounded-xl border border-neutral-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold">
            Reference {followup.reference_number ?? "—"}
          </p>

          <p className="mt-1 text-[10px] text-neutral-500">
            {new Date(
              followup.created_at
            ).toLocaleString()}
          </p>
        </div>

        <ClaimStatusBadge
          status={followup.claim_status}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] text-neutral-500">
            Representative
          </p>

          <p className="mt-1 text-xs font-medium">
            {followup.representative_name ?? "—"}
          </p>
        </div>

        <div>
          <p className="text-[10px] text-neutral-500">
            Processing timeline
          </p>

          <p className="mt-1 text-xs font-medium">
            {followup.processing_timeline ?? "—"}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
        <div className="flex items-center gap-1.5">
          {successful && (
            <CircleCheck
              size={13}
              className="text-green-600"
            />
          )}

          <span className="text-[10px] text-neutral-500">
            {formatLabel(
              followup.call_outcome ??
              followup.call_status
            )}
          </span>
        </div>

        <button
          onClick={() => onInspect(followup.call_id)}
          className="flex items-center gap-1 text-[11px] font-medium text-orange-600 hover:text-orange-700"
        >
          Inspect call
          <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
}

function ClaimInspector({
  claimId,
  onClose,
}: {
  claimId: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();

  const token = useDashboardStore((s) => s.token);

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const detail = useQuery({
    queryKey: [
      "dashboard",
      authVersion,
      "claim",
      claimId,
    ],

    queryFn: ({ signal }) =>
      getBackendClaim(token!, claimId, signal),

    enabled: !!token,
    retry: false,
  });

  const history = useInfiniteQuery({
    queryKey: [
      "dashboard",
      authVersion,
      "followups",
      claimId,
    ],

    initialPageParam: 0,

    queryFn: ({ pageParam, signal }) =>
      getBackendFollowups(
        token!,
        claimId,
        pageParam,
        signal
      ),

    getNextPageParam: (page) =>
      page.next_offset ?? undefined,

    enabled: !!token,
    retry: false,
  });

  const claim = detail.data;

  const latest = claim?.latest_followup;

  const followups =
    history.data?.pages.flatMap(
      (page) => page.items
    ) ?? [];

  function inspectCall(callId: string) {
    navigate(
      `/calls/history?call_id=${encodeURIComponent(callId)}`
    );
  }

  return (
    <aside className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="bg-[#111111] p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-widest text-orange-400">
              CLAIM INTELLIGENCE
            </p>

            <h2 className="mt-2 text-lg font-semibold">
              {claim?.claim_number ?? "Claim details"}
            </h2>

            <p className="mt-1 text-xs text-neutral-400">
              {claim?.payer_name ?? "Backend record"}
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close claim inspector"
            className="rounded-lg p-2 hover:bg-white/10"
          >
            <X size={17} />
          </button>
        </div>

        {claim && (
          <div className="mt-4">
            <ClaimStatusBadge status={claim.status} />
          </div>
        )}

        {latest && (
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="text-[10px] font-semibold tracking-wider text-orange-400">
              LATEST SUCCESSFUL FOLLOW-UP
            </p>

            <div className="mt-4 grid grid-cols-2 gap-4">
              {[
                {
                  label: "Representative",
                  value: latest.representative_name,
                },
                {
                  label: "Reference",
                  value: latest.reference_number,
                },
                {
                  label: "Claim status",
                  value: formatLabel(
                    latest.claim_status
                  ),
                },
                {
                  label: "Processing timeline",
                  value: latest.processing_timeline,
                },
              ].map((item) => (
                <div key={item.label}>
                  <p className="text-[10px] text-neutral-400">
                    {item.label}
                  </p>

                  <p className="mt-1 break-words text-xs font-medium leading-relaxed">
                    {item.value ?? "—"}
                  </p>
                </div>
              ))}
            </div>

            <button
              onClick={() =>
                inspectCall(latest.call_id)
              }
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 py-2.5 text-xs font-medium hover:bg-white/10"
            >
              Inspect successful call
              <ArrowUpRight size={14} />
            </button>
          </div>
        )}

        {claim && !latest && (
          <p className="mt-5 text-xs text-neutral-400">
            No successful follow-up recorded yet.
          </p>
        )}
      </div>

      <div className="space-y-5 p-5">
        {detail.isPending && (
          <p className="text-xs text-neutral-500">
            Loading claim details...
          </p>
        )}

        {detail.isError && (
          <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
            {dashboardError(detail.error)}

            <button
              onClick={() => void detail.refetch()}
              className="ml-2 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {claim && (
          <section>
            <h3 className="text-sm font-semibold">
              Claim information
            </h3>

            <div className="mt-4 space-y-4">
              {[
                {
                  label: "Provider",
                  value: claim.provider_name,
                },
                {
                  label: "Date of service",
                  value: formatDate(
                    claim.date_of_service
                  ),
                },
                {
                  label: "Billed amount",
                  value: formatAmount(
                    claim.billed_amount
                  ),
                },
                {
                  label: "Stored claim status",
                  value: formatLabel(
                    claim.stored_status
                  ),
                },
                {
                  label: "Effective status",
                  value: formatLabel(claim.status),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-start justify-between gap-4"
                >
                  <span className="text-[11px] text-neutral-500">
                    {item.label}
                  </span>

                  <span className="text-right text-xs font-medium">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>

            {claim.stored_status !== claim.status && (
              <p className="mt-4 rounded-lg bg-orange-50 p-3 text-[10px] leading-relaxed text-orange-700">
                Effective status is derived from the
                latest successful follow-up. The
                original claim record is unchanged.
              </p>
            )}
          </section>
        )}

        <section className="border-t border-neutral-100 pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Follow-up history
            </h3>

            <span className="text-[10px] text-neutral-500">
              {followups.length} loaded
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {history.isPending && (
              <p className="text-xs text-neutral-500">
                Loading follow-ups...
              </p>
            )}

            {history.isError && (
              <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
                {dashboardError(history.error)}

                <button
                  onClick={() => void history.refetch()}
                  className="ml-2 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}

            {history.isSuccess &&
              followups.length === 0 && (
                <div className="rounded-xl bg-neutral-50 p-6 text-center">
                  <FileText
                    size={23}
                    className="mx-auto text-neutral-400"
                  />

                  <p className="mt-3 text-xs text-neutral-500">
                    No saved follow-ups.
                  </p>
                </div>
              )}

            {followups.map((followup) => (
              <FollowupCard
                key={followup.id}
                followup={followup}
                onInspect={inspectCall}
              />
            ))}

            {history.hasNextPage && (
              <button
                disabled={history.isFetchingNextPage}
                onClick={() =>
                  void history.fetchNextPage()
                }
                className="w-full rounded-lg border border-neutral-200 py-3 text-xs font-medium disabled:opacity-50"
              >
                {history.isFetchingNextPage
                  ? "Loading..."
                  : "Load more follow-ups"}
              </button>
            )}
          </div>
        </section>
      </div>

      <div className="border-t border-neutral-100 p-4 text-[10px] leading-relaxed text-neutral-500">
        Read-only PostgreSQL records. Claim status
        and follow-up values are displayed without
        modifying the stored data.
      </div>
    </aside>
  );
}

export default function LiveClaims() {
  const queryClient = useQueryClient();

  const token = useDashboardStore((s) => s.token);

  const authVersion = useDashboardStore(
    (s) => s.authVersion
  );

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);

  const [selectedId, setSelectedId] =
    useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setOffset(0);
      setSelectedId(null);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  const query = useQuery({
    queryKey: [
      "dashboard",
      authVersion,
      "claims",
      offset,
      status,
      debouncedSearch,
    ],

    queryFn: ({ signal }) =>
      getBackendClaims(
        token!,
        offset,
        status,
        debouncedSearch,
        signal
      ),

    enabled: !!token,
    retry: false,
  });

  const claims = query.data?.items ?? [];

  const underReview = claims.filter(
    (claim) => claim.status === "under_review"
  ).length;

  const billedAmount = claims.reduce(
    (sum, claim) =>
      sum + Number(claim.billed_amount),
    0
  );

  function refresh() {
    void queryClient.invalidateQueries({
      queryKey: ["dashboard", authVersion, "claims"],
    });

    void queryClient.invalidateQueries({
      queryKey: ["dashboard", authVersion, "claim"],
    });

    void queryClient.invalidateQueries({
      queryKey: [
        "dashboard",
        authVersion,
        "followups",
      ],
    });
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setOffset(0);
    setSelectedId(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-widest text-orange-600">
            CLAIM OPERATIONS
          </p>

          <h1 className="mt-2 text-[28px] font-bold tracking-tight">
            Insurance claims
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            Inspect persisted insurance claims
            and their follow-up history.
          </p>
        </div>

        <button
          onClick={refresh}
          disabled={query.isFetching}
          className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-xs font-medium"
        >
          <RefreshCw
            size={14}
            className={
              query.isFetching ? "animate-spin" : ""
            }
          />

          Refresh
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-4 text-xs text-neutral-600">
        <Database
          size={16}
          className="shrink-0 text-orange-500"
        />

        PostgreSQL · Backend claims · Read-only
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Claims on this page",
            value: claims.length,
            icon: FileText,
          },
          {
            label: "Under review on this page",
            value: underReview,
            icon: Clock3,
          },
          {
            label: "Billed amount on this page",
            value: formatAmount(billedAmount),
            icon: Wallet,
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-neutral-500">
                  {item.label}
                </p>

                <Icon
                  size={16}
                  className="text-orange-500"
                />
              </div>

              <p className="mt-3 text-2xl font-semibold tracking-tight">
                {query.isSuccess ? item.value : "—"}
              </p>
            </div>
          );
        })}
      </div>

      <div
        className={`grid items-start gap-5 ${
          selectedId
            ? "xl:grid-cols-[minmax(0,1fr)_350px]"
            : "grid-cols-1"
        }`}
      >
        <section className="min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                Claim records
              </h2>

              <span className="text-[11px] text-neutral-500">
                Page {Math.floor(offset / 25) + 1}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-neutral-200 px-3">
                <Search
                  size={15}
                  className="shrink-0 text-neutral-400"
                />

                <input
                  value={search}
                  maxLength={120}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search claims..."
                  className="h-10 w-full bg-transparent text-xs outline-none"
                />
              </div>

              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setOffset(0);
                  setSelectedId(null);
                }}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-xs"
              >
                <option value="">All statuses</option>

                {statuses.map((item) => (
                  <option key={item} value={item}>
                    {formatLabel(item)}
                  </option>
                ))}
              </select>

              {(search || status) && (
                <button
                  onClick={clearFilters}
                  className="rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-600"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {query.isPending && (
            <p className="py-12 text-center text-xs text-neutral-500">
              Loading backend claims...
            </p>
          )}

          {query.isError && (
            <div className="m-5 rounded-lg bg-red-50 p-4 text-xs text-red-700">
              {dashboardError(query.error)}

              <button
                onClick={() => void query.refetch()}
                className="ml-3 font-semibold underline"
              >
                Retry
              </button>
            </div>
          )}

          {query.isSuccess && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left">
                <thead className="bg-neutral-50 text-[10px] uppercase text-neutral-500">
                  <tr>
                    {[
                      "Claim",
                      "Date of service",
                      "Billed amount",
                      "Status",
                      "",
                    ].map((label, index) => (
                      <th
                        key={index}
                        className="px-4 py-3"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {claims.map((claim) => (
                    <tr
                      key={claim.id}
                      className={`border-t border-neutral-100 ${
                        selectedId === claim.id
                          ? "bg-orange-50"
                          : "hover:bg-neutral-50"
                      }`}
                    >
                      <td className="px-4 py-4">
                        <button
                          onClick={() =>
                            setSelectedId(claim.id)
                          }
                          className="text-left"
                        >
                          <p className="text-xs font-semibold">
                            {claim.claim_number}
                          </p>

                          <p className="mt-1 text-[10px] text-neutral-500">
                            {claim.payer_name}
                          </p>

                          <p className="mt-1 text-[10px] text-neutral-400">
                            {claim.provider_name}
                          </p>
                        </button>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-xs">
                        {formatDate(
                          claim.date_of_service
                        )}
                      </td>

                      <td className="px-4 py-4 font-mono text-xs">
                        {formatAmount(
                          claim.billed_amount
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <ClaimStatusBadge
                          status={claim.status}
                        />
                      </td>

                      <td className="px-4 py-4">
                        <button
                          onClick={() =>
                            setSelectedId(claim.id)
                          }
                          aria-label="Inspect claim"
                          className="rounded-md p-2 hover:bg-orange-100"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {claims.length === 0 && (
                <div className="py-14 text-center">
                  <FileText
                    size={28}
                    className="mx-auto text-neutral-300"
                  />

                  <p className="mt-3 text-xs text-neutral-500">
                    No matching claims.
                  </p>

                  {(search || status) && (
                    <button
                      onClick={clearFilters}
                      className="mt-3 text-xs font-medium text-orange-600"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-neutral-100 p-4">
            <button
              disabled={
                offset === 0 || query.isFetching
              }
              onClick={() => {
                setSelectedId(null);
                setOffset((value) =>
                  Math.max(0, value - 25)
                );
              }}
              className="rounded-lg border border-neutral-200 px-4 py-2 text-xs disabled:opacity-40"
            >
              Previous
            </button>

            <button
              disabled={
                query.data?.next_offset == null ||
                query.isFetching
              }
              onClick={() => {
                const next = query.data?.next_offset;

                if (next != null) {
                  setSelectedId(null);
                  setOffset(next);
                }
              }}
              className="rounded-lg border border-neutral-200 px-4 py-2 text-xs disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </section>

        {selectedId && (
          <ClaimInspector
            key={selectedId}
            claimId={selectedId}
            onClose={() => setSelectedId(null)}
          />
        )}
      </div>

      <p className="text-[10px] leading-relaxed text-neutral-500">
        Summary values describe the currently loaded
        page, not the entire database. Currency is
        unspecified because the backend claim model
        does not contain a currency field.
      </p>
    </div>
  );
}