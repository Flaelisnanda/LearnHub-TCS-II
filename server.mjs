import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3001;

const courses = [
  {
    id: 1,
    title: 'React Native do Zero',
    category: 'Mobile',
    modules: ['Fundamentos do Expo', 'Navegação', 'Cards e Listas', 'Persistência local'],
  },
  {
    id: 2,
    title: 'API REST com Node.js',
    category: 'Backend',
    modules: ['Express e rotas', 'Autenticação JWT', 'SQLite e Prisma', 'Deploy local'],
  },
  {
    id: 3,
    title: 'Design de Interfaces para Web',
    category: 'UI/UX',
    modules: ['Layout funcional', 'Tipografia', 'Cores e contrastes', 'Prototipação'],
  },
];

const plans = [
  { id: 1, name: 'Mensal', price: 'R$ 29,90' },
  { id: 2, name: 'Anual', price: 'R$ 239,90' },
  { id: 3, name: 'Premium', price: 'R$ 99,90' },
];

const AVATAR_SOURCES = ['camera', 'library'];
const MAX_AVATAR_URI_LENGTH = 1_500_000;
const MAX_DISPLAY_NAME_LENGTH = 60;

const emptyProfile = () => ({ displayName: '', avatarUri: null, avatarSource: null, avatarUpdatedAt: null });
const emptyLearning = () => ({ version: 1, enrolled: [], completed: {}, planId: null, profile: emptyProfile() });

// Mirrors src/learningRepository.js: the learner profile (name and the photo
// captured from the device) is part of the persisted snapshot since etapa 7.
function validateProfile(profile) {
  if (profile === undefined || profile === null) {
    return emptyProfile();
  }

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

  if (typeof avatarUri !== 'string' || !avatarUri || avatarUri.length > MAX_AVATAR_URI_LENGTH) {
    throw new Error('Invalid avatar reference');
  }

  if (!AVATAR_SOURCES.includes(avatarSource)) {
    throw new Error('Invalid avatar source');
  }

  if (typeof avatarUpdatedAt !== 'string' || Number.isNaN(Date.parse(avatarUpdatedAt))) {
    throw new Error('Invalid avatar timestamp');
  }

  return { displayName, avatarUri, avatarSource, avatarUpdatedAt };
}

let learning = emptyLearning();

function validateLearning(data) {
  if (!data || data.version !== 1 || !Array.isArray(data.enrolled)
    || !data.completed || typeof data.completed !== 'object' || Array.isArray(data.completed)
    || !(data.planId === null || plans.some(plan => plan.id === data.planId))) {
    throw new Error('Invalid learning data');
  }

  const unique = values => new Set(values).size === values.length;
  if (!unique(data.enrolled) || data.enrolled.some(id => !courses.some(course => course.id === id))) {
    throw new Error('Invalid enrollment');
  }

  for (const [id, modules] of Object.entries(data.completed)) {
    const course = courses.find(item => String(item.id) === id);
    if (!course || !data.enrolled.includes(course.id) || !Array.isArray(modules) || !unique(modules)
      || modules.some(index => !Number.isInteger(index) || index < 0 || index >= course.modules.length)) {
      throw new Error('Invalid module completion');
    }
  }

  return { ...data, profile: validateProfile(data.profile) };
}

app.use(cors());
// Avatars travel inline as data URIs, so the default 100kb body limit is raised.
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'learnhub-api', status: 'online' });
});

app.get('/api/learning', (_req, res) => {
  res.json(learning);
});

app.put('/api/learning', (req, res) => {
  try {
    const raw = typeof req.body?.value === 'string' ? JSON.parse(req.body.value) : req.body?.value ?? req.body;
    learning = validateLearning(raw);
    res.json(learning);
  } catch (error) {
    res.status(400).json({ error: error.message || 'Invalid payload' });
  }
});

app.post('/api/learning/enroll', (req, res) => {
  try {
    const courseId = Number(req.body?.courseId);
    const course = courses.find(item => item.id === courseId);

    if (!course) {
      throw new Error('Course not found');
    }

    if (learning.enrolled.includes(courseId)) {
      return res.json(learning);
    }

    learning = validateLearning({ ...learning, enrolled: [...learning.enrolled, courseId] });
    return res.json(learning);
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Invalid enrollment' });
  }
});

app.post('/api/learning/complete', (req, res) => {
  try {
    const courseId = Number(req.body?.courseId);
    const moduleIndex = Number(req.body?.moduleIndex);
    const course = courses.find(item => item.id === courseId);

    if (!course) {
      throw new Error('Course not found');
    }

    if (!learning.enrolled.includes(courseId)) {
      throw new Error('Course is not enrolled');
    }

    const done = learning.completed[courseId] || [];
    if (done.includes(moduleIndex)) {
      return res.json(learning);
    }

    const nextCompleted = { ...learning.completed, [courseId]: [...done, moduleIndex] };
    learning = validateLearning({ ...learning, completed: nextCompleted });
    return res.json(learning);
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Invalid completion' });
  }
});

app.post('/api/learning/plan', (req, res) => {
  try {
    const planId = Number(req.body?.planId);
    if (!plans.some(plan => plan.id === planId)) {
      throw new Error('Plan not found');
    }

    learning = validateLearning({ ...learning, planId });
    res.json(learning);
  } catch (error) {
    res.status(400).json({ error: error.message || 'Invalid plan selection' });
  }
});

app.delete('/api/learning/:courseId', (req, res) => {
  try {
    const courseId = Number(req.params.courseId);
    const nextCompleted = { ...learning.completed };
    delete nextCompleted[courseId];

    learning = validateLearning({
      ...learning,
      enrolled: learning.enrolled.filter(value => value !== courseId),
      completed: nextCompleted,
    });

    res.json(learning);
  } catch (error) {
    res.status(400).json({ error: error.message || 'Failed to remove course' });
  }
});

app.listen(PORT, () => {
  console.log(`LearnHub API running on http://localhost:${PORT}`);
});
