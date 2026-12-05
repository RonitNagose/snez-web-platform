import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bell } from 'lucide-react';

import {
  fetchStudentNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type StudentNotification,
} from '@/data/notifications';
import { useAuth } from '@/hooks/use-auth';
import { getFriendlyErrorMessage } from '@/lib/error-handler';

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const { session } = useAuth();
  const userId = session?.user.id;

  const [rows, setRows] = useState<StudentNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchStudentNotifications(userId);
      if (id) {
        const found = list.find((item) => item.assignment_id === id || item.id === id);
        if (found && !found.is_read) {
          await markNotificationRead(found.assignment_id, userId);
          found.is_read = true;
        }
      }
      setRows(list);
    } catch (cause) {
      setError(getFriendlyErrorMessage(cause, 'loading', 'Could not load notifications'));
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const unreadRows = rows.filter((row) => !row.is_read);
  const selectedRow = id ? rows.find((item) => item.assignment_id === id || item.id === id) : null;

  const handleMarkAllRead = async () => {
    if (!userId || unreadRows.length === 0) return;
    try {
      await markAllNotificationsRead(
        userId,
        unreadRows.map((row) => row.assignment_id),
      );
      await load();
    } catch (cause) {
      setError(getFriendlyErrorMessage(cause, 'save', 'Could not mark notifications as read'));
    }
  };

  if (id) {
    return (
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        <div className="snez-page-header">
          <button
            type="button"
            className="snez-back-btn"
            aria-label="Go back"
            onClick={() => navigate('/notifications')}>
            <ArrowLeft size={19} />
          </button>
          <h1 className="snez-page-title">Notification</h1>
        </div>

        {loading ? (
          <div className="snez-empty-box">
            <div className="snez-empty-icon">
              <span className="snez-spinner" />
            </div>
            <h3 className="snez-empty-title">Loading notification…</h3>
          </div>
        ) : error ? (
          <div className="snez-error-msg">{error}</div>
        ) : selectedRow ? (
          <article className="snez-card" style={{ padding: 24 }}>
            <div
              style={{
                color: 'var(--accent)',
                fontSize: 11,
                fontWeight: 800,
                textTransform: 'capitalize',
                letterSpacing: '0.06em',
              }}>
              {selectedRow.category}
            </div>
            <h2
              style={{
                margin: '10px 0 0',
                fontSize: 24,
                fontWeight: 900,
                lineHeight: 1.25,
                color: 'var(--ink)',
              }}>
              {selectedRow.title}
            </h2>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 8 }}>
              {formatDate(selectedRow.sent_at ?? selectedRow.created_at)}
            </div>
            <p
              style={{
                margin: '22px 0 0',
                fontSize: 15.5,
                lineHeight: 1.7,
                color: 'var(--ink)',
                whiteSpace: 'pre-wrap',
              }}>
              {selectedRow.message}
            </p>
          </article>
        ) : (
          <div className="snez-empty-box">
            <h3 className="snez-empty-title">Notification not found</h3>
            <p className="snez-empty-desc">This notification is not assigned to your account.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <div className="snez-page-header" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            type="button"
            className="snez-back-btn"
            aria-label="Go back"
            onClick={() => navigate('/')}>
            <ArrowLeft size={19} />
          </button>
          <div>
            <h1 className="snez-page-title">Notifications</h1>
            <p className="snez-page-subtitle">{unreadRows.length} unread</p>
          </div>
        </div>
        {unreadRows.length > 0 && (
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            style={{
              border: 0,
              background: 'transparent',
              color: 'var(--accent)',
              fontSize: 13,
              fontWeight: 800,
            }}>
            Mark all read
          </button>
        )}
      </div>

      {error && (
        <div className="snez-error-msg" style={{ marginBottom: 16 }}>
          {error}{' '}
          <button
            type="button"
            onClick={() => void load()}
            style={{
              border: 0,
              background: 'transparent',
              color: 'var(--accent)',
              fontWeight: 800,
              marginLeft: 8,
            }}>
            Try again
          </button>
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="snez-empty-box">
          <div className="snez-empty-icon">
            <span className="snez-spinner" />
          </div>
          <h3 className="snez-empty-title">Loading notifications…</h3>
        </div>
      ) : rows.length === 0 ? (
        <div className="snez-empty-box">
          <div className="snez-empty-icon">
            <Bell size={22} />
          </div>
          <h3 className="snez-empty-title">You&apos;re all caught up</h3>
          <p className="snez-empty-desc">
            Campus announcements assigned to you will appear here.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 11 }}>
          {rows.map((row) => (
            <button
              key={row.assignment_id}
              type="button"
              className="snez-card"
              onClick={() => navigate(`/notifications/${row.assignment_id}`)}
              style={{
                padding: 18,
                textAlign: 'left',
                borderColor: !row.is_read ? 'var(--accent)' : 'var(--line)',
              }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--ink)' }}>
                  {row.title}
                </span>
                {!row.is_read && (
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: 'var(--accent)',
                      flexShrink: 0,
                    }}
                  />
                )}
              </div>
              <p
                style={{
                  margin: '8px 0 0',
                  fontSize: 13.5,
                  color: 'var(--muted)',
                  lineHeight: 1.5,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}>
                {row.message}
              </p>
              <div
                style={{
                  marginTop: 10,
                  fontSize: 11.5,
                  color: 'var(--muted)',
                  textTransform: 'capitalize',
                }}>
                {row.category} · {formatDate(row.sent_at ?? row.created_at)}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
