import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { courses, plans } from './src/features/catalog/catalogData.js';
import { emptyLearning, validateLearning } from './src/features/learning/learningRepository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_DIR = path.join(__dirname, 'data');
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24h

// ---------------------------------------------------------------------------
// Password hashing (scrypt + random 16-byte salt + timing-safe comparison)
// ---------------------------------------------------------------------------
export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, originalHash] = String(stored || '').split(':');
  if (!salt || !originalHash) return false;
  const candidate = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(originalHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ---------------------------------------------------------------------------
// Stateless + revocable JWT HS256 (Header.Payload.Signature — Aula 18)
// ---------------------------------------------------------------------------
export function signJwtHs256(payload, secret) {
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${headerB64}.${payloadB64}`;
  const signatureB64 = crypto.createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${signatureB64}`;
}

export function verifyJwtHs256(token, secret, nowMs = Date.now()) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some(part => !part)) return null;
  const [headerB64, payloadB64, signatureB64] = parts;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signatureB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    if (header.alg !== 'HS256') return null;
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload || typeof payload !== 'object') return null;
    if (typeof payload.exp === 'number' && nowMs >= payload.exp * 1000) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function resolveJwtSecret(dataDir, explicitSecret) {
  if (explicitSecret && String(explicitSecret).trim().length >= 16) {
    return String(explicitSecret).trim();
  }
  const secretPath = path.join(dataDir, 'jwt.secret');
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf8').trim();
      if (existing.length >= 16) return existing;
    }
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString('base64url');
    fs.writeFileSync(secretPath, generated, 'utf8');
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('base64url');
  }
}

function sanitizeUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
}

function createEmptyDb() {
  return {
    users: [],
    sessions: {},
    learningByUser: { default: emptyLearning() },
  };
}

