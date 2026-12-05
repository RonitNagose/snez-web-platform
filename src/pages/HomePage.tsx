import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Heart,
  Laptop,
  LayoutGrid,
  Lightbulb,
  MapPin,
  Music,
  Search,
  Sparkles,
  Theater,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';

import {
  eventCategories,
  fetchPublishedEvents,
  isAntragini2026,
  type CampusEvent,
  type EventCategory,
} from '@/data/events';
import { useAuth } from '@/hooks/use-auth';
import { getFriendlyErrorMessage } from '@/lib/error-handler';

const categoryTagColors: Record<EventCategory, string> = {
  Technical: '#DDEBFF',
  Cultural: '#FCE4E9',
  Sports: '#E1F3E8',
  Music: '#F3E6FF',
  Workshops: '#FFF0D7',
  Other: '#E9EAF0',
};

const artworkPalette: Record<EventCategory, { background: string; accent: string; ink: string }> = {
  Technical: { background: '#DCE8FF', accent: '#7797E8', ink: '#253D70' },
  Cultural: { background: '#F7E0E7', accent: '#DE91A8', ink: '#71394B' },
  Sports: { background: '#DDEFE4', accent: '#73B28A', ink: '#28563A' },
  Music: { background: '#EDE1F7', accent: '#AA83CB', ink: '#553B6B' },
  Workshops: { background: '#F7EBD5', accent: '#D3A357', ink: '#684C23' },
  Other: { background: '#E4E5EC', accent: '#9698B0', ink: '#45465E' },
};

function CategoryIcon({ category, size = 15 }: { category: EventCategory | 'All'; size?: number }) {
  switch (category) {
    case 'All':
      return <LayoutGrid size={size} />;
    case 'Technical':
      return <Laptop size={size} />;
    case 'Cultural':
      return <Theater size={size} />;
    case 'Sports':
      return <Trophy size={size} />;
    case 'Music':
      return <Music size={size} />;
    case 'Workshops':
      return <Lightbulb size={size} />;
    default:
      return <Sparkles size={size} />;
  }
}

