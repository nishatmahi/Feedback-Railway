import axios from 'axios';
import { Feedback, CreateFeedbackPayload, FeedbackFilters, FeedbackListResponse, TeamEmailConfig } from '../types';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

export const feedbackApi = {
  list: async (filters: FeedbackFilters = {}, page = 1, limit = 20): Promise<FeedbackListResponse> => {
    const params: Record<string, unknown> = { ...filters, page, limit };
    Object.keys(params).forEach((k) => { if (!params[k]) delete params[k]; });
    const { data } = await api.get<FeedbackListResponse>('/feedbacks', { params });
    return data;
  },
  get: async (id: string): Promise<Feedback> => {
    const { data } = await api.get<Feedback>(`/feedbacks/${id}`);
    return data;
  },
  create: async (payload: CreateFeedbackPayload): Promise<Feedback> => {
    const { data } = await api.post<Feedback>('/feedbacks', payload);
    return data;
  },
  updateStatus: async (id: string, status: Feedback['status']): Promise<Feedback> => {
    const { data } = await api.patch<Feedback>(`/feedbacks/${id}/status`, { status });
    return data;
  },
  delete: async (id: string): Promise<void> => {
    await api.delete(`/feedbacks/${id}`);
  },
};

export const emailConfigApi = {
  configure: async (teamEmails: TeamEmailConfig): Promise<void> => {
    await api.post('/email-config', { teamEmails });
  },
  getConfig: async (): Promise<{ enabled: boolean; teams: string[] }> => {
    const { data } = await api.get('/email-config');
    return data;
  },
};
