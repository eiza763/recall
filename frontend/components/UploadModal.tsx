"use client";

import { useState, useRef } from "react";
import { X, Upload, FileText } from "lucide-react";
import { uploadMeeting } from "@/lib/api";

interface Props {
  onClose: () => void;
  onSuccess: () => void;
}

type Tab = "paste" | "file";

export function UploadModal({ onClose, onSuccess }: Props) {
  const [tab, setTab] = useState<Tab>("paste");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [date, setDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const validate = (): string => {
    if (!title.trim()) return "Meeting title is required.";
    if (tab === "paste" && !content.trim()) return "Transcript text is required.";
    if (tab === "file" && !file) return "Please select a .txt file.";
    return "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }

    setLoading(true);
    setError("");

    const fd = new FormData();
    fd.append("title", title.trim());
    if (date) fd.append("meeting_date", date);
    if (tab === "paste") {
      fd.append("content", content.trim());
    } else if (file) {
      fd.append("file", file);
    }

    try {
      await uploadMeeting(fd);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="font-semibold text-slate-100">Upload Transcript</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Meeting Title <span className="text-violet-400">*</span>
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q1 Strategy Review"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-violet-500 transition-colors"
            />
          </div>

          {/* Date (optional) */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Meeting Date{" "}
              <span className="text-slate-500 font-normal">(optional)</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 text-sm focus:outline-none focus:border-violet-500 transition-colors [color-scheme:dark]"
            />
          </div>

          {/* Tab switcher */}
          <div>
            <div className="flex gap-1 bg-slate-800 rounded-lg p-1 mb-3">
              {(["paste", "file"] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 flex items-center justify-center gap-1.5 text-sm font-medium py-1.5 rounded-md transition-colors ${
                    tab === t
                      ? "bg-slate-700 text-slate-100"
                      : "text-slate-400 hover:text-slate-300"
                  }`}
                >
                  {t === "paste" ? (
                    <FileText size={14} />
                  ) : (
                    <Upload size={14} />
                  )}
                  {t === "paste" ? "Paste Text" : "Upload .txt"}
                </button>
              ))}
            </div>

            {tab === "paste" ? (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste the meeting transcript here..."
                rows={8}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-violet-500 transition-colors resize-none font-mono"
              />
            ) : (
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-slate-700 rounded-lg p-8 text-center cursor-pointer hover:border-violet-500/50 transition-colors"
              >
                <Upload size={24} className="mx-auto text-slate-500 mb-2" />
                <p className="text-sm text-slate-400">
                  {file ? (
                    <span className="text-violet-300">{file.name}</span>
                  ) : (
                    "Click to select a .txt file"
                  )}
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>
            )}
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-violet-600 hover:bg-violet-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-medium py-2.5 rounded-lg transition-colors"
          >
            {loading ? "Uploading..." : "Upload & Process with Cognee"}
          </button>
        </form>
      </div>
    </div>
  );
}
