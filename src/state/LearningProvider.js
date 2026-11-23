// Global state mechanism: React Context + useReducer.
//
// Every state that outlives a single screen lives here (enrollments, module
// completion, selected plan, learner profile with the device photo, and the
// search/category filters). Screens read it with the hooks at the bottom of the
// file, so no screen owns shared data and none of it travels through navigation
// params.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { courses, plans } from '../mockData';
import { learningRepository } from './persistence';
import { capturePhoto, describeAvailability, OUTCOME, PHOTO_SOURCE } from '../device/profilePhoto';
import { buildProgressSummary, shareProgress, SHARE_OUTCOME } from '../device/shareProgress';
import {
  clearAvatar,
  completeModule as completeModuleTransition,
  createInitialState,
  DEVICE_STATUS,
  enrollCourse,
  learningReducer,
  removeCourse as removeCourseTransition,
  selectAverageProgress,
  selectCoursePercentage,
  selectInitials,
  selectPlan as selectPlanTransition,
  selectVisibleCourses,
  setAvatar,
  setDisplayName as setDisplayNameTransition,
} from './learningReducer';

const LearningContext = createContext(null);

const READ_ERROR = 'Não foi possível ler os dados salvos. Os dados originais foram preservados. Tente novamente.';
const WRITE_ERROR = 'Não foi possível salvar. A alteração não foi aplicada. Tente a ação novamente.';

