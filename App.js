import React, { useContext, useState, useEffect, useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Platform,
  AccessibilityInfo,
  findNodeHandle,
  Image,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { NavigationContainer, useIsFocused } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  BadgeCheck,
  BookOpen,
  Camera,
  Clock3,
  Code2,
  Compass,
  CreditCard,
  Images,
  Palette,
  Search,
  Share2,
  Sparkles,
  Star,
  Target,
  Trash,
  TrendingUp,
  UserRound,
  Users,
} from 'lucide-react-native';
import { courses, tracks, plans } from './src/mockData';
import { LearningContext, LearningProvider, useFilters, useLearning, useProfile } from './src/state/LearningProvider';
import { DEVICE_STATUS, FILTER_CATEGORIES } from './src/state/learningReducer';
import { PHOTO_SOURCE } from './src/device/profilePhoto';

const tabs = [
  { key: 'home', label: 'Início', icon: Compass },
  { key: 'details', label: 'Curso', icon: BookOpen },
  { key: 'progress', label: 'Progresso', icon: TrendingUp },
  { key: 'plans', label: 'Planos', icon: CreditCard },
  { key: 'profile', label: 'Perfil', icon: UserRound },
];

const trackIcons = {
  1: Code2,
  2: Target,
  3: Palette,
};

const EXTERNAL_API_URL = 'https://jsonplaceholder.typicode.com';

async function fetchExternalPosts() {
  const response = await fetch(`${EXTERNAL_API_URL}/posts?userId=1`);
  if (!response.ok) {
    throw new Error('Não foi possível consultar a API externa.');
  }
  const payload = await response.json();
  return Array.isArray(payload) ? payload.slice(0, 3) : [];
}

async function createExternalFeedback() {
  const response = await fetch(`${EXTERNAL_API_URL}/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Feedback LearnHub',
      body: 'Recomendação de conteúdo enviada via API externa em modo demonstração.',
      userId: 1,
    }),
  });

  if (!response.ok) {
    throw new Error('Não foi possível enviar o feedback para o serviço externo.');
  }

  return response.json();
}

async function updateExternalFeedback(postId, currentTitle) {
  const response = await fetch(`${EXTERNAL_API_URL}/posts/${postId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: postId,
      title: `${currentTitle} — atualizado`,
      body: 'Registro atualizado via API externa para validar a comunicação HTTP.',
      userId: 1,
    }),
  });

  if (!response.ok) {
    throw new Error('Não foi possível atualizar o registro no serviço externo.');
  }

  return response.json();
}

// Shared control: keyboard focus, touch target and accessible button semantics.
function Action({ style, children, onFocus, onBlur, ...props }) {
  const [focused, setFocused] = useState(false);
  const learning = useContext(LearningContext);
  const disabled = props.disabled || learning?.busy;
  return <TouchableOpacity accessibilityRole="button" activeOpacity={0.65}
    {...props} disabled={disabled} onFocus={(event) => { setFocused(true); onFocus?.(event); }} onBlur={(event) => { setFocused(false); onBlur?.(event); }}
    style={[style, styles.touchTarget, focused && styles.focusRing, disabled && styles.disabledControl]}>
    {children}
  </TouchableOpacity>;
}

function announce(text) {
  if (Platform.OS === 'ios') {
    AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
  } else if (Platform.OS !== 'web') {
    AccessibilityInfo.announceForAccessibility(text);
  }
}

const Stack = createNativeStackNavigator();
const linking = {
  prefixes: [],
  config: { screens: { home: '', details: 'curso/:courseId', progress: 'progresso', plans: 'planos', profile: 'perfil', help: 'ajuda' } },
};

// The provider owns every shared state, so it sits above the navigator: the state
// survives screen changes and is read by all screens through the context.
function App() {
  return <SafeAreaProvider>
    <LearningProvider>
      <AppShell />
    </LearningProvider>
  </SafeAreaProvider>;
}

function AppShell() {
  const { ready, error, reload } = useLearning();
  if (!ready) return <SafeAreaView style={styles.safeArea}>
    <Text accessibilityRole="header" style={styles.screenHeading}>LearnHub</Text>
    <Text accessibilityLiveRegion="polite" style={styles.description}>{error || 'Carregando dados salvos...'}</Text>
    {error && <Action style={styles.secondaryButton} onPress={reload}><Text style={styles.secondaryButtonText}>Tentar carregar novamente</Text></Action>}
  </SafeAreaView>;
  return <NavigationContainer linking={linking}>
    <Stack.Navigator initialRouteName="home" screenOptions={{ headerShown: false, gestureEnabled: true, fullScreenGestureEnabled: false }}>
      {['home', 'details', 'progress', 'plans', 'profile', 'help'].map(name => <Stack.Screen key={name} name={name} component={LearningScreen} />)}
    </Stack.Navigator>
  </NavigationContainer>;
}

