import { X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchActiveQuestion, submitPulseResponse } from "@/services/pulseApi";
import type { Question } from "@/types/pulse";

const reactions = [
  {
    option: 1,
    emoji: "🤩",
    label: "Great",
    headline: "That's amazing!",
    subtext: "So glad things are going well for you.",
    glassColor: "rgba(251,191,36,0.18)",
    borderColor: "rgba(251,191,36,0.55)",
    badgeBg: "rgba(251,191,36,0.22)",
    textColor: "text-amber-600",
    barColor: "#d97706",
  },
  {
    option: 2,
    emoji: "🙂",
    label: "Good",
    headline: "Good to hear!",
    subtext: "Keep up the great work — it shows.",
    glassColor: "rgba(52,211,153,0.18)",
    borderColor: "rgba(52,211,153,0.55)",
    badgeBg: "rgba(52,211,153,0.22)",
    textColor: "text-emerald-600",
    barColor: "#059669",
  },
  {
    option: 3,
    emoji: "😐",
    label: "Okay",
    headline: "Thanks for being honest.",
    subtext: "We appreciate knowing how you really feel.",
    glassColor: "rgba(56,189,248,0.18)",
    borderColor: "rgba(56,189,248,0.55)",
    badgeBg: "rgba(56,189,248,0.22)",
    textColor: "text-sky-600",
    barColor: "#0284c7",
  },
  {
    option: 4,
    emoji: "🙁",
    label: "Not Happy",
    headline: "We hear you.",
    subtext: "Your feedback helps us make things better.",
    glassColor: "rgba(167,139,250,0.18)",
    borderColor: "rgba(167,139,250,0.55)",
    badgeBg: "rgba(167,139,250,0.22)",
    textColor: "text-violet-600",
    barColor: "#7c3aed",
  },
] as const;

type Phase = "loading" | "ready" | "saving" | "feedback" | "error" | "exiting" | "hidden";

const AUTO_DISMISS_MS = 15_000;
const FEEDBACK_MS = 1_800;
const EXIT_ANIMATION_MS = 180;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function MoodPanel() {
  const [question, setQuestion] = useState<Question | null>(null);
  const [username, setUsername] = useState("Workstation User");
  const [phase, setPhase] = useState<Phase>("loading");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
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
        const user = window.pulseAI
          ? await window.pulseAI.getUsername()
          : "Browser User";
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

  // Derive the selected reaction data for the feedback overlay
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
      className={`notification-panel relative w-full overflow-hidden rounded-lg border border-pulse/20 bg-[linear-gradient(145deg,#f7fbfb_0%,#edf7f5_55%,#fff7e8_100%)] shadow-[0_18px_50px_rgba(23,32,42,0.22),inset_0_1px_0_rgba(255,255,255,0.78)] ${
        phase === "exiting" ? "notification-exit" : "notification-enter"
      }`}
      data-phase={phase}
      onFocusCapture={cancelAutoDismiss}
      onKeyDown={cancelAutoDismiss}
      onPointerDown={cancelAutoDismiss}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-pulse via-emerald-400 to-gold" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-9 -top-12 h-32 w-32 rounded-full bg-pulse/18 blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-14 left-4 h-28 w-28 rounded-full bg-gold/18 blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-3 top-1.5 h-px bg-white/75" />

      {/* ── Feedback overlay ─────────────────────────────────────── */}
      {phase === "feedback" && selectedReaction && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-5 py-6"
          style={{
            background: selectedReaction.glassColor,
            backdropFilter: "blur(10px) saturate(1.6)",
            WebkitBackdropFilter: "blur(10px) saturate(1.6)",
            boxShadow: `inset 0 0 0 1.5px ${selectedReaction.borderColor}`,
          }}
          aria-live="assertive"
        >
          {/* Bouncing emoji */}
          <span
            key={selectedReaction.option}
            className="feedback-emoji leading-none drop-shadow-lg"
            style={{ fontSize: "56px" }}
            aria-hidden="true"
          >
            {selectedReaction.emoji}
          </span>

          {/* Pill badge + text block */}
          <div className="feedback-text flex flex-col items-center gap-1.5 text-center">
            {/* Coloured badge pill */}
            <span
              className={`inline-block rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest ${selectedReaction.textColor}`}
              style={{ background: selectedReaction.badgeBg }}
            >
              {selectedReaction.label}
            </span>

            {/* Headline */}
            <p className={`text-base font-extrabold leading-tight tracking-tight ${selectedReaction.textColor}`}>
              {selectedReaction.headline}
            </p>

            {/* Subtext */}
            <p className="text-xs font-medium leading-[1.45] text-ink/70">
              {selectedReaction.subtext}
            </p>
          </div>

          {/* Progress bar */}
          <div className="feedback-text mt-1 h-[3px] w-28 overflow-hidden rounded-full bg-black/10">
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

      {/* ── Header / question ────────────────────────────────────── */}
      <div className="relative z-[1] flex min-h-[76px] items-start gap-3 px-4 pb-2 pt-5">
        <h1 className="drag-region question-clamp min-w-0 flex-1 text-sm font-semibold leading-5 text-ink">
          {questionText}
        </h1>
        <button
          aria-label="Close feedback notification"
          className="no-drag grid h-7 w-7 shrink-0 place-items-center rounded-md border border-pulse/10 bg-white/50 text-ink/50 outline-none transition hover:border-pulse/25 hover:bg-white hover:text-ink focus-visible:ring-2 focus-visible:ring-pulse focus-visible:ring-offset-2"
          onClick={dismiss}
          title="Close"
          type="button"
        >
          <X aria-hidden="true" size={16} />
        </button>
      </div>

      {/* ── Emoji reaction buttons ────────────────────────────────── */}
      <div className="relative z-[1] grid grid-cols-4 gap-1.5 px-3 py-2" role="group" aria-label="Choose a reaction">
        {reactions.map((reaction) => {
          const isSelected = selectedOption === reaction.option;

          return (
            <button
              aria-label={`${reaction.emoji} ${reaction.label}`}
              aria-pressed={isSelected}
              className={`flex h-14 min-w-0 flex-col items-center justify-center rounded-md border shadow-sm outline-none transition duration-150 focus-visible:ring-2 focus-visible:ring-pulse focus-visible:ring-offset-2 ${
                isSelected
                  ? "scale-[1.04] border-pulse bg-pulse/15 text-pulse shadow-[0_10px_24px_rgba(47,125,126,0.16)]"
                  : "border-pulse/10 bg-white/85 text-ink shadow-[0_8px_18px_rgba(23,32,42,0.08)] hover:border-pulse/35 hover:bg-white hover:shadow-[0_12px_24px_rgba(23,32,42,0.12)]"
              }`}
              disabled={isBusy || !question}
              key={reaction.option}
              onClick={() => void handleReaction(reaction.option)}
              type="button"
            >
              <span aria-hidden="true" className="text-[27px] leading-none">
                {reaction.emoji}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Footer / skip ────────────────────────────────────────── */}
      <div className="relative z-[1] flex h-10 items-center justify-end border-t border-pulse/10 bg-white/45 px-3">
        <button
          className="rounded-md px-2.5 py-1 text-xs font-semibold text-ink/60 outline-none transition hover:bg-white hover:text-ink focus-visible:ring-2 focus-visible:ring-pulse focus-visible:ring-offset-1 disabled:opacity-40"
          disabled={isBusy || !question}
          onClick={() => void handleSkip()}
          type="button"
        >
          Skip
        </button>
      </div>
    </section>
  );
}
