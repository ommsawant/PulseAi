import { Database, open } from "sqlite";
import sqlite3 from "sqlite3";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  Question,
  Response,
  ChatMessage,
  EmployeeAnalytics,
  DashboardAnalytics,
  QuestionCategory,
  EmployeeAiInsight,
  EmployeeInsightContext,
  EmployeeInsightResponse,
  CategoryPeriodScore,
  WeeklyTrendPoint,
  EmployeeTemporalAnalysis
} from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, "../pulseai.db");

let dbInstance: Database | null = null;

export async function getDatabase(): Promise<Database> {
  if (dbInstance) {
    return dbInstance;
  }

  dbInstance = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  // Enable foreign keys
  await dbInstance.run("PRAGMA foreign_keys = ON;");

  await initializeDatabase(dbInstance);

  return dbInstance;
}

async function initializeDatabase(db: Database): Promise<void> {
  // 1. Create Questions Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      text TEXT NOT NULL,
      option1_label TEXT NOT NULL,
      option1_desc TEXT,
      option1_value TEXT NOT NULL,
      option2_label TEXT NOT NULL,
      option2_desc TEXT,
      option2_value TEXT NOT NULL,
      option3_label TEXT NOT NULL,
      option3_desc TEXT,
      option3_value TEXT NOT NULL,
      option4_label TEXT NOT NULL,
      option4_desc TEXT,
      option4_value TEXT NOT NULL,
      is_active INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Create Responses Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      selected_option INTEGER NOT NULL, -- 1, 2, 3, or 4
      answered_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    )
  `);

  // 3. Create Chat Messages Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      role TEXT NOT NULL, -- 'employee' | 'assistant'
      content TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS employee_ai_insights (
      username TEXT PRIMARY KEY,
      insight_json TEXT NOT NULL,
      model TEXT NOT NULL,
      generated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS hrbp_engagements (
      username TEXT PRIMARY KEY,
      engaged_at TEXT DEFAULT CURRENT_TIMESTAMP,
      notes TEXT
    )
  `);

  // 4. Seed Default Questions if none exist
  const count = await db.get<{ count: number }>("SELECT COUNT(*) as count FROM questions");
  if (count && count.count === 0) {
    console.info("Seeding default questions into the database...");
    const defaultQuestions: Question[] = [
      // Mood & Emotional Well-being
      {
        category: "Mood & Emotional Well-being",
        text: "How are you feeling today?",
        option1_label: "Energized",
        option1_desc: "Great! Productive & motivated",
        option1_value: "energized",
        option2_label: "Steady",
        option2_desc: "Good, doing fine",
        option2_value: "steady",
        option3_label: "Stressed",
        option3_desc: "Tired or under pressure",
        option3_value: "stressed",
        option4_label: "Exhausted",
        option4_desc: "Burned out, need help",
        option4_value: "exhausted",
        is_active: 1 // Make first question active by default
      },
      {
        category: "Mood & Emotional Well-being",
        text: "Do you feel energized or drained at work?",
        option1_label: "Energized",
        option1_desc: "Focused and full of energy",
        option1_value: "energized",
        option2_label: "Steady",
        option2_desc: "Normal, balanced energy",
        option2_value: "steady",
        option3_label: "Drained",
        option3_desc: "Running low, feeling tired",
        option3_value: "drained",
        option4_label: "Depleted",
        option4_desc: "Completely exhausted",
        option4_value: "depleted",
        is_active: 0
      },
      {
        category: "Mood & Emotional Well-being",
        text: "Are you looking forward to your work this week?",
        option1_label: "Excited",
        option1_desc: "Yes, looking forward to it",
        option1_value: "excited",
        option2_label: "Neutral",
        option2_desc: "It is a standard week",
        option2_value: "neutral",
        option3_label: "Uninspired",
        option3_desc: "Not really, feeling anxious",
        option3_value: "uninspired",
        option4_label: "Dreading it",
        option4_desc: "Feeling very disengaged",
        option4_value: "dreading",
        is_active: 0
      },
      // Manager Interaction
      {
        category: "Manager Interaction",
        text: "Did your manager check in with you recently?",
        option1_label: "Yes, great check-in",
        option1_desc: "Had a valuable 1-on-1",
        option1_value: "great_checkin",
        option2_label: "Yes, brief chat",
        option2_desc: "Brief status update",
        option2_value: "brief_chat",
        option3_label: "No, but available",
        option3_desc: "No check-in, but they are there",
        option3_value: "no_but_available",
        option4_label: "No, feel ignored",
        option4_desc: "Feel neglected or isolated",
        option4_value: "no_ignored",
        is_active: 0
      },
      {
        category: "Manager Interaction",
        text: "Do you feel supported by your manager?",
        option1_label: "Fully supported",
        option1_desc: "Always helps me succeed",
        option1_value: "fully_supported",
        option2_label: "Supported",
        option2_desc: "Helps when I ask",
        option2_value: "supported",
        option3_label: "Rarely supported",
        option3_desc: "Hard to get support/guidance",
        option3_value: "rarely_supported",
        option4_label: "Not supported",
        option4_desc: "No support or feedback",
        option4_value: "not_supported",
        is_active: 0
      },
      {
        category: "Manager Interaction",
        text: "Was your feedback acknowledged recently?",
        option1_label: "Yes, and acted on",
        option1_desc: "Action was taken on my input",
        option1_value: "acted_on",
        option2_label: "Yes, acknowledged",
        option2_desc: "They heard and noted it",
        option2_value: "acknowledged",
        option3_label: "Heard, no action",
        option3_desc: "Acknowledged but ignored",
        option3_value: "no_action",
        option4_label: "Ignored",
        option4_desc: "Feedback is never welcomed",
        option4_value: "ignored",
        is_active: 0
      },
      // Recognition & Appreciation
      {
        category: "Recognition & Appreciation",
        text: "Do you feel appreciated for your work this week?",
        option1_label: "Highly appreciated",
        option1_desc: "Feel very valued for my effort",
        option1_value: "highly_appreciated",
        option2_label: "Appreciated",
        option2_desc: "Received standard appreciation",
        option2_value: "appreciated",
        option3_label: "Rarely appreciated",
        option3_desc: "My efforts feel overlooked",
        option3_value: "rarely_appreciated",
        option4_label: "Unappreciated",
        option4_desc: "No appreciation at all",
        option4_value: "unappreciated",
        is_active: 0
      },
      {
        category: "Recognition & Appreciation",
        text: "Have you received any recognition recently?",
        option1_label: "Yes, public/private praise",
        option1_desc: "Great recognition recently",
        option1_value: "praise",
        option2_label: "A simple thank you",
        option2_desc: "Got a quick thank you",
        option2_value: "thank_you",
        option3_label: "No, but expected",
        option3_desc: "Did good work, no mention of it",
        option3_value: "expected_but_none",
        option4_label: "Never recognized",
        option4_desc: "My work goes completely unnoticed",
        option4_value: "never_recognized",
        is_active: 0
      },
      {
        category: "Recognition & Appreciation",
        text: "Do you feel your contributions are valued?",
        option1_label: "Highly valued",
        option1_desc: "My impact is clearly seen",
        option1_value: "highly_valued",
        option2_label: "Valued",
        option2_desc: "I feel my work matters",
        option2_value: "valued",
        option3_label: "Undervalued",
        option3_desc: "My contributions feel minor",
        option3_value: "undervalued",
        option4_label: "Ignored",
        option4_desc: "Feel like a cog in the machine",
        option4_value: "ignored",
        is_active: 0
      },
      // Workload & Stress
      {
        category: "Workload & Stress",
        text: "Is your current workload manageable?",
        option1_label: "Very manageable",
        option1_desc: "Have extra capacity if needed",
        option1_value: "very_manageable",
        option2_label: "Comfortable",
        option2_desc: "Perfect amount of work",
        option2_value: "comfortable",
        option3_label: "Heavy",
        option3_desc: "Working extra hours to finish",
        option3_value: "heavy",
        option4_label: "Overwhelming",
        option4_desc: "Cannot keep up, burning out",
        option4_value: "overwhelming",
        is_active: 0
      },
      {
        category: "Workload & Stress",
        text: "Are you feeling overwhelmed today?",
        option1_label: "Not at all",
        option1_desc: "Calm and in control",
        option1_value: "not_at_all",
        option2_label: "Slightly",
        option2_desc: "Busy, but manageable",
        option2_value: "slightly",
        option3_label: "Struggling",
        option3_desc: "Hard to focus, too much going on",
        option3_value: "struggling",
        option4_label: "Burning out",
        option4_desc: "Extremely overwhelmed",
        option4_value: "burning_out",
        is_active: 0
      },
      {
        category: "Workload & Stress",
        text: "Do you have enough time to complete your tasks?",
        option1_label: "Plenty of time",
        option1_desc: "Can easily finish everything",
        option1_value: "plenty_of_time",
        option2_label: "Just enough time",
        option2_desc: "Can finish if I stay focused",
        option2_value: "just_enough",
        option3_label: "Running out",
        option3_desc: "Struggling with tight deadlines",
        option3_value: "running_out",
        option4_label: "Impossible",
        option4_desc: "Deadlines are completely unrealistic",
        option4_value: "impossible",
        is_active: 0
      },
      // Career Progression & Motivation
      {
        category: "Career Progression & Motivation",
        text: "Do you feel you're growing in your role?",
        option1_label: "Growing rapidly",
        option1_desc: "Learning new skills constantly",
        option1_value: "rapid_growth",
        option2_label: "Steady learning",
        option2_desc: "Improving step by step",
        option2_value: "steady_learning",
        option3_label: "Stagnant",
        option3_desc: "Bored, doing repetitive tasks",
        option3_value: "stagnant",
        option4_label: "Frustrated",
        option4_desc: "Feel stuck with no future here",
        option4_value: "frustrated",
        is_active: 0
      },
      {
        category: "Career Progression & Motivation",
        text: "Are you excited about your career path?",
        option1_label: "Very excited",
        option1_desc: "Love my trajectory here",
        option1_value: "very_excited",
        option2_label: "Content",
        option2_desc: "Satisfied with my current path",
        option2_value: "content",
        option3_label: "Unsure",
        option3_desc: "Neutral or uncertain",
        option3_value: "unsure",
        option4_label: "Discontent",
        option4_desc: "Want to change roles or leave",
        option4_value: "discontent",
        is_active: 0
      },
      {
        category: "Career Progression & Motivation",
        text: "Do you have clarity on your next career step?",
        option1_label: "Complete clarity",
        option1_desc: "Know exactly what is needed",
        option1_value: "complete_clarity",
        option2_label: "Some idea",
        option2_desc: "Have a general understanding",
        option2_value: "some_idea",
        option3_label: "Unclear",
        option3_desc: "Need more guidance from manager",
        option3_value: "unclear",
        option4_label: "No guidance",
        option4_desc: "Completely lost, no career talks",
        option4_value: "no_guidance",
        is_active: 0
      },
      // Team Dynamics & Collaboration
      {
        category: "Team Dynamics & Collaboration",
        text: "Do you feel supported by your team today?",
        option1_label: "Fully supported",
        option1_desc: "Great teamwork and help",
        option1_value: "fully_supported",
        option2_label: "Supported",
        option2_desc: "Help is there if I ask",
        option2_value: "supported",
        option3_label: "Little support",
        option3_desc: "Often feel left on my own",
        option3_value: "little_support",
        option4_label: "Isolated",
        option4_desc: "Excluded or ignored by team",
        option4_value: "isolated",
        is_active: 0
      },
      {
        category: "Team Dynamics & Collaboration",
        text: "Is collaboration within your team smooth?",
        option1_label: "Excellent",
        option1_desc: "Seamless communication and trust",
        option1_value: "excellent",
        option2_label: "Good",
        option2_desc: "Standard, decent teamwork",
        option2_value: "good",
        option3_label: "Gaps & Friction",
        option3_desc: "Friction or communication gaps",
        option3_value: "friction",
        option4_label: "Toxic",
        option4_desc: "Toxic or broken collaboration",
        option4_value: "toxic",
        is_active: 0
      },
      {
        category: "Team Dynamics & Collaboration",
        text: "Do you feel included in team decisions?",
        option1_label: "Always included",
        option1_desc: "My opinion is actively sought",
        option1_value: "always_included",
        option2_label: "Mostly included",
        option2_desc: "Included in major decisions",
        option2_value: "mostly_included",
        option3_label: "Rarely included",
        option3_desc: "Only informed after the fact",
        option3_value: "rarely_included",
        option4_label: "Excluded",
        option4_desc: "Never consulted, feel ignored",
        option4_value: "excluded",
        is_active: 0
      }
    ];

    for (const q of defaultQuestions) {
      await db.run(
        `INSERT INTO questions (
          category, text,
          option1_label, option1_desc, option1_value,
          option2_label, option2_desc, option2_value,
          option3_label, option3_desc, option3_value,
          option4_label, option4_desc, option4_value,
          is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          q.category,
          q.text,
          q.option1_label,
          q.option1_desc,
          q.option1_value,
          q.option2_label,
          q.option2_desc,
          q.option2_value,
          q.option3_label,
          q.option3_desc,
          q.option3_value,
          q.option4_label,
          q.option4_desc,
          q.option4_value,
          q.is_active
        ]
      );
    }
  }
}

// Database Queries

export async function getActiveQuestion(
  username?: string,
  excludedQuestionIds: number[] = []
): Promise<Question | null> {
  const db = await getDatabase();
  const exclusions = excludedQuestionIds.filter((id) => Number.isInteger(id) && id > 0);
  const exclusionClause = exclusions.length > 0
    ? `AND q.id NOT IN (${exclusions.map(() => "?").join(", ")})`
    : "";

  if (username) {
    // Get a random question the user has NOT answered within the last 60 days.
    // After 60 days, the same question resurfaces for a fresh periodic evaluation.
    const unansweredQ = await db.get<Question>(`
      SELECT q.* FROM questions q
      WHERE q.id NOT IN (
        SELECT question_id FROM responses
        WHERE username = ?
          AND answered_at >= datetime('now', '-60 days')
      )
      ${exclusionClause}
      ORDER BY RANDOM()
      LIMIT 1
    `, [username, ...exclusions]);

    if (unansweredQ) {
      return unansweredQ;
    }

    // Fallback: if all questions were answered within the last 60 days (very active user),
    // return the question whose cooldown expires soonest.
    const fallbackClause = exclusions.length > 0
      ? `AND id NOT IN (${exclusions.map(() => "?").join(", ")})`
      : "";
    const fallbackQ = await db.get<Question>(`
      SELECT q.* FROM questions q
      LEFT JOIN responses r ON r.question_id = q.id AND r.username = ?
      WHERE 1=1 ${fallbackClause}
      ORDER BY r.answered_at ASC
      LIMIT 1
    `, [username, ...exclusions]);
    return fallbackQ || null;
  }

  const q = await db.get<Question>("SELECT * FROM questions WHERE is_active = 1 LIMIT 1");
  return q || null;
}

export async function getAllQuestions(): Promise<Question[]> {
  const db = await getDatabase();
  return db.all<Question[]>("SELECT * FROM questions ORDER BY category, id");
}

export async function createQuestion(q: Omit<Question, "is_active">): Promise<number> {
  const db = await getDatabase();
  const result = await db.run(
    `INSERT INTO questions (
      category, text,
      option1_label, option1_desc, option1_value,
      option2_label, option2_desc, option2_value,
      option3_label, option3_desc, option3_value,
      option4_label, option4_desc, option4_value,
      is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      q.category,
      q.text,
      q.option1_label,
      q.option1_desc,
      q.option1_value,
      q.option2_label,
      q.option2_desc,
      q.option2_value,
      q.option3_label,
      q.option3_desc,
      q.option3_value,
      q.option4_label,
      q.option4_desc,
      q.option4_value
    ]
  );
  return result.lastID!;
}

export async function activateQuestion(id: number): Promise<void> {
  const db = await getDatabase();
  // Set all inactive
  await db.run("UPDATE questions SET is_active = 0");
  // Set target active
  await db.run("UPDATE questions SET is_active = 1 WHERE id = ?", [id]);
}

export async function submitResponse(res: Response): Promise<number> {
  const db = await getDatabase();
  const result = await db.run(
    "INSERT INTO responses (question_id, username, selected_option) VALUES (?, ?, ?)",
    [res.question_id, res.username, res.selected_option]
  );
  return result.lastID!;
}

export async function getTodayResponseCount(username: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.get<{ count: number }>(`
    SELECT COUNT(*) as count 
    FROM responses 
    WHERE username = ? 
      AND DATE(answered_at) = DATE('now', 'localtime')
  `, [username]);
  return result?.count || 0;
}

export async function getAllResponses(): Promise<any[]> {
  const db = await getDatabase();
  return db.all(`
    SELECT r.id, r.username, r.selected_option, r.answered_at, q.text as question_text, q.category
    FROM responses r
    JOIN questions q ON r.question_id = q.id
    ORDER BY r.answered_at DESC
  `);
}

export async function getAnalytics(): Promise<DashboardAnalytics> {
  const db = await getDatabase();

  const activeQuestion = await getActiveQuestion();

  // Get total responses count
  const respCountResult = await db.get<{ count: number }>("SELECT COUNT(*) as count FROM responses");
  const totalResponses = respCountResult?.count || 0;

  // Get distinct users count (participation)
  const usersCountResult = await db.get<{ count: number }>("SELECT COUNT(DISTINCT username) as count FROM responses");
  const uniqueUsers = usersCountResult?.count || 0;

  // Get all user scores (we calculate the score for each option: option 1 = 4pts, 2 = 3pts, 3 = 2pts, 4 = 1pt)
  // We'll calculate the average score per user
  const userAverages = await db.all<{ username: string; avg_score: number; resp_count: number; last_date: string; last_engagement_at: string | null }[]>(`
    SELECT
      r.username,
      AVG(CASE
        WHEN r.selected_option = 1 THEN 4.0
        WHEN r.selected_option = 2 THEN 3.0
        WHEN r.selected_option = 3 THEN 2.0
        WHEN r.selected_option = 4 THEN 1.0
        ELSE 0.0
      END) as avg_score,
      COUNT(r.id) as resp_count,
      MAX(r.answered_at) as last_date,
      he.engaged_at as last_engagement_at
    FROM responses r
    LEFT JOIN hrbp_engagements he ON r.username = he.username
    GROUP BY r.username
  `);

  // To check if they need immediate attention: we also want to know if their *most recent* response was a critical option (selected_option = 4)
  const userRecentCriticals = await db.all<{ username: string; selected_option: number }[]>(`
    SELECT r.username, r.selected_option
    FROM responses r
    INNER JOIN (
      SELECT username, MAX(answered_at) as max_date
      FROM responses
      GROUP BY username
    ) latest ON r.username = latest.username AND r.answered_at = latest.max_date
  `);

  const criticalMap = new Map<string, number>();
  userRecentCriticals.forEach((row) => {
    criticalMap.set(row.username, row.selected_option);
  });

  const employees: EmployeeAnalytics[] = userAverages.map((row) => {
    const lastOption = criticalMap.get(row.username) || 0;
    let status: "Happy" | "Under Pressure" | "Needs HR Attention" = "Steady" as any;

    if (row.avg_score >= 3.2) {
      status = "Happy";
    } else if (row.avg_score < 2.0 || lastOption === 4) {
      // If average score is under 2.0, or if their VERY LATEST response was option 4 (exhausted/neglected/toxic/etc)
      status = "Needs HR Attention";
    } else {
      status = "Under Pressure";
    }

    return {
      username: row.username,
      averageScore: Math.round(row.avg_score * 10) / 10,
      responseCount: row.resp_count,
      status,
      lastResponseAt: row.last_date,
      lastEngagementAt: row.last_engagement_at
    };
  });

  // Split into lists
  const happyList = employees.filter((e) => e.status === "Happy").sort((a, b) => b.averageScore - a.averageScore);
  const pressureList = employees.filter((e) => e.status === "Under Pressure").sort((a, b) => a.averageScore - b.averageScore); // lower average = more pressure
  const attentionList = employees.filter((e) => e.status === "Needs HR Attention").sort((a, b) => a.averageScore - b.averageScore); // lowest first

  // Mood distribution counts
  const moodDistribution = {
    happy: happyList.length,
    underPressure: pressureList.length,
    needsAttention: attentionList.length
  };

  // Calculate category averages
  const categoryAvgRows = await db.all<{ category: string; avg_score: number }[]>(`
    SELECT
      q.category,
      AVG(CASE
        WHEN r.selected_option = 1 THEN 4.0
        WHEN r.selected_option = 2 THEN 3.0
        WHEN r.selected_option = 3 THEN 2.0
        WHEN r.selected_option = 4 THEN 1.0
        ELSE 0.0
      END) as avg_score
    FROM responses r
    JOIN questions q ON r.question_id = q.id
    GROUP BY q.category
  `);

  const categoryAverages: Record<string, number> = {};
  categoryAvgRows.forEach((row) => {
    categoryAverages[row.category] = Math.round(row.avg_score * 10) / 10;
  });

  // Fill in 0 for empty categories
  const allCategories: QuestionCategory[] = [
    "Mood & Emotional Well-being",
    "Manager Interaction",
    "Recognition & Appreciation",
    "Workload & Stress",
    "Career Progression & Motivation",
    "Team Dynamics & Collaboration"
  ];
  allCategories.forEach((cat) => {
    if (categoryAverages[cat] === undefined) {
      categoryAverages[cat] = 0.0;
    }
  });

  return {
    activeQuestion,
    totalResponses,
    participationRate: uniqueUsers, // raw count of unique active users
    moodDistribution,
    topHappy: happyList.slice(0, 10),
    topUnderPressure: pressureList.slice(0, 10),
    topNeedsAttention: attentionList.slice(0, 10),
    categoryAverages
  };
}

// Chat Messages
export async function saveChatMessage(msg: ChatMessage): Promise<void> {
  const db = await getDatabase();
  await db.run(
    "INSERT OR REPLACE INTO chat_messages (id, username, role, content) VALUES (?, ?, ?, ?)",
    [msg.id, msg.username, msg.role, msg.content]
  );
}

export async function getChatMessages(username: string): Promise<ChatMessage[]> {
  const db = await getDatabase();
  return db.all<ChatMessage[]>(
    "SELECT * FROM chat_messages WHERE username = ? ORDER BY created_at ASC",
    [username]
  );
}

function scoreForOption(selectedOption: number): number {
  if (selectedOption === 1) return 4;
  if (selectedOption === 2) return 3;
  if (selectedOption === 3) return 2;
  if (selectedOption === 4) return 1;
  return 0;
}

export async function getEmployeeInsightContext(username: string): Promise<EmployeeInsightContext | null> {
  const analytics = await getAnalytics();
  const employee = [
    ...analytics.topHappy,
    ...analytics.topUnderPressure,
    ...analytics.topNeedsAttention
  ].find((item) => item.username === username);

  if (!employee) return null;

  const db = await getDatabase();
  const rows = await db.all<{
    question_text: string;
    category: string;
    selected_option: number;
    answered_at: string;
    option1_label: string;
    option1_desc?: string;
    option2_label: string;
    option2_desc?: string;
    option3_label: string;
    option3_desc?: string;
    option4_label: string;
    option4_desc?: string;
  }[]>(`
    SELECT
      q.text as question_text,
      q.category,
      r.selected_option,
      r.answered_at,
      q.option1_label,
      q.option1_desc,
      q.option2_label,
      q.option2_desc,
      q.option3_label,
      q.option3_desc,
      q.option4_label,
      q.option4_desc
    FROM responses r
    JOIN questions q ON r.question_id = q.id
    WHERE r.username = ?
    ORDER BY r.answered_at DESC
    LIMIT 12
  `, [username]);

  const recentResponses: EmployeeInsightResponse[] = rows.map((row) => {
    const label = row.selected_option === 1
      ? row.option1_label
      : row.selected_option === 2
        ? row.option2_label
        : row.selected_option === 3
          ? row.option3_label
          : row.option4_label;
    const description = row.selected_option === 1
      ? row.option1_desc
      : row.selected_option === 2
        ? row.option2_desc
        : row.selected_option === 3
          ? row.option3_desc
          : row.option4_desc;

    return {
      question: row.question_text,
      category: row.category,
      selectedOption: row.selected_option,
      selectedLabel: label,
      selectedDescription: description,
      score: scoreForOption(row.selected_option),
      answeredAt: row.answered_at
    };
  });

  const categoryRows = await db.all<{ category: string; avg_score: number }[]>(`
    SELECT
      q.category,
      AVG(CASE
        WHEN r.selected_option = 1 THEN 4.0
        WHEN r.selected_option = 2 THEN 3.0
        WHEN r.selected_option = 3 THEN 2.0
        WHEN r.selected_option = 4 THEN 1.0
        ELSE 0.0
      END) as avg_score
    FROM responses r
    JOIN questions q ON r.question_id = q.id
    WHERE r.username = ?
    GROUP BY q.category
  `, [username]);

  const categoryAverages: Record<string, number> = {};
  categoryRows.forEach((row) => {
    categoryAverages[row.category] = Math.round(row.avg_score * 10) / 10;
  });

  return {
    username: employee.username,
    status: employee.status,
    averageScore: employee.averageScore,
    responseCount: employee.responseCount,
    lastResponseAt: employee.lastResponseAt,
    lastEngagementAt: employee.lastEngagementAt,
    categoryAverages,
    recentResponses
  };
}

export async function getCachedEmployeeInsight(username: string): Promise<EmployeeAiInsight | null> {
  const db = await getDatabase();
  const row = await db.get<{ insight_json: string }>(
    "SELECT insight_json FROM employee_ai_insights WHERE username = ?",
    [username]
  );
  return row ? JSON.parse(row.insight_json) as EmployeeAiInsight : null;
}

export async function saveEmployeeInsight(insight: EmployeeAiInsight): Promise<void> {
  const db = await getDatabase();
  await db.run(
    `INSERT OR REPLACE INTO employee_ai_insights (username, insight_json, model, generated_at)
     VALUES (?, ?, ?, ?)`,
    [insight.username, JSON.stringify(insight), insight.model, insight.generatedAt]
  );
}

/**
 * Returns temporal analysis for an employee:
 * 1. Per-category comparison between the current 60-day period and the prior period.
 * 2. Lifetime week-by-week trend of their overall average wellness score.
 */
export async function getEmployeeTemporalAnalysis(
  username: string
): Promise<EmployeeTemporalAnalysis | null> {
  const db = await getDatabase();

  // ── 1. 60-Day Period Comparison (per category) ───────────────────────────────
  //
  // For each category, compute the average score from:
  //   - current period: answered_at >= 60 days ago
  //   - previous period: answered_at < 60 days ago
  //
  // We match on question_id so we compare the exact same questions across periods.

  const periodRows = await db.all<{
    category: string;
    current_score: number | null;
    current_count: number;
    previous_score: number | null;
    previous_count: number;
  }[]>(`
    SELECT
      q.category,
      AVG(CASE
        WHEN r.answered_at >= datetime('now', '-60 days')
          THEN CASE
            WHEN r.selected_option = 1 THEN 4.0
            WHEN r.selected_option = 2 THEN 3.0
            WHEN r.selected_option = 3 THEN 2.0
            WHEN r.selected_option = 4 THEN 1.0
          END
        ELSE NULL
      END) AS current_score,
      COUNT(CASE WHEN r.answered_at >= datetime('now', '-60 days') THEN 1 END) AS current_count,
      AVG(CASE
        WHEN r.answered_at < datetime('now', '-60 days')
          THEN CASE
            WHEN r.selected_option = 1 THEN 4.0
            WHEN r.selected_option = 2 THEN 3.0
            WHEN r.selected_option = 3 THEN 2.0
            WHEN r.selected_option = 4 THEN 1.0
          END
        ELSE NULL
      END) AS previous_score,
      COUNT(CASE WHEN r.answered_at < datetime('now', '-60 days') THEN 1 END) AS previous_count
    FROM responses r
    JOIN questions q ON r.question_id = q.id
    WHERE r.username = ?
    GROUP BY q.category
    ORDER BY q.category
  `, [username]);

  if (periodRows.length === 0) return null;

  const THRESHOLD = 0.15; // min difference to count as improved/degraded

  const periodComparison: CategoryPeriodScore[] = periodRows.map((row) => {
    const cur = row.current_score !== null ? Math.round(row.current_score * 100) / 100 : 0;
    const prev = row.previous_score !== null ? Math.round(row.previous_score * 100) / 100 : 0;
    const hasCurrentData = row.current_count > 0;
    const hasPreviousData = row.previous_count > 0;

    let trend: CategoryPeriodScore["trend"] = "insufficient_data";
    if (hasCurrentData && hasPreviousData) {
      const diff = cur - prev;
      if (diff > THRESHOLD) trend = "improved";
      else if (diff < -THRESHOLD) trend = "degraded";
      else trend = "same";
    }

    return {
      category: row.category,
      currentScore: cur,
      previousScore: prev,
      trend,
      currentCount: row.current_count,
      previousCount: row.previous_count
    };
  });

  // ── 2. Lifetime Trend (monthly grouping) ────────────────────────────────────
  const trendRows = await db.all<{
    period: string;
    avg_score: number;
    resp_count: number;
  }[]>(`
    SELECT
      strftime('%Y-%m', r.answered_at) AS period,
      AVG(CASE
        WHEN r.selected_option = 1 THEN 4.0
        WHEN r.selected_option = 2 THEN 3.0
        WHEN r.selected_option = 3 THEN 2.0
        WHEN r.selected_option = 4 THEN 1.0
        ELSE 0.0
      END) AS avg_score,
      COUNT(*) AS resp_count
    FROM responses r
    WHERE r.username = ?
    GROUP BY period
    ORDER BY period ASC
  `, [username]);

  const MONTH_LABELS: Record<string, string> = {
    "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr",
    "05": "May", "06": "Jun", "07": "Jul", "08": "Aug",
    "09": "Sep", "10": "Oct", "11": "Nov", "12": "Dec"
  };

  const lifetimeTrend: WeeklyTrendPoint[] = trendRows.map((row) => {
    const [year, month] = row.period.split("-");
    const label = `${MONTH_LABELS[month] ?? month} ${year}`;
    return {
      period: row.period,
      label,
      averageScore: Math.round(row.avg_score * 100) / 100,
      responseCount: row.resp_count
    };
  });

  // ── 3. Overall trend ────────────────────────────────────────────────────────
  const overallCurrent = periodComparison
    .filter((c) => c.currentCount > 0)
    .reduce((sum, c, _, arr) => sum + c.currentScore / arr.length, 0);
  const overallPrevious = periodComparison
    .filter((c) => c.previousCount > 0)
    .reduce((sum, c, _, arr) => sum + c.previousScore / arr.length, 0);

  const hasSufficientHistory =
    periodComparison.some((c) => c.currentCount > 0) &&
    periodComparison.some((c) => c.previousCount > 0);

  let overallTrend: EmployeeTemporalAnalysis["overallTrend"] = "insufficient_data";
  if (hasSufficientHistory) {
    const diff = overallCurrent - overallPrevious;
    if (diff > THRESHOLD) overallTrend = "improved";
    else if (diff < -THRESHOLD) overallTrend = "degraded";
    else overallTrend = "same";
  }

  return {
    username,
    periodComparison,
    lifetimeTrend,
    overallCurrentScore: Math.round(overallCurrent * 100) / 100,
    overallPreviousScore: Math.round(overallPrevious * 100) / 100,
    overallTrend,
    hasSufficientHistory
  };
}

export async function markHrbpEngagement(username: string, notes?: string): Promise<void> {
  const db = await getDatabase();
  await db.run(
    `INSERT INTO hrbp_engagements (username, engaged_at, notes)
     VALUES (?, CURRENT_TIMESTAMP, ?)
     ON CONFLICT(username) DO UPDATE SET engaged_at = CURRENT_TIMESTAMP, notes = excluded.notes`,
    [username, notes || null]
  );
}
