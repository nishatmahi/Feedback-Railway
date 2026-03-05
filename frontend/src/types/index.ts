export interface Feedback {
  _id: string;
  name: string;
  email: string;
  message: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  sentiment: 'positive' | 'neutral' | 'negative';
  team: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
  updatedAt: string;
}

export interface CreateFeedbackPayload {
  name: string;
  email: string;
  message: string;
}

export interface FeedbackFilters {
  name?: string;
  category?: string;
  priority?: string;
  sentiment?: string;
  team?: string;
  status?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FeedbackListResponse {
  feedbacks: Feedback[];
  pagination: PaginationMeta;
}

export interface TeamEmailConfig {
  [team: string]: string;
}
