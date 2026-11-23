// Tests for the native device resources (etapa 7).
// `capturePhoto` and `shareProgress` take their platform dependencies by
// injection, so every failure path (missing resource, denied permission,
// cancellation, oversized image, crash) is reproducible without a device.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// React Native and expo-image-picker cannot be imported by plain Node, so their
// import lines are replaced by stubs: the tests always inject the dependencies.
const loadWithStubs = async (path, stubs) => {
  let source = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const [pattern, replacement] of stubs) {
    assert.match(source, pattern, `stub not applied in ${path}`);
    source = source.replace(pattern, replacement);
  }
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
};

const photoModule = await loadWithStubs('../src/device/profilePhoto.js', [
  [/^import \{ Platform \} from 'react-native';$/m, "const Platform = { OS: 'ios' };"],
  [/^import \* as ImagePicker from 'expo-image-picker';$/m, 'const ImagePicker = null;'],
  [/^import \{ MAX_AVATAR_URI_LENGTH \} from '\.\.\/learningRepository';$/m, 'const MAX_AVATAR_URI_LENGTH = 1_500_000;'],
]);
const { capturePhoto, describeAvailability, isCameraAvailable, isPickerAvailable, MAX_PHOTO_BYTES, OUTCOME, PHOTO_SOURCE, requestPhotoPermission } = photoModule;

const shareModule = await loadWithStubs('../src/device/shareProgress.js', [
  [/^import \{ Platform, Share \} from 'react-native';$/m, "const Platform = { OS: 'ios' };\nconst Share = null;"],
]);
const { buildProgressSummary, shareProgress, SHARE_OUTCOME } = shareModule;

const { courses } = await import(
  `data:text/javascript;base64,${Buffer.from(await readFile(new URL('../src/mockData.js', import.meta.url))).toString('base64')}`
);

const granted = { granted: true, status: 'granted', canAskAgain: true };
const asset = (extra = {}) => ({ uri: 'file:///tmp/photo.jpg', width: 800, height: 800, mimeType: 'image/jpeg', fileSize: 42_000, base64: 'QUJD', ...extra });

const pickerStub = (overrides = {}) => ({
  requestCameraPermissionsAsync: async () => granted,
  requestMediaLibraryPermissionsAsync: async () => granted,
  launchCameraAsync: async () => ({ canceled: false, assets: [asset()] }),
  launchImageLibraryAsync: async () => ({ canceled: false, assets: [asset()] }),
  ...overrides,
});

const nativeDeps = (overrides = {}) => ({ picker: pickerStub(overrides), platformOS: 'ios', now: () => '2026-11-23T10:00:00.000Z' });

// --- availability -----------------------------------------------------------

test('the resource is reported as unavailable when the native module is missing', async () => {
  const deps = { picker: null, platformOS: 'ios' };
  assert.equal(isPickerAvailable(deps), false);
  assert.equal(isCameraAvailable(deps), false);

  const availability = describeAvailability(deps);
  assert.equal(availability.available, false);
  assert.match(availability.message, /não está disponível/);

  const outcome = await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
  assert.equal(outcome.outcome, OUTCOME.UNAVAILABLE);
  assert.equal(outcome.photo, null);
});

test('on a web browser without a camera only the gallery is offered', async () => {
  const deps = { picker: pickerStub(), platformOS: 'web', navigator: {} };
  assert.equal(isPickerAvailable(deps), true);
  assert.equal(isCameraAvailable(deps), false);
  assert.equal(describeAvailability(deps).camera, false);

  const blocked = await capturePhoto(PHOTO_SOURCE.CAMERA, deps);
  assert.equal(blocked.outcome, OUTCOME.UNAVAILABLE);
  assert.match(blocked.message, /câmera/);

  const picked = await capturePhoto(PHOTO_SOURCE.LIBRARY, { ...deps, now: () => '2026-11-23T10:00:00.000Z' });
  assert.equal(picked.outcome, OUTCOME.SELECTED, 'the gallery still works on web');
});

test('a web browser exposing getUserMedia is offered the camera', () => {
  const deps = { picker: pickerStub(), platformOS: 'web', navigator: { mediaDevices: { getUserMedia: () => {} } } };
  assert.equal(isCameraAvailable(deps), true);
  assert.deepEqual(describeAvailability(deps), { available: true, camera: true, message: '' });
});

// --- permissions ------------------------------------------------------------