export function LearningProvider({ children, repository = learningRepository }) {
  const [state, dispatch] = useReducer(learningReducer, undefined, createInitialState);
  // Mirrors the committed snapshot so async actions never read a stale closure.
  const persistedRef = useRef(state.persisted);
  const writingRef = useRef(false);

  useEffect(() => { persistedRef.current = state.persisted; }, [state.persisted]);

  const reload = useCallback(async () => {
    dispatch({ type: 'load/start' });
    try {
      const saved = await repository.load();
      persistedRef.current = saved;
      dispatch({ type: 'load/success', persisted: saved });
      return true;
    } catch {
      dispatch({ type: 'load/failure', message: READ_ERROR });
      return false;
    }
  }, [repository]);

  useEffect(() => { reload(); }, [reload]);

  // Single write path: storage confirms the whole snapshot before the global
  // state publishes it, so the UI never shows a change that was not saved.
  const commit = useCallback(async (next, notice) => {
    if (writingRef.current) return false;
    if (next === persistedRef.current) {
      if (notice) dispatch({ type: 'notice/set', notice });
      return true;
    }
    writingRef.current = true;
    dispatch({ type: 'save/start' });
    try {
      const saved = await repository.save(next);
      persistedRef.current = saved;
      dispatch({ type: 'save/success', persisted: saved, notice });
      return true;
    } catch {
      dispatch({ type: 'save/failure', message: WRITE_ERROR });
      return false;
    } finally {
      writingRef.current = false;
    }
  }, [repository]);

  const photoSupport = useMemo(() => describeAvailability(), []);

  const actions = useMemo(() => ({
    reload,
    notify: notice => dispatch({ type: 'notice/set', notice }),
    clearNotice: () => dispatch({ type: 'notice/clear' }),
    setQuery: query => dispatch({ type: 'filters/query', query }),
    setCategory: category => dispatch({ type: 'filters/category', category }),
    resetFilters: () => dispatch({ type: 'filters/reset' }),

    enroll: course => commit(enrollCourse(persistedRef.current, course.id)),
    completeModule: (course, moduleIndex) => commit(completeModuleTransition(persistedRef.current, course, moduleIndex)),
    removeCourse: courseId => commit(removeCourseTransition(persistedRef.current, courseId)),
    selectPlan: planId => commit(selectPlanTransition(persistedRef.current, planId)),
    updateDisplayName: name => commit(setDisplayNameTransition(persistedRef.current, name)),

    /** Native resource: camera / photo library. */
    changeProfilePhoto: async source => {
      dispatch({
        type: 'device/photo',
        status: DEVICE_STATUS.WORKING,
        message: source === PHOTO_SOURCE.CAMERA ? 'Abrindo a câmera do dispositivo...' : 'Abrindo a galeria de fotos...',
      });

      const outcome = await capturePhoto(source);
      if (outcome.outcome !== OUTCOME.SELECTED) {
        dispatch({
          type: 'device/photo',
          status: outcome.outcome === OUTCOME.CANCELED ? DEVICE_STATUS.IDLE : DEVICE_STATUS.PROBLEM,
          message: outcome.message,
        });
        return outcome;
      }

      const saved = await commit(
        setAvatar(persistedRef.current, outcome.photo),
        'Foto de perfil atualizada e salva neste dispositivo.',
      );
      dispatch({
        type: 'device/photo',
        status: saved ? DEVICE_STATUS.DONE : DEVICE_STATUS.PROBLEM,
        message: saved
          ? outcome.message
          : 'A foto foi obtida do dispositivo, mas não pôde ser salva. A foto anterior foi mantida.',
      });
      return outcome;
    },

    removeProfilePhoto: async () => {
      const saved = await commit(clearAvatar(persistedRef.current), 'Foto de perfil removida deste dispositivo.');
      dispatch({
        type: 'device/photo',
        status: saved ? DEVICE_STATUS.IDLE : DEVICE_STATUS.PROBLEM,
        message: saved ? '' : 'Não foi possível remover a foto de perfil. Tente novamente.',
      });
      return saved;
    },

    /** Native resource: operating system share sheet. */
    shareMyProgress: async () => {
      const snapshot = persistedRef.current;
      const summary = buildProgressSummary({
        profile: snapshot.profile,
        enrolled: snapshot.enrolled,
        completed: snapshot.completed,
        courses,
      });
      dispatch({ type: 'device/share', status: DEVICE_STATUS.WORKING, message: 'Abrindo o compartilhamento do dispositivo...' });
      const outcome = await shareProgress(summary);
      const status = outcome.outcome === SHARE_OUTCOME.SHARED || outcome.outcome === SHARE_OUTCOME.COPIED
        ? DEVICE_STATUS.DONE
        : outcome.outcome === SHARE_OUTCOME.DISMISSED
          ? DEVICE_STATUS.IDLE
          : DEVICE_STATUS.PROBLEM;
      dispatch({ type: 'device/share', status, message: outcome.message });
      return outcome;
    },
  }), [commit, reload]);

  const value = useMemo(() => {
    const { persisted, filters } = state;
    return {
      ...actions,
      // Persisted global state
      persisted,
      enrolled: persisted.enrolled,
      completed: persisted.completed,
      planId: persisted.planId,
      profile: persisted.profile,
      // Session global state
      filters,
      query: filters.query,
      category: filters.category,
      // Status
      ready: state.status === 'ready',
      status: state.status,
      busy: state.busy,
      error: state.error,
      notice: state.notice,
      device: state.device,
      photoSupport,
      // Shared data and derived values
      courses,
      plans,
      visibleCourses: selectVisibleCourses(courses, filters),
      averageProgress: selectAverageProgress(persisted, courses),
      initials: selectInitials(persisted.profile),
      percentageOf: course => selectCoursePercentage(persisted, course),
    };
  }, [state, actions, photoSupport]);

  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
}

export { LearningContext };

export function useLearning() {
  const value = useContext(LearningContext);
  if (!value) throw new Error('useLearning must be used inside LearningProvider');
  return value;
}

/** Narrow hooks, so each screen declares the slice of global state it consumes. */
export function useProfile() {
  const {
    profile, initials, photoSupport, device,
    changeProfilePhoto, removeProfilePhoto, updateDisplayName,
  } = useLearning();
  return { profile, initials, photoSupport, device: device.photo, changeProfilePhoto, removeProfilePhoto, updateDisplayName };
}

export function useFilters() {
  const { query, category, setQuery, setCategory, resetFilters, visibleCourses } = useLearning();
  return { query, category, setQuery, setCategory, resetFilters, visibleCourses };
}
