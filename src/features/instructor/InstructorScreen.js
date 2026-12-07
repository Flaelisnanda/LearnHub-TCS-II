import React, { useEffect, useState } from 'react';
import { Linking, Platform, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { CloudUpload, ExternalLink, FileText, FolderPlus, HardDrive, Layers, RefreshCw, Video } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { resolveDeviceMediaUrl } from '../../shared/mediaUrl.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';
import { useAuth } from '../auth/AuthProvider.js';
import { useLearning } from '../learning/LearningProvider.js';
import {
  fetchStorageStatus,
  publishCourse,
  uploadLessonMediaToS3,
} from './instructorApi.js';

const CATEGORIES = ['Mobile', 'Backend', 'UI/UX'];

export function InstructorScreen({ onOpenCourse }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const innerStyle = isWide ? styles.pageInner : styles.pageInnerMobile;

  const { user } = useAuth();
  const { courses, updateCatalogCourses } = useLearning();
  const isInstructor = user?.role === 'instructor';

  const [storageStatus, setStorageStatus] = useState({
    provider: 'local-fallback',
    s3Online: false,
    bucket: 'learnhub-media',
    endpoint: 'http://localhost:4566',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { variant, message }

  // New Course State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Mobile');
  const [duration, setDuration] = useState('12h');
  const [price, setPrice] = useState('R$ 129,90');
  const [description, setDescription] = useState('');
  const [modulesInput, setModulesInput] = useState(
    'Fundamentos e Arquitetura\nImplementação Prática\nTestes e Publicação',
  );

  // S3 Media Upload State
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id ?? 1);
  const [selectedModuleIndex, setSelectedModuleIndex] = useState(0);
  const [mediaKind, setMediaKind] = useState('pdf'); // 'pdf' | 'video'
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaSummary, setMediaSummary] = useState('');
  const [externalVideoUrl, setExternalVideoUrl] = useState('');
  const [lastUpload, setLastUpload] = useState(null);

  const selectedCourse = courses.find(c => String(c.id) === String(selectedCourseId)) || courses[0];

  const refreshS3Status = async () => {
    const status = await fetchStorageStatus();
    setStorageStatus(status);
  };

  useEffect(() => {
    refreshS3Status();
  }, []);

  const handleCreateCourse = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await publishCourse({
        title,
        category,
        duration,
        price,
        description,
        modules: modulesInput,
      });
      if (Array.isArray(result?.courses)) {
        updateCatalogCourses(result.courses);
      }
      if (result?.course?.id) {
        setSelectedCourseId(result.course.id);
        setSelectedModuleIndex(0);
      }
      setTitle('');
      setDescription('');
      triggerHaptic('success');
      const msg = `Curso "${result.course.title}" publicado com sucesso no catálogo!`;
      setFeedback({ variant: 'success', message: msg });
      announce(msg);
    } catch (error) {
      triggerHaptic('error');
      setFeedback({ variant: 'error', message: error.message || 'Erro ao publicar curso.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadMedia = async () => {
    if (!selectedCourse) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const modTitle = selectedCourse.modules[selectedModuleIndex] || 'Módulo 1';
      const result = await uploadLessonMediaToS3({
        courseId: selectedCourse.id,
        moduleIndex: selectedModuleIndex,
        kind: mediaKind,
        title:
          mediaTitle.trim() ||
          (mediaKind === 'pdf' ? `Apostila S3: ${modTitle}` : `Aula em Vídeo S3: ${modTitle}`),
        summary:
          mediaSummary.trim() ||
          `Material didático publicado por ${user?.name || 'Professor'} para o módulo ${modTitle}.`,
        externalUrl: mediaKind === 'video' ? externalVideoUrl.trim() : '',
      });

      if (Array.isArray(result?.courses)) {
        updateCatalogCourses(result.courses);
      }
      setLastUpload(result);
      setMediaTitle('');
      setMediaSummary('');
      triggerHaptic('success');
      const msg = `Material (${mediaKind.toUpperCase()}) armazenado em ${result.s3Uri} (${
        result.provider === 'localstack-s3' ? 'LocalStack AWS S3' : 'Fallback Local'
      }).`;
      setFeedback({ variant: 'success', message: msg });
      announce(msg);
      refreshS3Status();
    } catch (error) {
      triggerHaptic('error');
      setFeedback({ variant: 'error', message: error.message || 'Erro ao enviar material para o S3.' });
    } finally {
      setSubmitting(false);
    }
  };

  const openUploadedMedia = async url => {
    const fullUrl = resolveDeviceMediaUrl(url);
    if (!fullUrl) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(fullUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      await Linking.openURL(fullUrl);
    } catch {
      setFeedback({
        variant: 'warning',
        message: 'Não foi possível abrir o arquivo no navegador do celular neste Wi-Fi. Abra pelo curso para ler no leitor integrado!',
      });
    }
  };

  return (
    <View>
      <View style={[styles.darkBannerFull, { paddingVertical: 22, marginBottom: 18 }]}>
        <View style={innerStyle}>
          <Text style={styles.detailsCategory}>Estúdio Docente &amp; Cloud Storage</Text>
          <Text accessibilityRole="header" style={styles.detailsTitle}>
            Painel do Professor (S3 / LocalStack)
          </Text>
          <Text style={styles.detailsSubtitle}>
            Publique novas formações no catálogo e armazene vídeos e apostilas PDF no bucket S3 ({storageStatus.bucket}) com fallback local transparente.
          </Text>
        </View>
      </View>

      <View style={innerStyle}>
        {!isInstructor && (
          <StatusBanner
            variant="warning"
            message="Você está conectado com perfil de Estudante. Para publicar cursos ou fazer upload no S3, cadastre ou acesse uma conta com perfil de Professor."
          />
        )}

        {feedback && <StatusBanner variant={feedback.variant} message={feedback.message} />}

        {/* Live S3 / LocalStack Status Card */}
        <View style={[styles.progressCard, { marginBottom: 20 }]}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={[styles.inlineRow, { alignItems: 'flex-start' }]}>
                <HardDrive accessible={false} importantForAccessibility="no" size={18} color={COLORS.primary} />
                <Text style={[styles.courseTitle, { flex: 1, flexShrink: 1, fontSize: 15 }]}>
                  Status do Armazenamento: {storageStatus.s3Online ? 'AWS S3 (LocalStack Online)' : 'Fallback Local (data/media)'}
                </Text>
              </View>
              <Text style={[styles.metaText, { marginTop: 4 }]}>
                Bucket: s3://{storageStatus.bucket} • Endpoint: {storageStatus.endpoint}
              </Text>
              <Text style={[styles.metaText, { marginTop: 2 }]}>
                {storageStatus.s3Online
                  ? 'Conectado ao container LocalStack S3 na porta 4566 com assinatura AWS SigV4.'
                  : 'LocalStack desligado no momento — arquivos são gravados e servidos automaticamente em data/media.'}
              </Text>
            </View>

            <Action
              style={styles.outlineButton}
              onPress={refreshS3Status}
              accessibilityLabel="Verificar conexão com LocalStack S3"
            >
              <View style={styles.inlineRow}>
                <RefreshCw accessible={false} importantForAccessibility="no" size={15} color={COLORS.ink} />
                <Text style={styles.outlineButtonText}>Verificar S3</Text>
              </View>
            </Action>
          </View>
        </View>

        <View style={isWide ? styles.detailsColumns : undefined}>
          {/* Column 1: Create Course */}
          <View style={[styles.detailsMainCol, { marginBottom: 24 }]}>
            <View style={styles.authCard}>
              <View style={[styles.inlineRow, { marginBottom: 8 }]}>
                <FolderPlus accessible={false} importantForAccessibility="no" size={20} color={COLORS.primary} />
                <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>
                  1. Publicar novo curso
                </Text>
              </View>
              <Text style={styles.description}>
                O curso criado entra imediatamente no catálogo para matrícula, progresso e emissão de certificado.
              </Text>

              <Text style={styles.fieldLabel}>Título do curso</Text>
              <View style={styles.inputBox}>
                <TextInput
                  accessibilityLabel="Título do novo curso"
                  placeholder="Ex.: Arquitetura Cloud com AWS e LocalStack"
                  placeholderTextColor={COLORS.muted}
                  value={title}
                  onChangeText={setTitle}
                  style={styles.searchInput}
                />
              </View>

              <Text style={styles.fieldLabel}>Trilha / Categoria</Text>
              <View style={[styles.chipRow, { marginBottom: 14 }]}>
                {CATEGORIES.map(cat => {
                  const active = category === cat;
                  return (
                    <Action
                      key={cat}
                      style={[styles.chip, active && styles.chipActive]}
                      accessibilityLabel={`Categoria ${cat}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
                    </Action>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Carga horária</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      accessibilityLabel="Carga horária"
                      placeholder="12h"
                      placeholderTextColor={COLORS.muted}
                      value={duration}
                      onChangeText={setDuration}
                      style={styles.searchInput}
                    />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Valor (demo)</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      accessibilityLabel="Preço demonstrativo"
                      placeholder="R$ 129,90"
                      placeholderTextColor={COLORS.muted}
                      value={price}
                      onChangeText={setPrice}
                      style={styles.searchInput}
                    />
                  </View>
                </View>
              </View>

              <Text style={styles.fieldLabel}>Resumo da formação</Text>
              <View style={styles.inputBox}>
                <TextInput
                  accessibilityLabel="Descrição do curso"
                  placeholder="O que os estudantes vão construir neste curso..."
                  placeholderTextColor={COLORS.muted}
                  value={description}
                  onChangeText={setDescription}
                  style={styles.searchInput}
                />
              </View>

              <Text style={styles.fieldLabel}>Módulos (um por linha ou separados por vírgula)</Text>
              <View style={[styles.inputBox, { alignItems: 'flex-start', paddingVertical: 8 }]}>
                <TextInput
                  accessibilityLabel="Lista de módulos do curso"
                  multiline
                  numberOfLines={3}
                  placeholder="Módulo 1&#10;Módulo 2&#10;Módulo 3"
                  placeholderTextColor={COLORS.muted}
                  value={modulesInput}
                  onChangeText={setModulesInput}
                  style={[styles.searchInput, { minHeight: 68, textAlignVertical: 'top' }]}
                />
              </View>

              <Action
                style={styles.primaryButton}
                disabled={submitting || !isInstructor}
                onPress={handleCreateCourse}
                accessibilityLabel="Publicar curso no catálogo"
              >
                <Layers accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
                <Text style={styles.primaryButtonText}>
                  {submitting ? 'Publicando...' : 'Publicar curso no catálogo'}
                </Text>
              </Action>
            </View>
          </View>

          {/* Column 2: Upload Video or PDF to S3 (LocalStack) */}
          <View style={[styles.detailsMainCol, { marginBottom: 24 }]}>
            <View style={styles.authCard}>
              <View style={[styles.inlineRow, { marginBottom: 8 }]}>
                <CloudUpload accessible={false} importantForAccessibility="no" size={20} color={COLORS.primary} />
                <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>
                  2. Enviar Vídeo ou PDF ao S3
                </Text>
              </View>
              <Text style={styles.description}>
                Selecione um curso e módulo para gravar uma nova apostila PDF ou aula em vídeo no bucket S3 ({storageStatus.bucket}).
              </Text>

              <Text style={styles.fieldLabel}>Curso de destino</Text>
              <View style={[styles.chipRow, { marginBottom: 12 }]}>
                {courses.map(course => {
                  const active = String(course.id) === String(selectedCourse?.id);
                  return (
                    <Action
                      key={course.id}
                      style={[styles.chip, active && styles.chipActive]}
                      accessibilityLabel={`Selecionar curso ${course.title}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        setSelectedCourseId(course.id);
                        setSelectedModuleIndex(0);
                      }}
                    >
                      <Text numberOfLines={1} style={[styles.chipText, active && styles.chipTextActive]}>
                        #{course.id} {course.title.slice(0, 22)}
                      </Text>
                    </Action>
                  );
                })}
              </View>

              {selectedCourse && (
                <>
                  <Text style={styles.fieldLabel}>Módulo do curso</Text>
                  <View style={[styles.chipRow, { marginBottom: 12 }]}>
                    {selectedCourse.modules.map((mod, idx) => {
                      const active = idx === selectedModuleIndex;
                      return (
                        <Action
                          key={`${selectedCourse.id}-${idx}`}
                          style={[styles.chip, active && styles.chipActive]}
                          accessibilityLabel={`Módulo ${idx + 1}: ${mod}`}
                          accessibilityState={{ selected: active }}
                          onPress={() => setSelectedModuleIndex(idx)}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            Módulo {idx + 1}: {mod.slice(0, 20)}
                          </Text>
                        </Action>
                      );
                    })}
                  </View>
                </>
              )}

              <Text style={styles.fieldLabel}>Tipo de mídia para o S3</Text>
              <View style={styles.authModeRow}>
                <Action
                  style={[styles.authModeTab, mediaKind === 'pdf' && styles.authModeTabActive]}
                  accessibilityLabel="Apostila em PDF"
                  accessibilityState={{ selected: mediaKind === 'pdf' }}
                  onPress={() => setMediaKind('pdf')}
                >
                  <View style={styles.inlineRow}>
                    <FileText
                      accessible={false}
                      importantForAccessibility="no"
                      size={15}
                      color={mediaKind === 'pdf' ? '#FFF' : COLORS.inkSoft}
                    />
                    <Text style={[styles.chipText, mediaKind === 'pdf' && styles.chipTextActive]}>
                      Apostila PDF
                    </Text>
                  </View>
                </Action>
                <Action
                  style={[styles.authModeTab, mediaKind === 'video' && styles.authModeTabActive]}
                  accessibilityLabel="Aula em vídeo MP4"
                  accessibilityState={{ selected: mediaKind === 'video' }}
                  onPress={() => setMediaKind('video')}
                >
                  <View style={styles.inlineRow}>
                    <Video
                      accessible={false}
                      importantForAccessibility="no"
                      size={15}
                      color={mediaKind === 'video' ? '#FFF' : COLORS.inkSoft}
                    />
                    <Text style={[styles.chipText, mediaKind === 'video' && styles.chipTextActive]}>
                      Vídeo MP4
                    </Text>
                  </View>
                </Action>
              </View>

              <Text style={styles.fieldLabel}>Título da aula / material</Text>
              <View style={styles.inputBox}>
                <TextInput
                  accessibilityLabel="Título do material"
                  placeholder={
                    mediaKind === 'pdf'
                      ? 'Ex.: Apostila Completa — Guia de Arquitetura'
                      : 'Ex.: Aula Prática — Implementando no Projeto'
                  }
                  placeholderTextColor={COLORS.muted}
                  value={mediaTitle}
                  onChangeText={setMediaTitle}
                  style={styles.searchInput}
                />
              </View>

              <Text style={styles.fieldLabel}>
                {mediaKind === 'pdf' ? 'Conteúdo / resumo que será gravado no PDF' : 'Resumo / roteiro da aula em vídeo'}
              </Text>
              <View style={[styles.inputBox, { alignItems: 'flex-start', paddingVertical: 8 }]}>
                <TextInput
                  accessibilityLabel="Conteúdo ou resumo do material"
                  multiline
                  numberOfLines={3}
                  placeholder="Digite o conteúdo principal desta aula para gerar e armazenar no bucket S3..."
                  placeholderTextColor={COLORS.muted}
                  value={mediaSummary}
                  onChangeText={setMediaSummary}
                  style={[styles.searchInput, { minHeight: 68, textAlignVertical: 'top' }]}
                />
              </View>

              {mediaKind === 'video' && (
                <>
                  <Text style={styles.fieldLabel}>URL HTTPS externa do vídeo (opcional)</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      accessibilityLabel="URL HTTPS do vídeo"
                      placeholder="https://... (deixe em branco para gerar stream no S3)"
                      placeholderTextColor={COLORS.muted}
                      value={externalVideoUrl}
                      onChangeText={setExternalVideoUrl}
                      autoCapitalize="none"
                      style={styles.searchInput}
                    />
                  </View>
                </>
              )}

              <Action
                style={styles.primaryButton}
                disabled={submitting || !isInstructor}
                onPress={handleUploadMedia}
                accessibilityLabel="Enviar material para o bucket S3"
              >
                <CloudUpload accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
                <Text style={styles.primaryButtonText}>
                  {submitting ? 'Enviando ao S3...' : `Armazenar ${mediaKind.toUpperCase()} no S3`}
                </Text>
              </Action>

              {lastUpload && (
                <View style={[styles.externalItem, { marginTop: 14 }]}>
                  <Text style={styles.externalItemTitle}>Último objeto gravado no Storage:</Text>
                  <Text style={styles.metaText}>URI: {lastUpload.s3Uri}</Text>
                  <Text style={styles.metaText}>
                    Provedor: {lastUpload.provider === 'localstack-s3' ? 'LocalStack AWS S3' : 'Fallback Local (data/media)'}
                  </Text>
                  <View style={[styles.externalActionRow, { marginTop: 10 }]}>
                    <Action
                      style={styles.outlineButton}
                      onPress={() => openUploadedMedia(lastUpload.mediaUrl)}
                      accessibilityLabel="Abrir arquivo recém enviado"
                    >
                      <View style={styles.inlineRow}>
                        <ExternalLink accessible={false} importantForAccessibility="no" size={14} color={COLORS.ink} />
                        <Text style={styles.outlineButtonText}>Abrir arquivo do S3</Text>
                      </View>
                    </Action>
                    {selectedCourse && (
                      <Action
                        style={styles.outlineButton}
                        onPress={() => onOpenCourse(selectedCourse.id)}
                        accessibilityLabel="Ver curso atualizado"
                      >
                        <Text style={styles.outlineButtonText}>Ver no curso</Text>
                      </Action>
                    )}
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
