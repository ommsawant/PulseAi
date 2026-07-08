import { Send } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { sendChatMessage } from "@/services/pulseApi";
import type { ChatMessage } from "@/types/pulse";

const initialMessages: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content: "Hi, I can help you think through workload, blockers, or what support you need.",
    createdAt: new Date().toISOString()
  }
];

export function ChatPanel() {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [username, setUsername] = useState("Workstation User");

  useEffect(() => {
    async function getUsername() {
      try {
        // window.pulseAI is only available inside Electron; fall back gracefully in browser
        const osUsername = window.pulseAI
          ? await window.pulseAI.getUsername()
          : "Browser User";
        setUsername(osUsername);
      } catch (error) {
        console.error("Failed to get username in chat:", error);
      }
    }
    getUsername();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const content = draft.trim();
    if (!content) {
      return;
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "employee",
      content,
      createdAt: new Date().toISOString()
    };

    setDraft("");
    setMessages((current) => [...current, userMessage]);
    setIsSending(true);

    try {
      const response = await sendChatMessage(username, content);
      setMessages((current) => [...current, response]);
    } catch (error) {
      console.error("Failed to send chat message:", error);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Sorry, I'm having trouble connecting to the server right now. Please try again later.",
          createdAt: new Date().toISOString()
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex h-full min-h-[500px] flex-col">
      <div>
        <h1 className="text-xl font-semibold">Conversation</h1>
        <p className="mt-1 text-sm leading-5 text-ink/65">
          A lightweight helper. Chatting as <span className="font-bold text-ink">{username}</span>.
        </p>
      </div>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.map((message) => (
          <div
            className={`max-w-[86%] rounded-lg px-3 py-2 text-sm leading-5 ${
              message.role === "employee"
                ? "ml-auto bg-pulse text-white"
                : "bg-white text-ink shadow-sm"
            }`}
            key={message.id}
          >
            {message.content}
          </div>
        ))}
        {isSending && <div className="text-xs text-ink/55 animate-pulse">PulseAI is thinking...</div>}
      </div>

      <form className="mt-3 flex gap-2" onSubmit={handleSubmit}>
        <input
          className="h-11 min-w-0 flex-1 rounded-md border border-black/10 bg-white px-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-pulse"
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Type a quick note"
          value={draft}
        />
        <button
          className="grid h-11 w-11 place-items-center rounded-md bg-pulse text-white transition hover:bg-pulse/90 disabled:bg-ink/25"
          disabled={isSending || draft.trim().length === 0}
          title="Send message"
          type="submit"
        >
          <Send size={17} />
        </button>
      </form>
    </div>
  );
}
