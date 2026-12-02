// Pure authentication client: validates inputs, calls the backend over secure
// HTTP, enforces token validation/expiration, and degrades to offline local mode
// only when the network is genuinely unreachable.
import { getApiBaseUrl, resolveAppConfig } from '../../config/env.js';
import { secureFetchJson } from '../../security/secureHttp.js';
import { buildSessionRecord, normalizeUserRole } from '../../security/tokenManager.js';

export const MIN_PASSWORD_LENGTH = 6;

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? '').trim().toLowerCase());
}

export function validatePasswordStrength(password) {
  const raw = String(password ?? '');
  if (raw.length < MIN_PASSWORD_LENGTH) {
    return { valid: false, message: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` };
  }
  return { valid: true, message: '' };
}

function isNetworkUnavailableError(error) {
  if (!error || error.status) return false;
  return /network|failed to fetch|fetch|tempo limite|econnrefused/i.test(String(error.message || ''));
}

export async function loginWithBackend(
  { email, password },
  fetchImpl = fetch,
  envSource = process.env,
) {
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPassword = String(password ?? '');

  if (!validateEmail(cleanEmail)) {
    throw new Error('Informe um e-mail válido.');
  }
  const pwdCheck = validatePasswordStrength(cleanPassword);
  if (!pwdCheck.valid) {
    throw new Error(pwdCheck.message);
  }

  try {
    const payload = await secureFetchJson(`${getApiBaseUrl(envSource)}/auth/login`, {
      method: 'POST',
      body: { email: cleanEmail, password: cleanPassword },
      allowLocalHttp: true,
      timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
      fetchImpl,
    });

    return buildSessionRecord({
      token: payload.token,
      user: payload.user,
      mode: 'backend',
      expiresAt: payload.expiresAt || null,
    });
  } catch (error) {
    if (!isNetworkUnavailableError(error)) {
      throw error;
    }
    const fallbackName = cleanEmail.split('@')[0] || 'Aluno LearnHub';
    const inferredRole = /^(prof|instrutor|docente)/i.test(cleanEmail) ? 'instructor' : 'student';
    return buildSessionRecord({
      token: null,
      user: { id: `local:${cleanEmail}`, name: fallbackName, email: cleanEmail, role: inferredRole },
      mode: 'offline',
    });
  }
}

export async function registerWithBackend(
  { name, email, password, role = 'student' },
  fetchImpl = fetch,
  envSource = process.env,
) {
  const cleanName = String(name ?? '').trim();
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const cleanPassword = String(password ?? '');
  const cleanRole = normalizeUserRole(role);

  if (cleanName.length < 2) {
    throw new Error('Informe seu nome (mínimo 2 caracteres).');
  }
  if (!validateEmail(cleanEmail)) {
    throw new Error('Informe um e-mail válido.');
  }
  const pwdCheck = validatePasswordStrength(cleanPassword);
  if (!pwdCheck.valid) {
    throw new Error(pwdCheck.message);
  }

  try {
    const payload = await secureFetchJson(`${getApiBaseUrl(envSource)}/auth/register`, {
      method: 'POST',
      body: { name: cleanName, email: cleanEmail, password: cleanPassword, role: cleanRole },
      allowLocalHttp: true,
      timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
      fetchImpl,
    });

    return buildSessionRecord({
      token: payload.token,
      user: payload.user,
      mode: 'backend',
      expiresAt: payload.expiresAt || null,
    });
  } catch (error) {
    if (!isNetworkUnavailableError(error)) {
      throw error;
    }
    return buildSessionRecord({
      token: null,
      user: { id: `local:${cleanEmail}`, name: cleanName, email: cleanEmail, role: cleanRole },
      mode: 'offline',
    });
  }
}

export async function logoutFromBackend(token, fetchImpl = fetch, envSource = process.env) {
  if (!token) return;
  try {
    await secureFetchJson(`${getApiBaseUrl(envSource)}/auth/logout`, {
      method: 'POST',
      token,
      allowLocalHttp: true,
      timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
      fetchImpl,
    });
  } catch {
    // Local session is still wiped even if the server cannot be reached.
  }
}
