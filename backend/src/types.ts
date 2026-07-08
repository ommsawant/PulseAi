export type QuestionCategory =
  | "Mood & Emotional Well-being"
  | "Manager Interaction"
  | "Recognition & Appreciation"
  | "Workload & Stress"
  | "Career Progression & Motivation"
  | "Team Dynamics & Collaboration";

export interface Question {
  id?: number;
  category: QuestionCategory;
  text: string;
  option1_label: string;
  option1_desc?: string;
  option1_value: string; // Score 4
  option2_label: string;
  option2_desc?: string;
  option2_value: string; // Score 3
  option3_label: string;
  option3_desc?: string;
  option3_value: string; // Score 2
  option4_label: string;
  option4_desc?: string;
  option4_value: string; // Score 1
  is_active: number; // 0 or 1
  created_at?: string;
}

export interface Response {
  id?: number;
  question_id: number;
  username: string;
  selected_option: number; // 1, 2, 3, or 4
  answered_at?: string;
}

export interface ChatMessage {
  id: string;
  username: string;
  role: "employee" | "assistant";
  content: string;
  created_at?: string;
}

export interface EmployeeAnalytics {
  username: string;
  averageScore: number;
  responseCount: number;
  status: "Happy" | "Under Pressure" | "Needs HR Attention";
  lastResponseAt: string;
}

export interface DashboardAnalytics {
  activeQuestion: Question | null;
  totalResponses: number;
  participationRate: number; // percentage of active users
  moodDistribution: {
    happy: number; // averageScore >= 3.2
    underPressure: number; // averageScore 2.0 - 3.0
    needsAttention: number; // averageScore < 2.0
  };
  topHappy: EmployeeAnalytics[];
  topUnderPressure: EmployeeAnalytics[];
  topNeedsAttention: EmployeeAnalytics[];
  categoryAverages: Record<string, number>;
}

export interface EmployeeInsightResponse {
  question: string;
  category: QuestionCategory | string;
  selectedOption: number;
  selectedLabel: string;
  selectedDescription?: string;
  score: number;
  answeredAt: string;
}

export interface EmployeeInsightContext {
  username: string;
  status: EmployeeAnalytics["status"];
  averageScore: number;
  responseCount: number;
  lastResponseAt: string;
  categoryAverages: Record<string, number>;
  recentResponses: EmployeeInsightResponse[];
}

export interface EmployeeAiInsight {
  username: string;
  status: EmployeeAnalytics["status"];
  riskLevel: "Low" | "Medium" | "High";
  summary: string;
  keyThemes: string[];
  evidence: string[];
  hrbpGuidance: string;
  conversationQuestions: string[];
  generatedAt: string;
  model: string;
}
