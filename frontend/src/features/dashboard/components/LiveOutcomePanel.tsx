import {
  FileCheck2,
  FileText,
} from "lucide-react";

import type {
  BackendCallDetail,
} from "../types";

import {
  isTerminalCall,
} from "../monitorApi";

import {
  formatLabel,
} from "@/features/calls/utils/historyAnalytics";

export default function LiveOutcomePanel({
  call,
}: {
  call: BackendCallDetail | undefined;
}) {
  const followup = call?.followup;

  const successful =
    call?.status === "completed" &&
    call.outcome === "claim_followup_completed" &&
    !!followup;

  const terminal =
    !!call && isTerminalCall(call.status);

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">
            Structured claim outcome
          </h3>

          <p className="mt-1 text-[10px] text-neutral-500">
            Authoritative backend follow-up record
          </p>
        </div>

        {successful ? (
          <span className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-[10px] font-medium text-green-700">
            <FileCheck2 size={14} />

            Follow-up completed
          </span>
        ) : followup ? (
          <span className="rounded-lg bg-amber-50 px-3 py-2 text-[10px] font-medium text-amber-700">
            Saved record
          </span>
        ) : (
          <FileText
            size={18}
            className="text-neutral-400"
          />
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-neutral-50 p-3">
          <p className="text-[10px] text-neutral-500">
            Claim number
          </p>

          <p className="mt-2 break-words text-sm font-medium">
            {call?.claim_number ?? "—"}
          </p>
        </div>

        <div className="rounded-lg bg-neutral-50 p-3">
          <p className="text-[10px] text-neutral-500">
            Call outcome
          </p>

          <p className="mt-2 break-words text-sm font-medium">
            {call?.outcome
              ? formatLabel(call.outcome)
              : "Not recorded"}
          </p>
        </div>
      </div>

      {followup ? (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[
              [
                "Claim status",
                formatLabel(
                  followup.claim_status
                ),
              ],
              [
                "Representative",
                followup.representative_name,
              ],
              [
                "Reference number",
                followup.reference_number,
              ],
              [
                "Processing timeline",
                followup.processing_timeline,
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-neutral-200 p-4"
              >
                <p className="text-[10px] text-neutral-500">
                  {label}
                </p>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm font-medium">
                  {value ?? "Not provided"}
                </p>
              </div>
            ))}
          </div>

          {!successful && (
            <p className="mt-4 rounded-lg bg-amber-50 p-3 text-[10px] leading-relaxed text-amber-700">
              A follow-up record exists, but this
              session has not been confirmed as a
              successfully completed claim follow-up.
            </p>
          )}
        </>
      ) : (
        <div className="py-8 text-center">
          <FileText
            size={28}
            className="mx-auto text-neutral-300"
          />

          <p className="mt-3 text-xs font-medium">
            No saved follow-up record
          </p>

          <p className="mt-2 text-[10px] text-neutral-500">
            {!call
              ? "Waiting for call details."
              : terminal
                ? "This session ended without a saved follow-up."
                : "A saved follow-up will appear here when available."}
          </p>
        </div>
      )}

      <p className="mt-4 text-[10px] text-neutral-500">
        Values are displayed directly from the
        backend without inferring missing details.
      </p>
    </section>
  );
}