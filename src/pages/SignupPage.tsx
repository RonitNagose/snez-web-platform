import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';

import { ensureStudentProfile, usernameIsTaken } from '@/data/profiles';
import { getFriendlyErrorMessage, mapAuthError } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

const USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SignupField = 'fullName' | 'username' | 'email' | 'password' | 'confirmPassword';
type SignupForm = Record<SignupField, string>;
type FieldErrors = Partial<Record<SignupField, string>>;
type TouchedFields = Partial<Record<SignupField, boolean>>;

function validateField(field: SignupField, form: SignupForm): string | undefined {
  switch (field) {
    case 'fullName': {
      const value = form.fullName.trim();
      if (!value) return 'Please enter your full name.';
      if (value.length < 2) return 'Your full name must be at least 2 characters.';
      return undefined;
    }
    case 'username': {
      const value = form.username.trim();
      if (!value) return 'Please choose a username.';
      if (!/^[a-zA-Z]/.test(value)) {
        return 'Username must start with a letter (for example: alex_24).';
      }
      if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(value)) {
        return 'Use only letters, numbers, and underscores (_) — no spaces or symbols.';
      }
      if (!USERNAME_PATTERN.test(value)) {
        return 'Username must be 3 to 20 characters long.';
      }
      return undefined;
    }
    case 'email': {
      const value = form.email.trim();
      if (!value) return 'Please enter your email address.';
      if (!EMAIL_PATTERN.test(value)) {
        return 'Please enter a valid email address (for example: you@college.edu).';
      }
      return undefined;
    }
    case 'password': {
      if (!form.password) return 'Please create a password.';
      if (form.password.length < 8) {
        return 'Password is too short — use at least 8 characters.';
      }
      return undefined;
    }
    case 'confirmPassword': {
      if (!form.confirmPassword) return 'Please re-enter your password to confirm.';
      if (form.confirmPassword !== form.password) {
        return 'Passwords do not match. Enter the exact same password.';
      }
      return undefined;
    }
  }
}

function validateAllFields(form: SignupForm): FieldErrors {
  const fields: SignupField[] = ['fullName', 'username', 'email', 'password', 'confirmPassword'];
  const errors: FieldErrors = {};
  for (const field of fields) {
    const error = validateField(field, form);
    if (error) errors[field] = error;
  }
  return errors;
}

