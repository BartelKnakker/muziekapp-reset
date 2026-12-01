import { APP_RESET_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config.js';
import {
  emailFromAccessToken,
  errorMessage,
  linkState,
  MESSAGES,
  parseAuthParams,
  validatePasswords,
} from './logic.js';

const $ = (id) => document.getElementById(id);

// Read the tokens from the link, then remove them from the address bar and browser history.
const originalHash = window.location.hash;
const params = parseAuthParams(window.location.hash, window.location.search);
if (window.location.hash || window.location.search) {
  window.history.replaceState(null, '', window.location.pathname);
}

const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

function show(view) {
  for (const id of ['view-loading', 'view-error', 'view-form', 'view-done']) $(id).hidden = id !== view;
}

function showError(message) {
  $('error-text').textContent = message;
  show('view-error');
}

function authHeaders() {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${params.accessToken}`,
    'Content-Type': 'application/json',
  };
}

/** Ends the temporary recovery session after use (best effort). */
function revokeRecoverySession() {
  fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, { method: 'POST', headers: authHeaders() }).catch(() => {});
}

function setFieldError(field, message) {
  const wrapper = $(field).closest('.field');
  wrapper.classList.toggle('invalid', Boolean(message));
  $(field).setAttribute('aria-invalid', message ? 'true' : 'false');
  if (field === 'password') {
    const hint = $('password-hint');
    hint.textContent = message || 'Minimaal 8 tekens.';
    hint.classList.toggle('error', Boolean(message));
  } else {
    const el = $('confirmation-error');
    el.textContent = message || '';
    el.hidden = !message;
  }
}

function setFormError(message) {
  $('form-error').textContent = message || '';
  $('form-error').hidden = !message;
}

async function submit(event) {
  event.preventDefault();
  const password = $('password').value;
  const confirmation = $('confirmation').value;
  const errors = validatePasswords(password, confirmation);
  setFieldError('password', errors.password);
  setFieldError('confirmation', errors.confirmation);
  setFormError(undefined);
  if (errors.password || errors.confirmation) {
    $(errors.password ? 'password' : 'confirmation').focus();
    return;
  }
  if (!navigator.onLine) {
    setFormError(MESSAGES.offline);
    return;
  }

  const button = $('submit');
  button.disabled = true;
  button.textContent = 'Bezig met opslaan…';
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ password }),
    });
    if (response.ok) {
      revokeRecoverySession();
      show('view-done');
      return;
    }
    const body = await response.json().catch(() => null);
    const message = errorMessage(response.status, body);
    if (message === MESSAGES.linkExpired) showError(message);
    else setFormError(message);
  } catch {
    setFormError(MESSAGES.offline);
  } finally {
    button.disabled = false;
    button.textContent = 'Wachtwoord opslaan';
  }
}

function init() {
  const state = linkState(params, Date.now() / 1000);
  if (state.kind === 'error') {
    showError(state.message);
    return;
  }

  const email = emailFromAccessToken(params.accessToken);
  $('account-email').textContent = email ? `Voor ${email}` : '';
  if (email) $('username').value = email;

  for (const toggle of document.querySelectorAll('.toggle')) {
    toggle.addEventListener('click', () => {
      const input = $(toggle.dataset.target);
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      toggle.textContent = visible ? 'Toon' : 'Verberg';
      toggle.setAttribute('aria-label', visible ? 'Wachtwoord tonen' : 'Wachtwoord verbergen');
    });
  }

  $('reset-form').addEventListener('submit', submit);

  // On a phone with the app installed, the same link can also be handled by the app itself.
  if (isPhone) {
    const appLink = $('open-app');
    appLink.href = APP_RESET_URL + originalHash;
    appLink.hidden = false;
    const doneLink = $('open-app-done');
    doneLink.href = 'muziekapp://';
    doneLink.hidden = false;
  }

  show('view-form');
  $('password').focus();
}

init();
