import { CheckCircle, Clock, XCircle, Loader2 } from "lucide-react";

type Status = "pending" | "processing" | "ready" | "failed";

const config: Record<
  Status,
  { label: string; className: string; icon: React.ReactNode }
> = {
  pending: {
    label: "Pending",
    className: "bg-slate-800 text-slate-400 border-slate-700",
    icon: <Clock size={11} />,
  },
  processing: {
    label: "Processing",
    className: "bg-amber-950/60 text-amber-400 border-amber-800/50",
    icon: <Loader2 size={11} className="animate-spin" />,
  },
  ready: {
    label: "Ready",
    className: "bg-emerald-950/60 text-emerald-400 border-emerald-800/50",
    icon: <CheckCircle size={11} />,
  },
  failed: {
    label: "Failed",
    className: "bg-red-950/60 text-red-400 border-red-800/50",
    icon: <XCircle size={11} />,
  },
};

export function StatusBadge({ status }: { status: Status }) {
  const { label, className, icon } = config[status] ?? config.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full border ${className}`}
    >
      {icon}
      {label}
    </span>
  );
}
