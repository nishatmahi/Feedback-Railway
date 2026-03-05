import { useState, useCallback, useEffect } from 'react';
import { Feedback, FeedbackFilters, PaginationMeta } from '../types';
import { feedbackApi } from '../api';

export function useFeedbacks(initialFilters: FeedbackFilters = {}) {
  const [feedbacks, setFeedbacks]     = useState<Feedback[]>([]);
  const [filters, setFilters]         = useState<FeedbackFilters>(initialFilters);
  const [pagination, setPagination]   = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState<string | null>(null);

  const fetchFeedbacks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await feedbackApi.list(filters, currentPage);
      setFeedbacks(result.feedbacks);
      setPagination(result.pagination);
    } catch (err) {
      setError('Failed to load feedbacks. Is the backend running?');
    } finally {
      setLoading(false);
    }
  }, [filters, currentPage]);

  useEffect(() => { fetchFeedbacks(); }, [fetchFeedbacks]);

  const updateFilters = useCallback((newFilters: FeedbackFilters) => {
    setFilters(newFilters);
    setCurrentPage(1);
  }, []);

  const updateStatus = useCallback(async (id: string, status: Feedback['status']) => {
    try {
      const updated = await feedbackApi.updateStatus(id, status);
      setFeedbacks((prev) => prev.map((f) => (f._id === id ? updated : f)));
    } catch { setError('Failed to update status'); }
  }, []);

  const deleteFeedback = useCallback(async (id: string) => {
    try {
      await feedbackApi.delete(id);
      setFeedbacks((prev) => prev.filter((f) => f._id !== id));
      setPagination((prev) => prev ? { ...prev, total: prev.total - 1 } : prev);
    } catch { setError('Failed to delete'); }
  }, []);

  return { feedbacks, filters, pagination, currentPage, loading, error, fetchFeedbacks, updateFilters, setCurrentPage, updateStatus, deleteFeedback };
}
