import express from "express";
import cors from "cors";
import { loadLocalEnv } from "./env.js";
import {
  getDatabase,
  getActiveQuestion,
  getAllQuestions,
  createQuestion,
  activateQuestion,
  submitResponse,
  getAllResponses,
  getAnalytics,
  saveChatMessage,
  getChatMessages,
  getTodayResponseCount,
  getEmployeeInsightContext,
  getCachedEmployeeInsight,
  saveEmployeeInsight,
  getEmployeeTemporalAnalysis,
  markHrbpEngagement
} from "./database.js";
import { generateEmployeeInsight } from "./aiInsight.js";
import type { ChatMessage } from "./types.js";

loadLocalEnv();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// 1. Get active question for the desktop widget
app.get("/api/questions/active", async (req, res) => {
  try {
    const username = req.query.username as string | undefined;
    const excludedQuestionIds = String(req.query.exclude || "")
      .split(",")
      .map((value) => Number.parseInt(value, 10))
      .filter((value) => Number.isInteger(value) && value > 0);
    const question = await getActiveQuestion(username, excludedQuestionIds);
    res.json(question);
  } catch (error: any) {
    console.error("Error fetching active question:", error);
    res.status(500).json({ error: error.message });
  }
});

// 2. Get all questions (for HR Dashboard)
app.get("/api/questions", async (_req, res) => {
  try {
    const questions = await getAllQuestions();
    res.json(questions);
  } catch (error: any) {
    console.error("Error fetching all questions:", error);
    res.status(500).json({ error: error.message });
  }
});

// 3. Create a new question (for HR Dashboard)
app.post("/api/questions", async (req, res) => {
  try {
    const {
      category,
      text,
      option1_label,
      option1_desc,
      option1_value,
      option2_label,
      option2_desc,
      option2_value,
      option3_label,
      option3_desc,
      option3_value,
      option4_label,
      option4_desc,
      option4_value
    } = req.body;

    if (!category || !text || !option1_label || !option2_label || !option3_label || !option4_label) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const newId = await createQuestion({
      category,
      text,
      option1_label,
      option1_desc,
      option1_value,
      option2_label,
      option2_desc,
      option2_value,
      option3_label,
      option3_desc,
      option3_value,
      option4_label,
      option4_desc,
      option4_value
    });

    res.status(201).json({ id: newId, message: "Question created successfully" });
  } catch (error: any) {
    console.error("Error creating question:", error);
    res.status(500).json({ error: error.message });
  }
});

// 4. Activate a question (for HR Dashboard)
app.post("/api/questions/:id/activate", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: "Invalid question ID" });
    }
    await activateQuestion(id);
    res.json({ message: `Question ${id} activated successfully` });
  } catch (error: any) {
    console.error("Error activating question:", error);
    res.status(500).json({ error: error.message });
  }
});

// 5. Submit response (from widget)
app.post("/api/responses", async (req, res) => {
  try {
    const { question_id, username, selected_option } = req.body;

    if (!question_id || !username || !selected_option) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const optionNum = parseInt(selected_option, 10);
    if (optionNum < 1 || optionNum > 4) {
      return res.status(400).json({ error: "selected_option must be between 1 and 4" });
    }

    const newId = await submitResponse({
      question_id,
      username,
      selected_option: optionNum
    });

    res.status(201).json({ id: newId, message: "Response submitted successfully" });
  } catch (error: any) {
    console.error("Error submitting response:", error);
    res.status(500).json({ error: error.message });
  }
});

// 5b. Get today's completion status for widget
app.get("/api/responses/today-status", async (req, res) => {
  try {
    const username = req.query.username as string;
    if (!username) {
      return res.status(400).json({ error: "Missing username" });
    }
    const count = await getTodayResponseCount(username);
    res.json({ completed: count >= 2, count });
  } catch (error: any) {
    console.error("Error fetching today status:", error);
    res.status(500).json({ error: error.message });
  }
});

// 6. Get dashboard analytics (for HR Dashboard)
app.get("/api/responses/analytics", async (_req, res) => {
  try {
    const analytics = await getAnalytics();
    res.json(analytics);
  } catch (error: any) {
    console.error("Error generating analytics:", error);
    res.status(500).json({ error: error.message });
  }
});

// 7. Get raw responses history (for HR Dashboard)
app.get("/api/responses", async (_req, res) => {
  try {
    const history = await getAllResponses();
    res.json(history);
  } catch (error: any) {
    console.error("Error fetching response history:", error);
    res.status(500).json({ error: error.message });
  }
});

// 7b. Generate HRBP AI insight for a specific employee
app.get("/api/employees/:username/insight", async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username);
    const forceRefresh = req.query.refresh === "true";

    if (!username) {
      return res.status(400).json({ error: "Missing username" });
    }

    if (!forceRefresh) {
      const cached = await getCachedEmployeeInsight(username);
      if (cached) return res.json(cached);
    }

    const context = await getEmployeeInsightContext(username);
    if (!context || context.recentResponses.length === 0) {
      return res.status(404).json({ error: "No pulse history found for this employee" });
    }

    const insight = await generateEmployeeInsight(context);
    await saveEmployeeInsight(insight);
    res.json(insight);
  } catch (error: any) {
    console.error("Error generating employee AI insight:", error);
    res.status(500).json({ error: error.message });
  }
});

