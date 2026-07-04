import Link from "next/link";
import { Calendar, ArrowRight } from "lucide-react";
import { Meeting } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

export function MeetingCard({ meeting }: { meeting: Meeting }) {
  const date = meeting.meeting_date
    ? new Date(meeting.meeting_date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const uploaded = new Date(meeting.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  return (
    <Link
      href={`/meetings/${meeting.id}`}
      className="block bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-violet-500/50 hover:bg-slate-800/60 transition-all group"
    >
      <div className="flex items-start justify-between mb-3">
        <StatusBadge status={meeting.status} />
        <ArrowRight
          size={16}
          className="text-slate-600 group-hover:text-violet-400 transition-colors mt-0.5"
        />
      </div>
      <h3 className="font-semibold text-slate-100 text-base leading-tight mb-3 line-clamp-2">
        {meeting.title}
      </h3>
      <div className="flex items-center gap-1.5 text-slate-500 text-xs">
        <Calendar size={12} />
        <span>{date ?? `Uploaded ${uploaded}`}</span>
      </div>
    </Link>
  );
}