test('each source requests the permission that belongs to it', async () => {
  const asked = [];
  const deps = nativeDeps({
    requestCameraPermissionsAsync: async () => { asked.push('camera'); return granted; },
    requestMediaLibraryPermissionsAsync: async () => { asked.push('library'); return granted; },
  });
  await capturePhoto(PHOTO_SOURCE.CAMERA, deps);
  await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
  assert.deepEqual(asked, ['camera', 'library']);
});

test('a denied permission is reported without blocking the rest of the app', async () => {
  const deps = nativeDeps({ requestCameraPermissionsAsync: async () => ({ granted: false, status: 'denied', canAskAgain: true }) });
  const outcome = await capturePhoto(PHOTO_SOURCE.CAMERA, deps);
  assert.equal(outcome.outcome, OUTCOME.DENIED);
  assert.equal(outcome.photo, null);
  assert.match(outcome.message, /opcional/);
});

test('a permanently blocked permission points the user to the system settings', async () => {
  const deps = nativeDeps({ requestMediaLibraryPermissionsAsync: async () => ({ granted: false, status: 'denied', canAskAgain: false }) });
  const outcome = await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
  assert.equal(outcome.outcome, OUTCOME.DENIED);
  assert.match(outcome.message, /configurações do sistema/);
});

test('a crash while checking the permission does not propagate to the UI', async () => {
  const deps = nativeDeps({ requestCameraPermissionsAsync: async () => { throw new Error('permission bridge failed'); } });
  const outcome = await capturePhoto(PHOTO_SOURCE.CAMERA, deps);
  assert.equal(outcome.outcome, OUTCOME.FAILED);
  assert.match(outcome.message, /permissão/);
});

test('a platform without the permission API is treated as unavailable', async () => {
  const picker = pickerStub();
  delete picker.requestCameraPermissionsAsync;
  const response = await requestPhotoPermission(PHOTO_SOURCE.CAMERA, { picker });
  assert.deepEqual(response, { granted: false, status: 'unavailable', canAskAgain: false });

  const outcome = await capturePhoto(PHOTO_SOURCE.CAMERA, { picker, platformOS: 'ios' });
  assert.equal(outcome.outcome, OUTCOME.UNAVAILABLE);
});

// --- capture ----------------------------------------------------------------

test('a successful capture returns a persistable data URI with its metadata', async () => {
  const outcome = await capturePhoto(PHOTO_SOURCE.CAMERA, nativeDeps());
  assert.equal(outcome.outcome, OUTCOME.SELECTED);
  assert.equal(outcome.photo.uri, 'data:image/jpeg;base64,QUJD');
  assert.equal(outcome.photo.source, PHOTO_SOURCE.CAMERA);
  assert.equal(outcome.photo.width, 800);
  assert.equal(outcome.photo.bytes, 42_000);
  assert.equal(outcome.photo.updatedAt, '2026-11-23T10:00:00.000Z');
});

test('without base64 the capture falls back to the local file URI', async () => {
  const deps = nativeDeps({ launchCameraAsync: async () => ({ canceled: false, assets: [asset({ base64: null })] }) });
  const outcome = await capturePhoto(PHOTO_SOURCE.CAMERA, deps);
  assert.equal(outcome.outcome, OUTCOME.SELECTED);
  assert.equal(outcome.photo.uri, 'file:///tmp/photo.jpg');
});

test('cancelling is not an error and keeps the current photo', async () => {
  const deps = nativeDeps({ launchImageLibraryAsync: async () => ({ canceled: true, assets: null }) });
  const outcome = await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
  assert.equal(outcome.outcome, OUTCOME.CANCELED);
  assert.equal(outcome.photo, null);
  assert.match(outcome.message, /permaneceu como estava/);
});

test('a crash in the system UI is reported as a failure', async () => {
  const deps = nativeDeps({ launchCameraAsync: async () => { throw new Error('camera busy'); } });
  const outcome = await capturePhoto(PHOTO_SOURCE.CAMERA, deps);
  assert.equal(outcome.outcome, OUTCOME.FAILED);
  assert.match(outcome.message, /câmera/);
});

test('an empty answer from the resource is reported as a failure', async () => {
  for (const response of [{ canceled: false, assets: [] }, { canceled: false, assets: null }, undefined]) {
    const deps = nativeDeps({ launchImageLibraryAsync: async () => response });
    const outcome = await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
    assert.ok([OUTCOME.FAILED, OUTCOME.CANCELED].includes(outcome.outcome));
    assert.equal(outcome.photo, null);
  }
});

