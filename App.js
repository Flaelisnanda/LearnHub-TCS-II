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
import { BookOpen, Compass, CreditCard, TrendingUp, UserRound } from 'lucide-react-native';
import { HelpScreen } from './src/features/accessibility/HelpScreen.js';
import { announce } from './src/features/accessibility/accessibility.js';
import { AuthProvider, useAuth } from './src/features/auth/AuthProvider.js';
import { LoginScreen } from './src/features/auth/LoginScreen.js';
import { DetailsScreen } from './src/features/catalog/DetailsScreen.js';
import { HomeScreen } from './src/features/catalog/HomeScreen.js';
import { courses } from './src/features/catalog/catalogData.js';
import { LearningProvider, useLearning } from './src/features/learning/LearningProvider.js';
import { ProgressScreen } from './src/features/learning/ProgressScreen.js';
import { PlansScreen } from './src/features/plans/PlansScreen.js';
import { ProfileScreen } from './src/features/profile/ProfileScreen.js';
import { Action } from './src/shared/components/Action.js';
import { AppFooter } from './src/shared/components/AppFooter.js';
import { AppHeader } from './src/shared/components/AppHeader.js';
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
        <View style={[styles.pageInner, { paddingTop: 40 }]}>
          <Text accessibilityRole="header" style={styles.title}>
            LearnHub
          </Text>
          <Text accessibilityLiveRegion="polite" style={styles.description}>
            Verificando sessão...
          </Text>
        </View>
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
        <View style={[styles.pageInner, { paddingTop: 40 }]}>
          <Text accessibilityRole="header" style={styles.title}>
            LearnHub
          </Text>
          <Text accessibilityLiveRegion="polite" style={styles.description}>
            {error || 'Carregando trilhas e progresso...'}
          </Text>
          {error && (
            <Action style={styles.secondaryButton} onPress={reload}>
              <Text style={styles.secondaryButtonText}>Tentar carregar novamente</Text>
            </Action>
          )}
        </View>
      </SafeAreaView>
    );
  }
  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator
        initialRouteName="home"
        screenOptions={{ headerShown: false, gestureEnabled: true, fullScreenGestureEnabled: false }}
      >
        {['home', 'details', 'progress', 'plans', 'profile', 'help'].map(name => (
          <Stack.Screen key={name} name={name} component={LearningScreen} />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function LearningScreen({ route, navigation }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;
  const {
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
  const activeTab = route.name;
  const courseId = route.params?.courseId ?? courses[0].id;
  const selectedCourse = courses.find(course => String(course.id) === String(courseId)) || courses[0];
  const [message, setMessage] = useState(route.params?.confirmation || '');
  const isFocused = useIsFocused();
  const heading = useRef(null);
  const scroll = useRef(null);

  const title =
    activeTab === 'help'
      ? 'Guia de Acessibilidade e Uso'
      : activeTab === 'details'
        ? selectedCourse.title
        : activeTab === 'progress'
          ? 'Minha jornada de estudos'
          : activeTab === 'plans'
            ? 'Planos de estudo'
            : activeTab === 'profile'
              ? 'Perfil do estudante'
              : 'Catálogo de cursos';

  const navigate = (tab, nextCourseId = courseId, confirmation) => {
    if (tab === activeTab && String(nextCourseId) === String(courseId)) return;
    setMessage('');
    clearNotice();
    navigation.push(tab, { courseId: nextCourseId, confirmation });
  };

  const back = () => {
    if (navigation.canGoBack()) navigation.goBack();
  };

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

  const notify = text => {
    setMessage(text);
    announce(text);
  };

  const enroll = async () => {
    if (enrolled.includes(selectedCourse.id)) {
      navigate('progress');
      return;
    }
    if (!(await enrollCourse(selectedCourse))) return;
    navigate(
      'progress',
      courseId,
      `Matrícula em "${selectedCourse.title}" confirmada (modo demonstração, sem cobrança).`,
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
          canGoBack={navigation.canGoBack()}
          onBack={back}
          onNavigate={navigate}
        />

        {!!error && (
          <Text accessibilityLiveRegion="polite" style={styles.syncNotice}>
            {error}
          </Text>
        )}
        {!error && busy && (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.syncNotice, { backgroundColor: COLORS.primaryTint, color: COLORS.primaryDark }]}
          >
            Salvando alterações...
          </Text>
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
            <Text accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : 'none'} style={styles.feedback}>
              {message || notice}
            </Text>
          </View>
        )}

        <ScrollView
          ref={scroll}
          style={styles.content}
          contentContainerStyle={styles.contentScrollGrow}
          keyboardShouldPersistTaps="handled"
        >
          <View>
            {activeTab === 'help' && <HelpScreen onExplore={() => navigate('home')} />}
            {activeTab === 'home' && <HomeScreen isFocused={isFocused} onOpenCourse={id => navigate('details', id)} />}
            {activeTab === 'details' && (
              <DetailsScreen
                course={selectedCourse}
                onEnroll={enroll}
                enrolled={enrolled.includes(selectedCourse.id)}
                completed={completed[selectedCourse.id] || []}
                onComplete={finishModule}
              />
            )}
            {activeTab === 'progress' && (
              <ProgressScreen
                onRemove={async id => {
                  if (await removeCourse(id)) notify('Matrícula e progresso removidos deste dispositivo.');
                }}
                enrolled={enrolled}
                onOpenCourse={id => navigate('details', id)}
                onExplore={() => navigate('home')}
                onOpenProfile={() => navigate('profile')}
              />
            )}
            {activeTab === 'plans' && (
              <PlansScreen
                selectedId={planId}
                onSelect={async plan => {
                  if (!(await selectPlan(plan.id))) return;
                  notify(`Plano ${plan.name} selecionado em modo demonstração. Nenhuma cobrança realizada.`);
                }}
              />
            )}
            {activeTab === 'profile' && <ProfileScreen onAnnounce={notify} onExplore={() => navigate('home')} />}
          </View>

          <AppFooter onNavigate={navigate} />
        </ScrollView>

        {!isDesktop && (
          <View style={styles.tabBar}>
            {tabs.map(tab => {
              const Icon = tab.icon;
              const selected = activeTab === tab.key;
              return (
                <Action
                  key={tab.key}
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
