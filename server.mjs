import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { courses, getModuleLessons, plans } from './src/features/catalog/catalogData.js';
import { buildCertificateRecord, isCourseEligibleForCertificate } from './src/features/certificates/certificateCore.js';
import { emptyLearning, validateLearning } from './src/features/learning/learningRepository.js';
import { normalizeUserRole } from './src/security/tokenManager.js';
import { createMediaStorage } from './src/server/mediaStorage.js';
import { generateCertificatePdf, generateLessonHandoutPdf } from './src/server/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_DIR = path.join(__dirname, 'data');
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24h

const CATEGORY_DEFAULT_IMAGES = {
  Mobile: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=900&q=80',
  Backend: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=80',
  'UI/UX': 'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=900&q=80',
};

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
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: normalizeUserRole(user.role),
    createdAt: user.createdAt,
  };
}

function createEmptyDb() {
  return {
    users: [],
    sessions: {},
    learningByUser: { default: emptyLearning() },
    customCourses: [],
    courseMedia: {},
    certificates: {},
  };
}

export function createServerApp({
  dataDir = DEFAULT_DATA_DIR,
  sessionTtlMs = Number(process.env.SESSION_TTL_MS) || DEFAULT_TTL_MS,
  corsOrigin = process.env.CORS_ORIGIN || '',
  jwtSecret = process.env.JWT_SECRET || '',
  mediaStorage = null,
} = {}) {
  const dbPath = path.join(dataDir, 'db.json');
  const activeJwtSecret = resolveJwtSecret(dataDir, jwtSecret);
  const storage = mediaStorage || createMediaStorage({ dataDir });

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
        customCourses: Array.isArray(parsed.customCourses) ? parsed.customCourses : [],
        courseMedia: parsed.courseMedia && typeof parsed.courseMedia === 'object' ? parsed.courseMedia : {},
        certificates: parsed.certificates && typeof parsed.certificates === 'object' ? parsed.certificates : {},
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

  function getAllCourses() {
    const merged = [...courses, ...db.customCourses];
    return merged.map(course => ({
      ...course,
      customMedia: db.courseMedia[course.id] || course.customMedia || {},
    }));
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
    if (typeof entry === 'string') return entry;
    const expiresAt = Date.parse(entry.expiresAt);
    if (Number.isNaN(expiresAt) || Date.now() >= expiresAt) {
      delete db.sessions[token];
      saveDb();
      return null;
    }
    return entry.userId;
  }

  function resolveAuthUser(req) {
    const token = extractBearerToken(req);
    const userId = resolveSessionUserId(token);
    if (!userId) return null;
    return db.users.find(u => u.id === userId) || null;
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
    const validated = validateLearning(next, getAllCourses(), plans);
    db.learningByUser[userKey] = validated;
    saveDb();
    return validated;
  }

  function issueSession(userId, role = 'student') {
    const nowMs = Date.now();
    const expMs = nowMs + sessionTtlMs;
    const expiresAt = new Date(expMs).toISOString();
    const jti = crypto.randomUUID();
    const token = signJwtHs256(
      {
        sub: userId,
        role: normalizeUserRole(role),
        jti,
        iat: Math.floor(nowMs / 1000),
        exp: Math.floor(expMs / 1000),
      },
      activeJwtSecret,
    );
    db.sessions[jti] = { userId, role: normalizeUserRole(role), expiresAt };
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
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'learnhub-api', status: 'online' });
  });

  app.get('/api/storage/status', async (_req, res) => {
    const status = await storage.getStatus();
    res.json(status);
  });

  app.get('/api/catalog', (_req, res) => {
    res.json({ courses: getAllCourses(), plans });
  });

  app.post('/api/auth/register', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const name = String(req.body?.name ?? '').trim();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const role = normalizeUserRole(req.body?.role);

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
        role,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      const { token, expiresAt } = issueSession(user.id, user.role);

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
      const { token, expiresAt } = issueSession(user.id, user.role);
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
    const user = resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    }
    return res.json({ user: sanitizeUser(user) });
  });

  // -------------------------------------------------------------------------
  // Instructor RBAC: Create Course & Upload Video / PDF to LocalStack S3
  // -------------------------------------------------------------------------
  app.post('/api/courses', (req, res) => {
    const user = resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Autenticação necessária para publicar cursos.' });
    }
    if (normalizeUserRole(user.role) !== 'instructor') {
      return res.status(403).json({ error: 'Apenas usuários com perfil de Professor podem publicar cursos.' });
    }

    const title = String(req.body?.title ?? '').trim();
    const category = ['Mobile', 'Backend', 'UI/UX'].includes(req.body?.category)
      ? req.body.category
      : 'Mobile';
    const duration = String(req.body?.duration ?? '8h').trim() || '8h';
    const price = String(req.body?.price ?? 'R$ 119,90').trim() || 'R$ 119,90';
    const description =
      String(req.body?.description ?? '').trim() ||
      `Formação prática sobre ${title}, elaborada por ${user.name}.`;
    const rawModules = Array.isArray(req.body?.modules)
      ? req.body.modules
      : String(req.body?.modules ?? '')
          .split(/\r?\n|,/)
          .map(item => item.trim())
          .filter(Boolean);

    if (title.length < 3) {
      return res.status(400).json({ error: 'Informe um título de curso com pelo menos 3 caracteres.' });
    }
    if (!rawModules.length) {
      return res.status(400).json({ error: 'Informe pelo menos 1 módulo para o curso.' });
    }

    const allCourses = getAllCourses();
    const nextId = allCourses.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
    const newCourse = {
      id: nextId,
      title: title.slice(0, 90),
      subtitle: description.slice(0, 140),
      author: user.name,
      authorRole: 'Professor(a) Convidado(a) LearnHub',
      instructorId: user.id,
      category,
      duration: duration.slice(0, 20),
      rating: 5.0,
      students: 1,
      price: price.slice(0, 24),
      badge: 'Novo',
      updatedAt: '11/2026',
      image: CATEGORY_DEFAULT_IMAGES[category] || CATEGORY_DEFAULT_IMAGES.Mobile,
      description,
      modules: rawModules.slice(0, 12).map(m => String(m).slice(0, 80)),
    };

    db.customCourses.push(newCourse);
    saveDb();
    return res.status(201).json({ course: newCourse, courses: getAllCourses() });
  });

  app.post('/api/media/upload', async (req, res) => {
    try {
      const user = resolveAuthUser(req);
      if (!user) {
        return res.status(401).json({ error: 'Autenticação necessária para enviar materiais.' });
      }
      if (normalizeUserRole(user.role) !== 'instructor') {
        return res.status(403).json({ error: 'Apenas professores podem enviar vídeos e PDFs para o S3.' });
      }

      const courseId = Number(req.body?.courseId);
      const moduleIndex = Number(req.body?.moduleIndex ?? 0);
      const kind = req.body?.kind === 'video' ? 'video' : 'pdf';
      const title = String(req.body?.title ?? '').trim();
      const summary = String(req.body?.summary ?? '').trim();
      const externalUrl = String(req.body?.externalUrl ?? '').trim();
      const base64Data = String(req.body?.base64Data ?? '').trim();

      const course = getAllCourses().find(item => item.id === courseId);
      if (!course) {
        return res.status(404).json({ error: 'Curso não encontrado.' });
      }
      if (!Number.isInteger(moduleIndex) || moduleIndex < 0 || moduleIndex >= course.modules.length) {
        return res.status(400).json({ error: 'Módulo inválido para este curso.' });
      }

      const ext = kind === 'video' ? 'mp4' : 'pdf';
      const contentType = kind === 'video' ? 'video/mp4' : 'application/pdf';
      const safeFileName =
        String(req.body?.fileName ?? '').trim().replace(/[^a-zA-Z0-9._-]/g, '-') ||
        `curso-${courseId}-mod-${moduleIndex + 1}.${ext}`;
      const objectKey = `courses/course-${courseId}/mod-${moduleIndex + 1}-${kind}-${Date.now()}.${ext}`;

      let buffer;
      if (base64Data) {
        const cleanBase64 = base64Data.includes(',') ? base64Data.split(',').pop() : base64Data;
        buffer = Buffer.from(cleanBase64, 'base64');
      } else if (kind === 'pdf') {
        buffer = generateLessonHandoutPdf({
          courseTitle: course.title,
          author: user.name,
          moduleTitle: title || course.modules[moduleIndex],
          summary:
            summary ||
            `Apostila publicada por ${user.name} para o módulo ${course.modules[moduleIndex]} do curso ${course.title}.`,
          highlights: [
            `Material oficial enviado pelo docente ${user.name}`,
            `Módulo ${moduleIndex + 1}: ${course.modules[moduleIndex]}`,
            'Armazenado em Object Storage S3 (LocalStack) com fallback local',
          ],
        });
      } else {
        // Sample MP4 container header + metadata stub when instructor registers a video without binary attachment
        buffer = Buffer.from(
          `LEARNHUB-VIDEO-STREAM|course=${courseId}|module=${moduleIndex}|title=${title || course.modules[moduleIndex]}`,
          'utf8',
        );
      }

      const stored = await storage.putObject({
        key: objectKey,
        buffer,
        contentType,
      });

      const mediaUrl = externalUrl && /^https:\/\//i.test(externalUrl)
        ? externalUrl
        : `/api/media/file?key=${encodeURIComponent(stored.key)}`;

      if (!db.courseMedia[courseId]) db.courseMedia[courseId] = {};
      const currentMod = db.courseMedia[courseId][moduleIndex] || {};

      db.courseMedia[courseId][moduleIndex] = {
        ...currentMod,
        ...(kind === 'video'
          ? {
              videoTitle: title || currentMod.videoTitle,
              videoSummary: summary || currentMod.videoSummary,
              videoUrl: mediaUrl,
              videoS3Uri: stored.s3Uri,
              videoProvider: stored.provider,
              videoMeta: `Vídeo S3 (${stored.provider === 'localstack-s3' ? 'LocalStack S3' : 'Storage Local'})`,
            }
          : {
              pdfTitle: title || currentMod.pdfTitle,
              pdfSummary: summary || currentMod.pdfSummary,
              pdfFileName: safeFileName,
              pdfUrl: mediaUrl,
              pdfS3Uri: stored.s3Uri,
              pdfProvider: stored.provider,
              pdfMeta: `PDF S3 (${stored.provider === 'localstack-s3' ? 'LocalStack S3' : 'Storage Local'})`,
            }),
      };
      saveDb();

      return res.status(201).json({
        ok: true,
        kind,
        mediaUrl,
        s3Uri: stored.s3Uri,
        provider: stored.provider,
        key: stored.key,
        courses: getAllCourses(),
      });
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Falha ao armazenar mídia.' });
    }
  });

  app.get('/api/media/handout/:courseId/:moduleIndex', async (req, res) => {
    try {
      const courseId = Number(req.params.courseId);
      const moduleIndex = Number(req.params.moduleIndex);
      const course = getAllCourses().find(item => item.id === courseId);
      if (!course || !course.modules[moduleIndex]) {
        return res.status(404).json({ error: 'Apostila não encontrada.' });
      }

      const key = `handouts/course-${courseId}-mod-${moduleIndex + 1}.pdf`;
      let existing = await storage.getObject(key);
      if (!existing) {
        const [, pdfLesson] = getModuleLessons(course, moduleIndex);
        const pdfBuffer = generateLessonHandoutPdf({
          courseTitle: course.title,
          author: course.author,
          moduleTitle: course.modules[moduleIndex],
          summary: pdfLesson.summary,
          highlights: pdfLesson.highlights,
        });
        await storage.putObject({ key, buffer: pdfBuffer, contentType: 'application/pdf' });
        existing = await storage.getObject(key);
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="apostila-curso-${courseId}-mod-${moduleIndex + 1}.pdf"`);
      return res.send(existing.buffer);
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Erro ao gerar apostila PDF.' });
    }
  });

  app.get('/api/media/file', async (req, res) => {
    try {
      const key = String(req.query?.key ?? '');
      const found = await storage.getObject(key);
      if (!found) {
        return res.status(404).json({ error: 'Arquivo não encontrado no bucket S3 ou storage local.' });
      }
      res.setHeader('Content-Type', found.contentType);
      res.setHeader('X-Storage-Provider', found.provider);
      return res.send(found.buffer);
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Chave de mídia inválida.' });
    }
  });

  // -------------------------------------------------------------------------
  // Certificates (100% completion verification + S3 PDF storage)
  // -------------------------------------------------------------------------
  app.get('/api/certificates', (req, res) => {
    const userKey = getUserKey(req);
    const userCerts = db.certificates[userKey] || {};
    res.json({ certificates: Object.values(userCerts) });
  });

  app.post('/api/certificates/issue', async (req, res) => {
    try {
      const userKey = getUserKey(req);
      const authUser = resolveAuthUser(req);
      const currentLearning = getUserLearning(userKey);
      const courseId = Number(req.body?.courseId);
      const course = getAllCourses().find(item => item.id === courseId);

      if (!course) {
        return res.status(404).json({ error: 'Curso não encontrado.' });
      }

      const completedModules = Array.isArray(req.body?.completedModules)
        ? req.body.completedModules
        : currentLearning.completed[courseId] || [];

      if (!isCourseEligibleForCertificate(course, completedModules)) {
        return res.status(400).json({
          error: 'Conclua 100% dos módulos do curso antes de emitir o certificado.',
        });
      }

      if (!db.certificates[userKey]) db.certificates[userKey] = {};
      const existing = db.certificates[userKey][courseId];
      if (existing) {
        return res.json({ certificate: existing });
      }

      const studentName =
        String(req.body?.studentName ?? '').trim() ||
        currentLearning.profile?.displayName?.trim() ||
        authUser?.name ||
        'Aluno LearnHub';

      const baseRecord = buildCertificateRecord({
        userId: userKey,
        studentName,
        course,
        completedModules,
      });

      const pdfBuffer = generateCertificatePdf(baseRecord);
      const stored = await storage.putObject({
        key: `certificates/${baseRecord.code}.pdf`,
        buffer: pdfBuffer,
        contentType: 'application/pdf',
      });

      const certificate = {
        ...baseRecord,
        pdfUrl: `/api/media/file?key=${encodeURIComponent(stored.key)}`,
        s3Uri: stored.s3Uri,
        storageProvider: stored.provider,
      };

      db.certificates[userKey][courseId] = certificate;
      saveDb();
      return res.status(201).json({ certificate });
    } catch (error) {
      return res.status(400).json({ error: error.message || 'Não foi possível emitir o certificado.' });
    }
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
      const course = getAllCourses().find(item => item.id === courseId);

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
      const course = getAllCourses().find(item => item.id === courseId);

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
