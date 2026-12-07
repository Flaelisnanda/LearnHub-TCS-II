import React, { useState } from 'react';
import { Linking, Modal, Platform, ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Award, BadgeCheck, Calendar, Clock3, Download, HardDrive, Share2, UserCheck } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { SwipeBackView } from '../../shared/components/SwipeBackView.js';
import { resolveDeviceMediaUrl } from '../../shared/mediaUrl.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';

export function CertificateModal({ visible, certificate, onClose }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= 760;
  const [pdfNotice, setPdfNotice] = useState('');

  if (!certificate) return null;

  const issuedDate = new Date(certificate.issuedAt || Date.now()).toLocaleDateString('pt-BR');
  const fullPdfUrl = resolveDeviceMediaUrl(certificate.pdfUrl);

  const handleOpenPdf = async () => {
    if (!fullPdfUrl) return;
    triggerHaptic('success');
    setPdfNotice('');
    announce('Abrindo PDF do certificado armazenado no servidor.');
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(fullPdfUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 2000) : null;
      try {
        const probe = await fetch(fullPdfUrl, { method: 'HEAD', signal: controller?.signal });
        if (!probe.ok) throw new Error('HTTP ' + probe.status);
      } finally {
        if (timer) clearTimeout(timer);
      }
      await Linking.openURL(fullPdfUrl);
    } catch {
      triggerHaptic('error');
      setPdfNotice('Não foi possível baixar o PDF pela rede local neste celular. O certificado completo já está exibido acima e pode ser compartilhado!');
    }
  };

  const handleShareCertificate = async () => {
    const shareText = `Concluí 100% do curso "${certificate.courseTitle}" (${certificate.duration}) no LearnHub! Certificado verificado código ${certificate.code}.`;
    triggerHaptic('success');
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        announce('Dados do certificado copiados para a área de transferência.');
        return;
      }
      await Share.share({
        title: `Certificado LearnHub — ${certificate.courseTitle}`,
        message: shareText,
      });
    } catch {
      announce('Compartilhamento cancelado.');
    }
  };

  return (
    <Modal
      visible={Boolean(visible)}
      animationType="slide"
      presentationStyle="fullScreen"
      transparent={false}
      onRequestClose={onClose}
    >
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
        <View style={[styles.classroomTopBar, { paddingHorizontal: 14, paddingVertical: 10 }]}>
          <Action
            style={[styles.headerButton, { backgroundColor: '#1E293B', borderColor: '#334155' }]}
            onPress={onClose}
            accessibilityLabel="Voltar e fechar certificado"
          >
            <ArrowLeft accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
            <Text style={[styles.headerButtonText, { color: '#FFF' }]}>Voltar</Text>
          </Action>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, justifyContent: 'flex-end' }}>
            <Award accessible={false} importantForAccessibility="no" size={18} color="#5EEAD4" />
            <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 14 }} numberOfLines={1}>
              Certificado Oficial LearnHub
            </Text>
          </View>
        </View>

        <SwipeBackView enabled onBack={onClose}>
          <ScrollView
            style={{ flex: 1, backgroundColor: COLORS.canvas }}
            contentContainerStyle={{ padding: isWide ? 32 : 16, alignItems: 'center' }}
          >
            {/* Academic Certificate Frame */}
            <View
              style={{
                width: '100%',
                maxWidth: 780,
                backgroundColor: COLORS.surface,
                borderRadius: 20,
                borderWidth: 3,
                borderColor: COLORS.primary,
                padding: isWide ? 36 : 22,
                shadowColor: '#0F172A',
                shadowOpacity: 0.08,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 6 },
              }}
            >
              <View
                style={{
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  borderRadius: 14,
                  padding: isWide ? 28 : 18,
                  alignItems: 'center',
                }}
              >
                <View
                  style={{
                    backgroundColor: COLORS.ink,
                    paddingHorizontal: 16,
                    paddingVertical: 6,
                    borderRadius: 999,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <BadgeCheck accessible={false} importantForAccessibility="no" size={16} color="#5EEAD4" />
                  <Text style={{ color: '#5EEAD4', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 }}>
                    CERTIFICADO DE CONCLUSÃO • 100%
                  </Text>
                </View>

                <Text style={{ color: COLORS.muted, fontSize: 14, marginBottom: 6, textAlign: 'center' }}>
                  O LearnHub certifica para os devidos fins acadêmicos e profissionais que
                </Text>

                <Text
                  accessibilityRole="header"
                  style={{
                    color: COLORS.primary,
                    fontSize: isWide ? 30 : 23,
                    fontWeight: '800',
                    textAlign: 'center',
                    marginVertical: 8,
                  }}
                >
                  {certificate.studentName}
                </Text>

                <Text style={{ color: COLORS.inkSoft, fontSize: 14, textAlign: 'center', marginBottom: 10 }}>
                  concluiu com aproveitamento integral todos os {certificate.modulesCount} módulos da formação:
                </Text>

                <Text
                  style={{
                    color: COLORS.ink,
                    fontSize: isWide ? 22 : 18,
                    fontWeight: '800',
                    textAlign: 'center',
                    marginBottom: 20,
                  }}
                >
                  {certificate.courseTitle}
                </Text>

                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: 16,
                    paddingVertical: 14,
                    paddingHorizontal: 18,
                    backgroundColor: COLORS.canvas,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    width: '100%',
                    marginBottom: 20,
                  }}
                >
                  <View style={styles.inlineRow}>
                    <Clock3 accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                    <Text style={styles.metaText}>Carga horária: {certificate.duration}</Text>
                  </View>
                  <View style={styles.inlineRow}>
                    <UserCheck accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                    <Text style={styles.metaText}>Docente: {certificate.instructorName}</Text>
                  </View>
                  <View style={styles.inlineRow}>
                    <Calendar accessible={false} importantForAccessibility="no" size={15} color={COLORS.primary} />
                    <Text style={styles.metaText}>Emissão: {issuedDate}</Text>
                  </View>
                </View>

                <View
                  style={{
                    width: '100%',
                    flexDirection: isWide ? 'row' : 'column',
                    justifyContent: 'space-between',
                    alignItems: isWide ? 'center' : 'flex-start',
                    borderTopWidth: 1,
                    borderTopColor: COLORS.border,
                    paddingTop: 14,
                    gap: 10,
                  }}
                >
                  <View>
                    <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '800' }}>
                      Código de autenticidade: {certificate.code}
                    </Text>
                    <View style={[styles.inlineRow, { marginTop: 3 }]}>
                      <HardDrive accessible={false} importantForAccessibility="no" size={13} color={COLORS.muted} />
                      <Text style={styles.metaText}>
                        PDF: {certificate.s3Uri} ({certificate.storageProvider === 'localstack-s3' ? 'LocalStack S3' : 'Storage Local'})
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    <Action
                      style={styles.outlineButton}
                      onPress={handleShareCertificate}
                      accessibilityLabel="Compartilhar certificado"
                    >
                      <View style={styles.inlineRow}>
                        <Share2 accessible={false} importantForAccessibility="no" size={15} color={COLORS.ink} />
                        <Text style={styles.outlineButtonText}>Compartilhar</Text>
                      </View>
                    </Action>

                    <Action
                      style={styles.primaryButton}
                      onPress={handleOpenPdf}
                      accessibilityLabel="Baixar certificado em PDF"
                    >
                      <Download accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
                      <Text style={styles.primaryButtonText}>Abrir PDF (S3)</Text>
                    </Action>
                  </View>
                </View>
              </View>
            </View>
            {!!pdfNotice && (
              <View style={{ width: '100%', maxWidth: 780, marginTop: 14 }}>
                <StatusBanner variant="warning" message={pdfNotice} />
              </View>
            )}
          </ScrollView>
        </SwipeBackView>
      </View>
    </Modal>
  );
}
