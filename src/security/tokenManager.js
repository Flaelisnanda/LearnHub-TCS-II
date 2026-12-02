// Token and session lifecycle helpers: validates token format, checks session
// expiration (TTL), masks tokens for safe display/logging, and abstracts secure
// device storage (SecureStore on native platforms, scoped storage fallback on web).

export const SESSION_STORAGE_KEY = 'learnhub.session.v2';
export const DEFAULT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const OPAQUE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{24,256}$/;
const JWT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{2,}\.[A-Za-z0-9_-]{2,}\.[A-Za-z0-9_-]{8,}$/;
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64UrlUtf8(input) {
  const normalized = String(input || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);

  if (typeof globalThis.Buffer === 'function') {
    return globalThis.Buffer.from(padded, 'base64').toString('utf8');
  }

  let bits = 0;
  let bitCount = 0;
  const bytes = [];
  for (let i = 0; i < padded.length; i += 1) {
    const ch = padded[i];
    if (ch === '=') break;
    const idx = BASE64_CHARS.indexOf(ch);
    if (idx === -1) throw new Error('Invalid base64url character');
    bits = (bits << 6) | idx;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes.push((bits >> bitCount) & 0xff);
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export function decodeJwtPayload(token) {
  if (typeof token !== 'string' || !JWT_TOKEN_PATTERN.test(token)) return null;
  try {
    const [, payloadB64] = token.split('.');
    const parsed = JSON.parse(decodeBase64UrlUtf8(payloadB64));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function isValidTokenFormat(token) {
  if (typeof token !== 'string' || token.length < 24 || token.length > 1024) return false;
  return JWT_TOKEN_PATTERN.test(token) || OPAQUE_TOKEN_PATTERN.test(token);
}

export function maskToken(token) {
  if (typeof token !== 'string' || token.length < 8) return '[sem-token]';
  return `${token.slice(0, 4)}...${token.slice(-4)}`;
}

export const USER_ROLES = {
  STUDENT: 'student',
  INSTRUCTOR: 'instructor',
};

export function normalizeUserRole(role) {
  return role === USER_ROLES.INSTRUCTOR ? USER_ROLES.INSTRUCTOR : USER_ROLES.STUDENT;
}

export function sanitizeUserRecord(user) {
  if (!user || typeof user !== 'object') return null;
  const id = String(user.id ?? '').trim();
  const name = String(user.name ?? '').trim().slice(0, 60);
  const email = String(user.email ?? '').trim().toLowerCase().slice(0, 120);
  const role = normalizeUserRole(user.role);
  if (!id) return null;
  // Explicitly strip password/passwordHash/token if accidentally present
  return { id, name: name || 'Aluno LearnHub', email, role };
}

export function buildSessionRecord({ token = null, user, mode = 'backend', expiresAt = null, now = Date.now() }) {
  const cleanUser = sanitizeUserRecord(user);
  if (!cleanUser) {
    throw new Error('Dados de usuário inválidos para iniciar sessão.');
  }

  if (token !== null && !isValidTokenFormat(token)) {
    throw new Error('Formato de token de autenticação inválido.');
  }

  const jwtClaims = token ? decodeJwtPayload(token) : null;
  const jwtExpiryMs =
    jwtClaims && typeof jwtClaims.exp === 'number' ? jwtClaims.exp * 1000 : NaN;
  const parsedExpiry = expiresAt
    ? Date.parse(expiresAt)
    : !Number.isNaN(jwtExpiryMs)
      ? jwtExpiryMs
      : now + DEFAULT_SESSION_TTL_MS;
  const safeExpiry = Number.isNaN(parsedExpiry) ? now + DEFAULT_SESSION_TTL_MS : parsedExpiry;

  return {
    token,
    user: cleanUser,
    mode,
    expiresAt: new Date(safeExpiry).toISOString(),
  };
}

export function isSessionExpired(session, now = Date.now()) {
  if (!session || typeof session !== 'object' || !session.user) return true;
  if (!session.expiresAt) return false;
  const expiry = Date.parse(session.expiresAt);
  if (Number.isNaN(expiry)) return true;
  return now >= expiry;
}

export function createSessionStore({ secureStore = null, fallbackStorage = null } = {}) {
  const canUseSecure = async () => {
    if (!secureStore || typeof secureStore.isAvailableAsync !== 'function') return false;
    try {
      return Boolean(await secureStore.isAvailableAsync());
    } catch {
      return false;
    }
  };

  return {
    async load(now = Date.now()) {
      try {
        const useSecure = await canUseSecure();
        const raw = useSecure
          ? await secureStore.getItemAsync(SESSION_STORAGE_KEY)
          : await fallbackStorage?.getItem(SESSION_STORAGE_KEY);

        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const cleanUser = sanitizeUserRecord(parsed?.user);
        if (!cleanUser) return null;
        if (parsed.token !== null && !isValidTokenFormat(parsed.token)) {
          await this.clear();
          return null;
        }
        if (isSessionExpired(parsed, now)) {
          await this.clear();
          return null;
        }
        return {
          token: parsed.token ?? null,
          user: cleanUser,
          mode: parsed.mode || 'backend',
          expiresAt: parsed.expiresAt || null,
        };
      } catch {
        return null;
      }
    },

    async save(session) {
      if (!session) {
        await this.clear();
        return null;
      }
      const normalized = buildSessionRecord(session);
      const serialized = JSON.stringify(normalized);
      const useSecure = await canUseSecure();
      if (useSecure) {
        await secureStore.setItemAsync(SESSION_STORAGE_KEY, serialized);
      } else if (fallbackStorage) {
        await fallbackStorage.setItem(SESSION_STORAGE_KEY, serialized);
      }
      return normalized;
    },

    async clear() {
      try {
        const useSecure = await canUseSecure();
        if (useSecure) {
          await secureStore.deleteItemAsync(SESSION_STORAGE_KEY);
        }
      } catch {
        // Ignore cleanup errors on unavailable keychain
      }
      try {
        await fallbackStorage?.removeItem?.(SESSION_STORAGE_KEY);
      } catch {
        // Ignore fallback cleanup errors
      }
    },
  };
}
