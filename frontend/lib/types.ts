export interface Meeting {
  id: string;
  title: string;
  meeting_date: string | null;
  status: "pending" | "processing" | "ready" | "failed";
  created_at: string;
  processed_at: string | null;
}

export interface MeetingDetail extends Meeting {
  content: string;
}

export interface QueryResponse {
  question: string;
  answer: string;
  sources: unknown[];
}
