import { resolveAppConfig } from '../../config/env.js';
import { secureFetchJson } from '../../security/secureHttp.js';
import { isValidTokenFormat } from '../../security/tokenManager.js';

let activeToken = null;
let onUnauthorizedCallback = null;

export function setApiAuthToken(token) {
  activeToken = isValidTokenFormat(token) ? token : null;
}

export function getApiAuthToken() {
  return activeToken;
}

export function setOnUnauthorized(handler) {
  onUnauthorizedCallback = typeof handler === 'function' ? handler : null;
}

export function createRemoteStorage({
  baseUrl,
  fetchImpl = fetch,
} = {}) {
  const resolveBase = () => baseUrl || resolveAppConfig().apiBaseUrl;

  return {
    async getItem(_key) {
      try {
        const payload = await secureFetchJson(`${resolveBase()}/learning`, {
          method: 'GET',
          token: activeToken,
          allowLocalHttp: true,
          timeoutMs: resolveAppConfig().httpTimeoutMs,
          fetchImpl,
        });
        return JSON.stringify(payload ?? { version: 1, enrolled: [], completed: {}, planId: null });
      } catch (error) {
        if (error?.status === 401 && onUnauthorizedCallback) {
          onUnauthorizedCallback();
        }
        throw error;
      }
    },

    async setItem(key, value) {
      try {
        return await secureFetchJson(`${resolveBase()}/learning`, {
          method: 'PUT',
          token: activeToken,
          body: { key, value },
          allowLocalHttp: true,
          timeoutMs: resolveAppConfig().httpTimeoutMs,
          fetchImpl,
        });
      } catch (error) {
        if (error?.status === 401 && onUnauthorizedCallback) {
          onUnauthorizedCallback();
        }
        throw error;
      }
    },
  };
}