export function SignupPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<TouchedFields>({});
  const [submitted, setSubmitted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState<SignupForm>({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const updateField = (field: SignupField, value: string) => {
    setFormError(null);
    setFormSuccess(null);
    setServerErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const markTouched = (field: SignupField) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const getVisibleError = (field: SignupField): string | undefined => {
    if (serverErrors[field]) return serverErrors[field];
    const shouldShow =
      submitted ||
      touched[field] ||
      (field === 'confirmPassword' && form.confirmPassword.length > 0);
    return shouldShow ? validateField(field, form) : undefined;
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    setSubmitted(true);
    setFormSuccess(null);
    setServerErrors({});

    const validationErrors = validateAllFields(form);
    const firstError =
      validationErrors.fullName ||
      validationErrors.username ||
      validationErrors.email ||
      validationErrors.password ||
      validationErrors.confirmPassword;

    if (firstError) {
      setFormError(firstError);
      return;
    }

    const fullName = form.fullName.trim();
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);

    try {
      const usernameCheck = await usernameIsTaken(username);
      if (usernameCheck.taken) {
        const msg = 'This username is already taken. Please use a different username.';
        setServerErrors({ username: msg });
        setFormError(msg);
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
        const rawLower = error.message.toLowerCase();
        const mapped = mapAuthError(error.message, 'signup');
        if (
          rawLower.includes('database error saving new user') ||
          rawLower.includes('profiles_username_key') ||
          rawLower.includes('username')
        ) {
          setServerErrors({ username: mapped });
        } else if (rawLower.includes('email')) {
          setServerErrors({ email: mapped });
        } else if (rawLower.includes('password')) {
          setServerErrors({ password: mapped });
        }
        setFormError(mapped);
        return;
      }

      if (data.user?.identities && data.user.identities.length === 0) {
        const msg = 'An account with this email already exists. Please log in instead.';
        setServerErrors({ email: msg });
        setFormError(msg);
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
          if (signIn.error.message.toLowerCase().includes('email not confirmed')) {
            setFormSuccess(
              'Account created! Check your email inbox and click the verification link, then log in.',
            );
            return;
          }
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
      setFormError(getFriendlyErrorMessage(error, 'auth', 'Signup request failed. Please try again.'));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const fullNameError = getVisibleError('fullName');
  const usernameError = getVisibleError('username');
  const emailError = getVisibleError('email');
  const passwordError = getVisibleError('password');
  const confirmError = getVisibleError('confirmPassword');
  const passwordValid = form.password.length >= 8;
  const passwordsMatch =
    form.confirmPassword.length > 0 && form.confirmPassword === form.password;

  return (
    <div className="snez-auth-shell">
      <div className="snez-auth-glow-1" />
      <div className="snez-auth-glow-2" />

      <form className="snez-auth-card" noValidate onSubmit={(e) => void handleSignup(e)}>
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
              className={`snez-input${fullNameError ? ' snez-input-error' : ''}`}
              aria-invalid={Boolean(fullNameError)}
              value={form.fullName}
              onBlur={() => markTouched('fullName')}
              onChange={(e) => updateField('fullName', e.target.value)}
            />
            {fullNameError && <span className="snez-field-error">{fullNameError}</span>}
          </div>

          <div className="snez-field">
            <label htmlFor="signup-username">Username</label>
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              placeholder="Choose a username"
              className={`snez-input${usernameError ? ' snez-input-error' : ''}`}
              aria-invalid={Boolean(usernameError)}
              value={form.username}
              onBlur={() => markTouched('username')}
              onChange={(e) => updateField('username', e.target.value)}
            />
            {usernameError ? (
              <span className="snez-field-error">{usernameError}</span>
            ) : (
              <span className="snez-field-hint">
                3–20 characters · start with a letter · only letters, numbers, and _
              </span>
            )}
          </div>

          <div className="snez-field">
            <label htmlFor="signup-email">College Email</label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              className={`snez-input${emailError ? ' snez-input-error' : ''}`}
              aria-invalid={Boolean(emailError)}
              value={form.email}
              onBlur={() => markTouched('email')}
              onChange={(e) => updateField('email', e.target.value)}
            />
            {emailError && <span className="snez-field-error">{emailError}</span>}
          </div>

          <div className="snez-field">
            <label htmlFor="signup-password">Password</label>
            <div className={`snez-password-wrap${passwordError ? ' snez-input-error' : ''}`}>
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                aria-invalid={Boolean(passwordError)}
                value={form.password}
                onBlur={() => markTouched('password')}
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
            {passwordError ? (
              <span className="snez-field-error">{passwordError}</span>
            ) : (
              <span className={`snez-field-hint${passwordValid ? ' ok' : ''}`}>
                {passwordValid ? 'Password length looks good.' : 'Must be at least 8 characters.'}
              </span>
            )}
          </div>

          <div className="snez-field">
            <label htmlFor="signup-confirm">Confirm Password</label>
            <input
              id="signup-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Enter your password again"
              className={`snez-input${confirmError ? ' snez-input-error' : ''}`}
              aria-invalid={Boolean(confirmError)}
              value={form.confirmPassword}
              onBlur={() => markTouched('confirmPassword')}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
            />
            {confirmError ? (
              <span className="snez-field-error">{confirmError}</span>
            ) : passwordsMatch ? (
              <span className="snez-field-hint ok">Passwords match.</span>
            ) : null}
          </div>
        </div>

        {formError && (
          <div className="snez-error-msg" role="alert">
            {formError}
          </div>
        )}
        {formSuccess && (
          <div className="snez-success-msg" role="status">
            {formSuccess}
          </div>
        )}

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