function EventArtwork({ event }: { event: CampusEvent }) {
  const [imageFailed, setImageFailed] = useState(false);
  const palette = artworkPalette[event.category];

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: palette.background,
        overflow: 'hidden',
      }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: 16,
        }}>
        <div
          style={{
            position: 'absolute',
            top: -50,
            right: -24,
            width: 190,
            height: 190,
            borderRadius: '50%',
            background: palette.accent,
            opacity: 0.25,
          }}
        />
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            background: `${palette.accent}55`,
            border: '1px solid rgba(255,255,255,0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: palette.ink,
          }}>
          <CategoryIcon category={event.category} size={28} />
        </div>
        <div
          style={{
            marginTop: 10,
            fontSize: 16,
            fontWeight: 800,
            color: palette.ink,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
          {event.title}
        </div>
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
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<EventCategory | 'All'>('All');

  const metadataUsername = session?.user.user_metadata?.username;
  const username =
    (typeof metadataUsername === 'string' ? metadataUsername.trim() : '') ||
    session?.user.email?.split('@')[0] ||
    'there';

  const loadEvents = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setEvents(await fetchPublishedEvents());
    } catch (error) {
      setLoadError(getFriendlyErrorMessage(error, 'loading', 'Could not load published events'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadEvents();
  }, []);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return events.filter((event) => {
      const matchesCategory = selectedCategory === 'All' || event.category === selectedCategory;
      const matchesQuery =
        !query ||
        [event.title, event.category, event.venue, event.description].some((val) =>
          val.toLowerCase().includes(query),
        );
      return matchesCategory && matchesQuery;
    });
  }, [events, searchQuery, selectedCategory]);

  const featuredEvent = filteredEvents.find((e) => e.featured);
  const upcomingEvents = filteredEvents.filter((e) => !e.featured);

  const openEventDetails = (event: CampusEvent) => {
    const params = new URLSearchParams();
    if (isAntragini2026(event.title)) {
      params.set('editorial', 'antragini2026');
      if (event.image) params.set('image', event.image);
    }
    const qs = params.toString();
    navigate(`/events/${event.id}${qs ? `?${qs}` : ''}`);
  };

  return (
    <div>
      <section className="snez-hero-intro">
        <div className="snez-greeting">
          Hello, {username} <span>✦</span>
        </div>
        <h1 className="snez-hero-heading">
          Discover what&apos;s
          <br />
          happening.
        </h1>
        <p className="snez-hero-desc">
          Find your events, catch the campus vibe, and make your days here count.
        </p>
      </section>

      <div className="snez-searchbar">
        <Search size={18} color="var(--muted)" />
        <input
          type="text"
          aria-label="Search events, clubs and activities"
          placeholder="Events, clubs, activities..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button
            type="button"
            className="snez-clear-btn"
            aria-label="Clear search"
            onClick={() => setSearchQuery('')}>
            <X size={17} />
          </button>
        )}
      </div>

      <section className="snez-section">
        <div className="snez-section-head">
          <div>
            <h2 className="snez-section-title">Explore by mood</h2>
            <p className="snez-section-sub">A little something for everyone</p>
          </div>
        </div>
        <div className="snez-chips-row">
          <button
            type="button"
            className={`snez-chip ${selectedCategory === 'All' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('All')}>
            <CategoryIcon category="All" />
            <span>All</span>
          </button>
          {eventCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`snez-chip ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}>
              <CategoryIcon category={cat} />
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </section>

      {isLoading ? (
        <div className="snez-empty-box snez-section">
          <div className="snez-empty-icon">
            <span className="snez-spinner" />
          </div>
          <h3 className="snez-empty-title">Finding campus events</h3>
          <p className="snez-empty-desc">Loading published events...</p>
        </div>
      ) : loadError ? (
        <div className="snez-empty-box snez-section">
          <div className="snez-empty-icon">
            <WifiOff size={22} />
          </div>
          <h3 className="snez-empty-title">Could not load events</h3>
          <p className="snez-empty-desc">{loadError}</p>
          <button
            type="button"
            className="snez-btn-primary"
            style={{ marginTop: 18 }}
            onClick={() => void loadEvents()}>
            Try again
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="snez-empty-box snez-section">
          <div className="snez-empty-icon">
            <Calendar size={22} />
          </div>
          <h3 className="snez-empty-title">No events yet</h3>
          <p className="snez-empty-desc">
            There are no published campus events right now. Check back soon.
          </p>
        </div>
      ) : (
        <>
          {featuredEvent && (
            <section className="snez-section">
              <div className="snez-section-head">
                <div>
                  <h2 className="snez-section-title">Worth the buzz</h2>
                  <p className="snez-section-sub">A campus favorite this week</p>
                </div>
                <Sparkles size={20} color="#D69E52" />
              </div>

              <button
                type="button"
                className="snez-featured-card"
                onClick={() => openEventDetails(featuredEvent)}>
                <div className="snez-featured-bg">
                  <EventArtwork event={featuredEvent} />
                </div>
                <div className="snez-featured-shade" />

                <div className="snez-featured-top">
                  <span className="snez-featured-badge">
                    <Sparkles size={12} />
                    FEATURED
                  </span>
                  <span
                    className="snez-event-tag"
                    style={{ background: categoryTagColors[featuredEvent.category] }}>
                    {featuredEvent.category}
                  </span>
                </div>

                <div className="snez-featured-bottom">
                  <h3 className="snez-featured-title">{featuredEvent.title}</h3>
                  <div className="snez-featured-meta">
                    <span>
                      <Calendar size={14} />
                      {isAntragini2026(featuredEvent.title)
                        ? 'Coming soon...'
                        : `${featuredEvent.date} · ${featuredEvent.time}`}
                    </span>
                    <span>
                      <MapPin size={14} />
                      {featuredEvent.venue}
                    </span>
                  </div>
                  <span className="snez-featured-cta">
                    View Details
                    <ArrowUpRight size={15} />
                  </span>
                </div>
              </button>
            </section>
          )}

          <section className="snez-section">
            <div className="snez-section-head">
              <div>
                <h2 className="snez-section-title">Coming up</h2>
                <p className="snez-section-sub">
                  {upcomingEvents.length > 0
                    ? 'Make a plan worth looking forward to'
                    : 'Fresh plans are always around the corner'}
                </p>
              </div>
              <span style={{ color: 'var(--accent)', fontSize: 13, fontWeight: 800 }}>
                {upcomingEvents.length.toString().padStart(2, '0')}
              </span>
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="snez-events-grid">
                {upcomingEvents.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    className="snez-event-card"
                    onClick={() => openEventDetails(event)}>
                    <div className="snez-event-card-media">
                      <EventArtwork event={event} />
                      <span className="snez-event-date-badge">{event.date.split(',')[0]}</span>
                    </div>
                    <div className="snez-event-card-body">
                      <span
                        className="snez-event-tag"
                        style={{
                          alignSelf: 'flex-start',
                          background: categoryTagColors[event.category],
                        }}>
                        {event.category}
                      </span>
                      <h3 className="snez-event-card-title">{event.title}</h3>
                      <div className="snez-event-card-meta">
                        <div>
                          <Clock size={13} />
                          <span>
                            {event.date} · {event.time}
                          </span>
                        </div>
                        <div>
                          <MapPin size={13} />
                          <span>{event.venue}</span>
                        </div>
                      </div>
                      <span className="snez-event-card-link">
                        View Details <ArrowRight size={14} />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="snez-empty-box">
                <div className="snez-empty-icon">
                  <Search size={22} />
                </div>
                <h3 className="snez-empty-title">
                  {filteredEvents.length === 0
                    ? 'No events match your filters'
                    : 'No upcoming events'}
                </h3>
                <p className="snez-empty-desc">
                  {filteredEvents.length === 0
                    ? 'Try another search or choose a different category.'
                    : 'Check back soon for more campus events.'}
                </p>
              </div>
            )}
          </section>
        </>
      )}

      <div className="snez-closing-note">
        <span className="snez-closing-mark">
          <Heart size={14} />
        </span>
        <span>Good things happen when you show up.</span>
      </div>
    </div>
  );
}
