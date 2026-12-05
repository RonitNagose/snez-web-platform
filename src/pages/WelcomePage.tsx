import type { CSSProperties } from 'react';
import { ArrowRight, Bell, BookOpen, Calendar, UtensilsCrossed } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const pillars = [
  { icon: Calendar, label: 'Campus Events' },
  { icon: BookOpen, label: 'Notes & PYQs' },
  { icon: Bell, label: 'Live Alerts' },
  { icon: UtensilsCrossed, label: 'Campus Eats' },
];

const ambientStars = [
  { left: '6%', top: '12%', size: 2, delay: '0.2s', dur: '3.6s' },
  { left: '14%', top: '28%', size: 1.5, delay: '1.1s', dur: '4.2s' },
  { left: '22%', top: '16%', size: 2.5, delay: '0.7s', dur: '3.2s' },
  { left: '31%', top: '8%', size: 1.5, delay: '2.3s', dur: '4.6s' },
  { left: '42%', top: '19%', size: 2, delay: '1.6s', dur: '3.8s' },
  { left: '54%', top: '11%', size: 2, delay: '0.4s', dur: '4.1s' },
  { left: '66%', top: '22%', size: 1.5, delay: '2.1s', dur: '3.4s' },
  { left: '78%', top: '10%', size: 2.5, delay: '0.9s', dur: '4.5s' },
  { left: '89%', top: '18%', size: 2, delay: '1.8s', dur: '3.7s' },
  { left: '94%', top: '34%', size: 1.5, delay: '0.5s', dur: '4.3s' },
  { left: '9%', top: '54%', size: 2, delay: '1.4s', dur: '3.9s' },
  { left: '18%', top: '72%', size: 1.5, delay: '2.6s', dur: '4.4s' },
  { left: '27%', top: '86%', size: 2, delay: '0.8s', dur: '3.5s' },
  { left: '38%', top: '78%', size: 1.5, delay: '1.9s', dur: '4.7s' },
  { left: '62%', top: '82%', size: 2, delay: '0.3s', dur: '3.8s' },
  { left: '74%', top: '68%', size: 2.5, delay: '1.5s', dur: '4.0s' },
  { left: '85%', top: '58%', size: 1.5, delay: '2.4s', dur: '3.3s' },
  { left: '92%', top: '76%', size: 2, delay: '1.0s', dur: '4.5s' },
  { left: '12%', top: '40%', size: 1.5, delay: '2.0s', dur: '3.9s' },
  { left: '82%', top: '39%', size: 2, delay: '0.6s', dur: '4.1s' },
  { left: '48%', top: '90%', size: 1.5, delay: '1.3s', dur: '3.7s' },
  { left: '71%', top: '45%', size: 1.5, delay: '2.7s', dur: '4.8s' },
];

const fallingStars = [
  { left: '28%', top: '8%', len: '115px', delay: '0s', dur: '4.2s' },
  { left: '58%', top: '4%', len: '140px', delay: '1.3s', dur: '4.8s' },
  { left: '84%', top: '12%', len: '125px', delay: '2.5s', dur: '4.4s' },
  { left: '96%', top: '26%', len: '105px', delay: '0.7s', dur: '3.9s' },
  { left: '44%', top: '18%', len: '95px', delay: '3.1s', dur: '4.6s' },
  { left: '72%', top: '22%', len: '130px', delay: '4.0s', dur: '5.1s' },
  { left: '90%', top: '46%', len: '110px', delay: '1.9s', dur: '4.3s' },
  { left: '36%', top: '34%', len: '90px', delay: '5.2s', dur: '4.7s' },
  { left: '66%', top: '38%', len: '120px', delay: '2.9s', dur: '5.3s' },
];

export function WelcomePage() {
  const navigate = useNavigate();

  return (
    <div className="snez-w-root">
      <div className="snez-w-aura" aria-hidden="true" />
      <div className="snez-w-stars" aria-hidden="true">
        {ambientStars.map((star, index) => (
          <span
            key={index}
            className="snez-w-star"
            style={
              {
                left: star.left,
                top: star.top,
                width: `${star.size}px`,
                height: `${star.size}px`,
                animationDelay: star.delay,
                animationDuration: star.dur,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="snez-w-meteors" aria-hidden="true">
        {fallingStars.map((meteor, index) => (
          <span
            key={index}
            className="snez-w-meteor"
            style={
              {
                left: meteor.left,
                top: meteor.top,
                '--len': meteor.len,
                '--delay': meteor.delay,
                '--dur': meteor.dur,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="snez-w-orbit snez-w-orbit-1" aria-hidden="true" />
      <div className="snez-w-orbit snez-w-orbit-2" aria-hidden="true" />
      <div className="snez-w-glow snez-w-glow-1" aria-hidden="true" />
      <div className="snez-w-glow snez-w-glow-2" aria-hidden="true" />

      <header className="snez-w-topbar snez-w-anim snez-w-d1">
        <div className="snez-w-brand">
          <span className="snez-w-brand-mark">
            <img src="/images/snez-mark.png" alt="Snez logo" />
          </span>
          <span className="snez-w-brand-name">Snez</span>
        </div>

        <button
          type="button"
          className="snez-w-top-link"
          onClick={() => navigate('/login')}>
          Log in
        </button>
      </header>

      <main className="snez-w-shell">
        <div className="snez-w-badge snez-w-anim snez-w-d1">
          <span className="snez-w-badge-dot" />
          <span>YOUR CAMPUS HUB</span>
        </div>

        <h1 className="snez-w-title snez-w-anim snez-w-d2">
          Campus life,
          <br />
          <span className="snez-w-title-accent">all together.</span>
        </h1>

        <p className="snez-w-subtitle snez-w-anim snez-w-d3">
          Events, semester notes, instant alerts, and campus eats — cleanly unified in one place.
        </p>

        <div className="snez-w-actions snez-w-anim snez-w-d4">
          <button
            type="button"
            className="snez-w-btn-primary"
            onClick={() => navigate('/login')}>
            <span>Log in</span>
            <ArrowRight size={17} className="snez-w-btn-arrow" />
          </button>

          <button
            type="button"
            className="snez-w-btn-secondary"
            onClick={() => navigate('/signup')}>
            Sign up
          </button>
        </div>
      </main>

      <footer className="snez-w-bottombar snez-w-anim snez-w-d5">
        <div className="snez-w-pillars" aria-label="Snez features">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="snez-w-pillar-chip">
                <Icon size={14} className="snez-w-pillar-icon" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>

        <p className="snez-w-caption">Made for your campus community.</p>
      </footer>
    </div>
  );
}
