// Centralizes environment configuration so no URLs, timeouts or limits are
// scattered or hardcoded across screens and services.

const DEFAULT_LOCAL_API_URL = 'http://localhost:3001/api';
const DEFAULT_EXTERNAL_API_URL = 'https://jsonplaceholder.typicode.com';
const DEFAULT_TIMEOUT_MS = 8000;

function readEnv(name, envSource = process.env) {
  const raw = envSource?.[name];
  return typeof raw === 'string' ? raw.trim() : '';
}

export function resolveAppConfig(envSource = process.env) {
  const apiBaseUrl = (readEnv('EXPO_PUBLIC_API_URL', envSource) || DEFAULT_LOCAL_API_URL).replace(/\/+$/, '');
  const externalApiUrl = (readEnv('EXPO_PUBLIC_EXTERNAL_API_URL', envSource) || DEFAULT_EXTERNAL_API_URL).replace(/\/+$/, '');
  const parsedTimeout = Number(readEnv('EXPO_PUBLIC_HTTP_TIMEOUT_MS', envSource));
  const httpTimeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 1000 && parsedTimeout <= 60000
      ? parsedTimeout
      : DEFAULT_TIMEOUT_MS;

  return Object.freeze({
    apiBaseUrl,
    externalApiUrl,
    httpTimeoutMs,
  });
}

export function getApiBaseUrl(envSource = process.env) {
  return resolveAppConfig(envSource).apiBaseUrl;
}

export function getExternalApiUrl(envSource = process.env) {
  return resolveAppConfig(envSource).externalApiUrl;
}
