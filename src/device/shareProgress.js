// Native device resource: the operating system share sheet.
// Native platforms use React Native's `Share`; on web it degrades to the Web Share
// API and then to the clipboard, so the button never ends in a dead state.
import { Platform, Share } from 'react-native';

export const SHARE_OUTCOME = {
  SHARED: 'shared',
  DISMISSED: 'dismissed',
  COPIED: 'copied',
  UNAVAILABLE: 'unavailable',
  FAILED: 'failed',
};

const result = (outcome, message) => ({ outcome, message });

/** Builds the text taken from the global learning state. */
export function buildProgressSummary({ profile, enrolled, completed, courses }) {
  const learner = profile?.displayName?.trim() ? profile.displayName.trim() : 'Um aluno do LearnHub';
  const myCourses = courses.filter(course => enrolled.includes(course.id));

  if (!myCourses.length) {
    return `${learner} está escolhendo os primeiros cursos no LearnHub.`;
  }

  const lines = myCourses.map(course => {
    const done = completed?.[course.id] || [];
    const percent = Math.round((done.length / course.modules.length) * 100);
    return `• ${course.title}: ${percent}% (${done.length} de ${course.modules.length} módulos)`;
  });
  const average = Math.round(
    myCourses.reduce((total, course) => {
      const done = completed?.[course.id] || [];
      return total + (done.length / course.modules.length) * 100;
    }, 0) / myCourses.length,
  );

  return [
    `Meu progresso no LearnHub — ${learner}`,
    `${myCourses.length} curso(s) em andamento, ${average}% de progresso médio.`,
    ...lines,
  ].join('\n');
}

async function shareOnWeb(message, deps) {
  const nav = deps.navigator ?? (typeof navigator === 'undefined' ? null : navigator);

  if (typeof nav?.share === 'function') {
    try {
      await nav.share({ title: 'Meu progresso no LearnHub', text: message });
      return result(SHARE_OUTCOME.SHARED, 'Progresso compartilhado pelo recurso do dispositivo.');
    } catch (error) {
      if (error?.name === 'AbortError') {
        return result(SHARE_OUTCOME.DISMISSED, 'Compartilhamento cancelado. Nada foi enviado.');
      }
      // Falls through to the clipboard: some browsers reject share() outside a
      // secure context or for unsupported payloads.
    }
  }

  if (typeof nav?.clipboard?.writeText === 'function') {
    try {
      await nav.clipboard.writeText(message);
      return result(SHARE_OUTCOME.COPIED, 'O compartilhamento do sistema não está disponível neste navegador. O resumo do progresso foi copiado para a área de transferência.');
    } catch {
      return result(SHARE_OUTCOME.FAILED, 'Não foi possível compartilhar nem copiar o resumo do progresso. Verifique as permissões do navegador.');
    }
  }

  return result(SHARE_OUTCOME.UNAVAILABLE, 'Este navegador não oferece compartilhamento nem acesso à área de transferência. O resumo continua visível na tela.');
}

/** @param {string} message text produced by `buildProgressSummary` */
export async function shareProgress(message, deps = {}) {
  const platformOS = deps.platformOS ?? Platform.OS;

  if (!message || !message.trim()) {
    return result(SHARE_OUTCOME.FAILED, 'Não há progresso para compartilhar no momento.');
  }

  if (platformOS === 'web') {
    return shareOnWeb(message, deps);
  }

  const sheet = deps.share ?? Share;
  if (typeof sheet?.share !== 'function') {
    return result(SHARE_OUTCOME.UNAVAILABLE, 'O compartilhamento do sistema não está disponível nesta plataforma.');
  }

  try {
    const response = await sheet.share({ message, title: 'Meu progresso no LearnHub' });
    if (response?.action === 'dismissedAction') {
      return result(SHARE_OUTCOME.DISMISSED, 'Compartilhamento cancelado. Nada foi enviado.');
    }
    return result(SHARE_OUTCOME.SHARED, 'Progresso compartilhado pelo recurso do dispositivo.');
  } catch {
    return result(SHARE_OUTCOME.FAILED, 'Não foi possível abrir o compartilhamento do dispositivo. Tente novamente.');
  }
}
