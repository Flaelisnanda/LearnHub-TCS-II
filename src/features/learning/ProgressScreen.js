import React, { useState } from 'react';
import { Image, Text, View, useWindowDimensions } from 'react-native';
import { Award, Share2, Trash2 } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';
import { useAuth } from '../auth/AuthProvider.js';
import { CertificateModal } from '../certificates/CertificateModal.js';
import { issueCourseCertificate } from '../certificates/certificateApi.js';
import { ProfileAvatar } from '../profile/ProfileAvatar.js';
import { useLearning } from './LearningProvider.js';
import { DEVICE_STATUS } from './learningReducer.js';

export function ProgressScreen({ enrolled, onOpenCourse, onExplore, onRemove, onOpenProfile }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;
  const innerStyle = isDesktop ? styles.pageInner : styles.pageInnerMobile;
  const cols = width >= 1040 ? 3 : width >= 640 ? 2 : 1;
  const cellWidth = `${100 / cols}%`;

  const { user } = useAuth();
  const {
    courses,
    completed,
    profile,
    averageProgress: average,
    percentageOf: percentage,
    device,
    shareMyProgress,
  } = useLearning();
  const [activeCertificate, setActiveCertificate] = useState(null);
  const learning = courses.filter(course => enrolled.includes(course.id));
  const shareState = device.share;

  const openCertificateForCourse = async course => {
    try {
      const cert = await issueCourseCertificate({
        course,
        completedModules: completed[course.id] || [],
        studentName: profile.displayName?.trim() || user?.name || 'Aluno LearnHub',
        userId: user?.id || 'guest',
      });
      triggerHaptic('success');
      setActiveCertificate(cert);
      announce(`Certificado do curso ${course.title} emitido com código ${cert.code}.`);
    } catch (error) {
      triggerHaptic('error');
      announce(error.message || 'Não foi possível emitir o certificado.');
    }
  };

  return (
    <View>
      <View style={styles.darkBannerFull}>
        <View style={innerStyle}>
          <Text style={styles.detailsCategory}>Painel do Estudante</Text>
          <Text accessibilityRole="header" style={styles.detailsTitle}>
            Minha jornada de estudos
          </Text>
          <Text style={styles.detailsSubtitle}>
            Acompanhe seus cursos em andamento, retome módulos concluídos e compartilhe seu resumo pelo sistema.
          </Text>
        </View>
      </View>

      <View style={innerStyle}>
        <View style={styles.identityCard}>
          <Action style={styles.avatarPlain} onPress={onOpenProfile} accessibilityLabel="Abrir o perfil do aluno">
            <ProfileAvatar size={52} />
          </Action>
          <View style={styles.identityText}>
            <Text style={styles.progressTitle}>{profile.displayName?.trim() || 'Aluno LearnHub'}</Text>
            <Text style={styles.metaText}>
              {profile.avatarUri
                ? 'Foto de perfil capturada no dispositivo.'
                : 'Defina seu nome e sua foto na seção Conta.'}
            </Text>
          </View>
          <Action
            style={styles.outlineButton}
            onPress={shareMyProgress}
            accessibilityLabel="Compartilhar meu progresso"
            accessibilityHint="Abre o compartilhamento do dispositivo com o resumo dos cursos"
          >
            <View style={styles.inlineRow}>
              <Share2 accessible={false} importantForAccessibility="no" size={16} color={COLORS.primary} />
              <Text style={styles.outlineButtonText}>Compartilhar resumo</Text>
            </View>
          </Action>
        </View>

        {!!shareState.message && (
          <Text
            accessibilityLiveRegion="polite"
            style={shareState.status === DEVICE_STATUS.PROBLEM ? styles.errorText : styles.deviceStatusText}
          >
            {shareState.message}
          </Text>
        )}

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{learning.length}</Text>
            <Text style={styles.summaryLabel}>cursos matriculados</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{average}%</Text>
            <Text style={styles.summaryLabel}>progresso médio</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>
              {learning.filter(c => percentage(c) === 100).length}
            </Text>
            <Text style={styles.summaryLabel}>cursos finalizados</Text>
          </View>
        </View>

        {!learning.length && (
          <View style={[styles.progressCard, { padding: 28, alignItems: 'center', gap: 10 }]}>
            <Text style={styles.courseTitle}>Sua trilha ainda está vazia</Text>
            <Text style={[styles.description, { textAlign: 'center', maxWidth: 460 }]}>
              Escolha um curso no catálogo para iniciar seus estudos gratuitamente em modo demonstração.
            </Text>
            <Action style={styles.primaryButton} onPress={onExplore}>
              <Text style={styles.primaryButtonText}>Explorar catálogo</Text>
            </Action>
          </View>
        )}

        {learning.length > 0 && (
          <View style={styles.courseGrid}>
            {learning.map(course => {
              const pct = percentage(course);
              return (
                <View key={course.id} style={[styles.courseGridCell, { width: cellWidth }]}>
                  <View style={styles.courseCard}>
                    <View style={styles.courseImageWrap}>
                      <Image
                        accessible={false}
                        importantForAccessibility="no"
                        source={{ uri: course.image }}
                        style={styles.courseImage}
                        resizeMode="cover"
                      />
                    </View>
                    <View style={styles.courseContent}>
                      <View>
                        <Text style={styles.courseTitle} numberOfLines={2}>
                          {course.title}
                        </Text>
                        <Text style={styles.courseAuthor}>{course.author}</Text>

                        <View
                          accessible
                          accessibilityRole="progressbar"
                          accessibilityLabel={`Progresso em ${course.title}`}
                          accessibilityValue={{ min: 0, max: 100, now: pct }}
                          style={[styles.progressBarBackground, { marginTop: 6, marginBottom: 6 }]}
                        >
                          <View style={[styles.progressBarFill, { width: `${pct}%` }]} />
                        </View>
                        <Text style={styles.metaText}>
                          {pct === 0 ? 'Pronto para iniciar' : `${pct}% concluído`}
                        </Text>
                      </View>

                      <View style={{ gap: 8, marginTop: 14 }}>
                        {pct === 100 && (
                          <Action
                            style={[styles.primaryButton, { backgroundColor: COLORS.ink }]}
                            onPress={() => openCertificateForCourse(course)}
                            accessibilityLabel={`Emitir certificado de conclusão de ${course.title}`}
                          >
                            <Award accessible={false} importantForAccessibility="no" size={16} color="#5EEAD4" />
                            <Text style={styles.primaryButtonText}>Emitir Certificado (100%)</Text>
                          </Action>
                        )}
                        <Action
                          style={styles.primaryButton}
                          onPress={() => onOpenCourse(course.id)}
                          accessibilityLabel={`Abrir módulos de ${course.title}`}
                        >
                          <Text style={styles.primaryButtonText}>
                            {pct === 0 ? 'Iniciar módulos' : pct === 100 ? 'Revisar módulos' : 'Continuar módulos'}
                          </Text>
                        </Action>
                        <Action
                          style={styles.dangerOutlineButton}
                          accessibilityLabel={`Remover matrícula e progresso de ${course.title}`}
                          onPress={() => onRemove(course.id)}
                        >
                          <View style={styles.inlineRow}>
                            <Trash2 accessible={false} importantForAccessibility="no" size={14} color={COLORS.errorText} />
                            <Text style={styles.dangerOutlineButtonText}>Remover da jornada</Text>
                          </View>
                        </Action>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <CertificateModal
        visible={Boolean(activeCertificate)}
        certificate={activeCertificate}
        onClose={() => setActiveCertificate(null)}
      />
    </View>
  );
}
