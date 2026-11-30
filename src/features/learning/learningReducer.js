// Pure global-state layer for the learning domain. Free of React and I/O so it
// can be imported directly by Node unit tests with code coverage enabled.
import { emptyLearning, emptyProfile, MAX_DISPLAY_NAME_LENGTH } from './learningRepository.js';

export const FILTER_CATEGORIES = ['Todos', 'Mobile', 'Backend', 'UI/UX'];
export const DEFAULT_CATEGORY = 'Todos';

export const DEVICE_STATUS = { IDLE: 'idle', WORKING: 'working', DONE: 'done', PROBLEM: 'problem' };

const emptyDeviceSlice = () => ({ status: DEVICE_STATUS.IDLE, message: '' });

export function createInitialState() {
  return {
    persisted: emptyLearning(),
    filters: { query: '', category: DEFAULT_CATEGORY },
    status: 'loading', // loading | ready | error
    busy: false,
    error: '',
    notice: '',
    device: { photo: emptyDeviceSlice(), share: emptyDeviceSlice() },
  };
}

const withDevice = (state, slice, patch) => ({
  ...state,
  device: { ...state.device, [slice]: { status: patch.status, message: patch.message ?? '' } },
});

export function learningReducer(state, action) {
  switch (action.type) {
    case 'load/start':
      return { ...state, status: state.status === 'ready' ? 'ready' : 'loading', error: '' };
    case 'load/success':
      return { ...state, persisted: action.persisted, status: 'ready', error: '' };
    case 'load/failure':
      return { ...state, status: 'error', error: action.message };

    case 'save/start':
      return { ...state, busy: true, error: '' };
    case 'save/success':
      return { ...state, busy: false, error: '', persisted: action.persisted, notice: action.notice ?? state.notice };
    case 'save/failure':
      return { ...state, busy: false, error: action.message };

    case 'filters/query':
      return { ...state, filters: { ...state.filters, query: action.query } };
    case 'filters/category':
      return { ...state, filters: { ...state.filters, category: action.category } };
    case 'filters/reset':
      return { ...state, filters: { query: '', category: DEFAULT_CATEGORY } };

    case 'notice/set':
      return { ...state, notice: action.notice };
    case 'notice/clear':
      return { ...state, notice: '' };

    case 'device/photo':
      return withDevice(state, 'photo', action);
    case 'device/share':
      return withDevice(state, 'share', action);

    default:
      return state;
  }
}

export function enrollCourse(persisted, courseId) {
  if (persisted.enrolled.includes(courseId)) return persisted;
  return { ...persisted, enrolled: [...persisted.enrolled, courseId] };
}

export function completeModule(persisted, course, moduleIndex) {
  if (!persisted.enrolled.includes(course.id)) return persisted;
  const done = persisted.completed[course.id] || [];
  if (done.includes(moduleIndex)) return persisted;
  return { ...persisted, completed: { ...persisted.completed, [course.id]: [...done, moduleIndex] } };
}

export function removeCourse(persisted, courseId) {
  const completed = { ...persisted.completed };
  delete completed[courseId];
  return { ...persisted, enrolled: persisted.enrolled.filter(id => id !== courseId), completed };
}

export function selectPlan(persisted, planId) {
  if (persisted.planId === planId) return persisted;
  return { ...persisted, planId };
}

export function setDisplayName(persisted, displayName) {
  const profile = persisted.profile ?? emptyProfile();
  return { ...persisted, profile: { ...profile, displayName: String(displayName).slice(0, MAX_DISPLAY_NAME_LENGTH) } };
}

export function setAvatar(persisted, photo) {
  const profile = persisted.profile ?? emptyProfile();
  return {
    ...persisted,
    profile: { ...profile, avatarUri: photo.uri, avatarSource: photo.source, avatarUpdatedAt: photo.updatedAt },
  };
}

export function clearAvatar(persisted) {
  const profile = persisted.profile ?? emptyProfile();
  return { ...persisted, profile: { ...profile, avatarUri: null, avatarSource: null, avatarUpdatedAt: null } };
}

const normalize = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function selectVisibleCourses(courses, filters) {
  const term = normalize(filters.query.trim());
  return courses.filter(
    course =>
      (filters.category === DEFAULT_CATEGORY || course.category === filters.category) &&
      normalize(`${course.title} ${course.category} ${course.description}`).includes(term),
  );
}

export function selectCoursePercentage(persisted, course) {
  const done = persisted.completed[course.id] || [];
  return Math.round((done.length / course.modules.length) * 100);
}

export function selectAverageProgress(persisted, courses) {
  const mine = courses.filter(course => persisted.enrolled.includes(course.id));
  if (!mine.length) return 0;
  return Math.round(mine.reduce((total, course) => total + selectCoursePercentage(persisted, course), 0) / mine.length);
}

export function selectInitials(profile) {
  const name = profile?.displayName?.trim();
  if (!name) return 'LH';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');
}
