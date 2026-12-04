import {
  Construction,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";

import { Link } from "react-router-dom";

interface PlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  milestone: string;
}

export default function Placeholder({
  title,
  description,
  icon: Icon,
  milestone,
}: PlaceholderProps) {
  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">
        {title}
      </h1>

      <p className="mt-2 text-sm text-neutral-500">
        {description}
      </p>

      <div className="mt-6 flex min-h-[450px] flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
          <Icon size={29} strokeWidth={1.6} />
        </div>

        <h2 className="mt-5 text-xl font-semibold">
          {title}
        </h2>

        <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-500">
          {description}
        </p>

        <div className="mt-5 flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs text-orange-700">
          <Construction size={13} />
          Planned for Phase {milestone}
        </div>

        <Link
          to="/"
          className="mt-7 flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-neutral-800"
        >
          <ArrowLeft size={14} />
          Back to overview
        </Link>
      </div>
    </div>
  );
}