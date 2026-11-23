// Tests for the global state layer (etapa 7).
// `src/state/learningReducer.js` is pure and React-free, so the shared state can
// be exercised in Node without a device or a renderer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const loadModule = async path =>
  import(`data:text/javascript;base64,${Buffer.from(await readFile(new URL(path, import.meta.url))).toString('base64')}`);

const { courses, plans } = await loadModule('../src/mockData.js');

// The reducer imports from '../learningRepository', which the data: URL cannot
// resolve, so the repository is inlined into the module source for the test.
const repositorySource = await readFile(new URL('../src/learningRepository.js', import.meta.url), 'utf8');
const reducerSource = (await readFile(new URL('../src/state/learningReducer.js', import.meta.url), 'utf8'))
  .replace(/^import \{[^}]*\} from '\.\.\/learningRepository';$/m, repositorySource);
const state = await import(`data:text/javascript;base64,${Buffer.from(reducerSource).toString('base64')}`);

const {
  clearAvatar, completeModule, createInitialState, DEFAULT_CATEGORY, DEVICE_STATUS, enrollCourse,
  learningReducer, removeCourse, selectAverageProgress, selectCoursePercentage, selectInitials,
  selectPlan, selectVisibleCourses, setAvatar, setDisplayName, validateLearning,
} = state;

const photo = { uri: 'data:image/jpeg;base64,QUJD', source: 'camera', updatedAt: '2026-11-23T10:00:00.000Z' };
const valid = snapshot => validateLearning(snapshot, courses, plans);

test('the initial global state exposes the persisted, session and device slices', () => {
  const initial = createInitialState();
  assert.equal(initial.status, 'loading');
  assert.deepEqual(initial.filters, { query: '', category: DEFAULT_CATEGORY });
  assert.deepEqual(initial.persisted.enrolled, []);
  assert.deepEqual(initial.persisted.profile, { displayName: '', avatarUri: null, avatarSource: null, avatarUpdatedAt: null });
  assert.equal(initial.device.photo.status, DEVICE_STATUS.IDLE);
  assert.equal(initial.device.share.status, DEVICE_STATUS.IDLE);
});

test('filters are global state and are shared instead of belonging to one screen', () => {
  let current = createInitialState();
  current = learningReducer(current, { type: 'filters/category', category: 'Backend' });
  current = learningReducer(current, { type: 'filters/query', query: 'node' });
  assert.deepEqual(current.filters, { query: 'node', category: 'Backend' });

  const visible = selectVisibleCourses(courses, current.filters);
  assert.equal(visible.length, 1);
  assert.equal(visible[0].category, 'Backend');

  current = learningReducer(current, { type: 'filters/reset' });
  assert.deepEqual(current.filters, { query: '', category: DEFAULT_CATEGORY });
  assert.equal(selectVisibleCourses(courses, current.filters).length, courses.length);
});

test('search ignores case and accents', () => {
  const found = selectVisibleCourses(courses, { query: 'INTERFACES', category: DEFAULT_CATEGORY });
  assert.equal(found.length, 1);
  assert.equal(found[0].category, 'UI/UX');
  assert.equal(selectVisibleCourses(courses, { query: 'modulos', category: 'Mobile' }).length, 0);
});

test('a state change is only published after storage confirms the snapshot', () => {
  const initial = createInitialState();
  const saving = learningReducer(initial, { type: 'save/start' });
  assert.equal(saving.busy, true);
  assert.deepEqual(saving.persisted, initial.persisted);

  const failed = learningReducer(saving, { type: 'save/failure', message: 'falhou' });
  assert.equal(failed.busy, false);
  assert.equal(failed.error, 'falhou');
  assert.deepEqual(failed.persisted, initial.persisted, 'a failed write must not change the global state');

  const next = valid({ ...initial.persisted, enrolled: [1] });
  const saved = learningReducer(saving, { type: 'save/success', persisted: next, notice: 'salvo' });
  assert.deepEqual(saved.persisted.enrolled, [1]);
  assert.equal(saved.notice, 'salvo');
  assert.equal(saved.busy, false);
});

