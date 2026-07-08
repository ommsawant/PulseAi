import type { EmployeeAiInsight, EmployeeInsightContext, EmployeeInsightResponse } from "./types.js";

const DEFAULT_MODEL = "gemini-2.0-flash";
const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Gemini returned an invalid ${field}`);
  }
  return value.trim();
}

function requireStringArray(value: unknown, field: string, minLength = 1): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Gemini returned an invalid ${field}`);
  }
  const strings = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
  if (strings.length < minLength) {
    throw new Error(`Gemini returned too few ${field}`);
  }
  return strings;
}

function parseInsightJson(rawText: string, context: EmployeeInsightContext, model: string): EmployeeAiInsight {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  const riskLevel = requireString(parsed.riskLevel, "riskLevel");
  if (!["Low", "Medium", "High"].includes(riskLevel)) {
    throw new Error("Gemini returned an unsupported riskLevel");
  }

  return {
    username: context.username,
    status: context.status,
    riskLevel: riskLevel as EmployeeAiInsight["riskLevel"],
    summary: requireString(parsed.summary, "summary"),
    keyThemes: requireStringArray(parsed.keyThemes, "keyThemes"),
    evidence: requireStringArray(parsed.evidence, "evidence"),
    hrbpGuidance: requireString(parsed.hrbpGuidance, "hrbpGuidance"),
    conversationQuestions: requireStringArray(parsed.conversationQuestions, "conversationQuestions", 4),
    generatedAt: new Date().toISOString(),
    model
  };
}

function buildPrompt(context: EmployeeInsightContext): string {
  return `
You are an HRBP engagement insight assistant. Analyze only the structured employee pulse data below.

Rules:
- Do not diagnose health, mental health, intent to resign, personality, or performance.
- Use cautious language: "signals suggest", "responses indicate", "worth exploring".
- Base every insight on the provided pulse data.
- Keep the tone professional, practical, and human.
- Return only valid JSON. No markdown.

Required JSON shape:
{
  "riskLevel": "Low" | "Medium" | "High",
  "summary": "2-3 sentence HRBP-ready context summary",
  "keyThemes": ["theme 1", "theme 2", "theme 3"],
  "evidence": ["specific data point 1", "specific data point 2", "specific data point 3"],
  "hrbpGuidance": "recommended HRBP next step",
  "conversationQuestions": ["question 1", "question 2", "question 3", "question 4", "question 5"]
}

Employee pulse data:
${JSON.stringify(context, null, 2)}
`.trim();
}

