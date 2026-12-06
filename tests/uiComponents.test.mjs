import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import babel from '@babel/core';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const rnStubUrl = new URL('./helpers/rnStub.mjs', import.meta.url).href;
const lucideStubUrl = new URL('./helpers/lucideStub.mjs', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react-native') {
      return { url: rnStubUrl, shortCircuit: true };
    }
    if (specifier === 'lucide-react-native') {
      return { url: lucideStubUrl, shortCircuit: true };
    }
    if (specifier === 'expo-image-picker') {
      return { url: 'data:text/javascript,export default {};', shortCircuit: true };
    }
    if (specifier === '@react-native-async-storage/async-storage') {
      return {
        url: 'data:text/javascript,export default { getItem: async () => null, setItem: async () => {} };',
        shortCircuit: true,
      };
    }
    if (specifier === 'react-native-safe-area-context') {
      return {
        url: 'data:text/javascript,export const SafeAreaView = ({ children }) => children; export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });',
        shortCircuit: true,
      };
    }
    if (specifier === 'expo-secure-store') {
      return {
        url: 'data:text/javascript,export const isAvailableAsync = async () => false;',
        shortCircuit: true,
      };
    }
    if (specifier === 'expo-status-bar') {
      return {
        url: 'data:text/javascript,export const StatusBar = () => null;',
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.js') && url.includes('/src/')) {
      const filePath = fileURLToPath(url);
      const raw = readFileSync(filePath, 'utf8');
      if (raw.includes('<') && raw.includes("from 'react'")) {
        const transformed = babel.transformSync(raw, {
          filename: filePath,
          babelrc: false,
          configFile: false,
          caller: { name: 'node-test', supportsStaticESM: true },
          presets: ['babel-preset-expo'],
          sourceMaps: 'inline',
        });
        return { format: 'module', source: transformed.code, shortCircuit: true };
      }
    }
    return nextLoad(url, context);
  },
});

const { LearningContext } = await import('../src/features/learning/LearningProvider.js');
const { Action } = await import('../src/shared/components/Action.js');
const { ProfileAvatar } = await import('../src/features/profile/ProfileAvatar.js');
const { PlansScreen } = await import('../src/features/plans/PlansScreen.js');
const { HelpScreen } = await import('../src/features/accessibility/HelpScreen.js');
const { SkeletonBootScreen, SkeletonCard } = await import('../src/shared/components/SkeletonCard.js');
const { StatusBanner } = await import('../src/shared/components/StatusBanner.js');
const { SwipeBackView } = await import('../src/shared/components/SwipeBackView.js');
const { CertificateModal } = await import('../src/features/certificates/CertificateModal.js');

const mockLearningValue = (overrides = {}) => ({
  busy: false,
  profile: { displayName: 'Ana Silva', avatarUri: null, avatarSource: null, avatarUpdatedAt: null },
  initials: 'AS',
  photoSupport: { available: true, camera: true, message: '' },
  device: { photo: { status: 'idle', message: '' }, share: { status: 'idle', message: '' } },
  changeProfilePhoto: async () => {},
  removeProfilePhoto: async () => {},
  updateDisplayName: async () => {},
  ...overrides,
});

test('Action component propagates accessible labels and disables itself while global state is busy', () => {
  const idleHtml = renderToStaticMarkup(
    React.createElement(
      LearningContext.Provider,
      { value: mockLearningValue({ busy: false }) },
      React.createElement(Action, { accessibilityLabel: 'Salvar dados', onPress: () => {} }, 'Salvar'),
    ),
  );
  assert.match(idleHtml, /aria-label="Salvar dados"/);
  assert.doesNotMatch(idleHtml, /disabled=""/);

  const busyHtml = renderToStaticMarkup(
    React.createElement(
      LearningContext.Provider,
      { value: mockLearningValue({ busy: true }) },
      React.createElement(Action, { accessibilityLabel: 'Salvar dados' }, 'Salvar'),
    ),
  );
  assert.match(busyHtml, /disabled=""/);
  assert.match(busyHtml, /aria-disabled="true"/);
});