test('domain transitions are pure and produce snapshots the repository accepts', () => {
  const start = createInitialState().persisted;

  const enrolled = enrollCourse(start, 1);
  assert.deepEqual(start.enrolled, [], 'the input snapshot is not mutated');
  assert.deepEqual(valid(enrolled).enrolled, [1]);
  assert.equal(enrollCourse(enrolled, 1), enrolled, 'enrolling twice is a no-op');

  const completed = completeModule(enrolled, courses[0], 0);
  assert.deepEqual(valid(completed).completed, { 1: [0] });
  assert.equal(completeModule(completed, courses[0], 0), completed, 'completing twice is a no-op');
  assert.equal(completeModule(start, courses[0], 0), start, 'a course that is not enrolled cannot progress');
  assert.equal(selectCoursePercentage(completed, courses[0]), 25);

  const planned = selectPlan(completed, plans[1].id);
  assert.equal(valid(planned).planId, plans[1].id);
  assert.equal(selectPlan(planned, plans[1].id), planned);

  const removed = removeCourse(planned, 1);
  assert.deepEqual(valid(removed), { ...valid(start), planId: plans[1].id });
});

test('average progress is derived from the global state, never stored', () => {
  let snapshot = createInitialState().persisted;
  assert.equal(selectAverageProgress(snapshot, courses), 0);

  snapshot = enrollCourse(snapshot, 1);
  snapshot = enrollCourse(snapshot, 2);
  snapshot = completeModule(snapshot, courses[0], 0);
  snapshot = completeModule(snapshot, courses[0], 1);
  valid(snapshot);

  assert.equal(selectCoursePercentage(snapshot, courses[0]), 50);
  assert.equal(selectCoursePercentage(snapshot, courses[1]), 0);
  assert.equal(selectAverageProgress(snapshot, courses), 25);
});

test('the profile photo taken from the device becomes part of the global snapshot', () => {
  const start = createInitialState().persisted;

  const named = setDisplayName(start, 'Flaelisnanda Dacio');
  assert.equal(valid(named).profile.displayName, 'Flaelisnanda Dacio');
  assert.equal(selectInitials(named.profile), 'FD');
  assert.equal(selectInitials(start.profile), 'LH', 'without a name the avatar falls back to the app initials');

  const withPhoto = setAvatar(named, photo);
  const savedProfile = valid(withPhoto).profile;
  assert.equal(savedProfile.avatarUri, photo.uri);
  assert.equal(savedProfile.avatarSource, 'camera');
  assert.equal(savedProfile.avatarUpdatedAt, photo.updatedAt);
  assert.equal(named.profile.avatarUri, null, 'the previous snapshot is untouched');

  const cleared = clearAvatar(withPhoto);
  assert.deepEqual(valid(cleared).profile, { displayName: 'Flaelisnanda Dacio', avatarUri: null, avatarSource: null, avatarUpdatedAt: null });
});

test('a long name is truncated instead of producing a snapshot storage would reject', () => {
  const snapshot = setDisplayName(createInitialState().persisted, 'x'.repeat(200));
  assert.equal(snapshot.profile.displayName.length, 60);
  valid(snapshot);
});

test('the device slices record the outcome of the camera and of the share sheet', () => {
  let current = createInitialState();
  current = learningReducer(current, { type: 'device/photo', status: DEVICE_STATUS.WORKING, message: 'Abrindo a câmera do dispositivo...' });
  assert.equal(current.device.photo.status, DEVICE_STATUS.WORKING);
  assert.equal(current.device.share.status, DEVICE_STATUS.IDLE, 'the slices are independent');

  current = learningReducer(current, { type: 'device/photo', status: DEVICE_STATUS.PROBLEM, message: 'Permissão negada.' });
  assert.deepEqual(current.device.photo, { status: DEVICE_STATUS.PROBLEM, message: 'Permissão negada.' });

  current = learningReducer(current, { type: 'device/share', status: DEVICE_STATUS.DONE });
  assert.deepEqual(current.device.share, { status: DEVICE_STATUS.DONE, message: '' });
});

test('an unknown action leaves the global state untouched', () => {
  const initial = createInitialState();
  assert.equal(learningReducer(initial, { type: 'nope' }), initial);
});

test('a read failure keeps the state in error without discarding the stored data', () => {
  const current = learningReducer(createInitialState(), { type: 'load/failure', message: 'leitura falhou' });
  assert.equal(current.status, 'error');
  assert.equal(current.error, 'leitura falhou');
});
