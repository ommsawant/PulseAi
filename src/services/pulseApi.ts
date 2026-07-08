import type { ChatMessage, Question } from "@/types/pulse";

const API_BASE = "http://localhost:5000/api";

export async function fetchActiveQuestion(
  username?: string,
  excludedQuestionIds: number[] = []
): Promise<Question | null> {
  const query = new URLSearchParams();
  if (username) query.set("username", username);
  if (excludedQuestionIds.length > 0) query.set("exclude", excludedQuestionIds.join(","));

  const url = `${API_BASE}/questions/active${query.size > 0 ? `?${query}` : ""}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to fetch active pulse question");
  }
  const data = await response.json();
  return data || null;
}

export async function submitPulseResponse(
  questionId: number,
  username: string,
  selectedOption: number
): Promise<void> {
  const response = await fetch(`${API_BASE}/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      question_id: questionId,
      username,
      selected_option: selectedOption
    })
  });

  if (!response.ok) {
    throw new Error("Failed to submit pulse response");
  }
}

export async function sendChatMessage(username: string, content: string): Promise<ChatMessage> {
  const response = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      username,
      content
    })
  });

  if (!response.ok) {
    throw new Error("Failed to send chat message");
  }

  const data = await response.json();
  return {
    id: data.id,
    role: data.role === "employee" ? "employee" : "assistant",
    content: data.content,
    createdAt: data.created_at
  };
}
