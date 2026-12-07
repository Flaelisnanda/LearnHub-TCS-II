// Centralizes environment configuration so no URLs, timeouts or limits are
// scattered or hardcoded across screens and services.
// Note: Expo/Metro only inlines `EXPO_PUBLIC_*` variables when accessed via
// static dot notation (`process.env.EXPO_PUBLIC_*`).

const DEFAULT_LOCAL_API_URL = 'http://localhost:3001/api';
const DEFAULT_EXTERNAL_API_URL = 'https://jsonplaceholder.typicode.com';
const DEFAULT_TIMEOUT_MS = 8000;

function readEnvObject() {
  return {
    EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
    EXPO_PUBLIC_EXTERNAL_API_URL: process.env.EXPO_PUBLIC_EXTERNAL_API_URL,
    EXPO_PUBLIC_HTTP_TIMEOUT_MS: process.env.EXPO_PUBLIC_HTTP_TIMEOUT_MS,
  };
}

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function resolveAppConfig(envSource) {
  const source = envSource ?? readEnvObject();
  const apiBaseUrl = (cleanString(source.EXPO_PUBLIC_API_URL) || DEFAULT_LOCAL_API_URL).replace(/\/+$/, '');
  const externalApiUrl = (cleanString(source.EXPO_PUBLIC_EXTERNAL_API_URL) || DEFAULT_EXTERNAL_API_URL).replace(
    /\/+$/,
    '',
  );
  const parsedTimeout = Number(cleanString(source.EXPO_PUBLIC_HTTP_TIMEOUT_MS));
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

export function getApiBaseUrl(envSource) {
  return resolveAppConfig(envSource).apiBaseUrl;
}

export function getExternalApiUrl(envSource) {
  return resolveAppConfig(envSource).externalApiUrl;
}
