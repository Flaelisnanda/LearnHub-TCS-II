// Enforces HTTPS on external communications, applies request timeouts, and
// prevents leaking tokens or sensitive headers in error messages.

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const PRIVATE_LAN_PATTERN = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})$/;

export function isLoopbackHost(hostname) {
  return LOOPBACK_HOSTS.has(String(hostname || '').toLowerCase());
}

export function isPrivateLanHost(hostname) {
  return PRIVATE_LAN_PATTERN.test(String(hostname || '').trim());
}

/**
 * Validates that a target URL uses HTTPS. Loopback or local Wi-Fi LAN HTTP is
 * only permitted when `allowLocalHttp` is explicitly enabled (for the local
 * development backend accessed by web or physical Expo Go devices).
 */
export function assertSecureUrl(rawUrl, { allowLocalHttp = false } = {}) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl));
  } catch {
    throw new Error('Endereço de serviço inválido.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Credenciais embutidas na URL não são permitidas.');
  }

  if (parsed.protocol === 'https:') {
    return parsed.toString();
  }

  if (
    allowLocalHttp &&
    parsed.protocol === 'http:' &&
    (isLoopbackHost(parsed.hostname) || isPrivateLanHost(parsed.hostname))
  ) {
    return parsed.toString();
  }

  throw new Error('Comunicação bloqueada: serviços externos exigem protocolo seguro HTTPS.');
}

export function redactSensitiveText(text) {
  return String(text ?? '')
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/(password|senha|token|secret)\s*[:=]\s*[^\s,&]+/gi, '$1=[REDACTED]');
}

export async function secureFetchJson(
  url,
  {
    method = 'GET',
    headers = {},
    body,
    token = null,
    allowLocalHttp = false,
    timeoutMs = 8000,
    fetchImpl = fetch,
  } = {},
) {
  const safeUrl = assertSecureUrl(url, { allowLocalHttp });
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetchImpl(safeUrl, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
      signal: controller?.signal,
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const serverMessage = payload && typeof payload.error === 'string' ? payload.error : '';
      const err = new Error(redactSensitiveText(serverMessage || `Erro HTTP ${response.status}`));
      err.status = response.status;
      throw err;
    }

    return payload;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('Tempo limite de conexão esgotado. Verifique sua rede e tente novamente.');
    }
    if (error instanceof Error) {
      error.message = redactSensitiveText(error.message);
      throw error;
    }
    throw new Error('Falha inesperada na comunicação de rede.');
  } finally {
    if (timer) clearTimeout(timer);
  }
}
