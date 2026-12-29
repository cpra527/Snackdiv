export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  checks: {
    length: boolean;
    mixedCase: boolean;
    number: boolean;
    symbol: boolean;
  };
  feedback: string;
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidUsernameFormat(username: string): boolean {
  const clean = username.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9._-]{2,28}[a-z0-9]$/.test(clean) || /^[a-z0-9]{3,30}$/.test(clean);
}

export function evaluateClientPasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    mixedCase: /[A-Z]/.test(password) && /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  let score = 0;
  if (checks.length) score += 1;
  if (password.length >= 12) score += 1;
  const variety = [
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    checks.number,
    checks.symbol,
  ].filter(Boolean).length;
  if (variety >= 3) score += 1;
  if (variety === 4 && password.length >= 10) score += 1;

  const lower = password.toLowerCase();
  let feedback = 'Great password strength.';
  if (/^(password|123456|qwerty|admin|letmein)|password123/.test(lower) || (lower.includes('pendiv') && password.length < 12)) {
    score = Math.min(score, 1);
    feedback = 'Avoid common words or sequences.';
  } else if (!checks.length) {
    feedback = 'Use at least 8 characters.';
  } else if (variety < 3) {
    feedback = 'Mix uppercase, lowercase, numbers, and symbols.';
  } else if (password.length < 12) {
    feedback = '12+ characters makes it even stronger.';
  }

  const clamped = Math.max(0, Math.min(4, score)) as 0 | 1 | 2 | 3 | 4;
  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordStrength['label']> = {
    0: 'Very weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very strong',
  };

  return {
    score: clamped,
    label: labels[clamped],
    checks,
    feedback,
  };
}

export function parseAuthHash(hash: string): {
  route: string | null;
  params: URLSearchParams;
} {
  if (!hash.startsWith('#auth/')) {
    return { route: null, params: new URLSearchParams() };
  }
  const withoutPrefix = hash.slice('#auth/'.length);
  const qIndex = withoutPrefix.indexOf('?');
  const route = (qIndex === -1 ? withoutPrefix : withoutPrefix.slice(0, qIndex)).toLowerCase();
  const params = new URLSearchParams(qIndex === -1 ? '' : withoutPrefix.slice(qIndex + 1));
  return { route, params };
}
