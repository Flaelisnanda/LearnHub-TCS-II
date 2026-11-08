const DEFAULT_API_URL = 'http://localhost:3001/api';

export function createRemoteStorage(baseUrl = process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL) {
  return {
    async getItem(key) {
      const response = await fetch(`${baseUrl}/learning`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const payload = await response.json();
      return JSON.stringify(payload ?? { version: 1, enrolled: [], completed: {}, planId: null });
    },

    async setItem(key, value) {
      const response = await fetch(`${baseUrl}/learning`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      return response.json();
    },
  };
}
