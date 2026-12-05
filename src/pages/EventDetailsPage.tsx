import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CalendarX,
  Clock,
  Laptop,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';

import {
  antragini2026Description,
  fetchPublishedEventById,
  isAntragini2026,
  type EventCategory,
  type EventDetails,
} from '@/data/events';
import { getFriendlyErrorMessage } from '@/lib/error-handler';

const categoryArtwork: Record<EventCategory, { background: string; foreground: string }> = {
  Technical: { background: '#DCE8FF', foreground: '#253D70' },
  Cultural: { background: '#F7E0E7', foreground: '#71394B' },
  Sports: { background: '#DDEFE4', foreground: '#28563A' },
  Music: { background: '#EDE1F7', foreground: '#553B6B' },
  Workshops: { background: '#F7EBD5', foreground: '#684C23' },
  Other: { background: '#E4E5EC', foreground: '#45465E' },
};

function formatDateTime(value: string | null) {
  if (!value) return 'Not provided';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not provided';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function EventDetailsPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isAntraginiEditorial = searchParams.get('editorial') === 'antragini2026';
  const editorialImage = searchParams.get('image')?.trim() || null;

  const [event, setEvent] = useState<EventDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const load = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setNotFound(false);

    if (isAntraginiEditorial) {
      setEvent({
        id: id || 'antragini-2026',
        title: 'Antragini 2026',
        category: 'Cultural',
        date: 'Coming soon...',
        time: '',
        venue: 'Nagpur',
        image: editorialImage,
        description: antragini2026Description,
        featured: true,
        starts_at: '',
        ends_at: null,
        registration_deadline: null,
        capacity: null,
        club_name: null,
        redirect_url: null,
      });
      setIsLoading(false);
      return;
    }

    if (
      !id ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }

    try {
      const record = await fetchPublishedEventById(id);
      if (!record) setNotFound(true);
      else setEvent(record);
    } catch (error) {
      setErrorMessage(getFriendlyErrorMessage(error, 'loading', 'Could not load event details'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id, isAntraginiEditorial]);

  const handleRegister = () => {
    const redirectUrl = event?.redirect_url?.trim();
    if (!redirectUrl) {
      window.alert('Event registration is not available yet.');
      return;
    }
    try {
      const parsed = new URL(redirectUrl);
      if (parsed.protocol !== 'https:') {
        window.alert('Registration links must use a secure HTTPS address.');
        return;
      }
      window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
    } catch {
      window.alert('This event registration link is not valid.');
    }
  };

  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="snez-page-header">
        <button
          type="button"
          className="snez-back-btn"
          aria-label="Go back"
          onClick={() => navigate(-1)}>
          <ArrowLeft size={19} />
        </button>
        <div>
          <h1 className="snez-page-title">Event details</h1>
        </div>
      </div>

      {isLoading ? (
        <div className="snez-empty-box">
          <div className="snez-empty-icon">
            <span className="snez-spinner" />
          </div>
          <h3 className="snez-empty-title">Loading event</h3>
          <p className="snez-empty-desc">Getting the event details...</p>
        </div>
      ) : errorMessage ? (
        <div className="snez-empty-box">
          <div className="snez-empty-icon">
            <CalendarX size={24} />
          </div>
          <h3 className="snez-empty-title">Could not load event</h3>
          <p className="snez-empty-desc">{errorMessage}</p>
          <button
            type="button"
            className="snez-btn-primary"
            style={{ marginTop: 18 }}
            onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : notFound || !event ? (
        <div className="snez-empty-box">
          <div className="snez-empty-icon">
            <CalendarX size={24} />
          </div>
          <h3 className="snez-empty-title">Event not found</h3>
          <p className="snez-empty-desc">
            This event may have been removed or is no longer published.
          </p>
        </div>
      ) : (
        <div>
          <div
            style={{
              position: 'relative',
              height: 'clamp(220px, 34vw, 340px)',
              borderRadius: 24,
              overflow: 'hidden',
              background: categoryArtwork[event.category].background,
            }}>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                padding: 24,
                color: categoryArtwork[event.category].foreground,
                textAlign: 'center',
              }}>
              {event.category === 'Technical' ? <Laptop size={48} /> : <Sparkles size={48} />}
              <div style={{ fontSize: 22, fontWeight: 800 }}>{event.title}</div>
            </div>

            {event.image && !imageFailed && (
              <img
                src={event.image}
                alt={event.title}
                onError={() => setImageFailed(true)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            )}

            <span
              style={{
                position: 'absolute',
                top: 16,
                right: 16,
                borderRadius: 12,
                background: 'rgba(255,255,255,0.94)',
                color: '#202139',
                fontSize: 12,
                fontWeight: 800,
                padding: '7px 13px',
              }}>
              {event.category}
            </span>
          </div>

          <div style={{ marginTop: 24 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}>
              <span
                style={{
                  color: 'var(--accent)',
                  fontSize: 11,
                  fontWeight: 900,
                  letterSpacing: '0.1em',
                }}>
                CAMPUS EVENT
              </span>
              {event.featured && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    borderRadius: 12,
                    background: 'var(--accent-light)',
                    color: 'var(--accent)',
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '6px 12px',
                  }}>
                  <Sparkles size={13} /> Featured
                </span>
              )}
            </div>

            <h2
              style={{
                margin: '10px 0 0',
                fontSize: 'clamp(24px, 3.6vw, 32px)',
                fontWeight: 900,
                letterSpacing: '-0.03em',
                color: 'var(--ink)',
              }}>
              {event.title}
            </h2>

            <p
              style={{
                margin: '10px 0 0',
                color: 'var(--muted)',
                fontSize: 14.5,
                lineHeight: 1.65,
                whiteSpace: 'pre-wrap',
              }}>
              {isAntragini2026(event.title) ? antragini2026Description : event.description}
            </p>

            {!isAntraginiEditorial && (
              <div
                className="snez-card"
                style={{ marginTop: 22, padding: '6px 18px', borderRadius: 22 }}>
                {[
                  { icon: <Calendar size={18} />, label: 'Starts', value: formatDateTime(event.starts_at) },
                  { icon: <Calendar size={18} />, label: 'Ends', value: formatDateTime(event.ends_at) },
                  { icon: <MapPin size={18} />, label: 'Venue', value: event.venue },
                  {
                    icon: <Clock size={18} />,
                    label: 'Registration deadline',
                    value: formatDateTime(event.registration_deadline),
                  },
                  {
                    icon: <Users size={18} />,
                    label: 'Capacity',
                    value: event.capacity === null ? 'Not specified' : `${event.capacity} attendees`,
                  },
                  {
                    icon: <Building2 size={18} />,
                    label: 'Organized by',
                    value: event.club_name?.trim() || 'Not specified',
                  },
                ].map((row, idx) => (
                  <div
                    key={row.label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      padding: '14px 0',
                      borderTop: idx > 0 ? '1px solid var(--line)' : 'none',
                    }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 13,
                        background: 'var(--accent-light)',
                        color: 'var(--accent)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                      {row.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)' }}>
                        {row.label}
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink)', marginTop: 2 }}>
                        {row.value}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="snez-btn-primary"
              style={{ width: '100%', marginTop: 22, minHeight: 54 }}
              onClick={handleRegister}>
              <span>Register Now</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
