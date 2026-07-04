"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Clock } from "lucide-react";
import { fetchMeeting } from "@/lib/api";
import { MeetingDetail } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export default function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [meeting, setMeeting] = useState<MeetingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetchMeeting(id)
      .then(setMeeting)
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="text-center py-24 text-slate-500">
        Loading meeting...
      </div>
    );
  }

  if (notFound || !meeting) {
    return (
      <div className="text-center py-24 text-slate-500">
        <p className="font-medium text-lg">Meeting not found</p>
        <button
          onClick={() => router.push("/meetings")}
          className="mt-4 text-violet-400 hover:text-violet-300 text-sm"
        >
          ← Back to meetings
        </button>
      </div>
    );
  }

  const meetingDate = meeting.meeting_date
    ? new Date(meeting.meeting_date).toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const processedAt = meeting.processed_at
    ? new Date(meeting.processed_at).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="max-w-3xl mx-auto">
      <button
        onClick={() => router.push("/meetings")}
        className="flex items-center gap-1.5 text-slate-400 hover:text-slate-200 mb-6 text-sm transition-colors"
      >
        <ArrowLeft size={15} />
        All meetings
      </button>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        {/* Title + badge */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <h1 className="text-xl font-bold text-slate-50 leading-tight">
            {meeting.title}
          </h1>
          <StatusBadge status={meeting.status} />
        </div>

        {/* Meta */}
        <div className="flex flex-wrap gap-4 text-sm text-slate-400 mb-6">
          {meetingDate && (
            <div className="flex items-center gap-1.5">
              <Calendar size={14} />
              {meetingDate}
            </div>
          )}
          {processedAt && (
            <div className="flex items-center gap-1.5">
              <Clock size={14} />
              Ingested into Cognee on {processedAt}
            </div>
          )}
        </div>

        {/* Transcript */}
        <div className="border-t border-slate-800 pt-6">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Transcript
          </h2>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 max-h-[60vh] overflow-y-auto">
            <pre className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed font-mono">
              {meeting.content}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
