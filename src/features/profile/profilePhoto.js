import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  capturePhotoCore,
  describeAvailability as describeAvailabilityCore,
  isCameraAvailable as isCameraAvailableCore,
  isPickerAvailable as isPickerAvailableCore,
  MAX_PHOTO_BYTES,
  OUTCOME,
  PHOTO_SOURCE,
  requestPhotoPermission as requestPhotoPermissionCore,
} from './profilePhotoCore.js';

export { MAX_PHOTO_BYTES, OUTCOME, PHOTO_SOURCE };

const withPlatformDeps = (deps = {}) => ({
  picker: ImagePicker,
  platformOS: Platform.OS,
  ...deps,
});

export const isPickerAvailable = deps => isPickerAvailableCore(withPlatformDeps(deps));
export const isCameraAvailable = deps => isCameraAvailableCore(withPlatformDeps(deps));
export const describeAvailability = deps => describeAvailabilityCore(withPlatformDeps(deps));
export const requestPhotoPermission = (source, deps) =>
  requestPhotoPermissionCore(source, withPlatformDeps(deps));
export const capturePhoto = (source, deps) => capturePhotoCore(source, withPlatformDeps(deps));