// Avatar fed by the global profile state: it is rendered in the header of every
// screen, so the photo taken on Perfil is visible across the whole application.
function ProfileAvatar({ size = 42, label }) {
  const { profile, initials } = useProfile();
  const [broken, setBroken] = useState(false);
  const dimension = { width: size, height: size, borderRadius: size / 2 };
  const showPhoto = !!profile.avatarUri && !broken;

  // A stored URI can stop resolving (cache cleared, file removed): the initials
  // take over instead of leaving a blank area.
  useEffect(() => { setBroken(false); }, [profile.avatarUri]);

  if (showPhoto) {
    return <Image
      accessible
      accessibilityLabel={label || 'Foto de perfil do aluno'}
      accessibilityIgnoresInvertColors
      onError={() => setBroken(true)}
      source={{ uri: profile.avatarUri }}
      style={[styles.avatarImage, dimension]} />;
  }
  return <View accessible accessibilityLabel={label || 'Perfil sem foto'} style={[styles.avatarFallback, dimension]}>
    <Text style={[styles.avatarInitials, { fontSize: Math.round(size / 2.6) }]}>{initials}</Text>
  </View>;
}

function LearningScreen({ route, navigation }) {
  const {
    enrolled, completed, planId, busy, error, notice,
    enroll: enrollCourse, completeModule, removeCourse, selectPlan, clearNotice,
  } = useLearning();
  const activeTab = route.name;
  const courseId = route.params?.courseId ?? courses[0].id;
  const selectedCourse = courses.find(course => String(course.id) === String(courseId)) || courses[0];
  const [message, setMessage] = useState(route.params?.confirmation || '');
  const isFocused = useIsFocused();
  const heading = useRef(null);
  const scroll = useRef(null);
  const title = activeTab === 'help' ? 'Ajuda de acessibilidade' : activeTab === 'details' ? selectedCourse.title : tabs.find(tab => tab.key === activeTab).label;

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
    // Wait for the native transition before moving VoiceOver to the title.
    const unsubscribe = navigation.addListener('transitionEnd', focusHeading);
    const timer = setTimeout(focusHeading, 600);
    return () => { clearTimeout(timer); unsubscribe(); };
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
    if (!await enrollCourse(selectedCourse)) return;
    navigate('progress', courseId, `Matrícula de demonstração em ${selectedCourse.title} confirmada. Nenhuma cobrança realizada.`);
  };
  const finishModule = async index => {
    const done = completed[selectedCourse.id] || [];
    if (done.includes(index)) return;
    if (!enrolled.includes(selectedCourse.id)) return;
    if (!await completeModule(selectedCourse, index)) return;
    const percent = Math.round(((done.length + 1) / selectedCourse.modules.length) * 100);
    notify(`Módulo ${index + 1}, ${selectedCourse.modules[index]}, concluído. Progresso: ${percent} por cento.${percent === 100 ? ' Todos os módulos foram concluídos!' : ''}`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <View style={styles.header}>
          <View><Text style={styles.eyebrow}>Plataforma de cursos</Text><Text style={styles.title}>LearnHub</Text></View>
          <View style={styles.headerActions}>
            {navigation.canGoBack() && <Action style={styles.chip} onPress={back} accessibilityLabel="Voltar para a tela anterior"><Text>← Voltar</Text></Action>}
            <Action style={styles.avatarButton} onPress={() => navigate('profile')} accessibilityLabel="Abrir o perfil do aluno" accessibilityHint="Permite definir a foto de perfil usando a câmera ou a galeria">
              <ProfileAvatar size={38} label="Foto de perfil do aluno" />
            </Action>
          </View>
        </View>
        <Text ref={heading} accessible accessibilityRole="header" accessibilityLabel={message ? `${title}. ${message}` : title} tabIndex={-1} style={styles.screenHeading}>{title}</Text>
        <Text accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : 'none'} style={message || notice ? styles.feedback : { height: 0 }}>{message || notice}</Text>
        <Text accessibilityLiveRegion="polite" style={styles.description}>{error || (busy ? 'Salvando dados...' : 'Dados salvos neste dispositivo.')}</Text>
        <ScrollView ref={scroll} style={styles.content} contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled">
          {activeTab !== 'help' && <Action style={[styles.secondaryButton, { marginBottom: 16 }]} onPress={() => navigate('help')} accessibilityLabel="Ajuda de acessibilidade" accessibilityHint="Abre instruções para usar o aplicativo com leitor de tela"><Text style={styles.secondaryButtonText}>Como usar o aplicativo</Text></Action>}
          {activeTab === 'help' && <HelpScreen onExplore={() => navigate('home')} />}
          {activeTab === 'home' && <HomeScreen isFocused={isFocused} onOpenCourse={id => navigate('details', id)} />}
          {activeTab === 'details' && <DetailsScreen course={selectedCourse} onEnroll={enroll} enrolled={enrolled.includes(selectedCourse.id)} completed={completed[selectedCourse.id] || []} onComplete={finishModule} />}
          {activeTab === 'progress' && <ProgressScreen onRemove={async id => {
            if (await removeCourse(id)) notify('Matrícula e progresso removidos deste dispositivo.');
          }} enrolled={enrolled} onOpenCourse={id => navigate('details', id)} onExplore={() => navigate('home')} onOpenProfile={() => navigate('profile')} />}
          {activeTab === 'plans' && <PlansScreen selectedId={planId} onSelect={async plan => { if (!await selectPlan(plan.id)) return; notify(`Plano ${plan.name} selecionado para demonstração. Nenhuma assinatura ou cobrança realizada.`); }} />}
          {activeTab === 'profile' && <ProfileScreen onAnnounce={notify} onExplore={() => navigate('home')} />}
        </ScrollView>
        <View style={styles.tabBar}>
          {tabs.map(tab => {
            const Icon = tab.icon;
            return <Action key={tab.key} accessibilityLabel={tab.label} accessibilityState={{ selected: activeTab === tab.key }}
              style={[styles.tabButton, activeTab === tab.key && styles.tabButtonActive]} onPress={() => navigate(tab.key)}>
              <Icon accessible={false} importantForAccessibility="no" size={18} color={activeTab === tab.key ? '#4f46e5' : '#374151'} />
              <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>{tab.label}</Text>
            </Action>;
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

// Search term and category live in the global state, so the track cards, the
// filter chips and the course list all read and write the same source of truth.
function HomeScreen({ isFocused, onOpenCourse }) {
  const { query, setQuery, category, setCategory, resetFilters, visibleCourses } = useFilters();
  const lastFilters = useRef({ query, category });
  const [searchFeedback, setSearchFeedback] = useState('');
  const [externalStatus, setExternalStatus] = useState('loading');
  const [externalPosts, setExternalPosts] = useState([]);
  const [externalError, setExternalError] = useState('');

  const loadExternalPosts = async () => {
    setExternalStatus('loading');
    setExternalError('');
    try {
      const posts = await fetchExternalPosts();
      if (!posts.length) {
        setExternalStatus('empty');
        setExternalPosts([]);
        return;
      }
      setExternalPosts(posts);
      setExternalStatus('success');
    } catch (error) {
      setExternalStatus('error');
      setExternalError(error.message || 'Erro ao consultar a API externa.');
    }
  };

  const createExternalItem = async () => {
    setExternalStatus('loading');
    setExternalError('');
    try {
      const created = await createExternalFeedback();
      setExternalPosts(current => [created, ...current]);
      setExternalStatus('success');
      announce('Feedback enviado com sucesso para a API externa.');
    } catch (error) {
      setExternalStatus('error');
      setExternalError(error.message || 'Erro ao enviar feedback.');
    }
  };

  const updateExternalItem = async () => {
    if (!externalPosts.length) {
      setExternalStatus('empty');
      return;
    }
    setExternalStatus('loading');
    setExternalError('');
    try {
      const first = externalPosts[0];
      const updated = await updateExternalFeedback(first.id, first.title || 'Feedback');
      setExternalPosts(current => [updated, ...current.filter(item => item.id !== updated.id)].slice(0, 3));
      setExternalStatus('success');
      announce('Registro atualizado com sucesso no serviço externo.');
    } catch (error) {
      setExternalStatus('error');
      setExternalError(error.message || 'Erro ao atualizar o feedback externo.');
    }
  };

  useEffect(() => {
    if (!isFocused) return;
    if (lastFilters.current.query === query && lastFilters.current.category === category) return;
    const timer = setTimeout(() => {
      const feedback = visibleCourses.length
        ? `${visibleCourses.length} curso(s) encontrado(s) na categoria ${category}. Os resultados estão após as trilhas populares.`
        : 'Nenhum curso encontrado. Tente outro termo ou use Limpar filtros.';
      lastFilters.current = { query, category };
      setSearchFeedback(feedback);
      announce(feedback);
    }, 800);
    return () => clearTimeout(timer);
  }, [isFocused, query, category, visibleCourses.length]);

  useEffect(() => {
    loadExternalPosts();
  }, []);

  return (
    <View>
      <Text style={styles.description}>Busque um curso ou escolha uma categoria. Abra um curso para conhecer os detalhes e fazer uma matrícula de demonstração.</Text>
      <View style={styles.heroCard}>
        <View style={styles.heroIconWrap}>
          <Sparkles accessible={false} importantForAccessibility="no" size={18} color="#4f46e5" />
        </View>
        <Text style={styles.heroLabel}>Seu caminho de aprendizado</Text>
        <Text style={styles.heroTitle}>Aprenda com trilhas estruturadas</Text>
        <Text style={styles.heroSubtitle}>Descubra cursos pensados para te levar da base ao próximo nível com clareza e progressão real.</Text>
        <Action style={styles.primaryButton} onPress={() => onOpenCourse(courses[0].id)} accessibilityLabel={`Ver curso em destaque: ${courses[0].title}`}>
          <Text style={styles.primaryButtonText}>Ver curso em destaque</Text>
        </Action>
      </View>

      <View style={styles.externalCard}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Comunidade externa</Text>
        <Text style={styles.description}>Dados consultados em uma API pública, com estados de carregamento, sucesso, erro e ausência de dados.</Text>

        {externalStatus === 'loading' && <Text style={styles.description}>Carregando recomendações externas...</Text>}
        {externalStatus === 'error' && <Text style={styles.errorText}>{externalError}</Text>}
        {externalStatus === 'empty' && <Text style={styles.description}>Nenhum dado disponível no serviço externo no momento.</Text>}

        {externalStatus === 'success' && externalPosts.map((post) => (
          <View key={post.id} style={styles.externalItem}>
            <Text style={styles.externalItemTitle}>{post.title}</Text>
            <Text style={styles.externalItemBody}>{post.body}</Text>
          </View>
        ))}

        <View style={styles.externalActionRow}>
          <Action style={styles.secondaryButton} onPress={loadExternalPosts}><Text style={styles.secondaryButtonText}>Atualizar</Text></Action>
          <Action style={styles.secondaryButton} onPress={createExternalItem}><Text style={styles.secondaryButtonText}>Enviar feedback</Text></Action>
          <Action style={styles.secondaryButton} onPress={updateExternalItem}><Text style={styles.secondaryButtonText}>Atualizar item</Text></Action>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Search accessible={false} importantForAccessibility="no" size={16} color="#6b7280" />
        <TextInput accessibilityLabel="Buscar cursos" accessibilityHint="Digite um nome ou assunto. Os resultados são atualizados automaticamente." returnKeyType="search" placeholder="Buscar cursos" placeholderTextColor="#4b5563" value={query} onChangeText={setQuery} style={styles.searchInput} />
      </View>

      <View style={styles.chipRow}>
        {FILTER_CATEGORIES.map((item) => (
          <Action key={item} accessibilityLabel={`Filtrar cursos por ${item}`} accessibilityHint="Atualiza a lista de cursos exibidos" accessibilityState={{ selected: item === category }} onPress={() => setCategory(item)} style={[styles.chip, item === category && styles.chipActive]}>
            <Text style={[styles.chipText, item === category && styles.chipTextActive]}>{item}</Text>
          </Action>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.sectionTitle}>Trilhas populares</Text>
      {tracks.map((track) => {
        const Icon = trackIcons[track.id] || Compass;
        return (
          <Action key={track.id} style={styles.trackCard} accessibilityLabel={`Explorar trilha ${track.name}`} onPress={() => { setQuery(''); setCategory(track.id === 1 ? 'Mobile' : track.id === 2 ? 'Backend' : 'UI/UX'); }}>
            <View style={styles.trackHeader}>
              <View style={[styles.trackBadge, { backgroundColor: track.color }]}>
                <Icon accessible={false} importantForAccessibility="no" size={16} color="#fff" />
              </View>
              <Text style={styles.trackMeta}>1 curso disponível</Text>
            </View>
            <Text style={styles.trackName}>{track.name}</Text>
            <Text style={styles.trackDescription}>{track.description}</Text>
          </Action>
        );
      })}

      <Text accessibilityRole="header" style={styles.sectionTitle}>Cursos disponíveis</Text>
      <Text style={styles.description}>{visibleCourses.length} curso(s) encontrado(s) — {category}</Text>
      <Text accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : 'none'} style={searchFeedback ? styles.description : { height: 0 }}>{searchFeedback}</Text>
      {visibleCourses.length === 0 && <View style={styles.progressCard}><Text style={styles.description}>Nenhum curso encontrado. Tente outro termo ou limpe os filtros.</Text><Action style={styles.secondaryButton} onPress={resetFilters}><Text style={styles.secondaryButtonText}>Limpar filtros</Text></Action></View>}
      {visibleCourses.map((course) => (
        <Action
          key={course.id}
          style={styles.courseCard}
          accessibilityLabel={`Ver curso: ${course.title}, categoria ${course.category}, avaliação ${course.rating}, duração ${course.duration}, preço ${course.price}`}
          accessibilityHint="Abre os detalhes do curso"
          onPress={() => onOpenCourse(course.id)}
        >
          <Image accessible={false} importantForAccessibility="no" accessibilityIgnoresInvertColors source={{ uri: course.image }} style={styles.courseImage} />
          <View style={styles.courseContent}>
            <View style={styles.courseTopRow}>
              <Text style={styles.courseCategory}>{course.category}</Text>
              <View style={styles.ratingPill}>
                <Star accessible={false} importantForAccessibility="no" size={10} color="#b45309" fill="#b45309" />
                <Text style={styles.metaText}>{course.rating}</Text>
              </View>
            </View>
            <Text style={styles.courseTitle}>{course.title}</Text>
            <Text style={styles.courseAuthor}>por {course.author}</Text>
            <View style={styles.courseMetaRow}>
              <View style={styles.metaInfo}>
                <Clock3 accessible={false} importantForAccessibility="no" size={12} color="#4b5563" />
                <Text style={styles.metaText}>{course.duration}</Text>
              </View>
              <Text style={styles.coursePrice}>{course.price}</Text>
            </View>
          </View>
        </Action>
      ))}
    </View>
  );
}

function DetailsScreen({ course, onEnroll, enrolled, completed, onComplete }) {
  return (
    <View>
      <Image accessibilityLabel={`Imagem ilustrativa do curso ${course.title}`} accessibilityIgnoresInvertColors source={{ uri: course.image }} style={styles.detailsImage} />
      <Text style={styles.detailsCategory}>{course.category}</Text>
      <Text style={styles.detailsTitle}>{course.title}</Text>
      <Text style={styles.detailsAuthor}>Instrutor: {course.author}</Text>

      <View style={styles.ratingRow}>
        <View style={styles.metaInfo}>
          <Star accessible={false} importantForAccessibility="no" size={12} color="#b45309" fill="#b45309" />
          <Text style={styles.metaText}>{course.rating}</Text>
        </View>
        <View style={styles.metaInfo}>
          <Users accessible={false} importantForAccessibility="no" size={12} color="#4b5563" />
          <Text style={styles.metaText}>{course.students} alunos</Text>
        </View>
        <View style={styles.metaInfo}>
          <Clock3 accessible={false} importantForAccessibility="no" size={12} color="#4b5563" />
          <Text style={styles.metaText}>{course.duration}</Text>
        </View>
      </View>

      <Text accessibilityRole="header" style={styles.sectionTitle}>Sobre o curso</Text>
      <Text style={styles.description}>{course.description}</Text>

      <Text accessibilityRole="header" style={styles.sectionTitle}>Módulos</Text>
      {course.modules.map((module, index) => (
        <View key={module} style={styles.moduleItem}>
          <View style={styles.moduleNumberWrap}>
            <Text style={styles.moduleNumber}>{index + 1}</Text>
          </View>
          <Text style={styles.moduleText}>{module}</Text>
          {enrolled && <Action accessibilityLabel={`${completed.includes(index) ? 'Concluído' : 'Concluir módulo'}: ${module}`} accessibilityHint="Atualiza o progresso do curso" accessibilityState={{ disabled: completed.includes(index), checked: completed.includes(index) }} disabled={completed.includes(index)} style={styles.chip} onPress={() => onComplete(index)}><Text>{completed.includes(index) ? '✓ Concluído' : 'Concluir'}</Text></Action>}
        </View>
      ))}

      <View style={styles.priceCard}>
        <View>
          <Text style={styles.priceLabel}>Preço</Text>
          <Text style={styles.priceText}>{course.price}</Text>
        </View>
        <Action style={styles.primaryButton} onPress={onEnroll} accessibilityLabel={enrolled ? `Ver progresso do curso ${course.title}` : `Matricular-se no curso ${course.title} em modo demonstração`}>
          <Text style={styles.primaryButtonText}>{enrolled ? 'Ver meu progresso' : 'Matricular-se (demo)'}</Text>
        </Action>
      </View>
    </View>
  );
}

function ProgressScreen({ enrolled, onOpenCourse, onExplore, onRemove, onOpenProfile }) {
  const { profile, averageProgress: average, percentageOf: percentage, device, shareMyProgress } = useLearning();
  const learning = courses.filter(course => enrolled.includes(course.id));
  const shareState = device.share;
  return <View>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Meu progresso</Text>
    <Text style={styles.description}>Matrículas e conclusões são salvas neste dispositivo, inclusive após fechar o aplicativo.</Text>

    <View style={styles.identityCard}>
      <Action style={styles.avatarPlain} onPress={onOpenProfile} accessibilityLabel="Abrir o perfil do aluno">
        <ProfileAvatar size={52} />
      </Action>
      <View style={styles.identityText}>
        <Text style={styles.progressTitle}>{profile.displayName?.trim() || 'Aluno LearnHub'}</Text>
        <Text style={styles.description}>{profile.avatarUri ? 'Foto de perfil obtida do dispositivo.' : 'Defina um nome e uma foto na aba Perfil.'}</Text>
      </View>
    </View>

    <Action style={styles.secondaryButton} onPress={shareMyProgress} accessibilityLabel="Compartilhar meu progresso" accessibilityHint="Abre o compartilhamento do dispositivo com o resumo dos cursos">
      <View style={styles.inlineRow}>
        <Share2 accessible={false} importantForAccessibility="no" size={16} color="#312e81" />
        <Text style={styles.secondaryButtonText}>Compartilhar meu progresso</Text>
      </View>
    </Action>
    <Text accessibilityLiveRegion="polite" style={shareState.message ? (shareState.status === DEVICE_STATUS.PROBLEM ? styles.errorText : styles.deviceStatusText) : { height: 0 }}>{shareState.message}</Text>

    <View style={styles.summaryRow}>
      <View style={styles.summaryCard}><Text style={styles.summaryValue}>{learning.length}</Text><Text style={styles.summaryLabel}>cursos matriculados</Text></View>
      <View style={styles.summaryCard}><Text style={styles.summaryValue}>{average}%</Text><Text style={styles.summaryLabel}>progresso médio</Text></View>
    </View>
    {!learning.length && <View style={styles.progressCard}><Text style={styles.description}>Você ainda não se matriculou. Escolha um curso para começar.</Text><Action style={styles.primaryButton} onPress={onExplore}><Text style={styles.primaryButtonText}>Explorar cursos</Text></Action></View>}
    {learning.map(course => <View key={course.id} style={styles.progressCard}>
      <Text style={styles.progressTitle}>{course.title}</Text>
      <Text style={styles.description}>{percentage(course)}% concluído</Text>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`Progresso em ${course.title}`} accessibilityValue={{ min: 0, max: 100, now: percentage(course) }} style={styles.progressBarBackground}><View style={[styles.progressBarFill, { width: `${percentage(course)}%` }]} /></View>
      <Action style={[styles.secondaryButton, { marginTop: 16 }]} onPress={() => onOpenCourse(course.id)} accessibilityLabel={`Abrir módulos de ${course.title}`}><Text style={styles.secondaryButtonText}>Abrir módulos</Text></Action>
      <Action style={[styles.secondaryButton, { marginTop: 12 }]} accessibilityLabel={`Remover matrícula e progresso de ${course.title}`} onPress={() => onRemove(course.id)}><Text style={styles.secondaryButtonText}>Remover matrícula e progresso</Text></Action>
    </View>)}
  </View>;
}

// Native device resource: camera and photo library through expo-image-picker.
// Every outcome (granted, denied, canceled, unavailable, failed) is reported here.
function ProfileScreen({ onAnnounce, onExplore }) {
  const { profile, photoSupport, device, changeProfilePhoto, removeProfilePhoto, updateDisplayName } = useProfile();
  const [draftName, setDraftName] = useState(profile.displayName);
  const working = device.status === DEVICE_STATUS.WORKING;
  const problem = device.status === DEVICE_STATUS.PROBLEM;

  // Keeps the input in sync when the saved name changes elsewhere.
  useEffect(() => { setDraftName(profile.displayName); }, [profile.displayName]);

  const takePhoto = async source => {
    const outcome = await changeProfilePhoto(source);
    announce(outcome.message);
    return outcome;
  };

  const saveName = async () => {
    if (await updateDisplayName(draftName)) onAnnounce('Nome salvo neste dispositivo e aplicado em todas as telas.');
  };

  return <View>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Perfil do aluno</Text>
    <Text style={styles.description}>O nome e a foto definidos aqui ficam disponíveis em todas as telas do aplicativo e são salvos neste dispositivo.</Text>

    <View style={styles.profileCard}>
      <ProfileAvatar size={96} label={profile.avatarUri ? 'Foto de perfil atual do aluno' : 'Perfil ainda sem foto'} />
      <Text style={styles.profileName}>{profile.displayName?.trim() || 'Aluno LearnHub'}</Text>
      <Text style={styles.description}>
        {profile.avatarUri
          ? `Foto obtida da ${profile.avatarSource === PHOTO_SOURCE.CAMERA ? 'câmera' : 'galeria'} do dispositivo.`
          : 'Nenhuma foto definida. A foto é opcional e o aplicativo funciona sem ela.'}
      </Text>
    </View>

    <Text accessibilityRole="header" style={styles.sectionTitle}>Foto de perfil</Text>
    <Text style={styles.description}>O aplicativo solicita a permissão do sistema no momento do uso. Se a permissão for negada ou o recurso não existir, o perfil continua funcionando com as iniciais do nome.</Text>

    {!photoSupport.camera && <Text style={styles.noticeText}>{photoSupport.message}</Text>}

    <View style={styles.externalActionRow}>
      {photoSupport.camera && <Action style={styles.secondaryButton} disabled={working} onPress={() => takePhoto(PHOTO_SOURCE.CAMERA)}
        accessibilityLabel="Tirar foto com a câmera" accessibilityHint="Solicita a permissão de câmera e abre a câmera do dispositivo">
        <View style={styles.inlineRow}>
          <Camera accessible={false} importantForAccessibility="no" size={16} color="#312e81" />
          <Text style={styles.secondaryButtonText}>Usar a câmera</Text>
        </View>
      </Action>}
      {photoSupport.available && <Action style={styles.secondaryButton} disabled={working} onPress={() => takePhoto(PHOTO_SOURCE.LIBRARY)}
        accessibilityLabel="Escolher foto da galeria" accessibilityHint="Solicita a permissão de acesso às fotos e abre a galeria do dispositivo">
        <View style={styles.inlineRow}>
          <Images accessible={false} importantForAccessibility="no" size={16} color="#312e81" />
          <Text style={styles.secondaryButtonText}>Escolher da galeria</Text>
        </View>
      </Action>}
      {!!profile.avatarUri && <Action style={styles.secondaryButton} disabled={working} onPress={async () => {
        if (await removeProfilePhoto()) onAnnounce('Foto de perfil removida deste dispositivo.');
      }} accessibilityLabel="Remover a foto de perfil">
        <View style={styles.inlineRow}>
          <Trash accessible={false} importantForAccessibility="no" size={16} color="#312e81" />
          <Text style={styles.secondaryButtonText}>Remover foto</Text>
        </View>
      </Action>}
    </View>

    <Text accessibilityLiveRegion="polite" style={device.message ? (problem ? styles.errorText : styles.deviceStatusText) : { height: 0 }}>{device.message}</Text>

    <Text accessibilityRole="header" style={styles.sectionTitle}>Nome de exibição</Text>
    <View style={styles.searchBar}>
      <UserRound accessible={false} importantForAccessibility="no" size={16} color="#6b7280" />
      <TextInput accessibilityLabel="Nome de exibição" accessibilityHint="Usado no perfil, no progresso e no compartilhamento" placeholder="Como quer ser chamado" placeholderTextColor="#4b5563" value={draftName} onChangeText={setDraftName} maxLength={60} style={styles.searchInput} />
    </View>
    <Action style={styles.primaryButton} onPress={saveName} accessibilityLabel="Salvar nome de exibição">
      <Text style={styles.primaryButtonText}>Salvar nome</Text>
    </Action>

    <Action style={[styles.secondaryButton, { marginTop: 16 }]} onPress={onExplore} accessibilityLabel="Explorar cursos">
      <Text style={styles.secondaryButtonText}>Explorar cursos</Text>
    </Action>
  </View>;
}

function HelpScreen({ onExplore }) {
  return <View>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Navegar com VoiceOver</Text>
    <Text style={styles.description}>No iPhone, ative o VoiceOver em Ajustes, Acessibilidade. Com ele ativo, deslize um dedo para a direita ou esquerda para percorrer os elementos. Toque duas vezes para ativar o item selecionado. Deslize três dedos para rolar a página. Você pode pedir à Siri para desativar o VoiceOver.</Text>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Encontrar um curso</Text>
    <Text style={styles.description}>Na tela Início, use Buscar cursos ou escolha uma categoria. Os resultados aparecem após as trilhas populares. Selecione um curso para abrir os detalhes.</Text>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Matricular-se e acompanhar</Text>
    <Text style={styles.description}>Nos detalhes, encontre Matricular-se após a lista de módulos. A matrícula é uma demonstração, sem cobrança. Na tela Progresso, selecione Abrir módulos e depois Concluir no módulo desejado. Os dados são salvos neste dispositivo. Remover matrícula e progresso exclui a matrícula e as conclusões daquele curso.</Text>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Foto de perfil e compartilhamento</Text>
    <Text style={styles.description}>Na aba Perfil, escolha Usar a câmera ou Escolher da galeria. O sistema pedirá a permissão de acesso na primeira vez. A foto é opcional: se a permissão for negada ou o dispositivo não tiver o recurso, o perfil mostra as iniciais do nome e o aplicativo continua funcionando. O botão Remover foto apaga a imagem deste dispositivo. Na tela Progresso, Compartilhar meu progresso abre o compartilhamento do dispositivo com um resumo dos seus cursos.</Text>
    <Text accessibilityRole="header" style={styles.sectionTitle}>Voltar e trocar de tela</Text>
    <Text style={styles.description}>Use Voltar no topo para retornar à tela anterior. As abas Início, Curso, Progresso, Planos e Perfil ficam ao final da tela. Esta ajuda pode ser aberta novamente em Como usar o aplicativo.</Text>
    <Action style={styles.primaryButton} onPress={onExplore}><Text style={styles.primaryButtonText}>Explorar cursos</Text></Action>
  </View>;
}

function PlansScreen({ selectedId, onSelect }) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Planos do LearnHub</Text>
      {plans.map((plan) => (
        <View key={plan.id} style={styles.planCard}>
          <View style={styles.planHeader}>
            <Text style={styles.planName}>{plan.name}</Text>
            <BadgeCheck accessible={false} importantForAccessibility="no" size={18} color="#4f46e5" />
          </View>
          <Text style={styles.planPrice}>{plan.price}</Text>
          <Text style={styles.planDescription}>{plan.description}</Text>
          <Action style={styles.secondaryButton} accessibilityLabel={`Selecionar plano ${plan.name} em modo demonstração`} accessibilityHint="Marca o plano como selecionado sem realizar cobrança" accessibilityState={{ selected: selectedId === plan.id }} onPress={() => onSelect(plan)}>
            <Text style={styles.secondaryButtonText}>{selectedId === plan.id ? '✓ Plano selecionado' : 'Escolher plano (demo)'}</Text>
          </Action>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
  },
  focusRing: {
    borderWidth: 2,
    borderColor: '#111827',
  },
  disabledControl: {
    opacity: 0.6,
  },
  screenHeading: { fontSize: 22, fontWeight: '700', color: '#111827', paddingHorizontal: 20, marginBottom: 12 },
  feedback: { backgroundColor: '#dcfce7', color: '#14532d', padding: 16, marginHorizontal: 20, marginBottom: 12, borderRadius: 12, fontSize: 16 },
  searchInput: { flex: 1, minHeight: 48, color: '#111827', fontSize: 16 },
  safeArea: {
    flex: 1,
    backgroundColor: '#f6f7fb',
  },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    backgroundColor: '#f6f7fb',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#edf2f7',
  },
  eyebrow: {
    fontSize: 14,
    color: '#4b5563',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#111827',
  },
  avatarButton: {
    padding: 4,
    borderRadius: 24,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  avatarPlain: {
    minHeight: 52,
    minWidth: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImage: {
    backgroundColor: '#e5e7eb',
  },
  avatarFallback: {
    backgroundColor: '#5b4ef5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    color: '#fff',
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: '#eef1ff',
    borderRadius: 22,
    padding: 20,
    marginBottom: 18,
  },
  heroIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#ffffffcc',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroLabel: {
    color: '#5b4ef5',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  heroTitle: {
    color: '#111827',
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },
  heroSubtitle: {
    color: '#4b5563',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  primaryButton: {
    paddingHorizontal: 16,
    backgroundColor: '#5b4ef5',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  searchBar: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchPlaceholder: {
    color: '#9ca3af',
    fontSize: 14,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  chip: {
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  chipActive: {
    backgroundColor: '#5b4ef5',
    borderColor: '#5b4ef5',
  },
  chipText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#fff',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
    marginBottom: 12,
  },
  trackCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#eef2f7',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  trackHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  trackBadge: {
    alignSelf: 'flex-start',
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackName: {
    fontWeight: '700',
    fontSize: 18,
    color: '#111827',
    marginBottom: 6,
  },
  trackDescription: {
    color: '#4b5563',
    fontSize: 14,
    lineHeight: 18,
  },
  trackMeta: {
    color: '#4b5563',
    fontWeight: '600',
    fontSize: 14,
  },
  courseCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#eef2f7',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  courseImage: {
    width: '100%',
    height: 170,
  },
  courseContent: {
    padding: 14,
  },
  courseTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  courseCategory: {
    color: '#5b4ef5',
    fontWeight: '700',
    fontSize: 14,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#fff7ed',
    borderRadius: 999,
  },
  courseTitle: {
    color: '#111827',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 4,
  },
  courseAuthor: {
    color: '#4b5563',
    fontSize: 14,
    marginBottom: 12,
  },
  courseMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
  coursePrice: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '800',
  },
  detailsImage: {
    width: '100%',
    height: 230,
    borderRadius: 18,
    marginBottom: 16,
  },
  detailsCategory: {
    color: '#5b4ef5',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 8,
  },
  detailsTitle: {
    color: '#111827',
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 6,
  },
  detailsAuthor: {
    color: '#4b5563',
    fontSize: 14,
    marginBottom: 10,
  },
  ratingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  description: {
    color: '#374151',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 18,
  },
  moduleItem: {
    flexWrap: 'wrap',
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#eef2f7',
  },
  moduleNumberWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e9e7ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  moduleNumber: {
    color: '#5b4ef5',
    fontWeight: '700',
    fontSize: 14,
  },
  moduleText: {
    color: '#111827',
    fontSize: 14,
    flex: 1,
  },
  priceCard: {
    flexWrap: 'wrap',
    gap: 16,
    backgroundColor: '#f4f5ff',
    borderRadius: 18,
    padding: 18,
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: {
    color: '#4b5563',
    fontSize: 14,
    marginBottom: 4,
  },
  priceText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#111827',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#eef2f7',
    alignItems: 'flex-start',
  },
  summaryValue: {
    color: '#111827',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 4,
  },
  summaryLabel: {
    color: '#4b5563',
    fontSize: 14,
  },
  progressCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#eef2f7',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  progressTitle: {
    flex: 1,
    color: '#111827',
    fontWeight: '700',
  },
  progressPercent: {
    color: '#5b4ef5',
    fontWeight: '700',
  },
  progressBarBackground: {
    height: 10,
    backgroundColor: '#e5e7eb',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#5b4ef5',
    borderRadius: 999,
  },
  planCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#eef2f7',
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  planName: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '700',
  },
  planPrice: {
    color: '#5b4ef5',
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },
  planDescription: {
    color: '#4b5563',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  secondaryButton: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#edf2f7',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    gap: 4,
  },
  tabButtonActive: {
    backgroundColor: '#f3f1ff',
  },
  tabText: {
    color: '#4b5563',
    fontWeight: '600',
    fontSize: 14,
  },
  tabTextActive: {
    color: '#5b4ef5',
  },
  externalCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#eef2f7',
  },
  externalItem: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  externalItemTitle: {
    color: '#111827',
    fontWeight: '700',
    fontSize: 15,
    marginBottom: 6,
  },
  externalItemBody: {
    color: '#374151',
    fontSize: 14,
    lineHeight: 20,
  },
  externalActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  errorText: {
    color: '#b91c1c',
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  deviceStatusText: {
    color: '#1e3a8a',
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  noticeText: {
    color: '#78350f',
    backgroundColor: '#fffbeb',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    fontSize: 14,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#edf2f7',
    padding: 16,
    marginBottom: 14,
  },
  identityText: {
    flex: 1,
  },
  profileCard: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#edf2f7',
    padding: 20,
    marginBottom: 18,
    gap: 10,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
});

export default App;
