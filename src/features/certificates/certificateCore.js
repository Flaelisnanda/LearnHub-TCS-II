// Pure domain logic for verifying 100% course completion and issuing
// verifiable LearnHub certificates (works both in Node backend and offline client).

export function isCourseEligibleForCertificate(course, completedModules = []) {
  if (!course || !Array.isArray(course.modules) || course.modules.length === 0) return false;
  if (!Array.isArray(completedModules)) return false;
  const uniqueCompleted = new Set(completedModules);
  return course.modules.every((_, idx) => uniqueCompleted.has(idx));
}

export function buildDeterministicCode(userId, courseId) {
  const seed = `${userId || 'student'}:${courseId}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `LH-2026-${hex.slice(0, 6)}`;
}

export function buildCertificateRecord({
  userId = 'guest',
  studentName = 'Aluno LearnHub',
  course,
  completedModules = [],
  issuedAt = new Date().toISOString(),
  code,
  pdfUrl = null,
  s3Uri = null,
  storageProvider = 'local-fallback',
}) {
  if (!isCourseEligibleForCertificate(course, completedModules)) {
    throw new Error('Conclua 100% dos módulos do curso para emitir o certificado.');
  }

  const cleanStudent = String(studentName || '').trim() || 'Aluno LearnHub';
  const finalCode = code || buildDeterministicCode(userId, course.id);

  return {
    code: finalCode,
    userId,
    studentName: cleanStudent,
    courseId: course.id,
    courseTitle: course.title,
    category: course.category,
    instructorName: course.author,
    duration: course.duration,
    modulesCount: course.modules.length,
    issuedAt,
    pdfUrl: pdfUrl || `/api/media/file?key=certificates/${finalCode}.pdf`,
    s3Uri: s3Uri || `s3://learnhub-media/certificates/${finalCode}.pdf`,
    storageProvider,
  };
}
