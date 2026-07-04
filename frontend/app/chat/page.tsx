"use client";

import { useState, useRef, useEffect } from "react";
import { Send, BrainCircuit, Loader2 } from "lucide-react";
import { queryMeetings } from "@/lib/api";

interface ChatMessage {
  question: string;
  answer: string;
  sources: string[];
}

const EXAMPLES = [
  "What did we decide about the payment provider?",
  "What action items are still open?",
  "What were the main blockers discussed?",
  "Summarize all decisions made so far.",
];

export default function ChatPage() {
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, loading]);

  const ask = async (override?: string) => {
    const text = (override ?? question).trim();
    if (!text || loading) return;

    setLoading(true);
    setError("");
    setQuestion("");

    try {
      const res = await queryMeetings(text);
      setHistory((prev) => [
        ...prev,
        { question: text, answer: res.answer, sources: res.sources },
      ]);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Query failed. Make sure the backend is running."
      );
    } finally {
      setLoading(false);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      ask();
    }
  };

  return (
    <div className="max-w-3xl mx-auto flex flex-col" style={{ minHeight: "calc(100vh - 8rem)" }}>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-50">Memory Chat</h1>
        <p className="text-slate-400 mt-1 text-sm">
          Ask anything across all your meetings. Cognee uses{" "}
          <span className="text-violet-400 font-mono">GRAPH_COMPLETION</span> to
          traverse entity relationships — not just keyword search.
        </p>
      </div>

      {/* Chat area */}
      <div className="flex-1 space-y-5 mb-4">
        {/* Empty state — example prompts */}
        {history.length === 0 && !loading && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4 text-violet-400">
              <BrainCircuit size={18} />
              <span className="font-medium text-sm">Try one of these questions</span>
            </div>
            <div className="space-y-2">
              {EXAMPLES.map((q) => (
                <button
                  key={q}
                  onClick={() => ask(q)}
                  className="block w-full text-left text-sm text-slate-300 hover:text-violet-200 bg-slate-800 hover:bg-slate-800/60 border border-slate-700 hover:border-violet-500/40 rounded-lg px-4 py-2.5 transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Conversation */}
        {history.map((item, i) => (
          <div key={i} className="space-y-3">
            {/* User question (right-aligned) */}
            <div className="flex justify-end">
              <div className="bg-violet-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm max-w-[80%] leading-relaxed">
                {item.question}
              </div>
            </div>

            {/* Cognee answer (left-aligned) */}
            <div className="flex justify-start gap-2">
              <div className="w-7 h-7 rounded-full bg-violet-950 border border-violet-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                <BrainCircuit size={14} className="text-violet-400" />
              </div>
              <div className="max-w-[85%] space-y-2">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {item.answer}
                </div>
                {item.sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 px-1">
                    <span className="text-[11px] text-slate-500 uppercase tracking-wide">
                      Sources:
                    </span>
                    {item.sources.map((source) => (
                      <span
                        key={source}
                        className="text-xs text-violet-300 bg-violet-950/50 border border-violet-800/60 rounded-full px-2.5 py-0.5"
                      >
                        {source}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {loading && (
          <div className="flex justify-start gap-2">
            <div className="w-7 h-7 rounded-full bg-violet-950 border border-violet-800 flex items-center justify-center flex-shrink-0">
              <BrainCircuit size={14} className="text-violet-400" />
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-sm px-4 py-3">
              <Loader2 size={16} className="animate-spin text-violet-400" />
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <p className="text-red-400 text-sm text-center bg-red-950/30 border border-red-900/50 rounded-lg px-4 py-3">
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar — sticky at bottom */}
      <div className="sticky bottom-4 bg-slate-950/90 backdrop-blur-sm pt-3">
        <div className="flex gap-2 bg-slate-900 border border-slate-700 rounded-2xl p-2 focus-within:border-violet-500/60 transition-colors">
          <textarea
            ref={textareaRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask about your meetings... (Enter to send, Shift+Enter for newline)"
            rows={1}
            style={{ maxHeight: "120px" }}
            className="flex-1 bg-transparent text-slate-100 placeholder-slate-500 text-sm px-2 py-1.5 resize-none focus:outline-none leading-relaxed"
          />
          <button
            onClick={() => ask()}
            disabled={!question.trim() || loading}
            className="self-end bg-violet-600 hover:bg-violet-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-xl p-2.5 transition-colors"
          >
            <Send size={16} />
          </button>
        </div>
        <p className="text-center text-slate-700 text-xs mt-2">
          Cognee · GRAPH_COMPLETION · Groq llama-3.3-70b-versatile
        </p>
      </div>
    </div>
  );
}
