import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { ArrowRight, ChevronDown, ChevronUp, Clock3, Code2, Compass, MessageSquareQuote, Palette, Search, Target } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { SkeletonCard } from '../../shared/components/SkeletonCard.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';
import { createExternalFeedback, fetchExternalPosts, updateExternalFeedback } from '../community/communityApi.js';
import { useFilters, useLearning } from '../learning/LearningProvider.js';
import { FILTER_CATEGORIES } from '../learning/learningReducer.js';
import { courses, tracks } from './catalogData.js';

const trackIcons = {
  1: Code2,
  2: Target,
  3: Palette,
};

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80';

function CourseBadge({ badge }) {
  if (!badge) return <View />;
  if (badge === 'Recomendado') {
    return (
      <View style={styles.badgeRecommended}>
        <Text style={styles.badgeRecommendedText}>{badge}</Text>
      </View>
    );
  }
  if (badge === 'Novo') {
    return (
      <View style={styles.badgeNew}>
        <Text style={styles.badgeNewText}>{badge}</Text>
      </View>
    );
  }
  return (
    <View style={styles.badgePopular}>
      <Text style={styles.badgePopularText}>{badge}</Text>
    </View>
  );
}

export function HomeScreen({ isFocused, onOpenCourse }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;
  const courseColumns = width >= 1160 ? 4 : width >= 860 ? 3 : width >= 560 ? 2 : 1;
  const cellWidth = `${100 / courseColumns}%`;
  const trackColumns = width >= 900 ? 3 : 1;
  const trackWidth = `${100 / trackColumns}%`;

  const { query, setQuery, category, setCategory, resetFilters, visibleCourses } = useFilters();
  const { courses: catalogCourses, enrolled, percentageOf } = useLearning();
  const activeCourses = catalogCourses?.length ? catalogCourses : courses;
  const lastFilters = useRef({ query, category });
  const [searchFeedback, setSearchFeedback] = useState('');
  const [externalStatus, setExternalStatus] = useState('loading');
  const [externalPosts, setExternalPosts] = useState([]);
  const [externalError, setExternalError] = useState('');
  const initialPageSize = isDesktop ? 4 : 3;
  const [visibleLimit, setVisibleLimit] = useState(initialPageSize);

  useEffect(() => {
    setVisibleLimit(isDesktop ? 4 : 3);
  }, [query, category, isDesktop]);

  const displayedCourses = visibleCourses.slice(0, visibleLimit);
  const remainingCourses = Math.max(0, visibleCourses.length - displayedCourses.length);
  const canCollapseCourses = visibleCourses.length > initialPageSize && displayedCourses.length > initialPageSize;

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
      triggerHaptic('success');
      announce('Feedback enviado com sucesso para a API externa.');
    } catch (error) {
      setExternalStatus('error');
      triggerHaptic('error');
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
        ? `${visibleCourses.length} curso(s) encontrado(s) na categoria ${category}.`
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

  const innerStyle = isDesktop ? styles.pageInner : styles.pageInnerMobile;

  return (
    <View style={innerStyle}>
      {!isDesktop && (
        <View style={[styles.searchBar, { marginTop: 14 }]}>
          <Search accessible={false} importantForAccessibility="no" size={18} color={COLORS.muted} />
          <TextInput
            accessibilityLabel="Buscar cursos"
            accessibilityHint="Digite um nome ou assunto. Os resultados são atualizados automaticamente."
            returnKeyType="search"
            placeholder="Qual tecnologia você quer estudar?"
            placeholderTextColor={COLORS.muted}
            value={query}
            onChangeText={setQuery}
            style={styles.searchInput}
          />
        </View>
      )}

      {/* LearnHub Editorial Split Hero */}
      <View style={styles.heroBannerCard}>
        {isDesktop ? (
          <View style={styles.heroDesktopRow}>
            <View style={styles.heroTextCol}>
              <View style={styles.heroPillTag}>
                <Text style={styles.heroPillTagText}>TRILHAS ESTRUTURADAS • LEARNHUB</Text>
              </View>
              <Text style={styles.heroHeading}>
                Construa sua evolução em tecnologia sem estudar no escuro
              </Text>
              <Text style={styles.heroSub}>
                Conecte cursos de Mobile, Back-end e UX Design em trilhas claras, com aulas demonstrativas em vídeo, apostilas em PDF e progresso sincronizado.
              </Text>
              <Action
                style={styles.primaryButton}
                onPress={() => onOpenCourse(courses[0].id)}
                accessibilityLabel={`Começar pelo curso ${courses[0].title}`}
              >
                <Text style={styles.primaryButtonText}>Começar trilha recomendada</Text>
                <ArrowRight accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
              </Action>

              <View style={styles.heroMetricsRow}>
                <View style={styles.heroMetricPill}>
                  <Text style={styles.heroMetricText}>{courses.length} cursos práticos</Text>
                </View>
                <View style={styles.heroMetricPill}>
                  <Text style={styles.heroMetricText}>Vídeo + Apostilas PDF</Text>
                </View>
                <View style={styles.heroMetricPill}>
                  <Text style={styles.heroMetricText}>Offline-first &amp; Acessível</Text>
                </View>
              </View>
            </View>

            <View style={styles.heroImageFrameDesktop}>
              <Image
                accessible={false}
                importantForAccessibility="no"
                source={{ uri: HERO_IMAGE }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>
          </View>
        ) : (
          <View>
            <Image
              accessible={false}
              importantForAccessibility="no"
              source={{ uri: HERO_IMAGE }}
              style={styles.heroImageMobile}
              resizeMode="cover"
            />
            <View style={styles.heroMobileBody}>
              <View style={styles.heroPillTag}>
                <Text style={styles.heroPillTagText}>TRILHAS GUIADAS</Text>
              </View>
              <Text style={[styles.heroHeading, { fontSize: 22, lineHeight: 28 }]}>
                Evolua passo a passo com trilhas práticas
              </Text>
              <Text style={styles.heroSub}>
                Aulas em vídeo, apostilas em PDF e progresso salvo neste dispositivo.
              </Text>
              <Action
                style={styles.primaryButton}
                onPress={() => onOpenCourse(courses[0].id)}
                accessibilityLabel={`Começar pelo curso ${courses[0].title}`}
              >
                <Text style={styles.primaryButtonText}>Ver curso recomendado</Text>
              </Action>
            </View>
          </View>
        )}
      </View>

      {/* Career Tracks first — LearnHub's core value proposition */}
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Trilhas de carreira
      </Text>
      <Text style={styles.description}>
        Toque em uma trilha para abrir imediatamente o primeiro curso recomendado para o seu objetivo.
      </Text>
      <View style={styles.trackGrid}>
        {tracks.map(track => {
          const Icon = trackIcons[track.id] || Compass;
          const targetCategory = track.id === 1 ? 'Mobile' : track.id === 2 ? 'Backend' : 'UI/UX';
          const trackCourses = activeCourses.filter(item => item.category === targetCategory);
          const firstCourse = trackCourses[0] || activeCourses[0];
          return (
            <View key={track.id} style={[styles.courseGridCell, { width: trackWidth }]}>
              <Action
                style={styles.trackCard}
                accessibilityLabel={`Abrir trilha ${track.name}: começa em ${firstCourse.title}`}
                accessibilityHint="Abre imediatamente o primeiro curso desta trilha"
                onPress={() => {
                  setQuery('');
                  setCategory(targetCategory);
                  onOpenCourse(firstCourse.id);
                }}
              >
                <View style={styles.trackHeader}>
                  <View style={[styles.trackBadge, { backgroundColor: track.color }]}>
                    <Icon accessible={false} importantForAccessibility="no" size={18} color="#fff" />
                  </View>
                  <Text style={styles.trackMeta}>
                    {trackCourses.length || track.courses} cursos • {track.level}
                  </Text>
                </View>
                <Text style={styles.trackName}>{track.name}</Text>
                <Text style={styles.trackDescription}>{track.description}</Text>
                <View style={[styles.inlineRow, { marginTop: 12 }]}>
                  <Text style={{ color: COLORS.primary, fontSize: 13, fontWeight: '800' }}>
                    Abrir trilha agora
                  </Text>
                  <ArrowRight accessible={false} importantForAccessibility="no" size={14} color={COLORS.primary} />
                </View>
              </Action>
            </View>
          );
        })}
      </View>

      {/* Catalog Section with Rounded Filter Pills */}
      <Text accessibilityRole="header" style={styles.sectionHeadingLarge}>
        Catálogo de cursos
      </Text>
      <Text style={styles.description}>
        Explore cursos individuais com módulos práticos, vídeo demonstrativo e guia rápido em PDF.
      </Text>

      <View style={styles.chipRow}>
        {FILTER_CATEGORIES.map(item => {
          const active = item === category;
          return (
            <Action
              key={item}
              accessibilityLabel={`Filtrar cursos por ${item}`}
              accessibilityHint="Atualiza a grade de cursos exibidos"
              accessibilityState={{ selected: active }}
              onPress={() => setCategory(item)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {item === 'Todos' ? 'Todos os cursos' : item}
              </Text>
            </Action>
          );
        })}
      </View>

      <Text style={[styles.metaText, { marginBottom: 14 }]}>
        {visibleCourses.length} curso(s) disponível(is){query ? ` para "${query}"` : ''} em {category}
      </Text>
      <Text
        accessibilityLiveRegion={Platform.OS === 'web' ? 'polite' : 'none'}
        style={searchFeedback ? styles.srOnlyHeading : { height: 0 }}
      >
        {searchFeedback}
      </Text>

      {visibleCourses.length === 0 && (
        <View style={[styles.progressCard, { alignItems: 'flex-start', gap: 10 }]}>
          <Text style={styles.courseTitle}>Nenhum curso encontrado para este filtro.</Text>
          <Text style={styles.description}>Tente outro termo de busca ou limpe os filtros selecionados.</Text>
          <Action style={styles.secondaryButton} onPress={resetFilters}>
            <Text style={styles.secondaryButtonText}>Limpar filtros</Text>
          </Action>
        </View>
      )}

      {/* Responsive Course Grid */}
      <View style={styles.courseGrid}>
        {displayedCourses.map(course => {
          const isEnrolled = enrolled.includes(course.id);
          const pct = isEnrolled ? percentageOf(course) : 0;
          return (
            <View key={course.id} style={[styles.courseGridCell, { width: cellWidth }]}>
              <Action
                style={styles.courseCard}
                accessibilityLabel={`Ver curso: ${course.title}, categoria ${course.category}, por ${course.author}, avaliação ${course.rating}, valor ${course.price}`}
                accessibilityHint="Abre os detalhes e módulos do curso"
                onPress={() => onOpenCourse(course.id)}
              >
                <View style={styles.courseImageWrap}>
                  <Image
                    accessible={false}
                    importantForAccessibility="no"
                    accessibilityIgnoresInvertColors
                    source={{ uri: course.image }}
                    style={styles.courseImage}
                    resizeMode="cover"
                  />
                </View>

                <View style={styles.courseContent}>
                  <View>
                    <View style={styles.courseTopMeta}>
                      <View style={styles.courseCategoryPill}>
                        <Text style={styles.courseCategoryText}>{course.category}</Text>
                      </View>
                      <View style={styles.metaInfo}>
                        <Clock3 accessible={false} importantForAccessibility="no" size={12} color={COLORS.muted} />
                        <Text style={styles.metaText}>{course.duration}</Text>
                      </View>
                    </View>

                    <Text style={styles.courseTitle} numberOfLines={2}>
                      {course.title}
                    </Text>
                    <Text style={styles.courseAuthor} numberOfLines={1}>
                      Instrutor(a): {course.author}
                    </Text>

                    <View
                      style={styles.ratingPill}
                      accessible={false}
                      importantForAccessibility="no-hide-descendants"
                    >
                      <Text style={styles.ratingNumber}>★ {course.rating.toFixed(1)}</Text>
                      <Text style={styles.metaText}>• {course.students.toLocaleString('pt-BR')} estudantes</Text>
                    </View>
                  </View>

                  <View style={{ gap: 10 }}>
                    <View style={styles.courseFooterRow}>
                      <CourseBadge badge={course.badge} />
                      <Text style={styles.coursePrice}>{course.price}</Text>
                    </View>

                    {isEnrolled && (
                      <View>
                        <Text style={[styles.metaText, { color: COLORS.primary, fontWeight: '700' }]}>
                          Em andamento • {pct}% concluído
                        </Text>
                        <View style={[styles.progressBarBackground, { marginTop: 4 }]}>
                          <View style={[styles.progressBarFill, { width: `${pct}%` }]} />
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              </Action>
            </View>
          );
        })}
      </View>

      {(remainingCourses > 0 || canCollapseCourses) && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: -6, marginBottom: 24 }}>
          {remainingCourses > 0 && (
            <Action
              style={[styles.outlineButton, { paddingHorizontal: 18, paddingVertical: 10 }]}
              accessibilityLabel={`Ver mais cursos, ${remainingCourses} restante(s)`}
              accessibilityHint="Carrega mais cursos na grade do catálogo"
              onPress={() => {
                const next = visibleLimit + 4;
                setVisibleLimit(next);
                announce(`Exibindo ${Math.min(next, visibleCourses.length)} de ${visibleCourses.length} cursos.`);
              }}
            >
              <View style={styles.inlineRow}>
                <Text style={styles.outlineButtonText}>
                  Ver mais cursos (+{remainingCourses})
                </Text>
                <ChevronDown accessible={false} importantForAccessibility="no" size={16} color={COLORS.primary} />
              </View>
            </Action>
          )}
          {canCollapseCourses && (
            <Action
              style={[styles.outlineButton, { paddingHorizontal: 16, paddingVertical: 10 }]}
              accessibilityLabel="Ver menos cursos"
              onPress={() => {
                setVisibleLimit(initialPageSize);
                announce(`Exibindo os ${initialPageSize} primeiros cursos.`);
              }}
            >
              <View style={styles.inlineRow}>
                <Text style={styles.outlineButtonText}>Ver menos</Text>
                <ChevronUp accessible={false} importantForAccessibility="no" size={16} color={COLORS.muted} />
              </View>
            </Action>
          )}
        </View>
      )}

      {/* External HTTPS Community Feed (Etapa 6 & Etapa 8) */}
      <View style={styles.externalCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <MessageSquareQuote accessible={false} importantForAccessibility="no" size={20} color={COLORS.primary} />
          <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>
            Comunidade de estudos (integração HTTPS externa)
          </Text>
        </View>
        <Text style={styles.description}>
          Recomendações consultadas e enviadas via HTTPS (JSONPlaceholder), com validação de protocolo seguro, timeout e tratamento de estados.
        </Text>

        {externalStatus === 'loading' && (
          <View>
            <Text accessibilityLiveRegion="polite" style={styles.srOnlyHeading}>
              Consultando publicações da comunidade...
            </Text>
            <View style={[styles.trackGrid, { marginBottom: 4 }]}>
              {[1, 2, 3].map(placeholder => (
                <View key={placeholder} style={[styles.courseGridCell, { width: trackWidth, marginBottom: 10 }]}>
                  <SkeletonCard lines={3} />
                </View>
              ))}
            </View>
          </View>
        )}
        {externalStatus === 'error' && <StatusBanner variant="error" message={externalError} />}
        {externalStatus === 'empty' && (
          <Text accessibilityLiveRegion="polite" style={styles.description}>
            Nenhuma publicação disponível no serviço externo no momento.
          </Text>
        )}

        {externalStatus === 'success' && (
          <View style={[styles.trackGrid, { marginBottom: 4 }]}>
            {externalPosts.map(post => (
              <View key={post.id} style={[styles.courseGridCell, { width: trackWidth, marginBottom: 10 }]}>
                <View style={styles.externalItem}>
                  <Text style={styles.externalItemTitle} numberOfLines={2}>
                    {post.title}
                  </Text>
                  <Text style={styles.externalItemBody} numberOfLines={3}>
                    {post.body}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.externalActionRow}>
          <Action style={styles.outlineButton} onPress={loadExternalPosts}>
            <Text style={styles.outlineButtonText}>Atualizar mural</Text>
          </Action>
          <Action style={styles.primaryButton} onPress={createExternalItem}>
            <Text style={styles.primaryButtonText}>Enviar recomendação</Text>
          </Action>
          <Action style={styles.outlineButton} onPress={updateExternalItem}>
            <Text style={styles.outlineButtonText}>Editar publicação</Text>
          </Action>
        </View>
      </View>
    </View>
  );
}
