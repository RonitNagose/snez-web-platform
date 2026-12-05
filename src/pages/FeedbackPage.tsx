import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, MessageSquarePlus, RefreshCw } from 'lucide-react';

import {
  feedbackCategories,
  fetchFeedback,
  setFeedbackVote,
  submitFeedback,
  type FeedbackCategory,
  type FeedbackRecord,
} from '@/data/feedback';
import { useAuth } from '@/hooks/use-auth';
import { getFriendlyErrorMessage } from '@/lib/error-handler';

type SortMode = 'popular' | 'newest' | 'oldest';

const categoryLabels: Record<FeedbackCategory, string> = {
  feature_request: 'Feature Request',
  improvement: 'Improvement',
  general_feedback: 'General Feedback',
};

const statusColors: Record<string, string> = {
  New: '#6558D9',
  'Under Review': '#D97706',
  Planned: '#2563EB',
  'In Progress': '#7C3AED',
  Completed: '#23845B',
  'Not Planned': '#85869A',
};

export function FeedbackPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';

  const [rows, setRows] = useState<FeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FeedbackCategory>('feature_request');
  const [sort, setSort] = useState<SortMode>('popular');
  const [pendingVotes, setPendingVotes] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchFeedback());
    } catch (cause) {
      setError(getFriendlyErrorMessage(cause, 'loading', 'Could not load feedback suggestions'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const communityRows = useMemo(() => {
    const sorted = [...rows];
    if (sort === 'popular') {
      sorted.sort((a, b) => b.vote_count - a.vote_count || b.created_at.localeCompare(a.created_at));
    } else if (sort === 'newest') {
      sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
    } else {
      sorted.sort((a, b) => a.created_at.localeCompare(b.created_at));
    }
    return sorted;
  }, [rows, sort]);

  const ownRows = useMemo(() => communityRows.filter((r) => r.is_mine), [communityRows]);

  const possibleDuplicate = useMemo(() => {
    const norm = title.trim().toLowerCase();
    if (norm.length < 4) return null;
    return rows.find((r) => r.title.trim().toLowerCase() === norm) ?? null;
  }, [rows, title]);

  const vote = async (row: FeedbackRecord) => {
    if (!userId || pendingVotes.has(row.id)) return;
    const willVote = !row.has_voted;
    setPendingVotes((prev) => new Set(prev).add(row.id));
    setError(null);
    try {
      await setFeedbackVote(row.id, userId, row.has_voted);
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? {
                ...item,
                has_voted: willVote,
                vote_count: Math.max(0, item.vote_count + (willVote ? 1 : -1)),
              }
            : item,
        ),
      );
    } catch (cause) {
      setError(
        getFriendlyErrorMessage(
          cause,
          'save',
          willVote ? 'Could not vote for suggestion' : 'Could not remove suggestion vote',
        ),
      );
      void load();
    } finally {
      setPendingVotes((prev) => {
        const next = new Set(prev);
        next.delete(row.id);
        return next;
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (cleanTitle.length < 3 || cleanDesc.length < 10) {
      setError('Add a title of at least 3 characters and a description of at least 10 characters.');
      return;
    }
    if (possibleDuplicate) {
      setExpandedId(possibleDuplicate.id);
      setError(
        'A suggestion with this title is already on the board. Vote for it below so ideas can gather support.',
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitFeedback({ userId, category, title: cleanTitle, description: cleanDesc });
      setTitle('');
      setDescription('');
      setSuccess('Thanks for sharing your idea. It is now on the community board.');
      await load();
    } catch (cause) {
      setError(getFriendlyErrorMessage(cause, 'save', 'Could not submit feedback'));
    } finally {
      setSubmitting(false);
    }
  };

  const renderIdeaCard = (row: FeedbackRecord, own = false) => {
    const expanded = expandedId === row.id;
    const isPending = pendingVotes.has(row.id);
    return (
      <article key={row.id} className="snez-card" style={{ padding: 18 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 11,
          }}>
          <span style={{ color: 'var(--accent)', fontWeight: 800 }}>
            {categoryLabels[row.category]}
          </span>
          <span style={{ color: 'var(--muted)' }}>
            {new Date(row.created_at).toLocaleDateString()}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpandedId(expanded ? null : row.id)}
          style={{
            display: 'block',
            width: '100%',
            border: 0,
            background: 'transparent',
            padding: 0,
            marginTop: 8,
            textAlign: 'left',
          }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--ink)', lineHeight: 1.35 }}>
            {row.title}
          </div>
          <p
            style={{
              margin: '6px 0 0',
              fontSize: 13,
              color: 'var(--muted)',
              lineHeight: 1.55,
              whiteSpace: 'pre-wrap',
              display: expanded ? 'block' : '-webkit-box',
              WebkitLineClamp: expanded ? undefined : 2,
              WebkitBoxOrient: 'vertical',
              overflow: expanded ? 'visible' : 'hidden',
            }}>
            {row.description}
          </p>
        </button>

        {row.admin_response && (
          <div
            style={{
              marginTop: 12,
              borderLeft: '2px solid var(--accent)',
              paddingLeft: 12,
            }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--accent)' }}>
              SNEZ team
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink)', marginTop: 3, lineHeight: 1.5 }}>
              {row.admin_response}
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 14,
          }}>
          <button
            type="button"
            disabled={isPending}
            onClick={() => void vote(row)}
            style={{
              minHeight: 36,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              borderRadius: 11,
              border: '1px solid var(--line)',
              background: row.has_voted ? 'var(--accent-light)' : 'var(--bg)',
              padding: '0 12px',
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--ink)',
            }}>
            <Heart
              size={14}
              color="var(--accent)"
              fill={row.has_voted ? 'var(--accent)' : 'none'}
            />
            <span>
              {row.vote_count} {row.vote_count === 1 ? 'vote' : 'votes'}
            </span>
            <span style={{ color: 'var(--accent)', fontWeight: 800 }}>
              {row.has_voted ? 'Voted' : 'Vote'}
            </span>
          </button>

          <div
            style={{
              marginLeft: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--muted)',
            }}>
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: statusColors[row.status] ?? 'var(--accent)',
              }}
            />
            <span>{row.status}</span>
          </div>

          {own && (
            <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)' }}>Yours</span>
          )}
        </div>
      </article>
    );
  };

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <div className="snez-page-header">
        <button
          type="button"
          className="snez-back-btn"
          aria-label="Go back"
          onClick={() => navigate('/')}>
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1 className="snez-page-title">Feedback &amp; Suggestions</h1>
          <p className="snez-page-subtitle">
            Share an idea and help shape SNEZ for everyone.
          </p>
        </div>
      </div>

      <form className="snez-card" style={{ padding: 22 }} onSubmit={(e) => void handleSubmit(e)}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--ink)' }}>
          Have an idea?
        </h2>
        <p style={{ margin: '5px 0 14px', fontSize: 12.5, color: 'var(--muted)' }}>
          Before posting, check the board and vote for an idea you agree with.
        </p>

        <div className="snez-field" style={{ marginBottom: 14 }}>
          <label>Category</label>
          <div className="snez-chips-row">
            {feedbackCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`snez-chip ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}>
                {categoryLabels[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="snez-form-stack">
          <input
            type="text"
            maxLength={120}
            className="snez-input"
            placeholder="Give your idea a clear title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            maxLength={4000}
            rows={4}
            className="snez-input"
            style={{ paddingTop: 12, paddingBottom: 12, minHeight: 110, resize: 'vertical' }}
            placeholder="Describe the idea and how it could help students"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div style={{ textAlign: 'right', fontSize: 11, color: 'var(--muted)', marginTop: 5 }}>
          {description.length}/4000
        </div>

        {possibleDuplicate && (
          <div
            style={{
              marginTop: 10,
              padding: 12,
              borderRadius: 13,
              background: 'var(--accent-light)',
              border: '1px solid var(--accent-border)',
              fontSize: 12.5,
              color: 'var(--ink)',
            }}>
            This looks like an idea already on the board: &ldquo;{possibleDuplicate.title}&rdquo;.
            Add your vote instead of reposting it.
          </div>
        )}

        {success && <div className="snez-success-msg">{success}</div>}
        {error && <div className="snez-error-msg">{error}</div>}

        <button
          type="submit"
          disabled={submitting}
          className="snez-btn-primary"
          style={{ width: '100%', marginTop: 14 }}>
          {submitting ? <span className="snez-spinner" /> : 'Post suggestion'}
        </button>
      </form>

      {ownRows.length > 0 && (
        <section className="snez-section">
          <div className="snez-section-head">
            <div>
              <h2 className="snez-section-title">Your suggestions</h2>
              <p className="snez-section-sub">Check the latest status from the SNEZ team.</p>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 12 }}>
            {ownRows.map((row) => renderIdeaCard(row, true))}
          </div>
        </section>
      )}

      <section className="snez-section">
        <div className="snez-section-head">
          <div>
            <h2 className="snez-section-title">Community board</h2>
            <p className="snez-section-sub">
              {rows.length} {rows.length === 1 ? 'suggestion' : 'suggestions'} from students
            </p>
          </div>
          <button
            type="button"
            className="snez-icon-btn"
            aria-label="Refresh suggestions"
            onClick={() => void load()}>
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="snez-chips-row" style={{ marginBottom: 14 }}>
          {(
            [
              ['popular', 'Most Popular'],
              ['newest', 'Newest'],
              ['oldest', 'Oldest'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`snez-chip ${sort === key ? 'active' : ''}`}
              onClick={() => setSort(key)}>
              {label}
            </button>
          ))}
        </div>

        {loading && rows.length === 0 ? (
          <div className="snez-empty-box">
            <div className="snez-empty-icon">
              <span className="snez-spinner" />
            </div>
            <h3 className="snez-empty-title">Loading suggestions…</h3>
          </div>
        ) : rows.length === 0 ? (
          <div className="snez-empty-box">
            <div className="snez-empty-icon">
              <MessageSquarePlus size={22} />
            </div>
            <h3 className="snez-empty-title">The board is ready for your ideas</h3>
            <p className="snez-empty-desc">Be the first to share a suggestion for SNEZ.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {communityRows.map((row) => renderIdeaCard(row, row.is_mine))}
          </div>
        )}
      </section>
    </div>
  );
}
