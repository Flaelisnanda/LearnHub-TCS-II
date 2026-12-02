import test from 'node:test';
import assert from 'node:assert/strict';
import { getApiBaseUrl, getExternalApiUrl, resolveAppConfig } from '../src/config/env.js';
import { assertSecureUrl, isLoopbackHost, redactSensitiveText, secureFetchJson } from '../src/security/secureHttp.js';
import {
  buildSessionRecord,
  createSessionStore,
  decodeJwtPayload,
  isSessionExpired,
  isValidTokenFormat,
  maskToken,
  sanitizeUserRecord,
} from '../src/security/tokenManager.js';
import {
  createRemoteStorage,
  getApiAuthToken,
  setApiAuthToken,
  setOnUnauthorized,
} from '../src/features/learning/apiStorage.js';

const VALID_TOKEN = 'tok_abcdefghijklmnopqrstuvwxyz012345';

test('resolveAppConfig reads environment variables without hardcoding and validates timeout bounds', () => {
  const custom = resolveAppConfig({
    EXPO_PUBLIC_API_URL: 'https://api.learnhub.edu/v1/',
    EXPO_PUBLIC_EXTERNAL_API_URL: 'https://ext.learnhub.edu/',
    EXPO_PUBLIC_HTTP_TIMEOUT_MS: '5000',
  });
  assert.equal(custom.apiBaseUrl, 'https://api.learnhub.edu/v1');
  assert.equal(custom.externalApiUrl, 'https://ext.learnhub.edu');
  assert.equal(custom.httpTimeoutMs, 5000);

  const fallback = resolveAppConfig({ EXPO_PUBLIC_HTTP_TIMEOUT_MS: '-10' });
  assert.equal(fallback.httpTimeoutMs, 8000);
  assert.match(getApiBaseUrl({}), /^http/);
  assert.match(getExternalApiUrl({}), /^https:/);
});

test('assertSecureUrl requires HTTPS for external hosts and blocks embedded credentials', () => {
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('example.com'), false);

  assert.equal(assertSecureUrl('https://api.learnhub.com/posts'), 'https://api.learnhub.com/posts');
  assert.equal(
    assertSecureUrl('http://localhost:3001/api', { allowLocalHttp: true }),
    'http://localhost:3001/api',
  );

  assert.throws(() => assertSecureUrl('http://localhost:3001/api', { allowLocalHttp: false }), /HTTPS/);
  assert.throws(() => assertSecureUrl('http://api.external.com/data', { allowLocalHttp: true }), /HTTPS/);
  assert.throws(() => assertSecureUrl('https://user:secret@api.external.com/data'), /Credenciais/);
  assert.throws(() => assertSecureUrl('not a url'), /inválido/);
});

test('redactSensitiveText masks bearer tokens and inline secrets in error logs', () => {
  const leaked = 'Falha ao enviar Authorization: Bearer abcdef1234567890 com password=minhasenha';
  const safe = redactSensitiveText(leaked);
  assert.equal(safe.includes('abcdef1234567890'), false);
  assert.equal(safe.includes('minhasenha'), false);
  assert.match(safe, /\[REDACTED\]/);
});

