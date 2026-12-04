const statusConfig: Record<
  string,
  { label: string; style: string; dot: string }
> = {
  completed: {
    label: "Completed",
    style: "bg-emerald-50 text-emerald-700 border-emerald-100",
    dot: "bg-emerald-500",
  },
  voicemail: {
    label: "Voicemail",
    style: "bg-neutral-100 text-neutral-600 border-neutral-200",
    dot: "bg-neutral-400",
  },
  disconnected: {
    label: "Disconnected",
    style: "bg-red-50 text-red-600 border-red-100",
    dot: "bg-red-500",
  },
  human_connected: {
    label: "Human connected",
    style: "bg-orange-50 text-orange-700 border-orange-100",
    dot: "bg-orange-500",
  },
  hold: {
    label: "On hold",
    style: "bg-amber-50 text-amber-700 border-amber-100",
    dot: "bg-amber-500",
  },
  initiated: {
    label: "Initiated",
    style: "bg-neutral-100 text-neutral-700 border-neutral-200",
    dot: "bg-neutral-500",
  },
};

export default function StatusBadge({
  status,
}: {
  status: string;
}) {
  const config = statusConfig[status] ?? {
    label: status.replaceAll("_", " "),
    style: "bg-neutral-100 text-neutral-600 border-neutral-200",
    dot: "bg-neutral-400",
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1.5 whitespace-nowrap
        rounded-full border px-2.5 py-1
        text-[11px] font-medium capitalize
        ${config.style}
      `}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}