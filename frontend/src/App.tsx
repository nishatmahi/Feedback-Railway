import React, { useEffect, useState } from 'react';
import { emailConfigApi, feedbackApi } from './api';
import './App.css';
import { useFeedbacks } from './hooks/useFeedbacks';
import { CreateFeedbackPayload, Feedback, FeedbackFilters, TeamEmailConfig } from './types';

// ─── CONSTANTS & HELPERS ─────────────────────────────────────────────────────

// Visual styling for each priority level
const PRIORITY_META: Record<string, { color: string; bg: string }> = {
  critical: { color: '#fff', bg: '#dc2626' },
  high:     { color: '#fff', bg: '#ea700c9c' },
  medium:   { color: '#fff', bg: '#06d9535d' },
  low:      { color: '#fff', bg: '#65a30d' },
};

// Visual styling for each status
const STATUS_META: Record<string, { label: string; bg: string; color: string }> = {
  open:        { label: 'Open',        bg: '#eff6ff', color: '#4c1dd858' },
  in_progress: { label: 'In Progress', bg: '#fefce8', color: '#184f0cc6' },
  resolved:    { label: 'Resolved',    bg: '#f0fdf4', color: '#15803d' },
};

// Emoji and color for sentiment
const SENTIMENT_META: Record<string, { emoji: string; color: string }> = {
  positive: { emoji: '', color: '#000000' },
  neutral:  { emoji: '', color: '#000000' },
  negative: { emoji: '', color: '#000000' },
};

// Converts an ISO date string to a human-readable "X minutes ago" string
function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

const ALL_TEAMS = ['Engineering', 'Product', 'Sales', 'Support', 'Finance', 'Security', 'Design', 'Management'];
const CATEGORIES = ['Bug Report', 'Feature Request', 'General Inquiry', 'Billing', 'Technical Support', 'Performance', 'Security', 'UX/UI', 'Documentation', 'Other'];

// ─── 1. EMAIL SETUP MODAL ─────────────────────────────────────────────────────
// Shown on first app load. Lets you set which email each team receives.
interface EmailSetupModalProps {
  onComplete: () => void;  // called when setup is done or skipped
  onSkip: () => void;
}

