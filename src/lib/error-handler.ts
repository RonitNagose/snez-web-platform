export type ErrorContext = 'loading' | 'save' | 'delete' | 'auth' | 'upload' | 'general';

export function getFriendlyErrorMessage(
  error: unknown,
  context: ErrorContext = 'general',
  fallback?: string,
): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';

  const lower = raw.toLowerCase();

  if (/jwt|session|token.*expired|not authenticated/i.test(raw)) {
    return 'Your session expired. Please sign in again.';
  }
  if (/row-level security|permission denied|not allowed|403/i.test(lower)) {
    return 'You do not have permission to perform this action.';
  }
  if (/network|fetch failed|failed to fetch|timeout|offline|err_internet/i.test(lower)) {
    return 'Check your internet connection and try again.';
  }
  if (/duplicate key|already exists/i.test(lower)) {
    return 'This item already exists.';
  }

  if (raw && raw.length < 180 && !/postgres|pgrst|sqlstate|syntax error/i.test(lower)) {
    return raw;
  }

  if (fallback) {
    return fallback;
  }

  switch (context) {
    case 'loading':
      return 'We could not load this content. Please try again.';
    case 'save':
      return 'We could not save your changes. Please try again.';
    case 'delete':
      return 'We could not delete this item. Please try again.';
    case 'auth':
      return 'Authentication could not be completed. Please try again.';
    case 'upload':
      return 'Upload failed. Please check the file and try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export function mapAuthError(message: string, _context: 'login' | 'signup') {
  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email using the link sent to your inbox before logging in.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Please log in instead.';
  }
  if (
    lower.includes('unable to validate email') ||
    lower.includes('email_address_invalid') ||
    lower.includes('invalid email')
  ) {
    return 'Please enter a valid email address (for example: you@college.edu).';
  }
  if (
    lower.includes('password should be at least') ||
    lower.includes('weak_password') ||
    lower.includes('weak password')
  ) {
    return 'Your password is too weak. Please use at least 8 characters with letters and numbers.';
  }
  if (lower.includes('signups not allowed') || lower.includes('signup_disabled')) {
    return 'New account signups are currently paused. Please contact your campus admin.';
  }
  if (
    lower.includes('database error saving new user') ||
    lower.includes('profiles_username_key') ||
    (lower.includes('username') && (lower.includes('unique') || lower.includes('duplicate')))
  ) {
    return 'This username is already taken. Please use a different username.';
  }
  if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('security purposes')) {
    return 'Too many attempts right now. Please wait a minute and try again.';
  }

  return getFriendlyErrorMessage(new Error(message), 'auth');
}
