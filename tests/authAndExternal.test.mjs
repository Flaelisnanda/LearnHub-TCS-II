import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loginWithBackend,
  logoutFromBackend,
  registerWithBackend,
  validateEmail,
  validatePasswordStrength,
} from '../src/features/auth/authClient.js';
import {
  createExternalFeedback,
  fetchExternalPosts,
  updateExternalFeedback,
} from '../src/features/community/communityApi.js';

const VALID_TOKEN = 'tok_abcdefghijklmnopqrstuvwxyz012345';

test('validateEmail and validatePasswordStrength enforce input rules', () => {
  assert.equal(validateEmail('aluno@learnhub.com'), true);
  assert.equal(validateEmail('sem-arroba.com'), false);
  assert.equal(validateEmail('a@b'), false);
  assert.equal(validatePasswordStrength('123').valid, false);
  assert.equal(validatePasswordStrength('123456').valid, true);
});

test('loginWithBackend rejects invalid email or short password before calling network', async () => {
  let called = false;
  const mockFetch = async () => {
    called = true;
    throw new Error('should not be called');
  };

  await assert.rejects(() => loginWithBackend({ email: 'invalido', password: '123456' }, mockFetch), /e-mail válido/i);
  await assert.rejects(() => loginWithBackend({ email: 'a@b.com', password: '123' }, mockFetch), /6 caracteres/i);
  assert.equal(called, false);
});

test('loginWithBackend falls back to offline local session when backend is unreachable', async () => {
  const networkDown = async () => {
    throw new TypeError('Failed to fetch');
  };

  const session = await loginWithBackend({ email: 'Ana@LearnHub.com', password: 'secret12' }, networkDown);
  assert.equal(session.mode, 'offline');
  assert.equal(session.token, null);
  assert.equal(session.user.email, 'ana@learnhub.com');
  assert.equal(session.user.id, 'local:ana@learnhub.com');
});

test('loginWithBackend surfaces explicit 401 errors from backend and accepts valid sessions', async () => {
  const mock401 = async () => ({
    ok: false,
    status: 401,
    json: async () => ({ error: 'E-mail ou senha inválidos.' }),
  });

  await assert.rejects(
    () => loginWithBackend({ email: 'ana@learnhub.com', password: 'wrongpass' }, mock401),
    /E-mail ou senha inválidos/,
  );

  const mock200 = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      token: VALID_TOKEN,
      user: { id: 'u1', name: 'Ana', email: 'ana@learnhub.com' },
    }),
  });
  const okSession = await loginWithBackend({ email: 'ana@learnhub.com', password: 'secret12' }, mock200);
  assert.equal(okSession.token, VALID_TOKEN);
  assert.equal(okSession.mode, 'backend');
});

test('registerWithBackend validates fields, handles offline fallback and accepts 201', async () => {
  await assert.rejects(
    () => registerWithBackend({ name: 'A', email: 'ana@learnhub.com', password: 'secret12' }),
    /mínimo 2 caracteres/i,
  );
  await assert.rejects(
    () => registerWithBackend({ name: 'Ana', email: 'bad', password: 'secret12' }),
    /e-mail válido/i,
  );
  await assert.rejects(
    () => registerWithBackend({ name: 'Ana', email: 'ana@learnhub.com', password: '12' }),
    /6 caracteres/i,
  );

  const mock201 = async () => ({
    ok: true,
    status: 201,
    json: async () => ({
      token: VALID_TOKEN,
      user: { id: 'u1', name: 'Ana Silva', email: 'ana@learnhub.com' },
    }),
  });

  const session = await registerWithBackend(
    { name: 'Ana Silva', email: 'ana@learnhub.com', password: 'secret12' },
    mock201,
  );
  assert.equal(session.mode, 'backend');
  assert.equal(session.token, VALID_TOKEN);
  assert.equal(session.user.name, 'Ana Silva');

  const offlineSession = await registerWithBackend(
    { name: 'Ana Offline', email: 'ana@learnhub.com', password: 'secret12' },
    async () => {
      throw new TypeError('Failed to fetch');
    },
  );
  assert.equal(offlineSession.mode, 'offline');
});

test('logoutFromBackend handles null token and swallows network errors gracefully', async () => {
  await logoutFromBackend(null);
  await logoutFromBackend(VALID_TOKEN, async () => {
    throw new Error('network down');
  });
});

test('external community API enforces HTTPS and supports GET, POST and PUT', async () => {
  await assert.rejects(
    () =>
      fetchExternalPosts({
        envSource: { EXPO_PUBLIC_EXTERNAL_API_URL: 'http://insecure.example.com' },
      }),
    /HTTPS/,
  );

  const posts = await fetchExternalPosts({
    fetchImpl: async () => ({
      ok: true,
      json: async () => [
        { id: 1, title: 'A', body: 'B' },
        { id: 2, title: 'C', body: 'D' },
      ],
    }),
  });
  assert.equal(posts.length, 2);

  const created = await createExternalFeedback({
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ id: 101, title: 'Feedback LearnHub', body: 'ok', userId: 1 }),
    }),
  });
  assert.equal(created.id, 101);

  let requestedUrl = '';
  const updated = await updateExternalFeedback(101, 'Feedback LearnHub', {
    fetchImpl: async url => {
      requestedUrl = url;
      return {
        ok: true,
        json: async () => ({ id: 1, title: 'Feedback LearnHub — atualizado', body: 'ok', userId: 1 }),
      };
    },
  });
  assert.equal(requestedUrl, 'https://jsonplaceholder.typicode.com/posts/1');
  assert.equal(updated.id, 101);
});