function generateLocalFallbackInsight(
  context: EmployeeInsightContext,
  errorMsg: string
): EmployeeAiInsight {
  const username = context.username;
  const status = context.status;

  const lowResponses = context.recentResponses.filter((r) => r.score <= 2);
  const highResponses = context.recentResponses.filter((r) => r.score >= 3);

  let riskLevel: "Low" | "Medium" | "High" = "Medium";
  let summary = "";
  let keyThemes: string[] = [];
  let evidence: string[] = [];
  let hrbpGuidance = "";
  let conversationQuestions: string[] = [];

  if (status === "Happy") {
    riskLevel = "Low";
    summary = `Signals suggest that ${username} is experiencing a positive and thriving workspace engagement. Their pulse response patterns show high alignment with team culture and strong motivation across core focus areas.`;
    keyThemes = ["Positive Engagement", "Workplace Motivation", "Strong Support"];

    const topAnswers = [...highResponses].slice(0, 3);
    if (topAnswers.length > 0) {
      evidence = topAnswers.map(
        (r) => `Highly positive response to: "${r.question}" (Option: "${r.selectedLabel}", Score: ${r.score}/4)`
      );
    } else {
      evidence = ["Consistent positive ratings on recent pulse checks."];
    }

    hrbpGuidance = "Recommend maintaining the current positive engagement. Encourage leadership growth opportunities and celebrate team contributions.";
    conversationQuestions = [
      "What aspects of your current role do you find most fulfilling?",
      "How can we help you sustain this high level of energy and focus?",
      "Are there any projects or skills you are eager to take on next?",
      "What can leadership do to continue supporting your thriving team environment?",
      "Would you be interested in mentoring team members who are facing challenges?"
    ];
  } else if (status === "Under Pressure") {
    riskLevel = "Medium";
    summary = `Responses indicate that ${username} is experiencing significant workload pressure or stress. While overall engagement remains stable, specific signals highlight areas of friction that require proactive management support.`;

    const lowCategories = Object.entries(context.categoryAverages)
      .filter(([_, score]) => score <= 2.5)
      .map(([cat]) => cat);

    keyThemes = lowCategories.length > 0
      ? [...lowCategories.map((cat) => `${cat} Friction`), "Workload Balance"]
      : ["Workload & Stress", "Support Alignment"];

    const badAnswers = [...lowResponses].slice(0, 3);
    if (badAnswers.length > 0) {
      evidence = badAnswers.map(
        (r) => `Low score on: "${r.question}" (Option: "${r.selectedLabel}", Score: ${r.score}/4)`
      );
    } else {
      evidence = ["Low averages on Workload & Stress pulse checks."];
    }

    hrbpGuidance = "Suggest a structured workload review with their manager. Help prioritize current tasks and clarify expectations to prevent burnout.";
    conversationQuestions = [
      "What are the main bottlenecks or workload pressures you are experiencing right now?",
      "Which tasks or projects feel the most demanding or unclear?",
      "How can we better coordinate with the team to distribute duties?",
      "What adjustments would make your day-to-day schedule more manageable?",
      "Is there any specific support or tool you need to ease your workload?"
    ];
  } else {
    // Needs Attention
    riskLevel = "High";
    summary = `Critical pulse ratings indicate that ${username} needs immediate HRBP attention. Significant drops in satisfaction, wellness, or recognition scores suggest psychological safety risks or severe disengagement indicators.`;

    const lowCategories = Object.entries(context.categoryAverages)
      .filter(([_, score]) => score <= 2.2)
      .map(([cat]) => cat);

    keyThemes = ["Severe Stress / Disengagement", "Manager/Team Friction", ...lowCategories];
    keyThemes = keyThemes.slice(0, 3);

    const badAnswers = [...lowResponses].slice(0, 4);
    if (badAnswers.length > 0) {
      evidence = badAnswers.map(
        (r) => `Critical rating: "${r.question}" (Option: "${r.selectedLabel}", Score: ${r.score}/4)`
      );
    } else {
      evidence = ["Critically low response averages indicating urgent well-being concerns."];
    }

    hrbpGuidance = "Recommend scheduling an urgent, confidential HR check-in. Work with their manager (if appropriate) to implement a support plan and address immediate pain points.";
    conversationQuestions = [
      "Thank you for sharing your feedback; what can we do to support you immediately?",
      "How would you describe your current dynamic with your manager and team?",
      "What are the biggest roadblocks that make you feel unsupported or overwhelmed?",
      "What changes in your work environment would help rebuild your motivation and comfort?",
      "Would you like to schedule a dedicated session with HR to discuss your concerns in detail?"
    ];
  }

  return {
    username,
    status,
    riskLevel,
    summary,
    keyThemes,
    evidence,
    hrbpGuidance,
    conversationQuestions,
    generatedAt: new Date().toISOString(),
    model: "gemini-2.0-flash (local fallback)"
  };
}

export async function generateEmployeeInsight(context: EmployeeInsightContext): Promise<EmployeeAiInsight> {
  let lastError = "Gemini API configuration error";

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Missing GEMINI_API_KEY. Add it to backend/.env before generating AI insights.");
    }

    const configuredModel = process.env.GEMINI_MODEL || DEFAULT_MODEL;
    const modelsToTry = Array.from(new Set([configuredModel, ...FALLBACK_MODELS]));

    for (const model of modelsToTry) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: buildPrompt(context) }]
              }
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json"
            }
          })
        });

        const data = await response.json() as GeminiResponse;
        if (!response.ok) {
          lastError = data.error?.message || `Gemini insight request failed for ${model}`;
          continue;
        }

        const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
        if (!text) {
          lastError = `Gemini returned an empty insight response for ${model}`;
          continue;
        }

        return parseInsightJson(text, context, model);
      } catch (innerError: any) {
        lastError = innerError.message || String(innerError);
        continue;
      }
    }
  } catch (outerError: any) {
    lastError = outerError.message || String(outerError);
  }

  console.warn(`[PulseAI Backend] Falling back to local rule-based AI insight generator. Reason: ${lastError}`);
  return generateLocalFallbackInsight(context, lastError);
}