test('ProfileAvatar renders initials fallback when no photo is set and renders image when avatarUri exists', () => {
  const fallbackHtml = renderToStaticMarkup(
    React.createElement(
      LearningContext.Provider,
      { value: mockLearningValue() },
      React.createElement(ProfileAvatar, { size: 40 }),
    ),
  );
  assert.match(fallbackHtml, />AS</);
  assert.match(fallbackHtml, /Perfil sem foto/);

  const photoHtml = renderToStaticMarkup(
    React.createElement(
      LearningContext.Provider,
      {
        value: mockLearningValue({
          profile: {
            displayName: 'Ana Silva',
            avatarUri: 'data:image/jpeg;base64,QUJD',
            avatarSource: 'camera',
            avatarUpdatedAt: '2026-11-30T10:00:00.000Z',
          },
        }),
      },
      React.createElement(ProfileAvatar, { size: 40, label: 'Avatar da Ana' }),
    ),
  );
  assert.match(photoHtml, /<img/);
  assert.match(photoHtml, /alt="Avatar da Ana"/);
});

test('PlansScreen and HelpScreen render accessible headings and selected plan states', () => {
  const plansHtml = renderToStaticMarkup(
    React.createElement(
      LearningContext.Provider,
      { value: mockLearningValue() },
      React.createElement(PlansScreen, { selectedId: 2, onSelect: () => {} }),
    ),
  );
  assert.match(plansHtml, /Planos pensados para o seu ritmo de estudo/);
  assert.match(plansHtml, /✓ Plano selecionado/);
  assert.match(plansHtml, /aria-selected="true"/);

  const helpHtml = renderToStaticMarkup(
    React.createElement(
      LearningContext.Provider,
      { value: mockLearningValue() },
      React.createElement(HelpScreen, { onExplore: () => {} }),
    ),
  );
  assert.match(helpHtml, /Guia de Acessibilidade e Uso/);
  assert.match(helpHtml, /HTTPS/);
});

test('SkeletonCard, SkeletonBootScreen and StatusBanner render accessible states and color-blind safe icons', () => {
  const skeletonHtml = renderToStaticMarkup(
    React.createElement(SkeletonBootScreen, { title: 'LearnHub', message: 'Carregando trilhas...' }),
  );
  assert.match(skeletonHtml, /LearnHub/);
  assert.match(skeletonHtml, /Carregando trilhas\.\.\./);

  const singleSkeleton = renderToStaticMarkup(React.createElement(SkeletonCard, { lines: 4 }));
  assert.match(singleSkeleton, /<div/);

  const errorBanner = renderToStaticMarkup(
    React.createElement(StatusBanner, { variant: 'error', message: 'Falha de conexão' }),
  );
  assert.match(errorBanner, /role="alert"/);
  assert.match(errorBanner, /aria-hidden="true"/);
  assert.match(errorBanner, /Falha de conexão/);

  const emptyBanner = renderToStaticMarkup(React.createElement(StatusBanner, { variant: 'info', message: '' }));
  assert.equal(emptyBanner, '');

  const swipeHtml = renderToStaticMarkup(
    React.createElement(SwipeBackView, { enabled: true, onBack: () => {} }, React.createElement('span', null, 'Conteudo')),
  );
  assert.match(swipeHtml, /Conteudo/);

  const certHtml = renderToStaticMarkup(
    React.createElement(
      LearningContext.Provider,
      { value: mockLearningValue() },
      React.createElement(CertificateModal, {
        visible: true,
        onClose: () => {},
        certificate: {
          code: 'LH-2026-ABCDEF',
          studentName: 'Ana Silva',
          courseTitle: 'React Native & Expo na Prática',
          duration: '18h',
          modulesCount: 3,
          instructorName: 'Prof. Jáderson',
          issuedAt: '2026-11-30T12:00:00.000Z',
          pdfUrl: '/api/media/file?key=certificates/LH-2026-ABCDEF.pdf',
          s3Uri: 's3://learnhub-media/certificates/LH-2026-ABCDEF.pdf',
          storageProvider: 'localstack-s3',
        },
      }),
    ),
  );
  assert.match(certHtml, /CERTIFICADO DE CONCLUSÃO/);
  assert.match(certHtml, /LH-2026-ABCDEF/);
  assert.match(certHtml, /s3:\/\/learnhub-media\/certificates\/LH-2026-ABCDEF\.pdf/);
});
