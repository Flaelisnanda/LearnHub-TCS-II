// Storage wiring for the global state: the local backend first, AsyncStorage as
// the offline fallback. Kept apart from the provider so the store stays testable.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { courses, plans } from '../mockData';
import { createLearningRepository } from '../learningRepository';
import { createRemoteStorage } from '../apiStorage';

const remoteStorage = createRemoteStorage();

export const learningStorage = {
  async getItem(key) {
    try {
      return await remoteStorage.getItem(key);
    } catch {
      return AsyncStorage.getItem(key);
    }
  },
  async setItem(key, value) {
    try {
      await remoteStorage.setItem(key, value);
      // Mirrors the snapshot locally so the data survives losing the backend.
      AsyncStorage.setItem(key, value).catch(() => {});
      return;
    } catch {
      await AsyncStorage.setItem(key, value);
    }
  },
};

export const learningRepository = createLearningRepository(learningStorage, courses, plans);