test('an image above the limit is refused before reaching storage', async () => {
  const deps = nativeDeps({ launchImageLibraryAsync: async () => ({ canceled: false, assets: [asset({ fileSize: 9_000_000 })] }) });
  const outcome = await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
  assert.equal(outcome.outcome, OUTCOME.FAILED);
  assert.match(outcome.message, /excede o limite/);
  assert.ok(MAX_PHOTO_BYTES < 1_500_000);
});

test('without fileSize the size is estimated from the base64 payload', async () => {
  const deps = {
    ...nativeDeps({
      launchImageLibraryAsync: async () => ({ canceled: false, assets: [asset({ fileSize: undefined, base64: 'A'.repeat(4_000) })] }),
    }),
    maxBytes: 1_000,
  };
  const outcome = await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
  assert.equal(outcome.outcome, OUTCOME.FAILED);
  assert.match(outcome.message, /excede o limite/);
});

test('an unreadable image is refused', async () => {
  const deps = nativeDeps({ launchImageLibraryAsync: async () => ({ canceled: false, assets: [{ width: 10, height: 10 }] }) });
  const outcome = await capturePhoto(PHOTO_SOURCE.LIBRARY, deps);
  assert.equal(outcome.outcome, OUTCOME.FAILED);
  assert.match(outcome.message, /não pôde ser lida/);
});

// --- share sheet ------------------------------------------------------------

test('the shared summary is built from the global state', () => {
  const summary = buildProgressSummary({
    profile: { displayName: 'Flaelisnanda' },
    enrolled: [1],
    completed: { 1: [0, 1] },
    courses,
  });
  assert.match(summary, /Flaelisnanda/);
  assert.match(summary, /50%/);
  assert.match(summary, /React Native do Zero/);

  const empty = buildProgressSummary({ profile: {}, enrolled: [], completed: {}, courses });
  assert.match(empty, /Um aluno do LearnHub/);
});

test('the native share sheet reports sharing and cancellation', async () => {
  const shared = await shareProgress('resumo', { platformOS: 'ios', share: { share: async () => ({ action: 'sharedAction' }) } });
  assert.equal(shared.outcome, SHARE_OUTCOME.SHARED);

  const dismissed = await shareProgress('resumo', { platformOS: 'ios', share: { share: async () => ({ action: 'dismissedAction' }) } });
  assert.equal(dismissed.outcome, SHARE_OUTCOME.DISMISSED);

  const failed = await shareProgress('resumo', { platformOS: 'ios', share: { share: async () => { throw new Error('no sheet'); } } });
  assert.equal(failed.outcome, SHARE_OUTCOME.FAILED);

  const missing = await shareProgress('resumo', { platformOS: 'ios', share: {} });
  assert.equal(missing.outcome, SHARE_OUTCOME.UNAVAILABLE);
});

test('on web the share falls back to the clipboard and then to a message', async () => {
  let copied = null;
  const clipboard = { clipboard: { writeText: async text => { copied = text; } } };

  const shared = await shareProgress('resumo', { platformOS: 'web', navigator: { share: async () => {} } });
  assert.equal(shared.outcome, SHARE_OUTCOME.SHARED);

  const aborted = await shareProgress('resumo', {
    platformOS: 'web',
    navigator: { share: async () => { throw Object.assign(new Error('abort'), { name: 'AbortError' }); } },
  });
  assert.equal(aborted.outcome, SHARE_OUTCOME.DISMISSED);

  const rejected = await shareProgress('resumo', {
    platformOS: 'web',
    navigator: { share: async () => { throw new Error('not allowed'); }, ...clipboard },
  });
  assert.equal(rejected.outcome, SHARE_OUTCOME.COPIED);
  assert.equal(copied, 'resumo');

  const noShare = await shareProgress('resumo', { platformOS: 'web', navigator: clipboard });
  assert.equal(noShare.outcome, SHARE_OUTCOME.COPIED);

  const broken = await shareProgress('resumo', {
    platformOS: 'web',
    navigator: { clipboard: { writeText: async () => { throw new Error('blocked'); } } },
  });
  assert.equal(broken.outcome, SHARE_OUTCOME.FAILED);

  const nothing = await shareProgress('resumo', { platformOS: 'web', navigator: {} });
  assert.equal(nothing.outcome, SHARE_OUTCOME.UNAVAILABLE);
});

test('an empty summary is never sent to the device', async () => {
  const outcome = await shareProgress('  ', { platformOS: 'ios', share: { share: async () => ({ action: 'sharedAction' }) } });
  assert.equal(outcome.outcome, SHARE_OUTCOME.FAILED);
});