export function createServerApp({
  dataDir = DEFAULT_DATA_DIR,
  sessionTtlMs = Number(process.env.SESSION_TTL_MS) || DEFAULT_TTL_MS,
  corsOrigin = process.env.CORS_ORIGIN || '',
  jwtSecret = process.env.JWT_SECRET || '',
} = {}) {
  const dbPath = path.join(dataDir, 'db.json');
  const activeJwtSecret = resolveJwtSecret(dataDir, jwtSecret);

  function loadDb() {
    try {
      if (!fs.existsSync(dbPath)) return createEmptyDb();
      const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        learningByUser:
          parsed.learningByUser && typeof parsed.learningByUser === 'object'
            ? parsed.learningByUser
            : { default: emptyLearning() },
      };
    } catch {
      return createEmptyDb();
    }
  }

  let db = loadDb();
  const loginAttempts = new Map(); // key -> { count, resetAt }

  function saveDb() {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
  }

  function extractBearerToken(req) {
    const authHeader = req.headers.authorization || '';
    return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  }

  function resolveSessionUserId(token) {
    if (!token) return null;

    if (token.includes('.')) {
      const payload = verifyJwtHs256(token, activeJwtSecret);
      if (!payload || !payload.sub) return null;
      const sessionKey = payload.jti || token;
      const entry = db.sessions[sessionKey];
      if (!entry) return null;
      const expiresAt = Date.parse(entry.expiresAt);
      if (Number.isNaN(expiresAt) || Date.now() >= expiresAt) {
        delete db.sessions[sessionKey];
        saveDb();
        return null;
      }
      return payload.sub;
    }

    const entry = db.sessions[token];
    if (!entry) return null;
    // Backward compatibility with legacy string/opaque sessions
    if (typeof entry === 'string') return entry;
    const expiresAt = Date.parse(entry.expiresAt);
    if (Number.isNaN(expiresAt) || Date.now() >= expiresAt) {
      delete db.sessions[token];
      saveDb();
      return null;
    }
    return entry.userId;
  }

  function getUserKey(req) {
    const token = extractBearerToken(req);
    return resolveSessionUserId(token) || 'default';
  }

  function getUserLearning(userKey) {
    if (!db.learningByUser[userKey]) {
      db.learningByUser[userKey] = emptyLearning();
    }
    return db.learningByUser[userKey];
  }

  function setUserLearning(userKey, next) {
    const validated = validateLearning(next, courses, plans);
    db.learningByUser[userKey] = validated;
    saveDb();
    return validated;
  }

  function issueSession(userId) {
    const nowMs = Date.now();
    const expMs = nowMs + sessionTtlMs;
    const expiresAt = new Date(expMs).toISOString();
    const jti = crypto.randomUUID();
    const token = signJwtHs256(
      {
        sub: userId,
        jti,
        iat: Math.floor(nowMs / 1000),
        exp: Math.floor(expMs / 1000),
      },
      activeJwtSecret,
    );
    db.sessions[jti] = { userId, expiresAt };
    return { token, expiresAt };
  }

  function isRateLimited(key) {
    const now = Date.now();
    const record = loginAttempts.get(key);
    if (!record || now > record.resetAt) {
      loginAttempts.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
      return false;
    }
    record.count += 1;
    return record.count > 8;
  }

  const app = express();
  const allowedOrigins = corsOrigin
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(
    cors(
      allowedOrigins.length
        ? { origin: allowedOrigins, credentials: false }
        : undefined,
    ),
  );
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'learnhub-api', status: 'online' });
  });

  app.get('/api/catalog', (_req, res) => {
    res.json({ courses, plans });
  });

  app.post('/api/auth/register', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const name = String(req.body?.name ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');

      if (name.length < 2) {
        return res.status(400).json({ error: 'Informe um nome com pelo menos 2 caracteres.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Informe um e-mail válido.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
      }
      if (db.users.some(u => u.email === email)) {
        return res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
      }

      const user = {
        id: crypto.randomUUID(),
        name: name.slice(0, 60),
        email,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      const { token, expiresAt } = issueSession(user.id);

      db.users.push(user);
      db.learningByUser[user.id] = {
        ...emptyLearning(),
        profile: { displayName: user.name, avatarUri: null, avatarSource: null, avatarUpdatedAt: null },
      };
      saveDb();

      return res.status(201).json({ token, expiresAt, user: sanitizeUser(user) });
    } catch {
      return res.status(400).json({ error: 'Não foi possível concluir o cadastro.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const rateKey = `${req.ip || 'local'}:${email}`;

      if (isRateLimited(rateKey)) {
        return res.status(429).json({ error: 'Muitas tentativas de login. Aguarde alguns minutos.' });
      }

      const user = db.users.find(u => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      }

      loginAttempts.delete(rateKey);
      const { token, expiresAt } = issueSession(user.id);
      saveDb();

      return res.json({ token, expiresAt, user: sanitizeUser(user) });
    } catch {
      return res.status(400).json({ error: 'Não foi possível entrar.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    if (token) {
      const payload = token.includes('.') ? verifyJwtHs256(token, activeJwtSecret) : null;
      const sessionKey = payload?.jti || token;
      if (db.sessions[sessionKey]) {
        delete db.sessions[sessionKey];
        saveDb();
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    const userId = resolveSessionUserId(token);
    const user = userId ? db.users.find(u => u.id === userId) : null;
    if (!user) {
      return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    }
    return res.json({ user: sanitizeUser(user) });
  });

  app.get('/api/learning', (req, res) => {
    const token = extractBearerToken(req);
    if (token && !resolveSessionUserId(token)) {
      return res.status(401).json({ error: 'Sessão expirada.' });
    }
    return res.json(getUserLearning(getUserKey(req)));
  });

  app.put('/api/learning', (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (token && !resolveSessionUserId(token)) {
        return res.status(401).json({ error: 'Sessão expirada.' });
      }
      const raw =
        typeof req.body?.value === 'string' ? JSON.parse(req.body.value) : req.body?.value ?? req.body;
      const saved = setUserLearning(getUserKey(req), raw);
      return res.json(saved);
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Invalid payload' });
    }
  });

  app.post('/api/learning/enroll', (req, res) => {
    try {
      const userKey = getUserKey(req);
      const current = getUserLearning(userKey);
      const courseId = Number(req.body?.courseId);
      const course = courses.find(item => item.id === courseId);

      if (!course) throw new Error('Course not found');
      if (current.enrolled.includes(courseId)) return res.json(current);

      const saved = setUserLearning(userKey, { ...current, enrolled: [...current.enrolled, courseId] });
      return res.json(saved);
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Invalid enrollment' });
    }
  });

  app.post('/api/learning/complete', (req, res) => {
    try {
      const userKey = getUserKey(req);
      const current = getUserLearning(userKey);
      const courseId = Number(req.body?.courseId);
      const moduleIndex = Number(req.body?.moduleIndex);
      const course = courses.find(item => item.id === courseId);

      if (!course) throw new Error('Course not found');
      if (!current.enrolled.includes(courseId)) throw new Error('Course is not enrolled');

      const done = current.completed[courseId] || [];
      if (done.includes(moduleIndex)) return res.json(current);

      const nextCompleted = { ...current.completed, [courseId]: [...done, moduleIndex] };
      const saved = setUserLearning(userKey, { ...current, completed: nextCompleted });
      return res.json(saved);
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Invalid completion' });
    }
  });

  app.post('/api/learning/plan', (req, res) => {
    try {
      const userKey = getUserKey(req);
      const current = getUserLearning(userKey);
      const planId = Number(req.body?.planId);
      if (!plans.some(plan => plan.id === planId)) throw new Error('Plan not found');

      const saved = setUserLearning(userKey, { ...current, planId });
      return res.json(saved);
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Invalid plan selection' });
    }
  });

  app.delete('/api/learning/:courseId', (req, res) => {
    try {
      const userKey = getUserKey(req);
      const current = getUserLearning(userKey);
      const courseId = Number(req.params.courseId);
      const nextCompleted = { ...current.completed };
      delete nextCompleted[courseId];

      const saved = setUserLearning(userKey, {
        ...current,
        enrolled: current.enrolled.filter(value => value !== courseId),
        completed: nextCompleted,
      });
      return res.json(saved);
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Failed to remove course' });
    }
  });

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const port = Number(process.env.PORT) || 3001;
  const app = createServerApp();
  app.listen(port, () => {
    console.log(`LearnHub API running on http://localhost:${port}`);
  });
}