// 7c. Get raw employee pulse history and category averages (for HR Dashboard single report view)
app.get("/api/employees/:username/context", async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username);
    if (!username) {
      return res.status(400).json({ error: "Missing username" });
    }

    const context = await getEmployeeInsightContext(username);
    if (!context) {
      return res.status(404).json({ error: "No pulse history found for this employee" });
    }

    res.json(context);
  } catch (error: any) {
    console.error("Error fetching employee context:", error);
    res.status(500).json({ error: error.message });
  }
});

// 7d. Get employee temporal analysis: 60-day comparison + lifetime trend
app.get("/api/employees/:username/temporal-analysis", async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username);
    if (!username) {
      return res.status(400).json({ error: "Missing username" });
    }

    const analysis = await getEmployeeTemporalAnalysis(username);
    if (!analysis) {
      return res.status(404).json({ error: "No response history found for this employee" });
    }

    res.json(analysis);
  } catch (error: any) {
    console.error("Error fetching temporal analysis:", error);
    res.status(500).json({ error: error.message });
  }
});

// 7e. Mark HRBP engagement for an employee
app.post("/api/employees/:username/engage", async (req, res) => {
  try {
    const username = decodeURIComponent(req.params.username);
    if (!username) {
      return res.status(400).json({ error: "Missing username" });
    }

    await markHrbpEngagement(username);
    res.json({ message: "Engagement logged successfully" });
  } catch (error: any) {
    console.error("Error marking engagement:", error);
    res.status(500).json({ error: error.message });
  }
});

// 8. Get chat messages for a user
app.get("/api/chat/:username", async (req, res) => {
  try {
    const { username } = req.params;
    const messages = await getChatMessages(username);
    res.json(messages);
  } catch (error: any) {
    console.error("Error fetching chat messages:", error);
    res.status(500).json({ error: error.message });
  }
});

// 9. Send a chat message and get AI response
app.post("/api/chat", async (req, res) => {
  try {
    const { username, content } = req.body;

    if (!username || !content) {
      return res.status(400).json({ error: "Missing username or content" });
    }

    // 1. Save user message
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      username,
      role: "employee",
      content,
      created_at: new Date().toISOString()
    };
    await saveChatMessage(userMsg);

    // 2. Generate a smart response based on content
    let responseText = "";
    const cleanContent = content.toLowerCase();

    if (cleanContent.includes("stress") || cleanContent.includes("overwhelmed") || cleanContent.includes("tired") || cleanContent.includes("burnout")) {
      responseText = `I hear you, and it's completely valid to feel this way. Workloads can build up. Have you been able to discuss this with your team or manager? If not, I can help you draft a gentle message to request a workload review. Remember to take a 5-minute breather today.`;
    } else if (cleanContent.includes("manager") || cleanContent.includes("boss") || cleanContent.includes("1-on-1") || cleanContent.includes("feedback")) {
      responseText = `Communication with managers can be challenging. A good approach is to structure your feedback using the 'Situation-Behavior-Impact' framework. Would you like me to help you outline some points for your next 1-on-1?`;
    } else if (cleanContent.includes("toxic") || cleanContent.includes("conflict") || cleanContent.includes("team") || cleanContent.includes("colleague")) {
      responseText = `Team dynamics are crucial for a healthy workplace. If there is friction, focusing on shared objectives and clarifying roles can sometimes help. If you feel comfortable, HR partners are always available for confidential mediation.`;
    } else if (cleanContent.includes("career") || cleanContent.includes("growth") || cleanContent.includes("grow") || cleanContent.includes("promotion")) {
      responseText = `Thinking about career growth is exciting! Setting specific, measurable skill goals is a great starting point. I recommend scheduling a dedicated 'career path' conversation with your manager separate from weekly status updates.`;
    } else if (cleanContent.includes("hello") || cleanContent.includes("hi") || cleanContent.includes("hey")) {
      responseText = `Hello! I'm your PulseAI companion. You can talk to me about how your workday is going, any blockers you are facing, or how you are feeling. How can I support you right now?`;
    } else {
      responseText = `Thank you for sharing that. It sounds like something worth reflecting on. As your workplace companion, I'm here to listen. Would you like to expand on that, or is there a specific area (like workload, support, or team dynamics) you'd like to talk about?`;
    }

    // 3. Save assistant message
    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      username,
      role: "assistant",
      content: responseText,
      created_at: new Date().toISOString()
    };
    await saveChatMessage(assistantMsg);

    res.status(201).json(assistantMsg);
  } catch (error: any) {
    console.error("Error processing chat message:", error);
    res.status(500).json({ error: error.message });
  }
});

// Initialize DB and start server
getDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[PulseAI Backend] Server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });
