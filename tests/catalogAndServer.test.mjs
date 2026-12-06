import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { courses, getModuleLessons, plans, tracks } from '../src/features/catalog/catalogData.js';
import { buildCertificateRecord, isCourseEligibleForCertificate } from '../src/features/certificates/certificateCore.js';
import { createLearnHubDatabase } from '../src/server/database.js';
import { createMediaStorage } from '../src/server/mediaStorage.js';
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
    const healthBody = await healthRes.json();
    assert.equal(healthBody.database, 'sqlite');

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
    app.closeDatabase?.();
    await rm(dir, { recursive: true, force: true });
  }
});

test('Instructor RBAC, LocalStack S3 media upload/handout PDF and 100% course Certificate generation work end-to-end', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'learnhub-s3-'));

  // Simulated LocalStack S3 object store verifying AWS4-HMAC-SHA256 SigV4 headers
  const fakeS3Bucket = new Map();
  let sigV4Verified = false;
  const mockS3Fetch = async (url, init = {}) => {
    if (url.endsWith('/_localstack/health')) {
      return { ok: true, status: 200, json: async () => ({ services: { s3: 'running' } }) };
    }
    if (init.headers?.Authorization?.startsWith('AWS4-HMAC-SHA256')) {
      sigV4Verified = true;
    }
    const parsed = new URL(url);
    const key = parsed.pathname.replace(/^\/learnhub-media\/?/, '');
    if (init.method === 'HEAD') return { ok: true, status: 200 };
    if (init.method === 'PUT' && !key) return { ok: true, status: 200 };
    if (init.method === 'PUT') {
      fakeS3Bucket.set(key, {
        buffer: Buffer.from(init.body),
        contentType: init.headers?.['Content-Type'] || 'application/octet-stream',
      });
      return { ok: true, status: 200 };
    }
    if (init.method === 'GET' && fakeS3Bucket.has(key)) {
      const entry = fakeS3Bucket.get(key);
      return {
        ok: true,
        status: 200,
        headers: { get: h => (h.toLowerCase() === 'content-type' ? entry.contentType : null) },
        arrayBuffer: async () => entry.buffer,
      };
    }
    return { ok: false, status: 404 };
  };

  const mediaStorage = createMediaStorage({
    dataDir: dir,
    s3Endpoint: 'http://localhost:4566',
    bucket: 'learnhub-media',
    fetchImpl: mockS3Fetch,
  });

  const app = createServerApp({ dataDir: dir, mediaStorage });
  const server = await new Promise(resolve => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  try {
    // 1. Storage status reports LocalStack S3 online
    const statusRes = await fetch(`${baseUrl}/storage/status`);
    const statusBody = await statusRes.json();
    assert.equal(statusBody.provider, 'localstack-s3');
    assert.equal(statusBody.s3Online, true);

    // 2. Student registration cannot create courses (RBAC 403)
    const studentRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aluna Maria',
        email: 'maria@learnhub.com',
        password: 'password123',
        role: 'student',
      }),
    });
    const studentAuth = await studentRes.json();
    assert.equal(studentAuth.user.role, 'student');

    const forbiddenCourse = await fetch(`${baseUrl}/courses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentAuth.token}`,
      },
      body: JSON.stringify({ title: 'Curso Proibido', modules: ['Mod 1'] }),
    });
    assert.equal(forbiddenCourse.status, 403);

    // 3. Instructor registration can publish a new course and upload PDF + Video to S3
    const profRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Prof. Jáderson',
        email: 'jaderson@learnhub.com',
        password: 'password123',
        role: 'instructor',
      }),
    });
    const profAuth = await profRes.json();
    assert.equal(profAuth.user.role, 'instructor');

    const createCourseRes = await fetch(`${baseUrl}/courses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profAuth.token}`,
      },
      body: JSON.stringify({
        title: 'Arquitetura Cloud com LocalStack S3',
        category: 'Backend',
        duration: '10h',
        price: 'R$ 149,90',
        modules: ['Introdução ao S3', 'Upload e Certificados'],
      }),
    });
    assert.equal(createCourseRes.status, 201);
    const { course: createdCourse } = await createCourseRes.json();
    assert.equal(createdCourse.author, 'Prof. Jáderson');
    assert.equal(createdCourse.modules.length, 2);

    const uploadPdfRes = await fetch(`${baseUrl}/media/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${profAuth.token}`,
      },
      body: JSON.stringify({
        courseId: createdCourse.id,
        moduleIndex: 0,
        kind: 'pdf',
        title: 'Apostila Oficial S3',
        summary: 'Conteúdo gravado no bucket learnhub-media via AWS SigV4.',
      }),
    });
    assert.equal(uploadPdfRes.status, 201);
    const uploadedPdf = await uploadPdfRes.json();
    assert.equal(uploadedPdf.provider, 'localstack-s3');
    assert.equal(sigV4Verified, true);
    assert.match(uploadedPdf.s3Uri, /^s3:\/\/learnhub-media\/courses\//);

    // Stream uploaded PDF back from S3 endpoint
    const fileRes = await fetch(`http://127.0.0.1:${server.address().port}${uploadedPdf.mediaUrl}`);
    assert.equal(fileRes.status, 200);
    assert.equal(fileRes.headers.get('content-type'), 'application/pdf');
    const pdfBytes = Buffer.from(await fileRes.arrayBuffer());
    assert.match(pdfBytes.subarray(0, 8).toString('latin1'), /^%PDF-1\.4/);

    // 4. Student tries to issue certificate before 100% completion -> 400
    assert.equal(isCourseEligibleForCertificate(createdCourse, [0]), false);
    const prematureCert = await fetch(`${baseUrl}/certificates/issue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentAuth.token}`,
      },
      body: JSON.stringify({ courseId: createdCourse.id, completedModules: [0] }),
    });
    assert.equal(prematureCert.status, 400);

    // 5. Student completes 100% of modules -> issues verifiable Certificate stored in S3
    assert.equal(isCourseEligibleForCertificate(createdCourse, [0, 1]), true);
    const certRes = await fetch(`${baseUrl}/certificates/issue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentAuth.token}`,
      },
      body: JSON.stringify({
        courseId: createdCourse.id,
        completedModules: [0, 1],
        studentName: 'Aluna Maria',
      }),
    });
    assert.equal(certRes.status, 201);
    const { certificate } = await certRes.json();
    assert.match(certificate.code, /^LH-2026-[A-F0-9]{6}$/);
    assert.equal(certificate.storageProvider, 'localstack-s3');
    assert.equal(certificate.studentName, 'Aluna Maria');

    const certPdfRes = await fetch(`http://127.0.0.1:${server.address().port}${certificate.pdfUrl}`);
    assert.equal(certPdfRes.status, 200);
    const certPdfText = Buffer.from(await certPdfRes.arrayBuffer()).toString('latin1');
    assert.match(certPdfText, /CERTIFICADO DE CONCLUSAO/);
    assert.match(certPdfText, /Aluna Maria/);

    const fallbackCert = buildCertificateRecord({
      userId: 'u1',
      studentName: 'Aluna Maria',
      course: createdCourse,
      completedModules: [0, 1],
    });
    assert.equal(fallbackCert.courseTitle, 'Arquitetura Cloud com LocalStack S3');
  } finally {
    await new Promise(resolve => server.close(resolve));
    app.closeDatabase?.();
    await rm(dir, { recursive: true, force: true });
  }
});

test('SQLite database persists users, enrollments, progress and certificates across restarts and migrates legacy db.json', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'learnhub-sqlite-'));
  try {
    // Seed a legacy db.json to verify automatic one-time migration into learnhub.sqlite
    await writeFile(
      join(dir, 'db.json'),
      JSON.stringify({
        users: [
          {
            id: 'legacy-u1',
            name: 'Aluno Migrado',
            email: 'migrado@learnhub.com',
            role: 'student',
            passwordHash: hashPassword('senha123'),
            createdAt: '2026-11-30T10:00:00.000Z',
          },
        ],
        sessions: {},
        learningByUser: {
          'legacy-u1': {
            version: 1,
            enrolled: [1],
            completed: { 1: [0, 1] },
            planId: 2,
            profile: { displayName: 'Aluno Migrado', avatarUri: null, avatarSource: null, avatarUpdatedAt: null },
          },
        },
        customCourses: [],
        courseMedia: {},
        certificates: {},
      }),
      'utf8',
    );

    const db1 = createLearnHubDatabase({ dataDir: dir });
    const migratedUser = db1.findUserByEmail('migrado@learnhub.com');
    assert.equal(migratedUser.id, 'legacy-u1');
    const migratedLearning = db1.getLearning('legacy-u1');
    assert.deepEqual(migratedLearning.enrolled, [1]);
    assert.deepEqual(migratedLearning.completed, { 1: [0, 1] });
    assert.equal(migratedLearning.planId, 2);

    // Save a certificate and close DB to simulate full server restart
    db1.saveCertificate('legacy-u1', {
      code: 'LH-2026-SQLITE',
      courseId: 1,
      studentName: 'Aluno Migrado',
      courseTitle: courses[0].title,
      category: courses[0].category,
      instructorName: courses[0].author,
      duration: courses[0].duration,
      modulesCount: courses[0].modules.length,
      issuedAt: '2026-12-03T20:00:00.000Z',
      pdfUrl: '/api/media/file?key=certificates/LH-2026-SQLITE.pdf',
      s3Uri: 's3://learnhub-media/certificates/LH-2026-SQLITE.pdf',
      storageProvider: 'local-fallback',
    });
    db1.close();

    // Reopen SQLite file from scratch and verify all tables persisted
    const db2 = createLearnHubDatabase({ dataDir: dir });
    assert.equal(db2.getStats().engine, 'sqlite');
    assert.equal(db2.findUserById('legacy-u1').name, 'Aluno Migrado');
    assert.equal(db2.getCertificate('legacy-u1', 1).code, 'LH-2026-SQLITE');
    db2.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
