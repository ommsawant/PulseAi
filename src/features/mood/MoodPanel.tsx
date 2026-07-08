import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchActiveQuestion, submitPulseResponse } from "@/services/pulseApi";
import type { Question } from "@/types/pulse";

const reactions = [
  {
    option: 1,
    emoji: "🤩",
    label: "Great",
    headline: "That's wonderful!",
    subtext: "So glad things are going well for you.",
    accentColor: "#F59E0B",
    accentBg: "rgba(251,191,36,0.10)",
    accentBorder: "rgba(251,191,36,0.50)",
    glowColor: "rgba(251,191,36,0.22)",
    badgeBg: "rgba(251,191,36,0.15)",
    textColor: "#B45309",
    barColor: "#D97706",
  },
  {
    option: 2,
    emoji: "🙂",
    label: "Good",
    headline: "Good to hear!",
    subtext: "Keep up the great work — it shows.",
    accentColor: "#10B981",
    accentBg: "rgba(16,185,129,0.10)",
    accentBorder: "rgba(16,185,129,0.50)",
    glowColor: "rgba(16,185,129,0.20)",
    badgeBg: "rgba(16,185,129,0.15)",
    textColor: "#065F46",
    barColor: "#059669",
  },
  {
    option: 3,
    emoji: "😐",
    label: "Okay",
    headline: "Thanks for sharing.",
    subtext: "We appreciate your honest feedback.",
    accentColor: "#3B82F6",
    accentBg: "rgba(59,130,246,0.10)",
    accentBorder: "rgba(59,130,246,0.50)",
    glowColor: "rgba(59,130,246,0.18)",
    badgeBg: "rgba(59,130,246,0.12)",
    textColor: "#1D4ED8",
    barColor: "#2563EB",
  },
  {
    option: 4,
    emoji: "🙁",
    label: "Tough Day",
    headline: "We hear you.",
    subtext: "Your feedback helps us support you better.",
    accentColor: "#8B5CF6",
    accentBg: "rgba(139,92,246,0.10)",
    accentBorder: "rgba(139,92,246,0.50)",
    glowColor: "rgba(139,92,246,0.18)",
    badgeBg: "rgba(139,92,246,0.12)",
    textColor: "#5B21B6",
    barColor: "#7C3AED",
  },
] as const;

// Maps a question category to a short, always-accurate subheader label.
function getCategoryLabel(category: string): string {
  const c = category.toLowerCase();
  if (c.includes("manager"))         return "About your manager";
  if (c.includes("workload") || c.includes("work load")) return "About your workload";
  if (c.includes("team"))            return "About your team";
  if (c.includes("wellbeing") || c.includes("wellness") || c.includes("well-being")) return "About your wellbeing";
  if (c.includes("recogni"))         return "About recognition";
  if (c.includes("growth") || c.includes("career") || c.includes("learning")) return "About your growth";
  if (c.includes("communicat"))      return "About communication";
  if (c.includes("environment") || c.includes("workplace")) return "About your workplace";
  if (c.includes("mood") || c.includes("feeling") || c.includes("emotion")) return "How are you feeling?";
  if (c.includes("engag"))           return "About your engagement";
  if (c.includes("stress") || c.includes("burnout")) return "About your stress level";
  return "Share your feedback";
}

// Pulls the question's own option label for each tile.
// Falls back to the hardcoded reaction label while still loading.
function getOptionLabel(question: Question | null, option: number, fallback: string): string {
  if (!question) return fallback;
  const key = `option${option}_label` as keyof Question;
  const val = question[key];
  return typeof val === "string" && val.trim() ? val.trim() : fallback;
}


type Phase = "loading" | "ready" | "saving" | "feedback" | "error" | "exiting" | "hidden";

