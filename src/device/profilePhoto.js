// Native device resource: camera and photo library (expo-image-picker).
// Every call returns a plain outcome object instead of throwing, so the UI can
// always render a specific message when the resource is missing, blocked or fails.
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MAX_AVATAR_URI_LENGTH } from '../learningRepository';

export const PHOTO_SOURCE = { CAMERA: 'camera', LIBRARY: 'library' };

// Keeps the snapshot (and therefore the AsyncStorage / localStorage write) small.
export const MAX_PHOTO_BYTES = 900_000;

export const OUTCOME = {
  SELECTED: 'selected',
  CANCELED: 'canceled',
  DENIED: 'denied',
  UNAVAILABLE: 'unavailable',
  FAILED: 'failed',
};

const PICKER_OPTIONS = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.5,
  // Needed so the avatar survives a reload: on web the raw `uri` is a blob URL
  // that dies with the page, and on native a cache file can be evicted.
  base64: true,
  exif: false,
};

const SOURCE_LABEL = {
  [PHOTO_SOURCE.CAMERA]: 'câmera',
  [PHOTO_SOURCE.LIBRARY]: 'galeria de fotos',
};

const result = (outcome, message, photo = null) => ({ outcome, message, photo });

function pickerFor(deps) {
  return deps.picker ?? ImagePicker;
}

/** The expo module is absent (web build without the shim, bare build missing the native code). */
export function isPickerAvailable(deps = {}) {
  const picker = pickerFor(deps);
  return !!picker && typeof picker.launchImageLibraryAsync === 'function';
}

/**
 * On web `launchCameraAsync` only falls back to a file input with `capture`, which
 * desktop browsers ignore, so the camera button is offered only where it really works.
 */
export function isCameraAvailable(deps = {}) {
  const picker = pickerFor(deps);
  const platformOS = deps.platformOS ?? Platform.OS;
  if (!isPickerAvailable(deps) || typeof picker.launchCameraAsync !== 'function') return false;
  if (platformOS !== 'web') return true;
  const nav = deps.navigator ?? (typeof navigator === 'undefined' ? null : navigator);
  return !!nav?.mediaDevices?.getUserMedia;
}

export function describeAvailability(deps = {}) {
  if (!isPickerAvailable(deps)) {
    return { available: false, camera: false, message: 'O seletor de imagens do dispositivo não está disponível nesta plataforma.' };
  }
  if (!isCameraAvailable(deps)) {
    return { available: true, camera: false, message: 'Este dispositivo não expõe uma câmera para o aplicativo. Use a galeria de fotos.' };
  }
  return { available: true, camera: true, message: '' };
}

/** Asks for the permission required by the chosen source. */
export async function requestPhotoPermission(source, deps = {}) {
  const picker = pickerFor(deps);
  const request = source === PHOTO_SOURCE.CAMERA
    ? picker.requestCameraPermissionsAsync
    : picker.requestMediaLibraryPermissionsAsync;

  if (typeof request !== 'function') {
    return { granted: false, status: 'unavailable', canAskAgain: false };
  }
  // Web resolves these as granted: the browser asks at the moment of capture.
  const response = await request.call(picker);
  return {
    granted: response?.granted === true || response?.status === 'granted',
    status: response?.status ?? 'undetermined',
    canAskAgain: response?.canAskAgain !== false,
  };
}

function estimateBytes(asset) {
  if (Number.isFinite(asset?.fileSize) && asset.fileSize > 0) return asset.fileSize;
  if (typeof asset?.base64 === 'string') return Math.round(asset.base64.length * 0.75);
  return null;
}

function buildAvatarUri(asset) {
  if (typeof asset?.base64 === 'string' && asset.base64.length > 0) {
    const mimeType = asset.mimeType && asset.mimeType.startsWith('image/') ? asset.mimeType : 'image/jpeg';
    return `data:${mimeType};base64,${asset.base64}`;
  }
  return typeof asset?.uri === 'string' ? asset.uri : null;
}

const formatMegabytes = bytes => `${(bytes / 1_000_000).toFixed(1)} MB`;

/**
 * Full capture flow: availability -> permission -> system UI -> validation.
 * @param {'camera'|'library'} source
 * @param {object} deps optional injected picker/platform/limits (used by the tests)
 */
export async function capturePhoto(source, deps = {}) {
  const picker = pickerFor(deps);
  const maxBytes = deps.maxBytes ?? MAX_PHOTO_BYTES;
  const now = deps.now ?? (() => new Date().toISOString());
  const label = SOURCE_LABEL[source] ?? 'câmera';

  if (!isPickerAvailable(deps)) {
    return result(OUTCOME.UNAVAILABLE, 'O seletor de imagens do dispositivo não está disponível nesta plataforma. A foto de perfil continua opcional.');
  }
  if (source === PHOTO_SOURCE.CAMERA && !isCameraAvailable(deps)) {
    return result(OUTCOME.UNAVAILABLE, 'Nenhuma câmera foi encontrada neste dispositivo. Escolha uma imagem da galeria.');
  }

  let permission;
  try {
    permission = await requestPhotoPermission(source, deps);
  } catch {
    return result(OUTCOME.FAILED, `Não foi possível verificar a permissão de acesso à ${label}. Tente novamente.`);
  }

  if (!permission.granted) {
    if (permission.status === 'unavailable') {
      return result(OUTCOME.UNAVAILABLE, `A permissão de acesso à ${label} não é suportada nesta plataforma.`);
    }
    return result(
      OUTCOME.DENIED,
      permission.canAskAgain
        ? `Permissão de acesso à ${label} não concedida. A foto de perfil é opcional e o restante do aplicativo continua funcionando.`
        : `Permissão de acesso à ${label} bloqueada. Para usar a foto, libere o acesso nas configurações do sistema para o LearnHub.`,
    );
  }

  let picked;
  try {
    picked = source === PHOTO_SOURCE.CAMERA
      ? await picker.launchCameraAsync(PICKER_OPTIONS)
      : await picker.launchImageLibraryAsync(PICKER_OPTIONS);
  } catch {
    return result(OUTCOME.FAILED, `Não foi possível abrir a ${label}. Verifique se outro aplicativo está usando o recurso e tente novamente.`);
  }

  if (!picked || picked.canceled === true) {
    return result(OUTCOME.CANCELED, 'Nenhuma foto foi escolhida. A foto de perfil permaneceu como estava.');
  }

  const asset = Array.isArray(picked.assets) ? picked.assets[0] : null;
  if (!asset) {
    return result(OUTCOME.FAILED, `A ${label} não retornou nenhuma imagem. Tente novamente.`);
  }

  const bytes = estimateBytes(asset);
  if (bytes !== null && bytes > maxBytes) {
    return result(OUTCOME.FAILED, `A imagem escolhida tem ${formatMegabytes(bytes)} e excede o limite de ${formatMegabytes(maxBytes)} para a foto de perfil. Escolha uma imagem menor.`);
  }

  const uri = buildAvatarUri(asset);
  if (!uri) {
    return result(OUTCOME.FAILED, 'A imagem escolhida não pôde ser lida pelo aplicativo. Tente outra foto.');
  }
  if (uri.length > MAX_AVATAR_URI_LENGTH) {
    return result(OUTCOME.FAILED, 'A imagem escolhida é grande demais para ser salva neste dispositivo. Escolha uma imagem menor.');
  }

  return result(OUTCOME.SELECTED, `Foto obtida da ${label}.`, {
    uri,
    source,
    width: Number.isFinite(asset.width) ? asset.width : null,
    height: Number.isFinite(asset.height) ? asset.height : null,
    bytes,
    updatedAt: now(),
  });
}
