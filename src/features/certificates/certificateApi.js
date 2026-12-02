import { getApiBaseUrl, resolveAppConfig } from '../../config/env.js';
import { secureFetchJson } from '../../security/secureHttp.js';
import { getApiAuthToken } from '../learning/apiStorage.js';
import { buildCertificateRecord } from './certificateCore.js';

export async function issueCourseCertificate(
  { course, completedModules, studentName, userId },
  fetchImpl = fetch,
  envSource = process.env,
) {
  // Always validate 100% completion locally first
  const localCertificate = buildCertificateRecord({
    userId,
    studentName,
    course,
    completedModules,
  });

  try {
    const response = await secureFetchJson(`${getApiBaseUrl(envSource)}/certificates/issue`, {
      method: 'POST',
      token: getApiAuthToken(),
      allowLocalHttp: true,
      timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
      body: {
        courseId: course.id,
        completedModules,
        studentName,
      },
      fetchImpl,
    });
    return response?.certificate || localCertificate;
  } catch (error) {
    if (error?.status === 400) {
      throw error;
    }
    // Offline fallback: return deterministic certificate record so student can still view & share
    return localCertificate;
  }
}
