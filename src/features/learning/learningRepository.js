// Pure domain validation and repository for learner enrollments, module completion,
// plan selection and learner profile. Free of React and platform dependencies.
export const STORAGE_KEY = '@learnhub/learning-v1';

export const MAX_AVATAR_URI_LENGTH = 1_500_000;
export const MAX_DISPLAY_NAME_LENGTH = 60;
export const AVATAR_SOURCES = ['camera', 'library'];
const AVATAR_URI_SCHEMES = [
  'data:image/',
  'file:',
  'content:',
  'blob:',
  'ph://',
  'assets-library://',
  'https://',
];

export const emptyProfile = () => ({
  displayName: '',
  avatarUri: null,
  avatarSource: null,
  avatarUpdatedAt: null,
});

export const emptyLearning = () => ({
  version: 1,
  enrolled: [],
  completed: {},
  planId: null,
  profile: emptyProfile(),
});

export function isSupportedAvatarUri(uri) {
  return (
    typeof uri === 'string' &&
    uri.length > 0 &&
    uri.length <= MAX_AVATAR_URI_LENGTH &&
    AVATAR_URI_SCHEMES.some(scheme => uri.startsWith(scheme))
  );
}

export function validateProfile(profile) {
  if (profile === undefined || profile === null) return emptyProfile();
  if (typeof profile !== 'object' || Array.isArray(profile)) {
    throw new Error('Invalid profile');
  }

  const { displayName = '', avatarUri = null, avatarSource = null, avatarUpdatedAt = null } = profile;

  if (typeof displayName !== 'string' || displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    throw new Error('Invalid profile name');
  }
  if (avatarUri === null) {
    if (avatarSource !== null || avatarUpdatedAt !== null) {
      throw new Error('Invalid avatar metadata');
    }
    return { displayName, avatarUri: null, avatarSource: null, avatarUpdatedAt: null };
  }
  if (!isSupportedAvatarUri(avatarUri)) throw new Error('Invalid avatar reference');
  if (!AVATAR_SOURCES.includes(avatarSource)) throw new Error('Invalid avatar source');
  if (typeof avatarUpdatedAt !== 'string' || Number.isNaN(Date.parse(avatarUpdatedAt))) {
    throw new Error('Invalid avatar timestamp');
  }
  return { displayName, avatarUri, avatarSource, avatarUpdatedAt };
}

export function validateLearning(data, coursesSource, plans) {
  const courses = typeof coursesSource === 'function' ? coursesSource() : coursesSource;
  if (
    !data ||
    data.version !== 1 ||
    !Array.isArray(data.enrolled) ||
    !data.completed ||
    typeof data.completed !== 'object' ||
    Array.isArray(data.completed) ||
    !(data.planId === null || plans.some(plan => plan.id === data.planId))
  ) {
    throw new Error('Invalid learning data');
  }
  const unique = values => new Set(values).size === values.length;
  if (!unique(data.enrolled) || data.enrolled.some(id => !courses.some(course => course.id === id))) {
    throw new Error('Invalid enrollment');
  }
  for (const [id, modules] of Object.entries(data.completed)) {
    const course = courses.find(item => String(item.id) === id);
    if (
      !course ||
      !data.enrolled.includes(course.id) ||
      !Array.isArray(modules) ||
      !unique(modules) ||
      modules.some(index => !Number.isInteger(index) || index < 0 || index >= course.modules.length)
    ) {
      throw new Error('Invalid module completion');
    }
  }
  return { ...data, profile: validateProfile(data.profile) };
}

export function createLearningRepository(storage, coursesSource, plans) {
  return {
    async load() {
      const raw = await storage.getItem(STORAGE_KEY);
      return raw === null ? emptyLearning() : validateLearning(JSON.parse(raw), coursesSource, plans);
    },
    async save(data) {
      const snapshot = validateLearning(data, coursesSource, plans);
      await storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      return snapshot;
    },
  };
}
