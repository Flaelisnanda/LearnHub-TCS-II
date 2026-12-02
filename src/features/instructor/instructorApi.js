import { getApiBaseUrl, resolveAppConfig } from '../../config/env.js';
import { secureFetchJson } from '../../security/secureHttp.js';
import { getApiAuthToken } from '../learning/apiStorage.js';

export async function fetchStorageStatus(fetchImpl = fetch, envSource = process.env) {
  try {
    return await secureFetchJson(`${getApiBaseUrl(envSource)}/storage/status`, {
      method: 'GET',
      allowLocalHttp: true,
      timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
      fetchImpl,
    });
  } catch {
    return {
      provider: 'local-fallback',
      s3Online: false,
      bucket: 'learnhub-media',
      endpoint: 'http://localhost:4566',
    };
  }
}

export async function fetchRemoteCatalog(fetchImpl = fetch, envSource = process.env) {
  const data = await secureFetchJson(`${getApiBaseUrl(envSource)}/catalog`, {
    method: 'GET',
    allowLocalHttp: true,
    timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
    fetchImpl,
  });
  return Array.isArray(data?.courses) ? data.courses : null;
}

export async function publishCourse(
  { title, category, duration, price, description, modules },
  fetchImpl = fetch,
  envSource = process.env,
) {
  const cleanTitle = String(title ?? '').trim();
  const parsedModules = Array.isArray(modules)
    ? modules
    : String(modules ?? '')
        .split(/\r?\n|,/)
        .map(item => item.trim())
        .filter(Boolean);

  if (cleanTitle.length < 3) {
    throw new Error('Informe um título de curso com pelo menos 3 caracteres.');
  }
  if (!parsedModules.length) {
    throw new Error('Adicione pelo menos 1 módulo para publicar o curso.');
  }

  return secureFetchJson(`${getApiBaseUrl(envSource)}/courses`, {
    method: 'POST',
    token: getApiAuthToken(),
    allowLocalHttp: true,
    timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
    body: {
      title: cleanTitle,
      category: category || 'Mobile',
      duration: duration || '10h',
      price: price || 'R$ 129,90',
      description: description || `Curso prático de ${cleanTitle}.`,
      modules: parsedModules,
    },
    fetchImpl,
  });
}

export async function uploadLessonMediaToS3(
  { courseId, moduleIndex, kind, title, summary, fileName, externalUrl, base64Data },
  fetchImpl = fetch,
  envSource = process.env,
) {
  return secureFetchJson(`${getApiBaseUrl(envSource)}/media/upload`, {
    method: 'POST',
    token: getApiAuthToken(),
    allowLocalHttp: true,
    timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
    body: {
      courseId: Number(courseId),
      moduleIndex: Number(moduleIndex),
      kind: kind === 'video' ? 'video' : 'pdf',
      title,
      summary,
      fileName,
      externalUrl,
      base64Data,
    },
    fetchImpl,
  });
}

export function resolveBackendMediaUrl(relativeOrAbsoluteUrl, envSource = process.env) {
  const raw = String(relativeOrAbsoluteUrl ?? '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  const apiBase = getApiBaseUrl(envSource); // e.g. http://localhost:3001/api
  const serverRoot = apiBase.replace(/\/api\/?$/, '');
  if (raw.startsWith('/api/')) {
    return `${serverRoot}${raw}`;
  }
  if (raw.startsWith('/')) {
    return `${apiBase}${raw}`;
  }
  return `${apiBase}/${raw}`;
}
