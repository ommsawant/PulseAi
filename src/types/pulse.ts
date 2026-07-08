export interface Question {
  id: number;
  category: string;
  text: string;
  option1_label: string;
  option1_desc?: string;
  option1_value: string;
  option2_label: string;
  option2_desc?: string;
  option2_value: string;
  option3_label: string;
  option3_desc?: string;
  option3_value: string;
  option4_label: string;
  option4_desc?: string;
  option4_value: string;
  is_active: number;
}

export interface ChatMessage {
  id: string;
  role: "employee" | "assistant";
  content: string;
  createdAt: string;
}
