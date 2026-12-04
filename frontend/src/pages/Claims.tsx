import { useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  FileText,
  Files,
  Clock,
  Wallet,
  Search,
  ChevronDown,
  ChevronRight,
  PhoneOutgoing,
  FlaskConical,
  ShieldCheck,
  Building2,
  CalendarDays,
  Hash,
  UserRound,
  X,
  Info,
} from "lucide-react";

import { demoClaims } from "@/mocks/claims";



import { useHistoryStore } from
  "@/features/calls/store/historyStore";

import {
  claimStatusLabels,
  type ClaimStatus,
  type InsuranceClaim,
} from "@/features/claims/types/claim";

function formatAmount(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function formatDate(value?: string) {
  if (!value) return "Not available";

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function StatusBadge({
  status,
}: {
  status: ClaimStatus;
}) {
  const color =
    status === "paid" || status === "approved"
      ? "bg-emerald-50 text-emerald-700"
      : status === "denied" ||
          status === "rejected"
        ? "bg-red-50 text-red-700"
        : status === "under_review" ||
            status === "pending"
          ? "bg-orange-50 text-orange-700"
          : "bg-neutral-100 text-neutral-600";

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${color}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {claimStatusLabels[status]}
    </span>
  );
}

function ClaimDetails({
  claim,
  onClose,
  onFollowup,
}: {
  claim: InsuranceClaim;
  onClose: () => void;
  onFollowup: () => void;
}) {
  const details = [
    {
      label: "Insurance payer",
      value: claim.payer,
      icon: Building2,
    },
    {
      label: "Healthcare provider",
      value: claim.provider,
      icon: Building2,
    },
    {
      label: "Date of service",
      value: formatDate(claim.dateOfService),
      icon: CalendarDays,
    },
    {
      label: "Billed amount",
      value: formatAmount(claim.billedAmount),
      icon: Wallet,
    },
  ];

  const followup = [
    {
      label: "Representative",
      value: claim.representative,
      icon: UserRound,
    },
    {
      label: "Reference number",
      value: claim.referenceNumber,
      icon: Hash,
    },
    {
      label: "Processing timeline",
      value: claim.processingTimeline,
      icon: Clock,
    },
    {
      label: "Last follow-up",
      value: claim.lastFollowup
        ? formatDate(claim.lastFollowup)
        : undefined,
      icon: CalendarDays,
    },
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div className="bg-[#111111] p-5 text-white">
        <div className="flex items-start justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-500">
            <FileText size={21} />
          </div>

          <button
            onClick={onClose}
            aria-label="Close claim details"
            className="rounded-md p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
          >
            <X size={17} />
          </button>
        </div>

        <p className="mt-4 font-mono text-[10px] tracking-widest text-neutral-400">
          CLAIM DETAILS
        </p>

        <h2 className="mt-2 text-xl font-semibold">
          {claim.claimNumber}
        </h2>

        <div className="mt-3">
          <StatusBadge status={claim.status} />
        </div>

        <p className="mt-4 text-[11px] text-neutral-400">
          {claim.source === "simulation"
            ? "Updated by frontend simulation"
            : "Synthetic demonstration record"}
        </p>
      </div>

      <div className="space-y-5 p-5">
        <div>
          <h3 className="text-xs font-semibold">
            Claim information
          </h3>

          <div className="mt-3 space-y-4">
            {details.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-500">
                    <Icon size={15} />
                  </div>

                  <div>
                    <p className="text-[10px] text-neutral-500">
                      {item.label}
                    </p>

                    <p className="mt-1 text-xs font-medium">
                      {item.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t border-neutral-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold">
              Latest follow-up
            </h3>

            {claim.confirmed && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-700">
                <ShieldCheck size={12} />
                Confirmed
              </span>
            )}
          </div>

          <div className="mt-3 space-y-3">
            {followup.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="flex items-start gap-3 rounded-lg bg-neutral-50 p-3"
                >
                  <Icon
                    size={15}
                    className="mt-0.5 shrink-0 text-orange-500"
                  />

                  <div className="min-w-0">
                    <p className="text-[10px] text-neutral-500">
                      {item.label}
                    </p>

                    <p className="mt-1 break-words text-xs font-medium">
                      {item.value ?? "Not collected"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          disabled={
            claim.claimNumber !== "DEMO-CL-001"
          }
          onClick={onFollowup}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-orange-500 text-xs font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
        >
          <PhoneOutgoing size={15} />
          Open call monitor
        </button>

        <p className="text-center text-[10px] leading-relaxed text-neutral-500">
          {claim.claimNumber === "DEMO-CL-001"
            ? "Configure a simulated follow-up in the call monitor."
            : "Follow-up simulation is available only for DEMO-CL-001."}
        </p>
      </div>
    </section>
  );
}

export default function Claims() {
  const navigate = useNavigate();

  const latestFollowup = useHistoryStore(
    (state) =>
      state.latestSuccessfulClaims["DEMO-CL-001"]
  );
  
  const session = latestFollowup?.session;
  const result = latestFollowup?.claimResult;

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState<ClaimStatus | "all">("all");

  const [selectedId, setSelectedId] =
    useState<string | null>(demoClaims[0].id);

  const hasConfirmedResult =
    session?.claimNumber === "DEMO-CL-001" &&
    session.status === "completed" &&
    session.outcome === "claim_followup_completed" &&
    result?.confirmed === true;

  const claims = demoClaims.map(
    (claim): InsuranceClaim => {
      if (
        claim.claimNumber !== "DEMO-CL-001" ||
        !hasConfirmedResult ||
        !result
      ) {
        return claim;
      }

      const status = Object.prototype.hasOwnProperty.call(
        claimStatusLabels,
        result.status
      )
        ? (result.status as ClaimStatus)
        : "unknown";

      return {
        ...claim,
        status,
        representative: result.representative,
        referenceNumber: result.referenceNumber,
        processingTimeline: result.processingTimeline,
        confirmed: result.confirmed,
        lastFollowup: new Date(
          session?.endedAt ?? Date.now()
        ).toISOString(),
        source: "simulation",
      };
    }
  );

  const filteredClaims = claims.filter((claim) => {
    const query = search.trim().toLowerCase();

    const searchable = [
      claim.claimNumber,
      claim.payer,
      claim.provider,
      claim.referenceNumber ?? "",
    ]
      .join(" ")
      .toLowerCase();

    return (
      searchable.includes(query) &&
      (
        statusFilter === "all" ||
        claim.status === statusFilter
      )
    );
  });

  const selectedClaim = claims.find(
    (claim) => claim.id === selectedId
  );

  const totalBilled = claims.reduce(
    (total, claim) => total + claim.billedAmount,
    0
  );

  const stats = [
    {
      label: "Total claims",
      value: claims.length,
      description: "Synthetic claim records",
      icon: Files,
    },
    {
      label: "Under review",
      value: claims.filter(
        (claim) => claim.status === "under_review"
      ).length,
      description: "Awaiting payer resolution",
      icon: Clock,
    },
    {
      label: "Total billed",
      value: formatAmount(totalBilled),
      description: "Across demonstration claims",
      icon: Wallet,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />

            <span className="text-[10px] font-semibold tracking-[1.5px] text-neutral-500">
              REVENUE CYCLE OPERATIONS
            </span>
          </div>

          <h1 className="text-[28px] font-bold tracking-[-1px]">
            Insurance claims
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            Track claims and automated payer follow-ups.
          </p>
        </div>

        <button
          onClick={() => navigate("/calls/live")}
          className="flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-semibold text-white hover:bg-neutral-800"
        >
          <PhoneOutgoing size={15} />
          New follow-up
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-orange-100 bg-orange-50/50 px-4 py-3 text-xs text-orange-800">
        <FlaskConical
          size={15}
          className="shrink-0"
        />

        Synthetic claims only. No patient data or
        live database records are displayed.
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <section
              key={stat.label}
              className="rounded-xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <Icon size={20} />
              </div>

              <p className="mt-4 text-xs font-medium text-neutral-500">
                {stat.label}
              </p>

              <p className="mt-2 text-2xl font-bold tracking-tight">
                {stat.value}
              </p>

              <p className="mt-2 text-[11px] text-neutral-500">
                {stat.description}
              </p>
            </section>
          );
        })}
      </div>

      <div
        className={`grid items-start gap-5 ${
          selectedClaim
            ? "xl:grid-cols-[minmax(0,1fr)_320px]"
            : ""
        }`}
      >
        <section className="min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div className="flex items-center justify-between p-5">
            <div>
              <h2 className="text-sm font-semibold">
                Claim records
              </h2>

              <p className="mt-1 text-[11px] text-neutral-500">
                Select a claim to inspect its details.
              </p>
            </div>

            <span className="font-mono text-[11px] text-neutral-500">
              {filteredClaims.length}/{claims.length}
            </span>
          </div>

          <div className="flex flex-wrap gap-3 border-b border-neutral-100 px-5 pb-4">
            <div className="relative min-w-[160px] flex-1">
              <Search
                size={15}
                className="absolute left-3 top-3 text-neutral-400"
              />

              <input
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Search claims..."
                aria-label="Search claims"
                className="h-10 w-full rounded-lg border border-neutral-200 pl-9 pr-3 text-xs outline-none focus:border-orange-500"
              />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as
                      ClaimStatus | "all"
                  )
                }
                aria-label="Filter claim status"
                className="h-10 appearance-none rounded-lg border border-neutral-200 bg-white pl-3 pr-8 text-xs outline-none focus:border-orange-500"
              >
                <option value="all">
                  All statuses
                </option>

                {Object.entries(
                  claimStatusLabels
                ).map(([value, label]) => (
                  <option
                    key={value}
                    value={value}
                  >
                    {label}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-3 text-neutral-400"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[570px] text-left">
              <thead className="bg-neutral-50 text-[10px] font-medium uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="px-5 py-3">
                    Claim
                  </th>

                  <th className="px-3 py-3">
                    Status
                  </th>

                  <th className="px-3 py-3">
                    Billed amount
                  </th>

                  <th className="px-3 py-3">
                    Last follow-up
                  </th>

                  <th className="px-3 py-3" />
                </tr>
              </thead>

              <tbody>
                {filteredClaims.map((claim) => (
                  <tr
                    key={claim.id}
                    className={`border-t border-neutral-100 transition-colors ${
                      selectedId === claim.id
                        ? "bg-orange-50/50"
                        : "hover:bg-neutral-50"
                    }`}
                  >
                    <td className="px-5 py-4">
                      <button
                        onClick={() =>
                          setSelectedId(claim.id)
                        }
                        className="text-left"
                      >
                        <p className="font-mono text-xs font-semibold hover:text-orange-600">
                          {claim.claimNumber}
                        </p>

                        <p className="mt-1 text-[11px] text-neutral-500">
                          {claim.payer}
                        </p>
                      </button>
                    </td>

                    <td className="px-3 py-4">
                      <StatusBadge
                        status={claim.status}
                      />
                    </td>

                    <td className="whitespace-nowrap px-3 py-4 text-xs font-medium">
                      {formatAmount(
                        claim.billedAmount
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-4 text-[11px] text-neutral-500">
                      {claim.lastFollowup
                        ? formatDate(
                            claim.lastFollowup
                          )
                        : "—"}
                    </td>

                    <td className="px-3 py-4">
                      <button
                        onClick={() =>
                          setSelectedId(claim.id)
                        }
                        aria-label={`Inspect ${claim.claimNumber}`}
                        className="rounded-md p-1 text-neutral-400 hover:bg-orange-100 hover:text-orange-600"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredClaims.length === 0 && (
            <div className="flex flex-col items-center py-14">
              <Search
                size={28}
                className="text-neutral-300"
              />

              <p className="mt-3 text-sm font-medium">
                No matching claims
              </p>

              <button
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
                className="mt-3 text-xs font-medium text-orange-600"
              >
                Clear filters
              </button>
            </div>
          )}

          <div className="flex items-start gap-2 border-t border-neutral-100 p-4 text-[11px] leading-relaxed text-neutral-500">
            <Info
              size={14}
              className="mt-0.5 shrink-0"
            />

            Claim updates reflect the latest
            completed simulation in memory.
            They are not persisted to a database.
          </div>
        </section>

        {selectedClaim && (
          <ClaimDetails
            claim={selectedClaim}
            onClose={() => setSelectedId(null)}
            onFollowup={() =>
              navigate("/calls/live")
            }
          />
        )}
      </div>
    </div>
  );
}