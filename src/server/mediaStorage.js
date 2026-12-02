// Hybrid S3 Object Storage (LocalStack AWS S3 via AWS Signature V4) with
// automatic fallback to local disk (`data/media`) when Docker/LocalStack is off.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function hmac(key, data, encoding) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest(encoding);
}

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function buildSigV4Headers({
  method,
  urlObj,
  region,
  accessKeyId,
  secretAccessKey,
  payloadBuffer = Buffer.alloc(0),
  contentType = '',
  now = new Date(),
}) {
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(payloadBuffer);
  const host = urlObj.host;

  const canonicalHeadersMap = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) {
    canonicalHeadersMap['content-type'] = contentType;
  }

  const sortedHeaderKeys = Object.keys(canonicalHeadersMap).sort();
  const canonicalHeaders = sortedHeaderKeys.map(k => `${k}:${canonicalHeadersMap[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    method.toUpperCase(),
    urlObj.pathname,
    urlObj.searchParams.toString(),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(Buffer.from(canonicalRequest, 'utf8')),
  ].join('\n');

  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmac(kSigning, stringToSign, 'hex');

  const headers = {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (contentType) {
    headers['Content-Type'] = contentType;
  }
  return headers;
}

export function sanitizeStorageKey(rawKey) {
  const cleaned = String(rawKey ?? '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\.\.+/g, '')
    .replace(/[^a-zA-Z0-9._/-]/g, '-')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned || cleaned.length > 180) {
    throw new Error('Chave de arquivo inválida.');
  }
  return cleaned;
}

export function createMediaStorage({
  dataDir,
  s3Endpoint = process.env.S3_ENDPOINT || 'http://localhost:4566',
  bucket = process.env.S3_BUCKET || 'learnhub-media',
  region = process.env.S3_REGION || 'us-east-1',
  accessKeyId = process.env.AWS_ACCESS_KEY_ID || 'test',
  secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || 'test',
  enableS3 = process.env.DISABLE_S3 !== '1',
  fetchImpl = fetch,
} = {}) {
  const mediaDir = path.join(dataDir, 'media');
  const metaPath = path.join(dataDir, 'media-meta.json');
  const cleanEndpoint = String(s3Endpoint || '').replace(/\/+$/, '');
  let bucketEnsured = false;
  let lastS3Online = false;
  let lastCheckedAt = 0;

  function loadMeta() {
    try {
      if (!fs.existsSync(metaPath)) return {};
      return JSON.parse(fs.readFileSync(metaPath, 'utf8')) || {};
    } catch {
      return {};
    }
  }

  function saveMeta(meta) {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
  }

  async function probeS3(force = false) {
    if (!enableS3 || !cleanEndpoint) return false;
    const now = Date.now();
    if (!force && now - lastCheckedAt < 5000) {
      return lastS3Online;
    }
    lastCheckedAt = now;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 900);
    try {
      const healthRes = await fetchImpl(`${cleanEndpoint}/_localstack/health`, {
        method: 'GET',
        signal: controller.signal,
      });
      lastS3Online = healthRes.ok;
      if (lastS3Online && !bucketEnsured) {
        await ensureBucket();
      }
      return lastS3Online;
    } catch {
      lastS3Online = false;
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function s3Request(method, objectKey = '', bodyBuffer = Buffer.alloc(0), contentType = '') {
    const encodedPath = objectKey
      ? `/${bucket}/${objectKey.split('/').map(encodeURIComponent).join('/')}`
      : `/${bucket}`;
    const urlObj = new URL(`${cleanEndpoint}${encodedPath}`);
    const headers = buildSigV4Headers({
      method,
      urlObj,
      region,
      accessKeyId,
      secretAccessKey,
      payloadBuffer: bodyBuffer,
      contentType,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      return await fetchImpl(urlObj.toString(), {
        method,
        headers,
        body: method === 'PUT' && bodyBuffer.length > 0 ? bodyBuffer : undefined,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async function ensureBucket() {
    try {
      const head = await s3Request('HEAD');
      if (head.status === 404) {
        await s3Request('PUT');
      }
      bucketEnsured = true;
    } catch {
      bucketEnsured = false;
    }
  }

  function saveLocalCopy(key, buffer, contentType) {
    const targetPath = path.join(mediaDir, ...key.split('/'));
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(targetPath, buffer);
    const meta = loadMeta();
    meta[key] = {
      contentType,
      size: buffer.length,
      updatedAt: new Date().toISOString(),
    };
    saveMeta(meta);
  }

  return {
    async getStatus() {
      const s3Online = await probeS3(true);
      return {
        provider: s3Online ? 'localstack-s3' : 'local-fallback',
        s3Online,
        bucket,
        endpoint: cleanEndpoint,
      };
    },

    async putObject({ key, buffer, contentType = 'application/octet-stream' }) {
      const safeKey = sanitizeStorageKey(key);
      const dataBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

      // Always keep local mirror for resilience + upload to S3 when LocalStack is running
      saveLocalCopy(safeKey, dataBuffer, contentType);

      let storedIn = 'local-fallback';
      if (await probeS3()) {
        try {
          await ensureBucket();
          const putRes = await s3Request('PUT', safeKey, dataBuffer, contentType);
          if (putRes.ok) {
            storedIn = 'localstack-s3';
          }
        } catch {
          storedIn = 'local-fallback';
        }
      }

      return {
        key: safeKey,
        bucket,
        provider: storedIn,
        size: dataBuffer.length,
        contentType,
        s3Uri: `s3://${bucket}/${safeKey}`,
      };
    },

    async getObject(rawKey) {
      const safeKey = sanitizeStorageKey(rawKey);
      const meta = loadMeta()[safeKey] || {};

      if (await probeS3()) {
        try {
          const s3Res = await s3Request('GET', safeKey);
          if (s3Res.ok) {
            const arrBuf = await s3Res.arrayBuffer();
            return {
              buffer: Buffer.from(arrBuf),
              contentType: s3Res.headers.get('content-type') || meta.contentType || 'application/octet-stream',
              provider: 'localstack-s3',
            };
          }
        } catch {
          // Fall through to local mirror
        }
      }

      const localPath = path.join(mediaDir, ...safeKey.split('/'));
      if (!fs.existsSync(localPath)) return null;
      return {
        buffer: fs.readFileSync(localPath),
        contentType: meta.contentType || (safeKey.endsWith('.pdf') ? 'application/pdf' : 'video/mp4'),
        provider: 'local-fallback',
      };
    },
  };
}
