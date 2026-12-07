import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  ScrollView,
  Text,
  View,
  findNodeHandle,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { NavigationContainer, useIsFocused } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BookOpen, CloudUpload, Compass, CreditCard, TrendingUp, UserRound } from 'lucide-react-native';
import { HelpScreen } from './src/features/accessibility/HelpScreen.js';
import { announce, triggerHaptic } from './src/features/accessibility/accessibility.js';
import { AuthProvider, useAuth } from './src/features/auth/AuthProvider.js';
import { LoginScreen } from './src/features/auth/LoginScreen.js';
import { DetailsScreen } from './src/features/catalog/DetailsScreen.js';
import { HomeScreen } from './src/features/catalog/HomeScreen.js';
import { courses as defaultCourses } from './src/features/catalog/catalogData.js';
import { InstructorScreen } from './src/features/instructor/InstructorScreen.js';
import { LearningProvider, useLearning } from './src/features/learning/LearningProvider.js';
import { ProgressScreen } from './src/features/learning/ProgressScreen.js';
import { PlansScreen } from './src/features/plans/PlansScreen.js';
import { ProfileScreen } from './src/features/profile/ProfileScreen.js';
import { Action } from './src/shared/components/Action.js';
import { AppFooter } from './src/shared/components/AppFooter.js';
import { AppHeader } from './src/shared/components/AppHeader.js';
import { SkeletonBootScreen } from './src/shared/components/SkeletonCard.js';
import { StatusBanner } from './src/shared/components/StatusBanner.js';
import { SwipeBackView } from './src/shared/components/SwipeBackView.js';
import { COLORS, styles } from './src/shared/theme/styles.js';

const tabs = [
  { key: 'home', label: 'Catálogo', icon: Compass },
  { key: 'details', label: 'Curso', icon: BookOpen },
  { key: 'progress', label: 'Jornada', icon: TrendingUp },
  { key: 'plans', label: 'Planos', icon: CreditCard },
  { key: 'profile', label: 'Conta', icon: UserRound },
];

const Stack = createNativeStackNavigator();
const linking = {
  prefixes: [],
  config: {
    screens: {
      home: '',
      details: 'curso/:courseId',
      progress: 'progresso',
      plans: 'planos',
      instructor: 'professor',
      profile: 'perfil',
      help: 'ajuda',
    },
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppRoot />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function AppRoot() {
  const { ready, authenticated, user } = useAuth();
  if (!ready) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <SkeletonBootScreen title="LearnHub" message="Verificando sessão segura..." />
      </SafeAreaView>
    );
  }
  if (!authenticated) {
    return <LoginScreen />;
  }
  return (
    <LearningProvider key={user.id}>
      <AppShell />
    </LearningProvider>
  );
}

