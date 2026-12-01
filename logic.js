// Pure logic for the password-reset web page (no DOM, no network) so it can be unit-tested.

export const MIN_PASSWORD_LENGTH = 8;

export const MESSAGES = {
  noLink: 'Deze pagina werkt alleen via de link in de herstel-e-mail. Vraag in de app een nieuwe link aan.',
  linkExpired: 'Deze herstellink is verlopen of al gebruikt. Vraag in de app een nieuwe link aan via ‘Wachtwoord vergeten?’.',
  passwordEmpty: 'Vul een nieuw wachtwoord in.',
  passwordShort: `Je wachtwoord moet minimaal ${MIN_PASSWORD_LENGTH} tekens hebben.`,
  confirmEmpty: 'Vul je wachtwoord nog een keer in.',
  confirmMismatch: 'De wachtwoorden komen niet overeen.',
  samePassword: 'Kies een ander wachtwoord dan je huidige wachtwoord.',
  weakPassword: 'Dit wachtwoord is te zwak. Kies een langer of minder voorspelbaar wachtwoord.',
  rateLimit: 'Te veel pogingen achter elkaar. Wacht even en probeer het opnieuw.',
  offline: 'Geen internetverbinding. Controleer je verbinding en probeer het opnieuw.',
  generic: 'Er ging iets mis. Probeer het opnieuw.',
};

function safeDecode(value) {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

/** Reads Supabase's redirect parameters from the URL fragment (and query, as a fallback). */
export function parseAuthParams(hash, search) {
  const params = {};
  for (const part of [search || '', hash || '']) {
    const clean = part.replace(/^[?#]/, '');
    for (const pair of clean.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq));
      if (key) params[key] = eq === -1 ? '' : safeDecode(pair.slice(eq + 1));
    }
  }
  const expiresAt = Number(params.expires_at);
  return {
    accessToken: params.access_token || undefined,
    refreshToken: params.refresh_token || undefined,
    type: params.type || undefined,
    expiresAt: Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt : undefined,
    errorCode: params.error_code || params.error || undefined,
  };
}

/** Decides what the page shows for the given link parameters. */
export function linkState(params, nowSeconds) {
  if (params.errorCode) return { kind: 'error', message: MESSAGES.linkExpired };
  if (!params.accessToken) return { kind: 'error', message: MESSAGES.noLink };
  if (params.expiresAt !== undefined && params.expiresAt <= nowSeconds) {
    return { kind: 'error', message: MESSAGES.linkExpired };
  }
  return { kind: 'form' };
}

/** Field errors for the new-password form; empty object when valid. */
export function validatePasswords(password, confirmation) {
  const errors = {};
  if (!password) errors.password = MESSAGES.passwordEmpty;
  else if (password.length < MIN_PASSWORD_LENGTH) errors.password = MESSAGES.passwordShort;
  if (!confirmation) errors.confirmation = MESSAGES.confirmEmpty;
  else if (password !== confirmation) errors.confirmation = MESSAGES.confirmMismatch;
  return errors;
}

/** E-mail address from the access token (JWT payload), only for display. */
export function emailFromAccessToken(token) {
  try {
    const payload = token.split('.')[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = decodeURIComponent(
      Array.from(atob(padded), (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''),
    );
    const email = JSON.parse(json).email;
    return typeof email === 'string' ? email : undefined;
  } catch {
    return undefined;
  }
}

/** Turns a Supabase Auth error response (status + JSON body) into a Dutch message. */
export function errorMessage(status, body) {
  const code = (body && (body.error_code || body.code)) || undefined;
  if (code === 'same_password') return MESSAGES.samePassword;
  if (code === 'weak_password') return MESSAGES.weakPassword;
  if (status === 401 || status === 403 || code === 'bad_jwt' || code === 'session_not_found' || code === 'session_expired') {
    return MESSAGES.linkExpired;
  }
  if (status === 429) return MESSAGES.rateLimit;
  return MESSAGES.generic;
}
