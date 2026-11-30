// External API integration over mandatory HTTPS (Etapa 6 + Etapa 8 security).
import { getExternalApiUrl, resolveAppConfig } from '../../config/env.js';
import { secureFetchJson } from '../../security/secureHttp.js';

export async function fetchExternalPosts({ fetchImpl = fetch, envSource = process.env } = {}) {
  const baseUrl = getExternalApiUrl(envSource);
  const payload = await secureFetchJson(`${baseUrl}/posts?userId=1`, {
    method: 'GET',
    allowLocalHttp: false,
    timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
    fetchImpl,
  });
  return Array.isArray(payload) ? payload.slice(0, 3) : [];
}

export async function createExternalFeedback({ fetchImpl = fetch, envSource = process.env } = {}) {
  const baseUrl = getExternalApiUrl(envSource);
  return secureFetchJson(`${baseUrl}/posts`, {
    method: 'POST',
    allowLocalHttp: false,
    timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
    body: {
      title: 'Feedback LearnHub',
      body: 'Recomendação de conteúdo enviada via protocolo HTTPS em modo demonstração.',
      userId: 1,
    },
    fetchImpl,
  });
}

export async function updateExternalFeedback(
  postId,
  currentTitle,
  { fetchImpl = fetch, envSource = process.env } = {},
) {
  const baseUrl = getExternalApiUrl(envSource);
  // JSONPlaceholder returns id 101 on POST, which does not exist for PUT.
  const targetId = Number.isInteger(postId) && postId >= 1 && postId <= 100 ? postId : 1;
  const updated = await secureFetchJson(`${baseUrl}/posts/${targetId}`, {
    method: 'PUT',
    allowLocalHttp: false,
    timeoutMs: resolveAppConfig(envSource).httpTimeoutMs,
    body: {
      id: targetId,
      title: `${String(currentTitle || 'Feedback').slice(0, 80)} — atualizado`,
      body: 'Registro atualizado via comunicação segura HTTPS.',
      userId: 1,
    },
    fetchImpl,
  });

  return { ...updated, id: postId };
}
