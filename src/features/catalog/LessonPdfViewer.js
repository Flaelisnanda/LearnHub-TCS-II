import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Check, ChevronLeft, ChevronRight, Download, FileText, HardDrive, ZoomIn, ZoomOut } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { resolveDeviceMediaUrl } from '../../shared/mediaUrl.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';

const CODE_SNIPPETS_BY_CATEGORY = {
  Mobile: [
    "import { useState, useEffect } from 'react';",
    "import { SafeAreaView, Text, TouchableOpacity } from 'react-native';",
    '',
    'export function AulaPratica({ titulo }) {',
    '  const [concluida, setConcluida] = useState(false);',
    '  return (',
    '    <TouchableOpacity onPress={() => setConcluida(true)}>',
    '      <Text>{titulo} — {concluida ? "Concluída" : "Em andamento"}</Text>',
    '    </TouchableOpacity>',
    '  );',
    '}',
  ],
  Backend: [
    "import { DatabaseSync } from 'node:sqlite';",
    '',
    "const db = new DatabaseSync('data/learnhub.sqlite');",
    "const stmt = db.prepare('SELECT id, name, role FROM users WHERE email = ?');",
    'const user = stmt.get(email.toLowerCase());',
    '',
    '// Proteção RBAC + resposta segura',
    "if (!user || user.role !== 'instructor') return res.status(403).json({ error: 'Acesso negado' });",
  ],
  'UI/UX': [
    '<TouchableOpacity',
    '  accessibilityRole="button"',
    '  accessibilityLabel="Abrir apostila em PDF"',
    '  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}',
    '  style={{ minHeight: 44, minWidth: 44, backgroundColor: "#0F766E" }}',
    '>',
    '  <Text style={{ color: "#FFFFFF" }}>Contraste WCAG AA (5,48:1)</Text>',
    '</TouchableOpacity>',
  ],
};

