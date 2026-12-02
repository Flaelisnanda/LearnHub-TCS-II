import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { courses as defaultCourses, getCatalogCourses, plans, setCatalogCourses } from '../catalog/catalogData.js';
import { fetchRemoteCatalog } from '../instructor/instructorApi.js';
import { capturePhoto, describeAvailability, OUTCOME, PHOTO_SOURCE } from '../profile/profilePhoto.js';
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
} from './learningReducer.js';
import { learningRepository } from './persistence.js';
import { buildProgressSummary, SHARE_OUTCOME, shareProgress } from './shareProgress.js';

const LearningContext = createContext(null);

const READ_ERROR =
  'Não foi possível ler os dados salvos. Os dados originais foram preservados. Tente novamente.';
const WRITE_ERROR =
  'Não foi possível salvar. A alteração não foi aplicada. Tente a ação novamente.';

export function LearningProvider({ children, repository = learningRepository }) {
  const [state, dispatch] = useReducer(learningReducer, undefined, createInitialState);
  const [catalogCourses, setCatalogCoursesState] = useState(() => getCatalogCourses());
  const persistedRef = useRef(state.persisted);
  const writingRef = useRef(false);

  const updateCatalogCourses = useCallback(nextCourses => {
    const merged = setCatalogCourses(nextCourses);
    setCatalogCoursesState(merged);
    return merged;
  }, []);

  useEffect(() => {
    persistedRef.current = state.persisted;
  }, [state.persisted]);

  const reload = useCallback(async () => {
    dispatch({ type: 'load/start' });
    try {
      fetchRemoteCatalog()
        .then(remoteCourses => {
          if (remoteCourses) updateCatalogCourses(remoteCourses);
        })
        .catch(() => {});
      const saved = await repository.load();
      persistedRef.current = saved;
      dispatch({ type: 'load/success', persisted: saved });
      return true;
    } catch {
      dispatch({ type: 'load/failure', message: READ_ERROR });
      return false;
    }
  }, [repository, updateCatalogCourses]);

  useEffect(() => {
    reload();
  }, [reload]);

  const commit = useCallback(
    async (next, notice) => {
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
    },
    [repository],
  );

  const photoSupport = useMemo(() => describeAvailability(), []);

  const actions = useMemo(
    () => ({
      reload,
      notify: notice => dispatch({ type: 'notice/set', notice }),
      clearNotice: () => dispatch({ type: 'notice/clear' }),
      setQuery: query => dispatch({ type: 'filters/query', query }),
      setCategory: category => dispatch({ type: 'filters/category', category }),
      resetFilters: () => dispatch({ type: 'filters/reset' }),

      enroll: course => commit(enrollCourse(persistedRef.current, course.id)),
      completeModule: (course, moduleIndex) =>
        commit(completeModuleTransition(persistedRef.current, course, moduleIndex)),
      removeCourse: courseId => commit(removeCourseTransition(persistedRef.current, courseId)),
      selectPlan: planId => commit(selectPlanTransition(persistedRef.current, planId)),
      updateDisplayName: name => commit(setDisplayNameTransition(persistedRef.current, name)),

      changeProfilePhoto: async source => {
        dispatch({
          type: 'device/photo',
          status: DEVICE_STATUS.WORKING,
          message:
            source === PHOTO_SOURCE.CAMERA
              ? 'Abrindo a câmera do dispositivo...'
              : 'Abrindo a galeria de fotos...',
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
        const saved = await commit(
          clearAvatar(persistedRef.current),
          'Foto de perfil removida deste dispositivo.',
        );
        dispatch({
          type: 'device/photo',
          status: saved ? DEVICE_STATUS.IDLE : DEVICE_STATUS.PROBLEM,
          message: saved ? '' : 'Não foi possível remover a foto de perfil. Tente novamente.',
        });
        return saved;
      },

      shareMyProgress: async () => {
        const snapshot = persistedRef.current;
        const summary = buildProgressSummary({
          profile: snapshot.profile,
          enrolled: snapshot.enrolled,
          completed: snapshot.completed,
          courses: catalogCourses.length ? catalogCourses : defaultCourses,
        });
        dispatch({
          type: 'device/share',
          status: DEVICE_STATUS.WORKING,
          message: 'Abrindo o compartilhamento do dispositivo...',
        });
        const outcome = await shareProgress(summary);
        const status =
          outcome.outcome === SHARE_OUTCOME.SHARED || outcome.outcome === SHARE_OUTCOME.COPIED
            ? DEVICE_STATUS.DONE
            : outcome.outcome === SHARE_OUTCOME.DISMISSED
              ? DEVICE_STATUS.IDLE
              : DEVICE_STATUS.PROBLEM;
        dispatch({ type: 'device/share', status, message: outcome.message });
        return outcome;
      },
      updateCatalogCourses,
    }),
    [commit, reload, catalogCourses, updateCatalogCourses],
  );

  const value = useMemo(() => {
    const { persisted, filters } = state;
    const activeCourses = catalogCourses.length ? catalogCourses : defaultCourses;
    return {
      ...actions,
      persisted,
      enrolled: persisted.enrolled,
      completed: persisted.completed,
      planId: persisted.planId,
      profile: persisted.profile,
      filters,
      query: filters.query,
      category: filters.category,
      ready: state.status === 'ready',
      status: state.status,
      busy: state.busy,
      error: state.error,
      notice: state.notice,
      device: state.device,
      photoSupport,
      courses: activeCourses,
      plans,
      visibleCourses: selectVisibleCourses(activeCourses, filters),
      averageProgress: selectAverageProgress(persisted, activeCourses),
      initials: selectInitials(persisted.profile),
      percentageOf: course => selectCoursePercentage(persisted, course),
    };
  }, [state, actions, photoSupport, catalogCourses]);

  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
}

export { LearningContext };

export function useLearning() {
  const value = useContext(LearningContext);
  if (!value) throw new Error('useLearning must be used inside LearningProvider');
  return value;
}

export function useProfile() {
  const {
    profile,
    initials,
    photoSupport,
    device,
    changeProfilePhoto,
    removeProfilePhoto,
    updateDisplayName,
  } = useLearning();
  return {
    profile,
    initials,
    photoSupport,
    device: device.photo,
    changeProfilePhoto,
    removeProfilePhoto,
    updateDisplayName,
  };
}

export function useFilters() {
  const { query, category, setQuery, setCategory, resetFilters, visibleCourses } = useLearning();
  return { query, category, setQuery, setCategory, resetFilters, visibleCourses };
}
