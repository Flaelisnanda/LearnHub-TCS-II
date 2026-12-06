// Seeds the LearnHub HD MP4 programming video lessons from `assets/videos/`
// directly into LocalStack S3 (`s3://learnhub-media/videos/`) with local fallback.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMediaStorage } from './mediaStorage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const ASSETS_VIDEOS_DIR = path.resolve(__dirname, '..', '..', 'assets', 'videos');

export const SAMPLE_TRACK_VIDEOS = {
  Mobile: {
    key: 'videos/trilha-mobile.mp4',
    localFile: path.join(ASSETS_VIDEOS_DIR, 'trilha-mobile.mp4'),
    durationLabel: '0:20 • HD MP4',
  },
  Backend: {
    key: 'videos/trilha-backend.mp4',
    localFile: path.join(ASSETS_VIDEOS_DIR, 'trilha-backend.mp4'),
    durationLabel: '0:20 • HD MP4',
  },
  'UI/UX': {
    key: 'videos/trilha-uiux.mp4',
    localFile: path.join(ASSETS_VIDEOS_DIR, 'trilha-uiux.mp4'),
    durationLabel: '0:20 • HD MP4',
  },
};

export function getTrackVideoSpec(category) {
  return SAMPLE_TRACK_VIDEOS[category] || SAMPLE_TRACK_VIDEOS.Mobile;
}

export async function ensureTrackVideoInStorage({
  storage,
  category,
  forceRefresh = false,
}) {
  const spec = getTrackVideoSpec(category);
  if (!forceRefresh) {
    const existing = await storage.getObject(spec.key);
    if (existing && existing.buffer && existing.buffer.length > 1024) {
      return { ...existing, key: spec.key, s3Uri: `s3://learnhub-media/${spec.key}` };
    }
  }

  if (!fs.existsSync(spec.localFile)) {
    throw new Error(`Arquivo de videoaula não encontrado: ${spec.localFile}`);
  }
  const buffer = fs.readFileSync(spec.localFile);
  const saved = await storage.putObject({
    key: spec.key,
    buffer,
    contentType: 'video/mp4',
  });
  return {
    buffer,
    contentType: 'video/mp4',
    provider: saved.provider,
    key: saved.key,
    s3Uri: saved.s3Uri,
  };
}

export async function seedAllTrackVideos({
  dataDir = DEFAULT_DATA_DIR,
  storage = null,
  forceRefresh = true,
} = {}) {
  const activeStorage = storage || createMediaStorage({ dataDir });
  const results = [];
  for (const [category, spec] of Object.entries(SAMPLE_TRACK_VIDEOS)) {
    const stored = await ensureTrackVideoInStorage({
      storage: activeStorage,
      category,
      forceRefresh,
    });
    results.push({
      category,
      key: spec.key,
      s3Uri: stored.s3Uri,
      provider: stored.provider,
      bytes: stored.buffer.length,
    });
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedAllTrackVideos({ forceRefresh: true })
    .then(results => {
      console.log('Videoaulas MP4 do LearnHub carregadas no storage:');
      for (const item of results) {
        console.log(`- [${item.category}] ${item.s3Uri} (${item.provider}, ${Math.round(item.bytes / 1024)} KB)`);
      }
    })
    .catch(err => {
      console.error('Erro ao carregar videoaulas:', err.message);
      process.exit(1);
    });
}
