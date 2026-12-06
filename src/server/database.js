// Relational SQLite persistence layer (`data/learnhub.sqlite`) using Node's
// native `node:sqlite` module with normalized tables, Prepared Statements
// (SQL-injection safe), atomic transactions and automatic migration from legacy
// `data/db.json` when present.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { emptyLearning } from '../features/learning/learningRepository.js';
import { normalizeUserRole } from '../security/tokenManager.js';

const SCHEMA_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'student',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    session_key TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS learning_profiles (
    user_key TEXT PRIMARY KEY,
    plan_id INTEGER,
    display_name TEXT NOT NULL DEFAULT '',
    avatar_uri TEXT,
    avatar_source TEXT,
    avatar_updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    user_key TEXT NOT NULL,
    course_id INTEGER NOT NULL,
    enrolled_at TEXT NOT NULL,
    PRIMARY KEY (user_key, course_id)
  );

  CREATE TABLE IF NOT EXISTS completed_modules (
    user_key TEXT NOT NULL,
    course_id INTEGER NOT NULL,
    module_index INTEGER NOT NULL,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (user_key, course_id, module_index)
  );

  CREATE TABLE IF NOT EXISTS custom_courses (
    id INTEGER PRIMARY KEY,
    instructor_id TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    author TEXT NOT NULL,
    author_role TEXT NOT NULL,
    category TEXT NOT NULL,
    duration TEXT NOT NULL,
    rating REAL NOT NULL DEFAULT 5.0,
    students INTEGER NOT NULL DEFAULT 1,
    price TEXT NOT NULL,
    badge TEXT NOT NULL DEFAULT 'Novo',
    updated_at TEXT NOT NULL,
    image TEXT NOT NULL,
    description TEXT NOT NULL,
    modules_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS course_media (
    course_id INTEGER NOT NULL,
    module_index INTEGER NOT NULL,
    media_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (course_id, module_index)
  );

  CREATE TABLE IF NOT EXISTS certificates (
    code TEXT PRIMARY KEY,
    user_key TEXT NOT NULL,
    course_id INTEGER NOT NULL,
    student_name TEXT NOT NULL,
    course_title TEXT NOT NULL,
    category TEXT NOT NULL,
    instructor_name TEXT NOT NULL,
    duration TEXT NOT NULL,
    modules_count INTEGER NOT NULL,
    issued_at TEXT NOT NULL,
    pdf_url TEXT NOT NULL,
    s3_uri TEXT NOT NULL,
    storage_provider TEXT NOT NULL,
    UNIQUE (user_key, course_id)
  );
`;

export function createLearnHubDatabase({ dataDir, dbFileName = 'learnhub.sqlite' } = {}) {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, dbFileName);
  const db = new DatabaseSync(dbPath);
  db.exec(SCHEMA_SQL);

  function runInTransaction(fn) {
    db.exec('BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure when transaction is already closed
      }
      throw error;
    }
  }

  // Prepared statements
  const stmtFindUserByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const stmtFindUserById = db.prepare('SELECT * FROM users WHERE id = ?');
  const stmtInsertUser = db.prepare(
    'INSERT INTO users (id, name, email, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const stmtCountUsers = db.prepare('SELECT COUNT(*) AS total FROM users');

  const stmtGetSession = db.prepare('SELECT * FROM sessions WHERE session_key = ?');
  const stmtUpsertSession = db.prepare(
    'INSERT OR REPLACE INTO sessions (session_key, user_id, role, expires_at) VALUES (?, ?, ?, ?)',
  );
  const stmtDeleteSession = db.prepare('DELETE FROM sessions WHERE session_key = ?');

  const stmtGetProfile = db.prepare('SELECT * FROM learning_profiles WHERE user_key = ?');
  const stmtUpsertProfile = db.prepare(`
    INSERT OR REPLACE INTO learning_profiles
      (user_key, plan_id, display_name, avatar_uri, avatar_source, avatar_updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const stmtGetEnrollments = db.prepare(
    'SELECT course_id FROM enrollments WHERE user_key = ? ORDER BY rowid ASC',
  );
  const stmtDeleteEnrollments = db.prepare('DELETE FROM enrollments WHERE user_key = ?');
  const stmtInsertEnrollment = db.prepare(
    'INSERT OR IGNORE INTO enrollments (user_key, course_id, enrolled_at) VALUES (?, ?, ?)',
  );

  const stmtGetCompleted = db.prepare(
    'SELECT course_id, module_index FROM completed_modules WHERE user_key = ? ORDER BY course_id ASC, module_index ASC',
  );
  const stmtDeleteCompleted = db.prepare('DELETE FROM completed_modules WHERE user_key = ?');
  const stmtInsertCompleted = db.prepare(
    'INSERT OR IGNORE INTO completed_modules (user_key, course_id, module_index, completed_at) VALUES (?, ?, ?, ?)',
  );

  const stmtListCustomCourses = db.prepare('SELECT * FROM custom_courses ORDER BY id ASC');
  const stmtInsertCustomCourse = db.prepare(`
    INSERT OR REPLACE INTO custom_courses
      (id, instructor_id, title, subtitle, author, author_role, category, duration, rating, students, price, badge, updated_at, image, description, modules_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const stmtListAllMedia = db.prepare('SELECT course_id, module_index, media_json FROM course_media');
  const stmtGetCourseModuleMedia = db.prepare(
    'SELECT media_json FROM course_media WHERE course_id = ? AND module_index = ?',
  );
  const stmtUpsertCourseMedia = db.prepare(
    'INSERT OR REPLACE INTO course_media (course_id, module_index, media_json, updated_at) VALUES (?, ?, ?, ?)',
  );

  const stmtListCertificatesByUser = db.prepare(
    'SELECT * FROM certificates WHERE user_key = ? ORDER BY issued_at DESC',
  );
  const stmtGetCertificateByUserCourse = db.prepare(
    'SELECT * FROM certificates WHERE user_key = ? AND course_id = ?',
  );
  const stmtInsertCertificate = db.prepare(`
    INSERT OR REPLACE INTO certificates
      (code, user_key, course_id, student_name, course_title, category, instructor_name, duration, modules_count, issued_at, pdf_url, s3_uri, storage_provider)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  function mapUserRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: normalizeUserRole(row.role),
      passwordHash: row.password_hash,
      createdAt: row.created_at,
    };
  }

  function mapCourseRow(row) {
    return {
      id: row.id,
      instructorId: row.instructor_id,
      title: row.title,
      subtitle: row.subtitle,
      author: row.author,
      authorRole: row.author_role,
      category: row.category,
      duration: row.duration,
      rating: row.rating,
      students: row.students,
      price: row.price,
      badge: row.badge,
      updatedAt: row.updated_at,
      image: row.image,
      description: row.description,
      modules: JSON.parse(row.modules_json),
    };
  }

  function mapCertificateRow(row) {
    if (!row) return null;
    return {
      code: row.code,
      userId: row.user_key,
      courseId: row.course_id,
      studentName: row.student_name,
      courseTitle: row.course_title,
      category: row.category,
      instructorName: row.instructor_name,
      duration: row.duration,
      modulesCount: row.modules_count,
      issuedAt: row.issued_at,
      pdfUrl: row.pdf_url,
      s3Uri: row.s3_uri,
      storageProvider: row.storage_provider,
    };
  }

  const repository = {
    dbPath,
    dbFileName,

    findUserByEmail(email) {
      return mapUserRow(stmtFindUserByEmail.get(email));
    },

    findUserById(id) {
      return mapUserRow(stmtFindUserById.get(id));
    },

    createUser(user) {
      stmtInsertUser.run(
        user.id,
        user.name,
        user.email,
        normalizeUserRole(user.role),
        user.passwordHash,
        user.createdAt,
      );
      return user;
    },

    getSession(sessionKey) {
      const row = stmtGetSession.get(sessionKey);
      if (!row) return null;
      return {
        sessionKey: row.session_key,
        userId: row.user_id,
        role: normalizeUserRole(row.role),
        expiresAt: row.expires_at,
      };
    },

    saveSession({ sessionKey, userId, role = 'student', expiresAt }) {
      stmtUpsertSession.run(sessionKey, userId, normalizeUserRole(role), expiresAt);
    },

    deleteSession(sessionKey) {
      stmtDeleteSession.run(sessionKey);
    },

    getLearning(userKey) {
      const profileRow = stmtGetProfile.get(userKey);
      const enrollmentRows = stmtGetEnrollments.all(userKey);
      const completedRows = stmtGetCompleted.all(userKey);

      if (!profileRow && enrollmentRows.length === 0 && completedRows.length === 0) {
        return emptyLearning();
      }

      const completed = {};
      for (const row of completedRows) {
        if (!completed[row.course_id]) completed[row.course_id] = [];
        completed[row.course_id].push(row.module_index);
      }

      return {
        version: 1,
        enrolled: enrollmentRows.map(r => r.course_id),
        completed,
        planId: profileRow?.plan_id ?? null,
        profile: {
          displayName: profileRow?.display_name ?? '',
          avatarUri: profileRow?.avatar_uri ?? null,
          avatarSource: profileRow?.avatar_source ?? null,
          avatarUpdatedAt: profileRow?.avatar_updated_at ?? null,
        },
      };
    },

    saveLearning(userKey, snapshot) {
      const now = new Date().toISOString();
      runInTransaction(() => {
        stmtUpsertProfile.run(
          userKey,
          snapshot.planId ?? null,
          snapshot.profile?.displayName ?? '',
          snapshot.profile?.avatarUri ?? null,
          snapshot.profile?.avatarSource ?? null,
          snapshot.profile?.avatarUpdatedAt ?? null,
        );

        stmtDeleteEnrollments.run(userKey);
        for (const courseId of snapshot.enrolled || []) {
          stmtInsertEnrollment.run(userKey, Number(courseId), now);
        }

        stmtDeleteCompleted.run(userKey);
        for (const [courseId, moduleIndices] of Object.entries(snapshot.completed || {})) {
          for (const moduleIndex of moduleIndices || []) {
            stmtInsertCompleted.run(userKey, Number(courseId), Number(moduleIndex), now);
          }
        }
      });
      return snapshot;
    },

    listCustomCourses() {
      return stmtListCustomCourses.all().map(mapCourseRow);
    },

    saveCustomCourse(course) {
      stmtInsertCustomCourse.run(
        course.id,
        course.instructorId || 'system',
        course.title,
        course.subtitle || course.description || '',
        course.author,
        course.authorRole || 'Professor(a) Convidado(a) LearnHub',
        course.category,
        course.duration,
        Number(course.rating ?? 5.0),
        Number(course.students ?? 1),
        course.price,
        course.badge || 'Novo',
        course.updatedAt || '11/2026',
        course.image,
        course.description,
        JSON.stringify(course.modules || []),
        course.createdAt || new Date().toISOString(),
      );
      return course;
    },

    getAllCourseMediaMap() {
      const map = {};
      for (const row of stmtListAllMedia.all()) {
        if (!map[row.course_id]) map[row.course_id] = {};
        try {
          map[row.course_id][row.module_index] = JSON.parse(row.media_json);
        } catch {
          // Skip corrupt media row
        }
      }
      return map;
    },

    getCourseModuleMedia(courseId, moduleIndex) {
      const row = stmtGetCourseModuleMedia.get(Number(courseId), Number(moduleIndex));
      if (!row) return {};
      try {
        return JSON.parse(row.media_json) || {};
      } catch {
        return {};
      }
    },

    saveCourseModuleMedia(courseId, moduleIndex, mediaObj) {
      stmtUpsertCourseMedia.run(
        Number(courseId),
        Number(moduleIndex),
        JSON.stringify(mediaObj || {}),
        new Date().toISOString(),
      );
    },

    listCertificates(userKey) {
      return stmtListCertificatesByUser.all(userKey).map(mapCertificateRow);
    },

    getCertificate(userKey, courseId) {
      return mapCertificateRow(stmtGetCertificateByUserCourse.get(userKey, Number(courseId)));
    },

    saveCertificate(userKey, certificate) {
      stmtInsertCertificate.run(
        certificate.code,
        userKey,
        Number(certificate.courseId),
        certificate.studentName,
        certificate.courseTitle,
        certificate.category || 'Mobile',
        certificate.instructorName,
        certificate.duration,
        Number(certificate.modulesCount || 1),
        certificate.issuedAt,
        certificate.pdfUrl,
        certificate.s3Uri,
        certificate.storageProvider || 'local-fallback',
      );
      return certificate;
    },

    getStats() {
      return {
        engine: 'sqlite',
        file: dbFileName,
        users: stmtCountUsers.get().total,
      };
    },

    close() {
      db.close();
    },
  };

  // Automatic one-time migration from legacy `data/db.json` if SQLite is brand new
  const legacyJsonPath = path.join(dataDir, 'db.json');
  if (stmtCountUsers.get().total === 0 && fs.existsSync(legacyJsonPath)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(legacyJsonPath, 'utf8'));
      runInTransaction(() => {
        for (const u of Array.isArray(legacy.users) ? legacy.users : []) {
          if (u?.id && u?.email && u?.passwordHash) {
            stmtInsertUser.run(
              u.id,
              u.name || 'Aluno LearnHub',
              u.email,
              normalizeUserRole(u.role),
              u.passwordHash,
              u.createdAt || new Date().toISOString(),
            );
          }
        }
        for (const [sessionKey, entry] of Object.entries(legacy.sessions || {})) {
          if (entry && typeof entry === 'object' && entry.userId && entry.expiresAt) {
            stmtUpsertSession.run(sessionKey, entry.userId, normalizeUserRole(entry.role), entry.expiresAt);
          }
        }
        for (const course of Array.isArray(legacy.customCourses) ? legacy.customCourses : []) {
          if (course?.id && course?.title) {
            repository.saveCustomCourse(course);
          }
        }
        for (const [courseId, mods] of Object.entries(legacy.courseMedia || {})) {
          for (const [modIdx, media] of Object.entries(mods || {})) {
            repository.saveCourseModuleMedia(Number(courseId), Number(modIdx), media);
          }
        }
        for (const [userKey, certMap] of Object.entries(legacy.certificates || {})) {
          for (const cert of Object.values(certMap || {})) {
            if (cert?.code && cert?.courseId) {
              repository.saveCertificate(userKey, cert);
            }
          }
        }
      });
      // Save learning snapshots outside nested transaction
      for (const [userKey, learning] of Object.entries(legacy.learningByUser || {})) {
        if (learning && typeof learning === 'object') {
          repository.saveLearning(userKey, learning);
        }
      }
    } catch {
      // Ignore malformed legacy JSON; SQLite remains clean and operational
    }
  }

  return repository;
}