test('secureFetchJson attaches Authorization header, redacts HTTP errors and handles AbortError', async () => {
  let receivedHeaders = null;
  const data = await secureFetchJson('https://example.com/items', {
    method: 'POST',
    token: VALID_TOKEN,
    body: { hello: 'world' },
    fetchImpl: async (_url, init) => {
      receivedHeaders = init.headers;
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
  });
  assert.deepEqual(data, { ok: true });
  assert.equal(receivedHeaders.Authorization, `Bearer ${VALID_TOKEN}`);
  assert.equal(receivedHeaders['Content-Type'], 'application/json');

  await assert.rejects(
    () =>
      secureFetchJson('https://example.com/fail', {
        fetchImpl: async () => ({
          ok: false,
          status: 500,
          json: async () => ({ error: 'token=segredo123 falhou' }),
        }),
      }),
    err => err.status === 500 && !err.message.includes('segredo123'),
  );

  await assert.rejects(
    () =>
      secureFetchJson('https://example.com/slow', {
        fetchImpl: async () => {
          const abortErr = new Error('aborted');
          abortErr.name = 'AbortError';
          throw abortErr;
        },
      }),
    /Tempo limite/,
  );
});

test('tokenManager validates tokens, masks previews, strips sensitive fields and expires sessions', () => {
  assert.equal(isValidTokenFormat(VALID_TOKEN), true);
  assert.equal(isValidTokenFormat('curto'), false);
  assert.equal(maskToken(VALID_TOKEN), 'tok_...2345');
  assert.equal(maskToken(null), '[sem-token]');

  const clean = sanitizeUserRecord({
    id: 'u1',
    name: '  Maria  ',
    email: 'MARIA@TEST.COM',
    passwordHash: 'should-not-survive',
  });
  assert.deepEqual(clean, { id: 'u1', name: 'Maria', email: 'maria@test.com', role: 'student' });
  assert.equal('passwordHash' in clean, false);

  const cleanInstructor = sanitizeUserRecord({
    id: 'u2',
    name: 'Prof. Carlos',
    email: 'carlos@learnhub.com',
    role: 'instructor',
  });
  assert.equal(cleanInstructor.role, 'instructor');

  assert.throws(() => buildSessionRecord({ token: 'bad', user: clean }), /Formato de token/);
  assert.throws(() => buildSessionRecord({ token: null, user: null }), /usuário inválidos/);

  const now = Date.parse('2026-11-30T12:00:00.000Z');
  const session = buildSessionRecord({ token: VALID_TOKEN, user: clean, now });
  assert.equal(isSessionExpired(session, now + 1000), false);
  assert.equal(isSessionExpired(session, now + 48 * 60 * 60 * 1000), true);

  // 3-part JWT format and automatic exp claim extraction
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const expSec = Math.floor((now + 3600_000) / 1000);
  const payloadB64 = Buffer.from(JSON.stringify({ sub: 'u1', exp: expSec })).toString('base64url');
  const jwtSample = `${headerB64}.${payloadB64}.assinaturaSimuladaValida12345`;
  assert.equal(isValidTokenFormat(jwtSample), true);
  assert.equal(decodeJwtPayload(jwtSample).sub, 'u1');
  const jwtSession = buildSessionRecord({ token: jwtSample, user: clean, now });
  assert.equal(Date.parse(jwtSession.expiresAt), expSec * 1000);
});

test('createSessionStore prefers SecureStore when available and revokes expired or malformed sessions', async () => {
  const keychain = new Map();
  const secureStore = {
    isAvailableAsync: async () => true,
    getItemAsync: async key => keychain.get(key) ?? null,
    setItemAsync: async (key, val) => {
      keychain.set(key, val);
    },
    deleteItemAsync: async key => {
      keychain.delete(key);
    },
  };

  const store = createSessionStore({ secureStore });
  const now = Date.now();
  await store.save({
    token: VALID_TOKEN,
    user: { id: 'u9', name: 'Lucas', email: 'lucas@learnhub.com' },
    now,
  });

  const restored = await store.load(now + 500);
  assert.equal(restored.token, VALID_TOKEN);
  assert.equal(restored.user.name, 'Lucas');

  // Expired session is automatically purged from SecureStore
  const expired = await store.load(now + 72 * 60 * 60 * 1000);
  assert.equal(expired, null);
  assert.equal(keychain.size, 0);

  // Fallback storage path when SecureStore is unavailable (e.g. Web)
  const memory = new Map();
  const webStore = createSessionStore({
    secureStore: { isAvailableAsync: async () => false },
    fallbackStorage: {
      getItem: async k => memory.get(k) ?? null,
      setItem: async (k, v) => memory.set(k, v),
      removeItem: async k => memory.delete(k),
    },
  });
  await webStore.save({ token: null, user: { id: 'guest', name: 'Visitante', email: '' }, mode: 'guest' });
  const guest = await webStore.load();
  assert.equal(guest.user.id, 'guest');
  await webStore.save(null);
  assert.equal(await webStore.load(), null);
});

test('apiStorage sends validated Bearer token and triggers automatic revocation on 401', async () => {
  setApiAuthToken('invalid-short');
  assert.equal(getApiAuthToken(), null);

  setApiAuthToken(VALID_TOKEN);
  assert.equal(getApiAuthToken(), VALID_TOKEN);

  let revoked = false;
  setOnUnauthorized(() => {
    revoked = true;
  });

  const remote = createRemoteStorage({
    baseUrl: 'https://api.learnhub.edu/api',
    fetchImpl: async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Sessão expirada' }),
    }),
  });

  await assert.rejects(() => remote.getItem('k'), /Sessão expirada/);
  assert.equal(revoked, true);

  const workingRemote = createRemoteStorage({
    baseUrl: 'https://api.learnhub.edu/api',
    fetchImpl: async (_url, init) => ({
      ok: true,
      status: 200,
      json: async () => ({
        version: 1,
        enrolled: init.method === 'PUT' ? [1] : [],
        completed: {},
        planId: null,
      }),
    }),
  });

  const raw = await workingRemote.getItem('k');
  assert.deepEqual(JSON.parse(raw).enrolled, []);
  const saved = await workingRemote.setItem('k', raw);
  assert.deepEqual(saved.enrolled, [1]);

  setApiAuthToken(null);
  setOnUnauthorized(null);
});
