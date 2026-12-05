// Forgot-password (/forgot-password) and choose-a-new-password (/reset-password) pages.
import { t } from './i18n.js';

const byId = (id) => document.getElementById(id);
const status = byId('status');
let statusKey = '';

// Status messages are kept as locale keys so they follow a language switch.
function showStatus(key, text = '') {
  statusKey = key;
  status.textContent = key ? t(key) : text;
}
document.addEventListener('teachwiz:languagechange', () => {
  if (statusKey) status.textContent = t(statusKey);
  document.title = `${byId('page-title').textContent} — TeachWiz`;
});

async function post(path, body) {
  const response = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, error: result.error || '' };
}

function failure(result) {
  if (result.status === 429) return showStatus('reset_too_many');
  if (!result.error) return showStatus('login_no_connect');
  showStatus('', result.error);
}

function setBusy(form, busy) {
  form.setAttribute('aria-busy', String(busy));
  for (const control of form.elements) control.disabled = busy;
}

const requestForm = byId('request-form');
if (requestForm) {
  requestForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (requestForm.getAttribute('aria-busy') === 'true') return;
    setBusy(requestForm, true);
    showStatus('reset_request_sending');
    try {
      const result = await post('forgot-password', { email: byId('email').value });
      if (!result.ok) return failure(result);
      // The same answer is shown whether or not the account exists.
      requestForm.hidden = true;
      showStatus('reset_request_sent');
    } catch {
      showStatus('login_no_connect');
    } finally { setBusy(requestForm, false); }
  });
}

const resetForm = byId('reset-form');
if (resetForm) {
  // The token travels in the URL fragment, so it is never sent to the server in a page request.
  // Remove it from the address bar and history as soon as it has been read.
  const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
  if (location.hash) history.replaceState(null, '', location.pathname);
  const invalidLink = () => {
    resetForm.hidden = true;
    byId('request-link').hidden = false;
    showStatus('reset_invalid');
  };
  if (!/^[a-f0-9]{64}$/.test(token)) invalidLink();

  resetForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (resetForm.getAttribute('aria-busy') === 'true') return;
    const password = byId('password').value;
    const length = [...password].length;
    if (length < 8 || length > 128) return showStatus('password_length_error');
    if (password !== byId('confirm').value) return showStatus('reset_mismatch');
    setBusy(resetForm, true);
    showStatus('reset_saving');
    try {
      const result = await post('reset-password', { token, password });
      if (result.ok) {
        resetForm.hidden = true;
        byId('signin-link').hidden = false;
        showStatus('reset_done');
        byId('signin-link').focus();
      } else if (result.status === 400) {
        invalidLink();
      } else failure(result);
    } catch {
      showStatus('login_no_connect');
    } finally {
      byId('password').value = '';
      byId('confirm').value = '';
      setBusy(resetForm, false);
    }
  });
}
