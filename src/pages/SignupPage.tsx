import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';

import { ensureStudentProfile, usernameIsTaken } from '@/data/profiles';
import { getFriendlyErrorMessage, mapAuthError } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

const USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/;

export function SignupPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const updateField = (field: keyof typeof form, value: string) => {
    setFormError(null);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    const fullName = form.fullName.trim();
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();

    if (!fullName || !username || !email || !form.password || !form.confirmPassword) {
      setFormError('Complete every field to create your Snez account.');
      return;
    }
    if (fullName.length < 2) {
      setFormError('Enter your full name.');
      return;
    }
    if (!USERNAME_PATTERN.test(username)) {
      setFormError('Username must start with a letter and be 3–20 characters (letters, numbers, _).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('Enter a valid college email address.');
      return;
    }
    if (form.password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);

    try {
      const usernameCheck = await usernameIsTaken(username);
      if (usernameCheck.taken) {
        setFormError('That username is already taken. Choose another one.');
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: {
          data: {
            full_name: fullName,
            username,
          },
        },
      });

      if (error) {
        setFormError(mapAuthError(error.message, 'signup'));
        return;
      }

      if (data.user?.identities && data.user.identities.length === 0) {
        setFormError('An account with this email already exists. Sign in instead.');
        return;
      }

      if (!data.user) {
        setFormError('Signup could not be completed. Please try again.');
        return;
      }

      let session = data.session;
      if (!session) {
        const signIn = await supabase.auth.signInWithPassword({
          email,
          password: form.password,
        });
        if (signIn.error) {
          setFormError(mapAuthError(signIn.error.message, 'signup'));
          return;
        }
        session = signIn.data.session;
      }

      const userId = session?.user.id ?? data.user.id;
      if (!userId || !session) {
        setFormError('Your account was created, but we could not sign you in. Try logging in.');
        return;
      }

      await ensureStudentProfile({
        userId,
        fullName,
        username,
      });

      navigate('/', { replace: true });
    } catch (error) {
      setFormError(getFriendlyErrorMessage(error, 'auth', 'Signup request failed'));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="snez-auth-shell">
      <div className="snez-auth-glow-1" />
      <div className="snez-auth-glow-2" />

      <form className="snez-auth-card" onSubmit={(e) => void handleSignup(e)}>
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

        <span className="snez-auth-eyebrow snez-auth-eyebrow-pill">
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: 'var(--accent)',
            }}
          />
          JOIN YOUR CAMPUS
        </span>
        <h1 className="snez-auth-title">
          Create your
          <br />
          Snez account.
        </h1>
        <p className="snez-auth-subtitle">
          One place for your campus events, study notes, and student community.
        </p>

        <div className="snez-form-stack">
          <div className="snez-field">
            <label htmlFor="signup-name">Full Name</label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Alex Morgan"
              className="snez-input"
              value={form.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
            />
          </div>

          <div className="snez-field">
            <label htmlFor="signup-username">Username</label>
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              placeholder="Choose a username"
              className="snez-input"
              value={form.username}
              onChange={(e) => updateField('username', e.target.value)}
            />
          </div>

          <div className="snez-field">
            <label htmlFor="signup-email">College Email</label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              className="snez-input"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </div>

          <div className="snez-field">
            <label htmlFor="signup-password">Password</label>
            <div className="snez-password-wrap">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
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

          <div className="snez-field">
            <label htmlFor="signup-confirm">Confirm Password</label>
            <input
              id="signup-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Enter your password again"
              className="snez-input"
              value={form.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
            />
          </div>
        </div>

        {formError && <div className="snez-error-msg">{formError}</div>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="snez-btn-primary"
          style={{ width: '100%', marginTop: 22 }}>
          {isSubmitting ? <span className="snez-spinner" /> : 'Create Account →'}
        </button>

        <div
          style={{
            marginTop: 20,
            textAlign: 'center',
            fontSize: 13,
            color: 'var(--muted)',
          }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 800 }}>
            Login
          </Link>
        </div>
      </form>
    </div>
  );
}
