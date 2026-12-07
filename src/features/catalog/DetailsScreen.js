import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  FileText,
  Globe,
  GraduationCap,
  Lock,
  MonitorSmartphone,
  Play,
  PlayCircle,
  Sparkles,
  Users,
} from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { SwipeBackView } from '../../shared/components/SwipeBackView.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';
import { useAuth } from '../auth/AuthProvider.js';
import { CertificateModal } from '../certificates/CertificateModal.js';
import { issueCourseCertificate } from '../certificates/certificateApi.js';
import { useLearning } from '../learning/LearningProvider.js';
import { LessonPdfViewer } from './LessonPdfViewer.js';
import { LessonVideoPlayer } from './LessonVideoPlayer.js';
import { getModuleLessons } from './catalogData.js';

export function DetailsScreen({
  course,
  onEnroll,
  enrolled,
  completed,
  onComplete,
  onSelectCourse,
  activePlan = null,
  onRequirePlan,
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= 940;
  const innerStyle = width >= 860 ? styles.pageInner : styles.pageInnerMobile;

  const { user } = useAuth();
  const { courses: allCourses, profile } = useLearning();
  const trackPeers = (allCourses || []).filter(item => item.category === course.category);
  const [openSections, setOpenSections] = useState([0]);
  const [activeLesson, setActiveLesson] = useState(null); // { lesson, moduleIndex }
  const [activeCertificate, setActiveCertificate] = useState(null);
  const [lockedNotice, setLockedNotice] = useState('');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [expandedHeaderDesc, setExpandedHeaderDesc] = useState(false);
  const modalScrollRef = useRef(null);

  const hasPlanAccess = enrolled || Boolean(activePlan);

  useEffect(() => {
    setOpenSections([0]);
    setActiveLesson(null);
    setActiveCertificate(null);
    setLockedNotice('');
    setShowMoreDetails(false);
    setExpandedHeaderDesc(false);
  }, [course.id]);

  const allExpanded = openSections.length === course.modules.length;
  const progressPct = Math.round((completed.length / course.modules.length) * 100);
  const totalMaterials = course.modules.length * 2;
  const outcomes = course.outcomes || [
    `Dominar os fundamentos práticos de ${course.title}`,
    'Aplicar boas práticas de arquitetura e organização de código',
    'Desenvolver funcionalidades completas do zero à entrega',
    'Validar fluxos reais com segurança e acessibilidade',
  ];

  const toggleSection = index => {
    setOpenSections(current =>
      current.includes(index) ? current.filter(i => i !== index) : [...current, index],
    );
  };

  const toggleAllSections = () => {
    setOpenSections(allExpanded ? [] : course.modules.map((_, idx) => idx));
  };

  const openLesson = (lesson, moduleIndex) => {
    if (!hasPlanAccess && !lesson.preview) {
      triggerHaptic('error');
      const msg = `Este material exige um plano ativo. Assine um plano para liberar todas as aulas e PDFs de "${course.title}".`;
      setLockedNotice(msg);
      announce(msg);
      return;
    }
    setLockedNotice('');
    setActiveLesson({ lesson, moduleIndex });
    modalScrollRef.current?.scrollTo?.({ y: 0, animated: true });
    announce(`Abrindo ${lesson.title}`);
  };

  const goToNextModule = currentModuleIndex => {
    const nextIdx = currentModuleIndex + 1;
    if (nextIdx >= course.modules.length) return;
    setOpenSections(current => (current.includes(nextIdx) ? current : [...current, nextIdx]));
    const nextLessons = getModuleLessons(course, nextIdx);
    if (nextLessons.length > 0) {
      openLesson(nextLessons[0], nextIdx);
    }
  };

  const handlePrimaryCourseAction = () => {
    if (!hasPlanAccess && onRequirePlan) {
      triggerHaptic('success');
      onRequirePlan(course);
      return;
    }
    onEnroll();
  };

  const openPreview = () => {
    const firstLessons = getModuleLessons(course, 0);
    openLesson(firstLessons[0], 0);
  };

  const closeLesson = () => {
    setActiveLesson(null);
  };

  const handleOpenCertificate = async () => {
    try {
      const cert = await issueCourseCertificate({
        course,
        completedModules: completed,
        studentName: profile.displayName?.trim() || user?.name || 'Aluno LearnHub',
        userId: user?.id || 'guest',
      });
      triggerHaptic('success');
      setActiveCertificate(cert);
      announce(`Certificado de conclusão de ${course.title} emitido.`);
    } catch (error) {
      triggerHaptic('error');
      announce(error.message || 'Conclua todos os módulos para emitir o certificado.');
    }
  };

  const enrollmentCard = (
    <View style={styles.purchaseSidebarCard}>
      <Action
        style={styles.previewThumbWrap}
        onPress={openPreview}
        accessibilityLabel={`Assistir prévia em vídeo de ${course.title}`}
      >
        <Image
          accessible={false}
          importantForAccessibility="no"
          source={{ uri: course.image }}
          style={styles.previewThumbImage}
          resizeMode="cover"
        />
        <View style={styles.previewPlayCircle}>
          <Play accessible={false} importantForAccessibility="no" size={22} color={COLORS.primary} fill={COLORS.primary} />
        </View>
        <Text style={styles.previewLabel}>Assistir aula demonstrativa</Text>
      </Action>

      <View style={styles.purchaseBody}>
        <View style={styles.bigPriceRow}>
          <Text style={styles.priceText}>{course.price}</Text>
          <View style={hasPlanAccess ? styles.badgeNew : styles.badgePopular}>
            <Text style={hasPlanAccess ? styles.badgeNewText : styles.badgePopularText}>
              {activePlan ? `Incluso no ${activePlan.name}` : enrolled ? 'Matriculado' : 'Requer plano ativo'}
            </Text>
          </View>
        </View>
        <Text style={styles.discountText}>
          {activePlan
            ? `Liberado pela sua assinatura ${activePlan.name} (modo demonstração)`
            : 'Assine um plano (a partir de R$ 19,99/mês) para liberar todos os cursos e PDFs'}
        </Text>

        <Action
          style={[styles.primaryButton, { marginTop: 16 }]}
          onPress={handlePrimaryCourseAction}
          accessibilityLabel={
            enrolled
              ? `Ir para Minha jornada de ${course.title}`
              : activePlan
                ? `Matricular-se no curso ${course.title} incluso no plano ${activePlan.name}`
                : `Escolher plano para desbloquear o curso ${course.title}`
          }
        >
          {!hasPlanAccess && <Lock accessible={false} importantForAccessibility="no" size={16} color="#FFF" />}
          <Text style={styles.primaryButtonText}>
            {enrolled
              ? 'Ver minha jornada'
              : activePlan
                ? `Matricular-se (${activePlan.name})`
                : 'Assinar plano para matricular'}
          </Text>
        </Action>

        <Action
          style={[styles.outlineButton, { marginTop: 10 }]}
          onPress={openPreview}
          accessibilityLabel="Abrir aula demonstrativa gratuita do curso"
        >
          <Text style={styles.outlineButtonText}>
            {hasPlanAccess ? 'Explorar materiais (Vídeo + PDF)' : 'Assistir 1ª aula de amostra'}
          </Text>
        </Action>

        {enrolled && progressPct === 100 && (
          <Action
            style={[styles.primaryButton, { marginTop: 10, backgroundColor: COLORS.ink }]}
            onPress={handleOpenCertificate}
            accessibilityLabel={`Emitir certificado de 100% do curso ${course.title}`}
          >
            <Award accessible={false} importantForAccessibility="no" size={16} color="#5EEAD4" />
            <Text style={styles.primaryButtonText}>Emitir Certificado (100%)</Text>
          </Action>
        )}

        <Text style={styles.includesTitle}>Recursos incluídos na trilha:</Text>
        <View style={styles.includesRow}>
          <PlayCircle accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
          <Text style={styles.includesText}>{course.duration} de aulas em vídeo</Text>
        </View>
        <View style={styles.includesRow}>
          <FileText accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
          <Text style={styles.includesText}>{course.modules.length} guias de revisão em PDF</Text>
        </View>
        <View style={styles.includesRow}>
          <MonitorSmartphone accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
          <Text style={styles.includesText}>Acesso multiplataforma Web e Mobile</Text>
        </View>
        <View style={styles.includesRow}>
          <Award accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
          <Text style={styles.includesText}>Persistência offline-first do progresso</Text>
        </View>
      </View>
    </View>
  );

  return (
    <View>
      {/* Compact Course Header with Immediate Action Buttons */}
      <View style={[styles.darkBannerFull, !isWide && { paddingVertical: 18, marginBottom: 16 }]}>
        <View style={innerStyle}>
          <View style={{ maxWidth: isWide ? 760 : '100%' }}>
            <Text style={styles.detailsCategory}>
              Trilha {course.category} • {course.duration}
            </Text>
            <Text style={[styles.detailsTitle, !isWide && { fontSize: 22, lineHeight: 28, marginBottom: 6 }]}>
              {course.title}
            </Text>
            <Text
              numberOfLines={expandedHeaderDesc ? undefined : isWide ? 3 : 2}
              style={[styles.detailsSubtitle, !isWide && { fontSize: 14, lineHeight: 20, marginBottom: 4 }]}
            >
              {expandedHeaderDesc && course.description && course.description !== course.subtitle
                ? `${course.subtitle ? `${course.subtitle} ` : ''}${course.description}`
                : course.subtitle || course.description}
            </Text>
            <Action
              style={{ alignSelf: 'flex-start', minHeight: 32, paddingVertical: 2, marginBottom: 8 }}
              onPress={() => setExpandedHeaderDesc(current => !current)}
              accessibilityLabel={expandedHeaderDesc ? 'Ver menos sobre o curso' : 'Ver mais sobre o curso'}
              accessibilityState={{ expanded: expandedHeaderDesc }}
            >
              <View style={styles.inlineRow}>
                <Text style={{ color: '#5EEAD4', fontSize: 13, fontWeight: '800' }}>
                  {expandedHeaderDesc ? 'Ver menos' : 'Ver mais'}
                </Text>
                {expandedHeaderDesc ? (
                  <ChevronUp accessible={false} importantForAccessibility="no" size={14} color="#5EEAD4" />
                ) : (
                  <ChevronDown accessible={false} importantForAccessibility="no" size={14} color="#5EEAD4" />
                )}
              </View>
            </Action>

            <View
              accessible
              accessibilityLabel={`Avaliação ${course.rating} de 5 estrelas, ${course.students} estudantes, instrutor ${course.author}`}
              style={styles.ratingRow}
            >
              {!!course.badge && (
                <View style={styles.badgePopular}>
                  <Text style={styles.badgePopularText}>{course.badge}</Text>
                </View>
              )}
              <View style={[styles.ratingPill, { marginBottom: 0 }]}>
                <Text style={[styles.ratingNumber, { color: COLORS.amberLight }]}>
                  ★ {course.rating.toFixed(1)}
                </Text>
              </View>
              <View style={styles.metaInfo}>
                <Users accessible={false} importantForAccessibility="no" size={14} color="#CBD5E1" />
                <Text style={styles.detailsMetaText}>
                  {course.students.toLocaleString('pt-BR')} alunos
                </Text>
              </View>
              <Text style={styles.detailsMetaText}>
                Por <Text style={{ color: '#5EEAD4', fontWeight: '700' }}>{course.author}</Text>
              </Text>
            </View>

            {isWide && (
              <View style={[styles.ratingRow, { marginTop: 8 }]}>
                <View style={styles.metaInfo}>
                  <Sparkles accessible={false} importantForAccessibility="no" size={13} color="#CBD5E1" />
                  <Text style={styles.detailsMetaText}>
                    Atualizado em {course.updatedAt || '11/2026'}
                  </Text>
                </View>
                <View style={styles.metaInfo}>
                  <Globe accessible={false} importantForAccessibility="no" size={13} color="#CBD5E1" />
                  <Text style={styles.detailsMetaText}>Português (Brasil)</Text>
                </View>
                <View style={styles.metaInfo}>
                  <Clock3 accessible={false} importantForAccessibility="no" size={13} color="#CBD5E1" />
                  <Text style={styles.detailsMetaText}>{course.duration}</Text>
                </View>
              </View>
            )}

            {/* Quick Start Actions right at the top on mobile/tablet so user doesn't have to scroll */}
            {!isWide && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                <Action
                  style={[styles.primaryButton, { flex: 1, minWidth: 165, paddingVertical: 11 }]}
                  onPress={handlePrimaryCourseAction}
                  accessibilityLabel={
                    enrolled
                      ? `Ir para Minha jornada de ${course.title}`
                      : activePlan
                        ? `Matricular-se no curso ${course.title} incluso no plano ${activePlan.name}`
                        : `Escolher plano para desbloquear ${course.title}`
                  }
                >
                  {!hasPlanAccess && <Lock accessible={false} importantForAccessibility="no" size={15} color="#FFF" />}
                  <Text style={styles.primaryButtonText}>
                    {enrolled
                      ? `Minha jornada (${progressPct}%)`
                      : activePlan
                        ? `Matricular (${activePlan.name})`
                        : `Desbloquear (${course.price})`}
                  </Text>
                </Action>
                <Action
                  style={[
                    styles.outlineButton,
                    {
                      backgroundColor: '#1E293B',
                      borderColor: '#334155',
                      paddingVertical: 11,
                      paddingHorizontal: 14,
                    },
                  ]}
                  onPress={openPreview}
                  accessibilityLabel={`Abrir primeira aula de amostra de ${course.title}`}
                >
                  <View style={styles.inlineRow}>
                    <Play accessible={false} importantForAccessibility="no" size={15} color="#5EEAD4" fill="#5EEAD4" />
                    <Text style={[styles.outlineButtonText, { color: '#FFFFFF' }]}>
                      {hasPlanAccess ? 'Assistir 1ª aula' : 'Amostra grátis'}
                    </Text>
                  </View>
                </Action>
                {enrolled && progressPct === 100 && (
                  <Action
                    style={[styles.primaryButton, { width: '100%', backgroundColor: '#134E4A', borderWidth: 1, borderColor: '#5EEAD4' }]}
                    onPress={handleOpenCertificate}
                    accessibilityLabel={`Emitir certificado de ${course.title}`}
                  >
                    <Award accessible={false} importantForAccessibility="no" size={16} color="#5EEAD4" />
                    <Text style={styles.primaryButtonText}>Ver Certificado de Conclusão (100%)</Text>
                  </Action>
                )}
              </View>
            )}
          </View>
        </View>
      </View>

      <View style={innerStyle}>
        {trackPeers.length > 1 && onSelectCourse && (
          <View style={{ marginBottom: 18 }}>
            <Text style={[styles.eyebrow, { marginBottom: 8 }]}>
              Trilha {course.category} • {trackPeers.length} cursos conectados
            </Text>
            <View style={[styles.chipRow, { marginBottom: 0 }]}>
              {trackPeers.map((peer, idx) => {
                const active = peer.id === course.id;
                return (
                  <Action
                    key={peer.id}
                    style={[styles.chip, active && styles.chipActive]}
                    accessibilityLabel={`Curso ${idx + 1} da trilha ${course.category}: ${peer.title}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => onSelectCourse(peer.id)}
                  >
                    <Text numberOfLines={1} style={[styles.chipText, active && styles.chipTextActive]}>
                      {idx + 1}. {peer.title}
                    </Text>
                  </Action>
                );
              })}
            </View>
          </View>
        )}

        <View style={isWide ? styles.detailsColumns : undefined}>
          <View style={styles.detailsMainCol}>
            {/* Modules & Lessons FIRST — immediately visible without scrolling down */}
            <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0 }]}>
              Módulos e aulas do curso
            </Text>
            {!!lockedNotice && (
              <View style={{ marginBottom: 14 }}>
                <StatusBanner variant="warning" message={lockedNotice} />
                {onRequirePlan && (
                  <Action
                    style={[styles.primaryButton, { alignSelf: 'flex-start' }]}
                    onPress={() => onRequirePlan(course)}
                    accessibilityLabel="Ir para tela de planos para desbloquear aulas"
                  >
                    <Lock accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
                    <Text style={styles.primaryButtonText}>Ver planos disponíveis</Text>
                  </Action>
                )}
              </View>
            )}
            <View style={styles.curriculumSummaryRow}>
              <Text style={styles.metaText}>
                {course.modules.length} módulos • {totalMaterials} materiais (Vídeo + PDF) • {course.duration}
              </Text>
              <Action
                style={{ minHeight: 34, justifyContent: 'center' }}
                onPress={toggleAllSections}
                accessibilityLabel={allExpanded ? 'Recolher todos os módulos' : 'Expandir todos os módulos'}
              >
                <Text style={styles.linkButtonText}>
                  {allExpanded ? 'Recolher todos' : 'Expandir todos os módulos'}
                </Text>
              </Action>
            </View>

            <View style={{ marginBottom: 24 }}>
              {course.modules.map((module, index) => {
                const isOpen = openSections.includes(index);
                const isDone = completed.includes(index);
                const lessons = getModuleLessons(course, index);

                return (
                  <View key={module} style={styles.moduleContainer}>
                    <Action
                      style={styles.moduleHeaderButton}
                      accessibilityLabel={`Módulo ${index + 1}: ${module}${isDone ? ', concluído' : ''}`}
                      accessibilityHint={isOpen ? 'Recolhe os materiais deste módulo' : 'Mostra vídeo e PDF deste módulo'}
                      accessibilityState={{ expanded: isOpen }}
                      onPress={() => toggleSection(index)}
                    >
                      <View style={styles.moduleNumberBadge}>
                        <Text style={styles.moduleNumberText}>{index + 1}</Text>
                      </View>
                      <Text style={styles.moduleText}>{module}</Text>
                      <Text style={styles.metaText}>
                        {isDone ? '✓ Concluído' : `${lessons.length} itens`}
                      </Text>
                      {isOpen ? (
                        <ChevronUp accessible={false} importantForAccessibility="no" size={18} color={COLORS.ink} />
                      ) : (
                        <ChevronDown accessible={false} importantForAccessibility="no" size={18} color={COLORS.ink} />
                      )}
                    </Action>

                    {isOpen && (
                      <View style={styles.lessonList}>
                        {lessons.map(lesson => {
                          const isVideo = lesson.type === 'video';
                          const locked = !hasPlanAccess && !lesson.preview;
                          return (
                            <Action
                              key={lesson.id}
                              style={styles.lessonRow}
                              onPress={() => openLesson(lesson, index)}
                              accessibilityLabel={`${lesson.title}, ${lesson.meta}${locked ? ', exclusivo para assinantes' : ''}`}
                              accessibilityHint={
                                locked
                                  ? 'Requer plano ativo para abrir este material'
                                  : isVideo
                                    ? 'Abre o player da aula em vídeo'
                                    : 'Abre a apostila em PDF'
                              }
                            >
                              {locked ? (
                                <Lock
                                  accessible={false}
                                  importantForAccessibility="no"
                                  size={16}
                                  color={COLORS.amber}
                                />
                              ) : isVideo ? (
                                <PlayCircle
                                  accessible={false}
                                  importantForAccessibility="no"
                                  size={17}
                                  color={COLORS.primary}
                                />
                              ) : (
                                <FileText
                                  accessible={false}
                                  importantForAccessibility="no"
                                  size={17}
                                  color={COLORS.inkSoft}
                                />
                              )}
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                  style={[
                                    styles.lessonTitle,
                                    lesson.preview && styles.lessonTitlePreview,
                                    locked && { color: COLORS.muted },
                                  ]}
                                >
                                  {lesson.title}
                                </Text>
                              </View>
                              {lesson.preview && <Text style={styles.lessonPreviewTag}>Amostra</Text>}
                              {locked && (
                                <Text style={[styles.badgePopularText, { fontSize: 11 }]}>Plano</Text>
                              )}
                              <Text style={styles.metaText}>{lesson.meta}</Text>
                            </Action>
                          );
                        })}

                        {enrolled && (
                          <View
                            style={[
                              styles.moduleFooterRow,
                              { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
                            ]}
                          >
                            <Action
                              accessibilityLabel={`${isDone ? 'Módulo concluído' : 'Concluir módulo'}: ${module}`}
                              accessibilityHint="Registra a conclusão deste módulo no seu progresso"
                              accessibilityState={{ disabled: isDone, checked: isDone }}
                              disabled={isDone}
                              style={[styles.chip, isDone && styles.chipActive]}
                              onPress={() => onComplete(index)}
                            >
                              <Text style={[styles.chipText, isDone && styles.chipTextActive]}>
                                {isDone ? '✓ Módulo concluído' : 'Marcar módulo como concluído'}
                              </Text>
                            </Action>

                            {isDone && index + 1 < course.modules.length && (
                              <Action
                                style={[styles.primaryButton, { paddingVertical: 8, paddingHorizontal: 14, minHeight: 38 }]}
                                onPress={() => goToNextModule(index)}
                                accessibilityLabel={`Ir para o próximo módulo: Módulo ${index + 2}, ${course.modules[index + 1]}`}
                              >
                                <Text style={[styles.primaryButtonText, { fontSize: 13 }]}>
                                  Ir para o Módulo {index + 2}
                                </Text>
                                <ArrowRight accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
                              </Action>
                            )}

                            {isDone && index + 1 === course.modules.length && progressPct === 100 && (
                              <Action
                                style={[
                                  styles.primaryButton,
                                  { paddingVertical: 8, paddingHorizontal: 14, minHeight: 38, backgroundColor: COLORS.ink },
                                ]}
                                onPress={handleOpenCertificate}
                                accessibilityLabel={`Emitir certificado de conclusão do curso ${course.title}`}
                              >
                                <Award accessible={false} importantForAccessibility="no" size={15} color="#5EEAD4" />
                                <Text style={[styles.primaryButtonText, { fontSize: 13 }]}>Emitir Certificado</Text>
                              </Action>
                            )}
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Learning Outcomes Card with Ver mais / Ver menos */}
            <View style={styles.whatYouLearnBox}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0 }]}>
                Competências desenvolvidas neste curso
              </Text>
              <View style={styles.outcomesGrid}>
                {(showMoreDetails ? outcomes : outcomes.slice(0, 2)).map(item => (
                  <View
                    key={item}
                    style={[styles.outcomeItem, { width: isWide ? '50%' : '100%' }]}
                  >
                    <Check accessible={false} importantForAccessibility="no" size={16} color={COLORS.primary} />
                    <Text style={styles.outcomeText}>{item}</Text>
                  </View>
                ))}
              </View>
              {outcomes.length > 2 && (
                <Action
                  style={{ alignSelf: 'flex-start', minHeight: 34, paddingVertical: 4 }}
                  onPress={() => setShowMoreDetails(current => !current)}
                  accessibilityLabel={showMoreDetails ? 'Ver menos detalhes do curso' : 'Ver mais detalhes do curso'}
                  accessibilityState={{ expanded: showMoreDetails }}
                >
                  <View style={styles.inlineRow}>
                    <Text style={styles.linkButtonText}>
                      {showMoreDetails ? 'Ver menos' : `Ver mais (+${outcomes.length - 2} competências)`}
                    </Text>
                    {showMoreDetails ? (
                      <ChevronUp accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                    ) : (
                      <ChevronDown accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                    )}
                  </View>
                </Action>
              )}
            </View>

            {!isWide && enrollmentCard}

            {/* About & Instructor */}
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Sobre a formação
            </Text>
            <Text style={styles.description}>{course.description}</Text>

            <View style={styles.instructorBox}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0 }]}>
                Docente responsável
              </Text>
              <Text style={{ color: COLORS.primary, fontSize: 17, fontWeight: '800' }}>
                {course.author}
              </Text>
              <Text style={[styles.metaText, { marginBottom: 8 }]}>
                {course.authorRole || 'Especialista convidado(a) LearnHub'}
              </Text>
              <Text style={[styles.description, { marginBottom: 0 }]}>
                Atua no desenvolvimento de soluções digitais escaláveis, com foco em didática orientada a projetos reais, código limpo e interfaces inclusivas.
              </Text>
            </View>
          </View>

          {isWide && <View style={styles.detailsSideCol}>{enrollmentCard}</View>}
        </View>
      </View>

      {/* LearnHub Interactive Study Studio Modal with Swipe-Back Support */}
      <Modal
        visible={Boolean(activeLesson)}
        animationType="slide"
        presentationStyle="fullScreen"
        transparent={false}
        onRequestClose={closeLesson}
      >
        {activeLesson && (
          <View
            accessibilityViewIsModal
            style={[
              styles.safeArea,
              {
                backgroundColor: COLORS.ink,
                paddingTop: Platform.OS === 'ios' ? Math.max(insets.top, 56) : Math.max(insets.top, 12),
                paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 34) : insets.bottom,
              },
            ]}
          >
            <StatusBar style="light" />
            <View style={[styles.classroomTopBar, { paddingHorizontal: 12, paddingVertical: 10, gap: 8 }]}>
              <Action
                style={[styles.headerButton, { backgroundColor: '#1E293B', borderColor: '#334155' }]}
                onPress={closeLesson}
                accessibilityLabel="Voltar ao curso"
              >
                <ArrowLeft accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
                <Text style={[styles.headerButtonText, { color: '#FFF' }]}>
                  {isWide ? 'Voltar ao curso' : 'Voltar'}
                </Text>
              </Action>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, justifyContent: 'flex-end' }}>
                <View style={[styles.brandLogoBox, { width: 26, height: 26, borderRadius: 7 }]}>
                  <GraduationCap accessible={false} importantForAccessibility="no" size={14} color="#FFF" />
                </View>
                <Text
                  style={{ color: '#FFF', fontWeight: '700', fontSize: 14, flexShrink: 1 }}
                  numberOfLines={1}
                >
                  {course.title}
                </Text>
                {enrolled && isWide && (
                  <Text style={{ color: '#5EEAD4', fontSize: 12, fontWeight: '700' }}>
                    • {progressPct}% concluído
                  </Text>
                )}
              </View>
            </View>

            <SwipeBackView enabled onBack={closeLesson}>
              <View style={isWide ? styles.classroomBodyDesktop : { flex: 1, backgroundColor: COLORS.canvas }}>
                <ScrollView ref={modalScrollRef} style={styles.classroomMain}>
                  {activeLesson.lesson.type === 'video' ? (
                    <LessonVideoPlayer lesson={activeLesson.lesson} />
                  ) : (
                    <LessonPdfViewer
                      course={course}
                      lesson={activeLesson.lesson}
                      moduleIndex={activeLesson.moduleIndex}
                    />
                  )}

                  <View style={{ padding: isWide ? 24 : 16, maxWidth: 820 }}>
                    {(() => {
                      const currentLessons = getModuleLessons(course, activeLesson.moduleIndex);
                      const companionLesson =
                        currentLessons.find(item => item.id !== activeLesson.lesson.id) || null;
                      const currentDone = completed.includes(activeLesson.moduleIndex);
                      const nextIdx = activeLesson.moduleIndex + 1;
                      const hasNextModule = nextIdx < course.modules.length;
                      const nextTitle = hasNextModule ? course.modules[nextIdx] : '';

                      return (
                        <>
                          {companionLesson && (
                            <Action
                              style={[
                                styles.outlineButton,
                                { marginBottom: 16, alignSelf: 'flex-start', paddingVertical: 9, paddingHorizontal: 14 },
                              ]}
                              onPress={() => openLesson(companionLesson, activeLesson.moduleIndex)}
                              accessibilityLabel={
                                companionLesson.type === 'pdf'
                                  ? `Abrir apostila PDF do módulo ${activeLesson.moduleIndex + 1}`
                                  : `Assistir videoaula do módulo ${activeLesson.moduleIndex + 1}`
                              }
                            >
                              <View style={styles.inlineRow}>
                                {companionLesson.type === 'pdf' ? (
                                  <FileText accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                                ) : (
                                  <PlayCircle accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                                )}
                                <Text style={[styles.outlineButtonText, { fontSize: 13 }]}>
                                  {companionLesson.type === 'pdf'
                                    ? 'Abrir Apostila PDF deste módulo'
                                    : 'Assistir Videoaula deste módulo'}
                                </Text>
                              </View>
                            </Action>
                          )}

                          <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0 }]}>
                            Resumo da aula
                          </Text>
                          <Text style={styles.description}>{activeLesson.lesson.summary}</Text>

                          <Text accessibilityRole="header" style={styles.sectionTitle}>
                            Roteiro de estudo
                          </Text>
                          {activeLesson.lesson.highlights.map(item => (
                            <View key={item} style={styles.moduleItem}>
                              <Check accessible={false} importantForAccessibility="no" size={16} color={COLORS.primary} />
                              <Text style={styles.moduleText}>{item}</Text>
                            </View>
                          ))}

                          {enrolled && !currentDone && (
                            <Action
                              style={[styles.primaryButton, { marginTop: 18, alignSelf: isWide ? 'flex-start' : 'stretch' }]}
                              onPress={() => onComplete(activeLesson.moduleIndex)}
                              accessibilityLabel={`Concluir módulo ${activeLesson.moduleIndex + 1}`}
                            >
                              <Check accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
                              <Text style={styles.primaryButtonText}>
                                Concluir módulo {activeLesson.moduleIndex + 1}
                              </Text>
                            </Action>
                          )}

                          {enrolled && currentDone && (
                            <View
                              style={{
                                marginTop: 18,
                                padding: 16,
                                borderRadius: 14,
                                backgroundColor: COLORS.primaryTint,
                                borderWidth: 1,
                                borderColor: COLORS.primarySoft,
                                gap: 12,
                              }}
                            >
                              <View style={styles.inlineRow}>
                                <Check accessible={false} importantForAccessibility="no" size={18} color={COLORS.primaryDark} />
                                <Text style={{ color: COLORS.primaryDark, fontWeight: '800', fontSize: 15, flex: 1 }}>
                                  Módulo {activeLesson.moduleIndex + 1} concluído!
                                </Text>
                              </View>

                              {hasNextModule ? (
                                <Action
                                  style={styles.primaryButton}
                                  onPress={() => goToNextModule(activeLesson.moduleIndex)}
                                  accessibilityLabel={`Avançar para o Módulo ${nextIdx + 1}: ${nextTitle}`}
                                >
                                  <Text style={[styles.primaryButtonText, { flexShrink: 1 }]} numberOfLines={1}>
                                    Ir para o Módulo {nextIdx + 1}: {nextTitle}
                                  </Text>
                                  <ArrowRight accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
                                </Action>
                              ) : progressPct === 100 ? (
                                <Action
                                  style={[styles.primaryButton, { backgroundColor: COLORS.ink }]}
                                  onPress={() => {
                                    closeLesson();
                                    handleOpenCertificate();
                                  }}
                                  accessibilityLabel={`Emitir certificado de conclusão de ${course.title}`}
                                >
                                  <Award accessible={false} importantForAccessibility="no" size={16} color="#5EEAD4" />
                                  <Text style={styles.primaryButtonText}>Emitir Certificado de Conclusão (100%)</Text>
                                </Action>
                              ) : null}
                            </View>
                          )}
                        </>
                      );
                    })()}
                  </View>
                </ScrollView>

                {isWide && (
                  <ScrollView style={styles.classroomSidebar}>
                    <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
                      <Text style={{ fontWeight: '800', fontSize: 15, color: COLORS.ink }}>
                        Roteiro do curso
                      </Text>
                    </View>
                    {course.modules.map((modTitle, modIdx) => {
                      const modLessons = getModuleLessons(course, modIdx);
                      const modDone = completed.includes(modIdx);
                      return (
                        <View key={modTitle} style={{ borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
                          <View style={{ padding: 12, backgroundColor: COLORS.canvas }}>
                            <Text style={{ fontWeight: '700', fontSize: 13, color: COLORS.ink }}>
                              Módulo {modIdx + 1}: {modTitle} {modDone ? '✓' : ''}
                            </Text>
                          </View>
                          {modLessons.map(item => {
                            const selected = item.id === activeLesson.lesson.id;
                            return (
                              <Action
                                key={item.id}
                                style={[
                                  { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
                                  selected && { backgroundColor: COLORS.primaryTint },
                                ]}
                                onPress={() => openLesson(item, modIdx)}
                                accessibilityLabel={`Alternar para ${item.title}`}
                              >
                                {item.type === 'video' ? (
                                  <PlayCircle accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                                ) : (
                                  <FileText accessible={false} importantForAccessibility="no" size={15} color={COLORS.inkSoft} />
                                )}
                                <View style={{ flex: 1, minWidth: 0 }}>
                                  <Text
                                    style={{
                                      fontSize: 13,
                                      color: selected ? COLORS.primary : COLORS.ink,
                                      fontWeight: selected ? '800' : '500',
                                    }}
                                  >
                                    {item.title}
                                  </Text>
                                  <Text style={styles.metaText}>{item.meta}</Text>
                                </View>
                              </Action>
                            );
                          })}
                        </View>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            </SwipeBackView>
          </View>
        )}
      </Modal>

      <CertificateModal
        visible={Boolean(activeCertificate)}
        certificate={activeCertificate}
        onClose={() => setActiveCertificate(null)}
      />
    </View>
  );
}