function EmailSetupModal({ onComplete, onSkip }: EmailSetupModalProps) {
  // Stores { "Engineering": "dev@company.com", ... }
  const [emails, setEmails] = useState<TeamEmailConfig>({});
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    // Only include teams that have an email entered
    const filled = Object.fromEntries(
      Object.entries(emails).filter(([, v]) => v.trim())
    );
    setSaving(true);
    try {
      await emailConfigApi.configure(filled);
    } catch {
      // Even if API fails, continue
    } finally {
      setSaving(false);
      onComplete();
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal email-setup-modal">
        <div className="modal-header">
          <div className="modal-icon">📧</div>
          <h2>Email Notifications Setup</h2>
          <p>Enter team email addresses to receive notifications when feedback is routed to them. You can skip this step.</p>
        </div>

        <div className="team-email-grid">
          {ALL_TEAMS.map((team) => (
            <div key={team} className="team-email-row">
              <label>{team}</label>
              <input
                type="email"
                placeholder={`${team.toLowerCase()}@company.com`}
                value={emails[team] || ''}
                onChange={(e) =>
                  setEmails((prev) => ({ ...prev, [team]: e.target.value }))
                }
              />
            </div>
          ))}
        </div>

        <div className="modal-actions">
          <button className="btn-ghost" onClick={onSkip}>Skip for now</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save & Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── 2. CREATE FEEDBACK MODAL ─────────────────────────────────────────────────
// Form to submit new feedback. Shows "Analyzing with AI..." while waiting.
interface CreateFeedbackModalProps {
  onClose: () => void;
  onCreated: (f: Feedback) => void;
}

function CreateFeedbackModal({ onClose, onCreated }: CreateFeedbackModalProps) {
  const [form, setForm] = useState<CreateFeedbackPayload>({ name: '', email: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();  // Prevent default browser form submission
    setSubmitting(true);
    setError(null);

    try {
      const created = await feedbackApi.create(form);
      setSuccess(true);
      // Wait 1.5s to show success animation, then close
      setTimeout(() => {
        onCreated(created);
        onClose();
      }, 1500);
    } catch (err: any) {
      // Show validation errors from the backend
      const detail = err?.response?.data?.details;
      if (detail) {
        setError(Object.values(detail).flat().join('. '));
      } else {
        setError(err?.response?.data?.error || 'Failed to submit feedback. Is the backend running?');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Close modal when clicking the overlay (outside the modal box)
  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal create-modal">
        <button className="modal-close" onClick={onClose}>✕</button>

        {success ? (
          // Show success animation after submission
          <div className="success-state">
            <div className="success-icon">✓</div>
            <h3>Feedback submitted!</h3>
            <p>Our AI is analyzing your feedback and routing it to the right team.</p>
          </div>
        ) : (
          <>
            <div className="modal-header">
              <div className="modal-icon">💬</div>
              <h2>Submit Feedback</h2>
              <p>Our AI will automatically categorize and route your feedback.</p>
            </div>

            <form onSubmit={handleSubmit} className="feedback-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Your Name *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Jane Smith"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Email Address *</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="jane@example.com"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Your Feedback *</label>
                <textarea
                  value={form.message}
                  onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Describe your experience, report a bug, or suggest a feature..."
                  rows={6}
                  required
                  minLength={10}
                />
                <span className="char-count">{form.message.length} / 5000</span>
              </div>

              {error && <div className="form-error">⚠️ {error}</div>}

              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? (
                    <><span className="spinner" /> Analyzing with AI...</>
                  ) : (
                    'Submit Feedback'
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// ─── 3. FEEDBACK DETAIL MODAL ─────────────────────────────────────────────────
// Shows full feedback details. Allows updating status or deleting.
interface FeedbackDetailModalProps {
  feedback: Feedback;
  onClose: () => void;
  onStatusChange: (id: string, status: Feedback['status']) => void;
  onDelete: (id: string) => void;
}

function FeedbackDetailModal({ feedback, onClose, onStatusChange, onDelete }: FeedbackDetailModalProps) {
  const pm  = PRIORITY_META[feedback.priority] || PRIORITY_META.medium;
  const sm  = SENTIMENT_META[feedback.sentiment] || SENTIMENT_META.neutral;
  const stm = STATUS_META[feedback.status] || STATUS_META.open;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal detail-modal">
        <button className="modal-close" onClick={onClose}>✕</button>

        <div className="detail-header">
          <div className="detail-badges">
            <span className="badge" style={{ background: pm.bg, color: pm.color }}>
              {feedback.priority}
            </span>
            <span className="badge" style={{ background: stm.bg, color: stm.color }}>
              {stm.label}
            </span>
            <span className="badge" style={{ background: sm.color, color: '#fff' }}>{feedback.sentiment}</span>
          </div>

          <h2>{feedback.category}</h2>

          <div className="detail-meta">
            <span>👤 {feedback.name}</span>
            <span>📧 {feedback.email}</span>
            <span>🏷 {feedback.team}</span>
            <span>🕒 {timeAgo(feedback.createdAt)}</span>
          </div>
        </div>

        <div className="detail-message">
          <p>{feedback.message}</p>
        </div>

        <div className="detail-actions">
          <div className="status-selector">
            <label>Status:</label>
            <select
              value={feedback.status}
              onChange={(e) =>
                onStatusChange(feedback._id, e.target.value as Feedback['status'])
              }
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          <button
            className="btn-danger"
            onClick={() => { onDelete(feedback._id); onClose(); }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── 4. SEARCH BAR ───────────────────────────────────────────────────────────
interface SearchBarProps {
  filters: FeedbackFilters;
  onChange: (f: FeedbackFilters) => void;
}

function SearchBar({ filters, onChange }: SearchBarProps) {
  const [localName, setLocalName] = useState(filters.name || '');

  const handleSearch = () => {
    onChange({ ...filters, name: localName });
  };

  const clearAll = () => {
    setLocalName('');
    onChange({});
  };

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div className="search-bar">
      {/* Name search */}
      <div className="search-input-wrap">
        <span className="search-icon">🔍</span>
        <input
          type="text"
          placeholder="Search by name..."
          value={localName}
          onChange={(e) => setLocalName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
        />
        <button className="btn-search" onClick={handleSearch}>Search</button>
      </div>

      {/* Filter dropdowns */}
      <div className="filter-selects">
        <select
          value={filters.category || ''}
          onChange={(e) => onChange({ ...filters, category: e.target.value })}
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <select
          value={filters.priority || ''}
          onChange={(e) => onChange({ ...filters, priority: e.target.value })}
        >
          <option value="">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={filters.status || ''}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>

        {hasFilters && (
          <button className="btn-clear" onClick={clearAll}>✕ Clear filters</button>
        )}
      </div>
    </div>
  );
}

// ─── 5. FEEDBACK CARD ─────────────────────────────────────────────────────────
interface FeedbackCardProps {
  feedback: Feedback;
  onClick: () => void;
}

function FeedbackCard({ feedback, onClick }: FeedbackCardProps) {
  const pm  = PRIORITY_META[feedback.priority] || PRIORITY_META.medium;
  const sm  = SENTIMENT_META[feedback.sentiment] || SENTIMENT_META.neutral;
  const stm = STATUS_META[feedback.status] || STATUS_META.open;

  return (
    <div className="feedback-card" onClick={onClick}>
      <div className="card-top">
        <div className="card-badges">
          <span className="badge" style={{ background: pm.bg, color: pm.color }}>
            {feedback.priority}
          </span>
          <span className="badge" style={{ background: stm.bg, color: stm.color }}>
            {stm.label}
          </span>
        </div>
        <span className="time-ago">{timeAgo(feedback.createdAt)}</span>
      </div>

      <h3 className="card-category">{feedback.category}</h3>
      <p className="card-message">{feedback.message}</p>

      <div className="card-footer">
        <div className="card-author">
          {/* Avatar shows first letter of name */}
          <div className="avatar">{feedback.name.charAt(0).toUpperCase()}</div>
          <div>
            <span className="author-name">{feedback.name}</span>
            <span className="author-team">→ {feedback.team}</span>
          </div>
        </div>
        <span className="badge" style={{ background: sm.color, color: '#fff' }}>{feedback.sentiment}</span>
      </div>
    </div>
  );
}

// ─── 6. MAIN APP ─────────────────────────────────────────────────────────────
export default function App() {
  // Whether the email setup modal has been dismissed
  const [emailSetupDone, setEmailSetupDone] = useState(false);

  // Which modal is currently open
  const [showCreateModal, setShowCreateModal]     = useState(false);
  const [selectedFeedback, setSelectedFeedback]   = useState<Feedback | null>(null);

  // All feedback data and operations from our custom hook
  const {
    feedbacks,
    filters,
    pagination,
    currentPage,
    loading,
    error,
    fetchFeedbacks,
    updateFilters,
    setCurrentPage,
    updateStatus,
    deleteFeedback,
  } = useFeedbacks();

  // On first load, check if user has already done email setup
  useEffect(() => {
    const done = localStorage.getItem('emailSetupDone');
    if (done) setEmailSetupDone(true);
  }, []);

  const handleEmailSetupComplete = () => {
    localStorage.setItem('emailSetupDone', 'true');
    setEmailSetupDone(true);
  };

  const handleFeedbackCreated = () => {
    // Refresh the list to show the new feedback
    fetchFeedbacks();
  };

  const handleStatusChange = async (id: string, status: Feedback['status']) => {
    await updateStatus(id, status);
    // Also update the selected feedback so the detail modal reflects the change
    setSelectedFeedback((prev) => prev ? { ...prev, status } : prev);
  };

  // Show email setup modal on first visit
  if (!emailSetupDone) {
    return (
      <EmailSetupModal
        onComplete={handleEmailSetupComplete}
        onSkip={handleEmailSetupComplete}
      />
    );
  }

  return (
    <div className="app">

      {/* ── HEADER ─────────────────────────────────────────────────────────── */}
      <header className="app-header">
        <div className="header-content">
          <div className="logo">
            <div className="logo-icon">⚡</div>
            <div>
              <h1>FeedbackIQ</h1>
              <p>AI-powered feedback intelligence</p>
            </div>
          </div>

          {/* Quick stats in header */}
          {pagination && (
            <div className="header-stats">
              <div className="stat">
                <span>{pagination.total}</span>
                <label>Total</label>
              </div>
              <div className="stat">
                <span>{feedbacks.filter((f) => f.priority === 'critical' || f.priority === 'high').length}</span>
                <label>High+</label>
              </div>
              <div className="stat">
                <span>{feedbacks.filter((f) => f.status === 'open').length}</span>
                <label>Open</label>
              </div>
            </div>
          )}

          <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
            + New Feedback
          </button>
        </div>
      </header>

      {/* ── MAIN CONTENT ───────────────────────────────────────────────────── */}
      <main className="app-main">

        <SearchBar filters={filters} onChange={updateFilters} />

        {/* Error message */}
        {error && (
          <div className="error-banner">
            ⚠️ {error}
            <button onClick={fetchFeedbacks}>Retry</button>
          </div>
        )}

        {/* Loading spinner */}
        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Loading feedbacks...</p>
          </div>

        /* Empty state */
        ) : feedbacks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <h3>No feedbacks found</h3>
            <p>
              {Object.values(filters).some(Boolean)
                ? 'Try adjusting your filters.'
                : 'Be the first to submit feedback!'}
            </p>
            <button className="btn-primary" style={{ marginTop: 8 }} onClick={() => setShowCreateModal(true)}>
              Submit Feedback
            </button>
          </div>

        /* Feedback grid */
        ) : (
          <>
            <div className="feedback-grid">
              {feedbacks.map((f) => (
                <FeedbackCard
                  key={f._id}
                  feedback={f}
                  onClick={() => setSelectedFeedback(f)}
                />
              ))}
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="pagination">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                >
                  ← Prev
                </button>
                <span>Page {currentPage} of {pagination.totalPages}</span>
                <button
                  disabled={currentPage === pagination.totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* ── MODALS ─────────────────────────────────────────────────────────── */}

      {showCreateModal && (
        <CreateFeedbackModal
          onClose={() => setShowCreateModal(false)}
          onCreated={handleFeedbackCreated}
        />
      )}

      {selectedFeedback && (
        <FeedbackDetailModal
          feedback={selectedFeedback}
          onClose={() => setSelectedFeedback(null)}
          onStatusChange={handleStatusChange}
          onDelete={deleteFeedback}
        />
      )}

    </div>
  );
}
