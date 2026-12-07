export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface FormatStats {
  rulesApplied: string[];
  wordCount: number;
  lineCount: number;
  headingCount: number;
  taskCount: number;
  completedTaskCount: number;
  bulletCount: number;
  readingTimeMinutes: number;
}

export interface Note {
  id: string;
  title: string;
  rawContent: string;
  formattedContent: string;
  summary: string;
  tags: string[];
  formatStats: FormatStats;
  autoFormat: boolean;
  createdAt: string;
  updatedAt: string;
}

