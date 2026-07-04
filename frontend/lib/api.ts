import type { Meeting, MeetingDetail, QueryResponse } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { detail?: string })?.detail ?? `Request failed: ${res.status}`
    );
  }
  return res.json() as Promise<T>;
}

export const fetchMeetings = () =>
  request<Meeting[]>("/api/meetings");

export const fetchMeeting = (id: string) =>
  request<MeetingDetail>(`/api/meetings/${id}`);

export const uploadMeeting = (formData: FormData) =>
  request<Meeting>("/api/meetings", { method: "POST", body: formData });

export const queryMeetings = (question: string) =>
  request<QueryResponse>("/api/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
