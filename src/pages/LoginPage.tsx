import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';

import { getFriendlyErrorMessage, mapAuthError } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setFormError('Enter your college email and password to continue.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setFormError('Enter a valid college email address.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        setFormError(mapAuthError(error.message, 'login'));
        return;
      }

      if (!data.session) {
        setFormError('We could not start a session. Check your details and try again.');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.session.user.id)
        .maybeSingle<{ role: string | null }>();

      navigate(profile?.role === 'canteen_owner' ? '/canteen-admin' : '/', { replace: true });
    } catch (error) {
      setFormError(getFriendlyErrorMessage(error, 'auth', 'Login request failed'));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="snez-auth-shell">
      <div className="snez-auth-glow-1" />
      <div className="snez-auth-glow-2" />

      <form className="snez-auth-card" onSubmit={(e) => void handleLogin(e)}>
        <div className="snez-auth-top">
          <div className="snez-brand">
            <span className="snez-brand-mark">
              <img src="/images/snez-mark.png" alt="Snez logo" />
            </span>
            <span className="snez-brand-name">Snez</span>
          </div>
          <button
            type="button"
            className="snez-back-btn"
            aria-label="Go back"
            onClick={() => navigate('/welcome')}>
            <ArrowLeft size={18} />
          </button>
        </div>

        <span className="snez-auth-eyebrow">WELCOME BACK</span>
        <h1 className="snez-auth-title">
          Your campus
          <br />
          is waiting.
        </h1>
        <p className="snez-auth-subtitle">
          Sign in with your college email to pick up notes, events and campus life.
        </p>

        <div className="snez-form-stack">
          <div className="snez-field">
            <label htmlFor="login-email">College Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              className="snez-input"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFormError(null);
              }}
            />
          </div>

          <div className="snez-field">
            <label htmlFor="login-password">Password</label>
            <div className="snez-password-wrap">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFormError(null);
                }}
              />
              <button
                type="button"
                className="snez-eye-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
        </div>

        {formError && <div className="snez-error-msg">{formError}</div>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="snez-btn-primary"
          style={{ width: '100%', marginTop: 22 }}>
          {isSubmitting ? <span className="snez-spinner" /> : 'Sign in →'}
        </button>

        <div
          style={{
            marginTop: 22,
            textAlign: 'center',
            fontSize: 13,
            color: 'var(--muted)',
          }}>
          New to Snez?{' '}
          <Link to="/signup" style={{ color: 'var(--accent)', fontWeight: 800 }}>
            Create an account
          </Link>
        </div>
      </form>
    </div>
  );
}
