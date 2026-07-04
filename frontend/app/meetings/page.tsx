"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { fetchMeetings } from "@/lib/api";
import { Meeting } from "@/lib/types";
import { MeetingCard } from "@/components/MeetingCard";
import { UploadModal } from "@/components/UploadModal";

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetchMeetings();
      setMeetings(data);
    } catch (e) {
      console.error("Failed to fetch meetings:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Poll every 3 s while any meeting is still being processed by Cognee.
  useEffect(() => {
    const stillProcessing = meetings.some((m) =>
      ["pending", "processing"].includes(m.status)
    );
    if (!stillProcessing) return;

    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [meetings, load]);

  const ready = meetings.filter((m) => m.status === "ready").length;

  return (
    <div>
      {/* Page header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-50">Meetings</h1>
          <p className="text-slate-400 mt-1 text-sm">
            {meetings.length === 0
              ? "No transcripts yet"
              : `${ready} of ${meetings.length} ready for memory queries`}
          </p>
        </div>
        <button
          onClick={() => setShowUpload(true)}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white px-4 py-2 rounded-lg font-medium text-sm transition-colors"
        >
          <Plus size={16} />
          Upload Meeting
        </button>
      </div>

      {/* States */}
      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <RefreshCw size={18} className="animate-spin mr-2" />
          Loading...
        </div>
      ) : meetings.length === 0 ? (
        <div className="text-center py-24">
          <p className="text-slate-400 font-medium">No meetings uploaded yet.</p>
          <p className="text-slate-600 text-sm mt-1">
            Upload 3 transcripts, then ask a question in Chat.
          </p>
          <button
            onClick={() => setShowUpload(true)}
            className="mt-6 bg-violet-600 hover:bg-violet-500 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Upload your first transcript
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {meetings.map((m) => (
            <MeetingCard key={m.id} meeting={m} />
          ))}
        </div>
      )}

      {/* Upload modal */}
      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onSuccess={async () => {
            setShowUpload(false);
            await load();
          }}
        />
      )}
    </div>
  );
}