function AppShell() {
  const { ready, error, reload } = useLearning();
  if (!ready) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <SkeletonBootScreen
          title="LearnHub"
          message={error ? 'Não foi possível concluir o carregamento inicial.' : 'Carregando trilhas e progresso...'}
        >
          {error && (
            <>
              <StatusBanner variant="error" message={error} />
              <Action style={styles.secondaryButton} onPress={reload}>
                <Text style={styles.secondaryButtonText}>Tentar carregar novamente</Text>
              </Action>
            </>
          )}
        </SkeletonBootScreen>
      </SafeAreaView>
    );
  }
  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator
        initialRouteName="home"
        screenOptions={{
          headerShown: false,
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animation: 'slide_from_right',
        }}
      >
        {['home', 'details', 'progress', 'plans', 'instructor', 'profile', 'help'].map(name => (
          <Stack.Screen key={name} name={name} component={LearningScreen} />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function LearningScreen({ route, navigation }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const { user } = useAuth();
  const isInstructor = user?.role === 'instructor';
  const {
    courses: catalogCourses,
    plans: catalogPlans,
    enrolled,
    completed,
    planId,
    busy,
    error,
    notice,
    enroll: enrollCourse,
    completeModule,
    removeCourse,
    selectPlan,
    clearNotice,
  } = useLearning();
  const activeCourses = catalogCourses?.length ? catalogCourses : defaultCourses;
  const activePlan = (catalogPlans || []).find(p => p.id === planId) || null;
  const activeTab = route.name;
  const courseId = route.params?.courseId ?? activeCourses[0].id;
  const pendingCourseId = route.params?.pendingCourseId ?? null;
  const pendingCourse = pendingCourseId
    ? activeCourses.find(c => String(c.id) === String(pendingCourseId)) || null
    : null;
  const selectedCourse =
    activeCourses.find(course => String(course.id) === String(courseId)) || activeCourses[0];
  const [message, setMessage] = useState(route.params?.confirmation || '');
  const isFocused = useIsFocused();
  const heading = useRef(null);
  const scroll = useRef(null);

  const visibleTabs = isInstructor
    ? [
        { key: 'home', label: 'Catálogo', icon: Compass },
        { key: 'details', label: 'Curso', icon: BookOpen },
        { key: 'progress', label: 'Jornada', icon: TrendingUp },
        { key: 'instructor', label: 'Docente', icon: CloudUpload },
        { key: 'profile', label: 'Conta', icon: UserRound },
      ]
    : tabs;

  const title =
    activeTab === 'help'
      ? 'Guia de Acessibilidade e Uso'
      : activeTab === 'details'
        ? selectedCourse.title
        : activeTab === 'progress'
          ? 'Minha jornada de estudos'
          : activeTab === 'plans'
            ? 'Planos de estudo'
            : activeTab === 'instructor'
              ? 'Painel do Professor (S3)'
              : activeTab === 'profile'
                ? 'Perfil do estudante'
                : 'Catálogo de cursos';

  const navigate = (tab, nextCourseId = courseId, confirmation, { push = false, pendingCourseId: nextPending = null } = {}) => {
    if (tab === activeTab && String(nextCourseId) === String(courseId) && !nextPending) return;
    setMessage('');
    clearNotice();
    const params = { courseId: nextCourseId, confirmation, pendingCourseId: nextPending };
    if (push) {
      navigation.push(tab, params);
    } else {
      navigation.navigate(tab, params);
    }
  };

  const canGoBack = navigation.canGoBack() || activeTab !== 'home';

  const back = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else if (activeTab !== 'home') {
      navigate('home');
    }
  };

  useEffect(() => {
    scroll.current?.scrollTo?.({ x: 0, y: 0, animated: false });
  }, [activeTab, courseId]);

  useEffect(() => {
    if (!isFocused) return;
    let focused = false;
    const focusHeading = () => {
      if (focused) return;
      focused = true;
      if (Platform.OS === 'web') {
        document.title = `${title} | LearnHub`;
        heading.current?.focus();
      } else {
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
    };
    const unsubscribe = navigation.addListener('transitionEnd', focusHeading);
    const timer = setTimeout(focusHeading, 600);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [isFocused, navigation, title]);

  const notify = (text, hapticType = 'success') => {
    setMessage(text);
    announce(text);
    triggerHaptic(hapticType);
  };

  const enroll = async () => {
    if (enrolled.includes(selectedCourse.id)) {
      navigate('progress');
      return;
    }
    if (!activePlan) {
      navigate('plans', selectedCourse.id, undefined, { pendingCourseId: selectedCourse.id });
      return;
    }
    if (!(await enrollCourse(selectedCourse))) {
      triggerHaptic('error');
      return;
    }
    triggerHaptic('success');
    navigate(
      'progress',
      courseId,
      `Matrícula em "${selectedCourse.title}" confirmada pelo plano ${activePlan.name} (modo demonstração).`,
    );
  };

  const finishModule = async index => {
    const done = completed[selectedCourse.id] || [];
    if (done.includes(index)) return;
    if (!enrolled.includes(selectedCourse.id)) return;
    if (!(await completeModule(selectedCourse, index))) return;
    const percent = Math.round(((done.length + 1) / selectedCourse.modules.length) * 100);
    notify(
      `Módulo ${index + 1} (${selectedCourse.modules[index]}) concluído! Progresso atual: ${percent}%.${
        percent === 100 ? ' Curso 100% finalizado!' : ''
      }`,
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.appFrame}>
        <AppHeader
          activeTab={activeTab}
          canGoBack={canGoBack}
          onBack={back}
          onNavigate={navigate}
        />

        {!!error && (
          <View style={styles.feedbackWrap}>
            <StatusBanner variant="error" message={error} style={{ marginBottom: 0 }} />
          </View>
        )}
        {!error && busy && (
          <View style={styles.feedbackWrap}>
            <StatusBanner variant="info" message="Salvando alterações..." style={{ marginBottom: 0 }} />
          </View>
        )}

        <Text
          ref={heading}
          accessible
          accessibilityRole="header"
          accessibilityLabel={message ? `${title}. ${message}` : title}
          tabIndex={-1}
          style={styles.srOnlyHeading}
        >
          {title}
        </Text>

        {Boolean(message || notice) && (
          <View style={styles.feedbackWrap}>
            <StatusBanner
              variant="success"
              message={message || notice}
              liveRegion={Platform.OS === 'web' ? 'polite' : 'none'}
              style={{ marginBottom: 0 }}
            />
          </View>
        )}

        <SwipeBackView enabled={canGoBack} onBack={back}>
          <ScrollView
            ref={scroll}
            style={styles.content}
            contentContainerStyle={styles.contentScrollGrow}
            keyboardShouldPersistTaps="handled"
          >
            <View>
              {activeTab === 'help' && <HelpScreen onExplore={() => navigate('home')} />}
              {activeTab === 'home' && (
                <HomeScreen isFocused={isFocused} onOpenCourse={id => navigate('details', id, undefined, { push: true })} />
              )}
              {activeTab === 'details' && (
                <DetailsScreen
                  course={selectedCourse}
                  onEnroll={enroll}
                  enrolled={enrolled.includes(selectedCourse.id)}
                  completed={completed[selectedCourse.id] || []}
                  onComplete={finishModule}
                  onSelectCourse={id => navigate('details', id)}
                  activePlan={activePlan}
                  onRequirePlan={course => navigate('plans', course.id, undefined, { pendingCourseId: course.id })}
                />
              )}
              {activeTab === 'progress' && (
                <ProgressScreen
                  onRemove={async id => {
                    if (await removeCourse(id)) notify('Matrícula e progresso removidos deste dispositivo.');
                  }}
                  enrolled={enrolled}
                  onOpenCourse={id => navigate('details', id, undefined, { push: true })}
                  onExplore={() => navigate('home')}
                  onOpenProfile={() => navigate('profile')}
                />
              )}
              {activeTab === 'plans' && (
                <PlansScreen
                  selectedId={planId}
                  pendingCourse={pendingCourse}
                  onSelect={async plan => {
                    if (!(await selectPlan(plan.id))) return;
                    if (pendingCourse && !enrolled.includes(pendingCourse.id)) {
                      await enrollCourse(pendingCourse);
                      triggerHaptic('success');
                      navigate(
                        'details',
                        pendingCourse.id,
                        `Plano ${plan.name} ativado! Curso "${pendingCourse.title}" desbloqueado e matrícula confirmada.`,
                        { push: true },
                      );
                      return;
                    }
                    notify(`Plano ${plan.name} ativado em modo demonstração! Todos os cursos e PDFs foram liberados.`);
                  }}
                />
              )}
              {activeTab === 'instructor' && (
                <InstructorScreen onOpenCourse={id => navigate('details', id, undefined, { push: true })} />
              )}
              {activeTab === 'profile' && (
                <ProfileScreen
                  onAnnounce={notify}
                  onExplore={() => navigate('home')}
                  onOpenInstructor={() => navigate('instructor')}
                />
              )}
            </View>

            <AppFooter onNavigate={navigate} />
          </ScrollView>
        </SwipeBackView>

        {!isDesktop && (
          <View accessibilityRole="tablist" style={styles.tabBar}>
            {visibleTabs.map(tab => {
              const Icon = tab.icon;
              const selected = activeTab === tab.key;
              return (
                <Action
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.label}
                  accessibilityState={{ selected }}
                  style={[styles.tabButton, selected && styles.tabButtonActive]}
                  onPress={() => navigate(tab.key)}
                >
                  <Icon
                    accessible={false}
                    importantForAccessibility="no"
                    size={18}
                    color={selected ? COLORS.primary : COLORS.muted}
                  />
                  <Text style={[styles.tabText, selected && styles.tabTextActive]}>{tab.label}</Text>
                </Action>
              );
            })}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
