import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { courses, getModuleLessons, plans, tracks } from '../src/features/catalog/catalogData.js';
import { createServerApp, hashPassword, signJwtHs256, verifyJwtHs256, verifyPassword } from '../server.mjs';

test('catalogData exposes tracks, courses, plans and generates Video + PDF materials per module', () => {
  assert.equal(tracks.length >= 3, true);
  assert.equal(courses.length >= 8, true);
  assert.equal(plans.length, 3);

  const lessons = getModuleLessons(courses[0], 0);
  assert.equal(lessons.length, 2);
  assert.equal(lessons[0].type, 'video');
  assert.equal(lessons[0].preview, true);
  assert.equal(lessons[1].type, 'pdf');
  assert.match(lessons[1].fileName, /\.pdf$/);
});

test('hashPassword and verifyPassword use salted scrypt and reject wrong or malformed hashes', () => {
  const hash1 = hashPassword('SenhaForte123');
  const hash2 = hashPassword('SenhaForte123');
  assert.notEqual(hash1, hash2, 'random salt ensures distinct hashes');
  assert.equal(verifyPassword('SenhaForte123', hash1), true);
  assert.equal(verifyPassword('Errada123', hash1), false);
  assert.equal(verifyPassword('SenhaForte123', 'malformed'), false);
});

test('signJwtHs256 and verifyJwtHs256 enforce HMAC-SHA256 integrity and exp validation', () => {
  const secret = 'segredo-de-teste-com-mais-de-16-chars';
  const token = signJwtHs256({ sub: 'u1', jti: 'j1', exp: 2000 }, secret);
  assert.equal(token.split('.').length, 3, 'JWT must follow Header.Payload.Signature format');

  const verified = verifyJwtHs256(token, secret, 1_500_000);
  assert.equal(verified.sub, 'u1');

  // Expired token rejected
  assert.equal(verifyJwtHs256(token, secret, 2_500_000), null);

  // Tampered payload rejected
  const [h, , s] = token.split('.');
  const fakePayload = Buffer.from(JSON.stringify({ sub: 'admin', exp: 9999999999 })).toString('base64url');
  assert.equal(verifyJwtHs256(`${h}.${fakePayload}.${s}`, secret, 1_500_000), null);
  assert.equal(verifyJwtHs256(token, 'outro-segredo-diferente-1234', 1_500_000), null);
});

test('server API enforces security headers, auth lifecycle, scoped persistence and rate limiting', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'learnhub-srv-'));
  const app = createServerApp({ dataDir: dir, sessionTtlMs: 60_000 });
  const server = await new Promise(resolve => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  try {
    // Health & security headers
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(healthRes.headers.get('x-powered-by'), null);

    // Register
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Teste Seguranca', email: 'sec@learnhub.com', password: 'password123' }),
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.headers.get('cache-control'), 'no-store');
    const regBody = await regRes.json();
    assert.equal('passwordHash' in regBody.user, false);
    assert.equal(typeof regBody.token, 'string');
    assert.equal(regBody.token.split('.').length, 3, 'register returns a signed 3-part JWT');

    // Duplicate registration returns 409
    const dupRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Teste', email: 'sec@learnhub.com', password: 'password123' }),
    });
    assert.equal(dupRes.status, 409);

    // Authenticated enroll, complete, plan & delete
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${regBody.token}`,
    };

    const meRes = await fetch(`${baseUrl}/auth/me`, { headers: authHeaders });
    assert.equal(meRes.status, 200);

    const enrollRes = await fetch(`${baseUrl}/learning/enroll`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ courseId: 1 }),
    });
    assert.equal(enrollRes.status, 200);

    const compRes = await fetch(`${baseUrl}/learning/complete`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ courseId: 1, moduleIndex: 0 }),
    });
    assert.equal(compRes.status, 200);

    const planRes = await fetch(`${baseUrl}/learning/plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ planId: 2 }),
    });
    assert.equal(planRes.status, 200);
    const snapshot = await planRes.json();
    assert.deepEqual(snapshot.completed, { 1: [0] });
    assert.equal(snapshot.planId, 2);

    const delRes = await fetch(`${baseUrl}/learning/1`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.equal(delRes.status, 200);
    assert.deepEqual((await delRes.json()).enrolled, []);

    // Logout invalidates the token immediately
    await fetch(`${baseUrl}/auth/logout`, { method: 'POST', headers: authHeaders });
    const afterLogout = await fetch(`${baseUrl}/auth/me`, { headers: authHeaders });
    assert.equal(afterLogout.status, 401);

    // Brute-force login protection returns 429 after repeated failures
    let lastStatus = 0;
    for (let i = 0; i < 9; i += 1) {
      const attempt = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'sec@learnhub.com', password: 'wrongpassword' }),
      });
      lastStatus = attempt.status;
    }
    assert.equal(lastStatus, 429);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