export function LessonPdfViewer({ course, lesson, moduleIndex }) {
  const { width } = useWindowDimensions();
  const isCompact = width < 560;
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [showLivePdf, setShowLivePdf] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const pdfUrl = useMemo(() => resolveDeviceMediaUrl(lesson?.pdfUrl), [lesson?.pdfUrl]);
  const snippet = CODE_SNIPPETS_BY_CATEGORY[course?.category] || CODE_SNIPPETS_BY_CATEGORY.Mobile;
  const moduleTitle = course?.modules?.[moduleIndex] || lesson?.title;

  useEffect(() => {
    setPage(1);
    setZoom(1);
    setShowLivePdf(false);
    setStatusMessage(null);
  }, [lesson?.id]);

  const handleOpenExternalPdf = async () => {
    if (!pdfUrl) return;
    triggerHaptic('success');
    setStatusMessage(null);

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
      setStatusMessage({
        variant: 'info',
        text: 'PDF aberto em uma nova aba. Se o servidor local estiver parado, use a apostila integrada abaixo.',
      });
      return;
    }

    try {
      await Linking.openURL(pdfUrl);
      announce('Abrindo arquivo PDF completo no navegador.');
    } catch {
      triggerHaptic('error');
      setStatusMessage({
        variant: 'warning',
        text: 'Não foi possível abrir o navegador externo. Você pode ler toda a apostila direto aqui no leitor integrado abaixo!',
      });
    }
  };

  const fontSizeBody = Math.round(14 * zoom);
  const fontSizeHeading = Math.round(18 * zoom);

  return (
    <View style={[styles.pdfStage, isCompact && { padding: 12 }]}>
      <View style={[styles.pdfSheet, isCompact && { padding: 14 }]}>
        {/* PDF Toolbar */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            paddingBottom: 12,
            marginBottom: 14,
            borderBottomWidth: 1,
            borderBottomColor: COLORS.border,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: isCompact ? '100%' : 200 }}>
            <View style={[styles.brandLogoBox, { width: 38, height: 38, borderRadius: 10 }]}>
              <FileText accessible={false} importantForAccessibility="no" size={20} color="#FFF" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.eyebrow}>Leitor de Apostila PDF • LearnHub</Text>
              <Text accessibilityRole="header" style={styles.courseTitle} numberOfLines={2}>
                {lesson.fileName}
              </Text>
              <View style={styles.inlineRow}>
                <HardDrive accessible={false} importantForAccessibility="no" size={12} color={COLORS.muted} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {lesson.meta} • {lesson.s3Uri || `s3://learnhub-media/handouts/curso-${course.id}.pdf`}
                </Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <Action
              style={[styles.headerButton, { minHeight: 36, minWidth: 36 }]}
              onPress={() => setZoom(z => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
              accessibilityLabel="Diminuir zoom da apostila"
            >
              <ZoomOut accessible={false} importantForAccessibility="no" size={15} color={COLORS.ink} />
            </Action>
            <Action
              style={[styles.headerButton, { minHeight: 36, minWidth: 36 }]}
              onPress={() => setZoom(z => Math.min(1.3, Number((z + 0.15).toFixed(2))))}
              accessibilityLabel="Aumentar zoom da apostila"
            >
              <ZoomIn accessible={false} importantForAccessibility="no" size={15} color={COLORS.ink} />
            </Action>
            {Platform.OS === 'web' && (
              <Action
                style={[styles.outlineButton, { paddingVertical: 8, paddingHorizontal: 12 }]}
                onPress={() => setShowLivePdf(current => !current)}
                accessibilityLabel={showLivePdf ? 'Voltar ao leitor interativo' : 'Embutir PDF binário do servidor'}
              >
                <Text style={[styles.outlineButtonText, { fontSize: 13 }]}>
                  {showLivePdf ? 'Leitor integrado' : 'Visualizar PDF S3'}
                </Text>
              </Action>
            )}
            <Action
              style={[styles.primaryButton, { paddingVertical: 8, paddingHorizontal: 12 }]}
              onPress={handleOpenExternalPdf}
              accessibilityLabel="Baixar ou abrir arquivo PDF original do S3"
            >
              <Download accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
              <Text style={[styles.primaryButtonText, { fontSize: 13 }]}>Baixar PDF (S3)</Text>
            </Action>
          </View>
        </View>

        {statusMessage && <StatusBanner variant={statusMessage.variant} message={statusMessage.text} />}

        {/* Optional native Web PDF embed when requested on Desktop Web */}
        {Platform.OS === 'web' && showLivePdf && pdfUrl ? (
          <View style={{ width: '100%', height: 520, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border }}>
            <iframe
              title={lesson.fileName}
              src={pdfUrl}
              style={{ width: '100%', height: '100%', border: 'none' }}
            />
          </View>
        ) : (
          /* Interactive In-App PDF Sheet (works 100% on iPhone, Android and Web even offline) */
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#CBD5E1',
              overflow: 'hidden',
            }}
          >
            {/* PDF Document Page Header */}
            <View style={{ backgroundColor: COLORS.primary, padding: isCompact ? 14 : 18 }}>
              <Text style={{ color: '#CCFBF1', fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }}>
                LEARNHUB • APOSTILA DIGITAL OFICIAL • PÁGINA {page} DE 2
              </Text>
              <Text style={{ color: '#FFFFFF', fontSize: fontSizeHeading, fontWeight: '800', marginTop: 4 }}>
                Módulo {moduleIndex + 1}: {moduleTitle}
              </Text>
              <Text style={{ color: '#E2E8F0', fontSize: 12, marginTop: 4 }}>
                {course.title} • Docente: {course.author}
              </Text>
            </View>

            {/* Page 1: Concepts & Annotated Code */}
            {page === 1 ? (
              <View style={{ padding: isCompact ? 14 : 20, gap: 14 }}>
                <Text style={{ color: COLORS.ink, fontSize: fontSizeHeading - 2, fontWeight: '800' }}>
                  1. Visão geral e objetivos do módulo
                </Text>
                <Text style={{ color: COLORS.inkSoft, fontSize: fontSizeBody, lineHeight: Math.round(fontSizeBody * 1.55) }}>
                  {lesson.summary}
                </Text>

                <Text style={{ color: COLORS.ink, fontSize: fontSizeHeading - 2, fontWeight: '800', marginTop: 4 }}>
                  2. Exemplo prático comentado ({course.category})
                </Text>
                <View
                  style={{
                    backgroundColor: '#0F172A',
                    borderRadius: 10,
                    padding: isCompact ? 12 : 14,
                    borderWidth: 1,
                    borderColor: '#1E293B',
                  }}
                >
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View>
                      {snippet.map((line, idx) => (
                        <Text
                          key={idx}
                          style={{
                            color: line.trim().startsWith('//') ? '#4ADE80' : '#E2E8F0',
                            fontSize: Math.max(11, Math.round(12 * zoom)),
                            fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                            lineHeight: 19,
                          }}
                        >
                          {line || ' '}
                        </Text>
                      ))}
                    </View>
                  </ScrollView>
                </View>
              </View>
            ) : (
              /* Page 2: Checklist & Practical Exercise */
              <View style={{ padding: isCompact ? 14 : 20, gap: 14 }}>
                <Text style={{ color: COLORS.ink, fontSize: fontSizeHeading - 2, fontWeight: '800' }}>
                  3. Checklist de revisão do módulo
                </Text>
                {(lesson.highlights || []).map(item => (
                  <View key={item} style={[styles.inlineRow, { alignItems: 'flex-start' }]}>
                    <Check accessible={false} importantForAccessibility="no" size={16} color={COLORS.primary} />
                    <Text
                      style={{
                        flex: 1,
                        color: COLORS.inkSoft,
                        fontSize: fontSizeBody,
                        lineHeight: Math.round(fontSizeBody * 1.5),
                      }}
                    >
                      {item}
                    </Text>
                  </View>
                ))}

                <View
                  style={{
                    backgroundColor: COLORS.primaryTint,
                    borderRadius: 12,
                    padding: isCompact ? 14 : 16,
                    borderWidth: 1,
                    borderColor: COLORS.primarySoft,
                    marginTop: 6,
                  }}
                >
                  <Text style={{ color: COLORS.primaryDark, fontWeight: '800', fontSize: fontSizeBody }}>
                    Exercício prático sugerido
                  </Text>
                  <Text
                    style={{
                      color: COLORS.inkSoft,
                      fontSize: fontSizeBody - 1,
                      lineHeight: Math.round(fontSizeBody * 1.45),
                      marginTop: 6,
                    }}
                  >
                    Aplique os conceitos de &quot;{moduleTitle}&quot; em um componente real do seu projeto, valide a acessibilidade e o tratamento de erros, e marque este módulo como concluído para avançar rumo ao Certificado 100%.
                  </Text>
                </View>
              </View>
            )}

            {/* Page Navigation Footer — responsive, never clipped on mobile */}
            <View
              style={{
                paddingHorizontal: isCompact ? 12 : 16,
                paddingVertical: 12,
                gap: 10,
                backgroundColor: COLORS.canvas,
                borderTopWidth: 1,
                borderTopColor: COLORS.border,
              }}
            >
              <Text style={[styles.metaText, { textAlign: 'center', fontWeight: '700' }]}>
                Página {page} de 2 • Zoom {Math.round(zoom * 100)}%
              </Text>

              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Action
                  style={[
                    page === 2 ? styles.primaryButton : styles.outlineButton,
                    { flex: 1, minHeight: 42, paddingVertical: 8, paddingHorizontal: 10 },
                  ]}
                  disabled={page === 1}
                  onPress={() => setPage(1)}
                  accessibilityLabel="Ir para Página 1 da apostila"
                >
                  <View style={[styles.inlineRow, { justifyContent: 'center' }]}>
                    <ChevronLeft
                      accessible={false}
                      importantForAccessibility="no"
                      size={15}
                      color={page === 2 ? '#FFFFFF' : COLORS.ink}
                    />
                    <Text
                      style={[
                        page === 2 ? styles.primaryButtonText : styles.outlineButtonText,
                        { fontSize: 13 },
                      ]}
                    >
                      Página 1
                    </Text>
                  </View>
                </Action>

                <Action
                  style={[
                    page === 1 ? styles.primaryButton : styles.outlineButton,
                    { flex: 1, minHeight: 42, paddingVertical: 8, paddingHorizontal: 10 },
                  ]}
                  disabled={page === 2}
                  onPress={() => setPage(2)}
                  accessibilityLabel="Ir para Página 2 da apostila"
                >
                  <View style={[styles.inlineRow, { justifyContent: 'center' }]}>
                    <Text
                      style={[
                        page === 1 ? styles.primaryButtonText : styles.outlineButtonText,
                        { fontSize: 13 },
                      ]}
                    >
                      Página 2
                    </Text>
                    <ChevronRight
                      accessible={false}
                      importantForAccessibility="no"
                      size={15}
                      color={page === 1 ? '#FFFFFF' : COLORS.ink}
                    />
                  </View>
                </Action>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