const AUTO_DISMISS_MS = 15_000;
const FEEDBACK_MS = 2_000;
const EXIT_ANIMATION_MS = 220;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function MoodPanel() {
  const [question, setQuestion] = useState<Question | null>(null);
  const [username, setUsername] = useState("Workstation User");
  const [phase, setPhase] = useState<Phase>("loading");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hoveredOption, setHoveredOption] = useState<number | null>(null);
  const [animatedOption, setAnimatedOption] = useState<number | null>(null);
  const [questionsAnsweredCount, setQuestionsAnsweredCount] = useState(0);
  const autoDismissTimer = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);
  const hasInteracted = useRef(false);
  const excludedQuestionIds = useRef<number[]>([]);

  const clearAutoDismiss = useCallback(() => {
    if (autoDismissTimer.current !== null) {
      window.clearTimeout(autoDismissTimer.current);
      autoDismissTimer.current = null;
    }
  }, []);

  const cancelAutoDismiss = useCallback(() => {
    hasInteracted.current = true;
    clearAutoDismiss();
  }, [clearAutoDismiss]);

  const dismiss = useCallback(() => {
    clearAutoDismiss();
    setPhase("exiting");
    exitTimer.current = window.setTimeout(() => {
      setPhase("hidden");
      if (window.pulseAI) void window.pulseAI.snoozeWidget(3);
    }, EXIT_ANIMATION_MS);
  }, [clearAutoDismiss]);

  const loadQuestion = useCallback(async (user: string) => {
    const nextQuestion = await fetchActiveQuestion(user, excludedQuestionIds.current);
    setQuestion(nextQuestion);
    setSelectedOption(null);
    setPhase("ready");
  }, []);

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const user = window.pulseAI ? await window.pulseAI.getUsername() : "Browser User";
        if (!active) return;
        setUsername(user);
        await loadQuestion(user);
      } catch (error) {
        console.error("Failed to load pulse notification:", error);
        if (active) setPhase("error");
      }
    }
    void initialize();
    return () => {
      active = false;
      clearAutoDismiss();
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    };
  }, [clearAutoDismiss, loadQuestion]);

  useEffect(() => {
    if (phase !== "ready" || hasInteracted.current) return;
    autoDismissTimer.current = window.setTimeout(dismiss, AUTO_DISMISS_MS);
    return clearAutoDismiss;
  }, [clearAutoDismiss, dismiss, phase]);

  const moveToNextQuestion = async (currentQuestionId: number) => {
    excludedQuestionIds.current = [...excludedQuestionIds.current, currentQuestionId];
    await loadQuestion(username);
  };

  const handleReaction = async (option: number) => {
    if (!question || phase !== "ready") return;
    cancelAutoDismiss();
    setSelectedOption(option);
    setPhase("saving");
    const nextCount = questionsAnsweredCount + 1;
    setQuestionsAnsweredCount(nextCount);
    try {
      await submitPulseResponse(question.id, username, option);
      setPhase("feedback");
      await wait(FEEDBACK_MS);
      if (nextCount >= 2) {
        dismiss();
      } else {
        await moveToNextQuestion(question.id);
      }
    } catch (error) {
      console.error("Failed to submit pulse response:", error);
      setPhase("error");
    }
  };

  const handleSkip = async () => {
    if (!question || phase !== "ready") return;
    cancelAutoDismiss();
    const nextCount = questionsAnsweredCount + 1;
    setQuestionsAnsweredCount(nextCount);
    if (nextCount >= 2) {
      dismiss();
      return;
    }
    setPhase("loading");
    try {
      await moveToNextQuestion(question.id);
    } catch (error) {
      console.error("Failed to skip pulse question:", error);
      setPhase("error");
    }
  };

  if (phase === "hidden") return null;

  const selectedReaction = reactions.find((r) => r.option === selectedOption) ?? null;
  const questionText =
    phase === "error"
      ? "We couldn't load your pulse question. Please try again later."
      : question?.text || "You're all caught up for now.";
  const isBusy = phase !== "ready";

  return (
    <section
      aria-label="PulseAI feedback notification"
      aria-live="polite"
      className={`notification-panel relative w-full overflow-hidden rounded-2xl bg-white ${
        phase === "exiting" ? "notification-exit" : "notification-enter"
      }`}
      style={{
        boxShadow:
          "0 4px 6px -1px rgba(0,0,0,0.07), 0 20px 40px -8px rgba(23,32,42,0.18), 0 0 0 1px rgba(23,32,42,0.07)",
      }}
      data-phase={phase}
      onFocusCapture={cancelAutoDismiss}
      onKeyDown={cancelAutoDismiss}
      onPointerDown={cancelAutoDismiss}
    >
      {/* Top accent gradient bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] rounded-t-2xl"
        style={{
          background: "linear-gradient(90deg, #2F7D7E 0%, #34D399 45%, #D99A36 100%)",
        }}
      />

      {/* ── Feedback overlay ──────────────────────────────────────── */}
      {phase === "feedback" && selectedReaction && (
        <div
          className="feedback-overlay absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 px-5"
          style={{
            background: `linear-gradient(145deg, ${selectedReaction.accentBg}, rgba(255,255,255,0.97))`,
          }}
          aria-live="assertive"
        >
          {/* Sparkle ring */}
          <div className="feedback-sparkle-ring" aria-hidden="true">
            <span
              className="feedback-emoji-big"
              style={{ fontSize: "52px", lineHeight: 1 }}
            >
              {selectedReaction.emoji}
            </span>
          </div>

          {/* Check badge */}
          <div className="feedback-check-wrap" aria-hidden="true">
            <div
              className="feedback-check-badge"
              style={{ background: selectedReaction.accentColor }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M2 6l3 3 5-5"
                  stroke="white"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Text */}
          <div className="feedback-text-block flex flex-col items-center gap-1 text-center">
            <p
              className="text-[15px] font-bold leading-tight"
              style={{ color: selectedReaction.textColor }}
            >
              {selectedReaction.headline}
            </p>
            <p className="text-[11.5px] font-medium leading-relaxed text-slate-500">
              {selectedReaction.subtext}
            </p>
          </div>

          {/* Progress bar */}
          <div className="feedback-text-block mt-0.5 h-[3px] w-24 overflow-hidden rounded-full bg-black/8">
            <div
              className="h-full rounded-full"
              style={{
                backgroundColor: selectedReaction.barColor,
                animation: `feedback-progress-bar ${FEEDBACK_MS}ms linear both`,
              }}
            />
          </div>
        </div>
      )}

      {/* ── Loading shimmer ───────────────────────────────────────── */}
      {phase === "loading" && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/90">
          <div className="pulse-dots" aria-label="Loading…">
            <span /><span /><span />
          </div>
        </div>
      )}

      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="relative z-[1] flex items-start gap-3 px-4 pb-1 pt-5">
        {/* PulseAI brand mark */}
        <div
          aria-hidden="true"
          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
          style={{ background: "linear-gradient(135deg, #2F7D7E 0%, #34D399 100%)" }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path
              d="M1 6h2l2-4 2 8 2-4h2"
              stroke="white"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h1 className="drag-region question-clamp min-w-0 flex-1 text-[13px] font-semibold leading-[1.45] text-slate-800">
          {questionText}
        </h1>

        <button
          aria-label="Close feedback notification"
          className="no-drag close-btn ml-0.5 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg text-slate-400 outline-none transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-pulse focus-visible:ring-offset-2"
          onClick={dismiss}
          title="Close"
          type="button"
        >
          <X aria-hidden="true" size={13} strokeWidth={2.2} />
        </button>
      </div>

      {/* ── Subheader label (contextual to question category) ────── */}
      <p className="relative z-[1] px-4 pb-2.5 pt-0.5 text-[11px] font-medium text-slate-400 tracking-wide uppercase">
        {question ? getCategoryLabel(question.category) : "Share your feedback"}
      </p>

      {/* ── Emoji reaction grid ──────────────────────────────────── */}
      <div
        className="relative z-[1] grid grid-cols-4 gap-2 px-3 pb-3"
        role="group"
        aria-label="Choose a reaction"
      >
        {reactions.map((reaction) => {
          const isSelected = selectedOption === reaction.option;
          const isHovered = hoveredOption === reaction.option;

          return (
            <button
              aria-label={`${reaction.emoji} ${reaction.label}`}
              aria-pressed={isSelected}
              className="reaction-btn group relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 outline-none focus-visible:ring-2 focus-visible:ring-pulse focus-visible:ring-offset-2"
              style={{
                background: isSelected
                  ? reaction.accentBg
                  : isHovered
                  ? "rgba(248,250,252,1)"
                  : "rgba(248,250,252,0.7)",
                border: isSelected
                  ? `1.5px solid ${reaction.accentBorder}`
                  : "1.5px solid rgba(226,232,240,0.8)",
                boxShadow: isSelected
                  ? `0 4px 16px ${reaction.glowColor}, 0 1px 3px rgba(0,0,0,0.06)`
                  : isHovered
                  ? "0 4px 12px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.06)"
                  : "0 1px 3px rgba(0,0,0,0.04)",
                transform: isSelected
                  ? "scale(1.05) translateY(-2px)"
                  : isHovered
                  ? "translateY(-2px)"
                  : "translateY(0)",
                transition:
                  "transform 160ms cubic-bezier(0.34,1.56,0.64,1), box-shadow 160ms ease, background 120ms ease, border-color 120ms ease",
              }}
              disabled={isBusy || !question}
              key={reaction.option}
              onClick={() => {
                setAnimatedOption(reaction.option);
                setTimeout(() => setAnimatedOption(null), 300);
                void handleReaction(reaction.option);
              }}
              onMouseEnter={() => setHoveredOption(reaction.option)}
              onMouseLeave={() => setHoveredOption(null)}
              type="button"
            >
              {/* Selected indicator dot */}
              {isSelected && (
                <span
                  className="reaction-selected-dot absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
                  style={{ background: reaction.accentColor }}
                  aria-hidden="true"
                />
              )}

              {/* Emoji — idle float wrapper + hover transform */}
              <span
                className="emoji-idle-wrap"
                style={{ animationDelay: `${reaction.option * 0.18}s` }}
                aria-hidden="true"
              >
                <span
                  className="leading-none"
                  style={{
                    fontSize: "23px",
                    display: "block",
                    lineHeight: 1,
                    filter: isBusy && !isSelected ? "grayscale(0.3)" : "none",
                    transform:
                      animatedOption === reaction.option
                        ? "scale(1.35) rotate(-6deg)"
                        : isHovered && !isSelected
                        ? "scale(1.18) rotate(-4deg)"
                        : "scale(1) rotate(0deg)",
                    transition: "transform 220ms cubic-bezier(0.34,1.56,0.64,1), filter 150ms ease",
                  }}
                  aria-hidden="true"
                >
                  {reaction.emoji}
                </span>
              </span>

              {/* Label — dynamic from question, fallback to reaction.label */}
              <span
                className="line-clamp-2 max-w-full px-0.5 text-center text-[9.5px] font-semibold leading-tight tracking-wide"
                style={{
                  color: isSelected ? reaction.textColor : "#94A3B8",
                  transition: "color 150ms ease",
                }}
                title={getOptionLabel(question, reaction.option, reaction.label)}
              >
                {getOptionLabel(question, reaction.option, reaction.label)}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Footer ───────────────────────────────────────────────── */}
      <div
        className="relative z-[1] flex h-9 items-center justify-between border-t px-3"
        style={{ borderColor: "rgba(226,232,240,0.6)", background: "rgba(248,250,252,0.5)" }}
      >
        <span className="text-[10.5px] font-medium text-slate-300 select-none">
          Pulse Check
        </span>
        <button
          className="skip-btn rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-400 outline-none transition-all duration-150 hover:bg-slate-100 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-pulse focus-visible:ring-offset-1 disabled:opacity-30"
          disabled={isBusy || !question}
          onClick={() => void handleSkip()}
          type="button"
        >
          Skip →
        </button>
      </div>
    </section>
  );
}
