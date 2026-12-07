import React, { useEffect, useState } from 'react';
import { Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Camera, CloudUpload, Images, LogOut, ShieldCheck, Trash, UserRound } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';
import { useAuth } from '../auth/AuthProvider.js';
import { useLearning, useProfile } from '../learning/LearningProvider.js';
import { DEVICE_STATUS } from '../learning/learningReducer.js';
import { ProfileAvatar } from './ProfileAvatar.js';
import { PHOTO_SOURCE } from './profilePhoto.js';

export function ProfileScreen({ onAnnounce, onExplore, onOpenInstructor }) {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const innerStyle = isWide ? styles.pageInner : styles.pageInnerMobile;

  const { user, mode, tokenPreview, logout } = useAuth();
  const isInstructor = user?.role === 'instructor';
  const { planId, plans } = useLearning();
  const activePlan = (plans || []).find(p => p.id === planId) || null;
  const { profile, photoSupport, device, changeProfilePhoto, removeProfilePhoto, updateDisplayName } = useProfile();
  const [draftName, setDraftName] = useState(profile.displayName || user?.name || '');
  const working = device.status === DEVICE_STATUS.WORKING;
  const problem = device.status === DEVICE_STATUS.PROBLEM;

  useEffect(() => {
    setDraftName(profile.displayName || user?.name || '');
  }, [profile.displayName, user?.name]);

  const takePhoto = async source => {
    const outcome = await changeProfilePhoto(source);
    triggerHaptic(outcome.ok ? 'success' : 'error');
    announce(outcome.message);
    return outcome;
  };

  const saveName = async () => {
    if (await updateDisplayName(draftName)) {
      onAnnounce('Nome salvo neste dispositivo e aplicado em todas as telas.');
    }
  };

  const displayLabel = profile.displayName?.trim() || user?.name || 'Aluno LearnHub';
  const compactBtn = { paddingVertical: 9, paddingHorizontal: 12, minHeight: 40 };
  const compactHeading = [styles.sectionTitle, { marginTop: 0, marginBottom: 6, fontSize: isWide ? 18 : 16 }];

  return (
    <View style={[innerStyle, { paddingTop: isWide ? 26 : 16, maxWidth: 740 }]}>
      <Text style={styles.eyebrow}>Conta &amp; Dispositivo</Text>
      <Text
        accessibilityRole="header"
        style={[styles.sectionHeadingLarge, { marginTop: 2, fontSize: isWide ? 24 : 21 }]}
      >
        Perfil do estudante
      </Text>
      <Text style={[styles.description, { fontSize: 13, marginBottom: 14 }]}>
        Gerencie seu nome, foto nativa do dispositivo e status da assinatura.
      </Text>

      <View style={[styles.profileCard, { padding: 18, marginBottom: 14, gap: 6 }]}>
        <ProfileAvatar
          size={80}
          label={profile.avatarUri ? 'Foto de perfil atual do aluno' : 'Perfil ainda sem foto'}
        />
        <Text style={[styles.profileName, { fontSize: 19 }]}>{displayLabel}</Text>
        <Text style={styles.metaText}>
          {user?.email ? user.email : 'Modo visitante (armazenamento local)'}
          {mode === 'offline' ? ' • offline' : ''}
        </Text>
        <View style={[styles.footerLangBadge, { marginTop: 4, maxWidth: '100%' }]}>
          <ShieldCheck accessible={false} importantForAccessibility="no" size={14} color={COLORS.primary} />
          <Text numberOfLines={1} style={{ color: COLORS.inkSoft, fontSize: 11, fontWeight: '600', flexShrink: 1 }}>
            {isInstructor ? 'Professor (S3)' : 'Estudante'} • Plano: {activePlan ? activePlan.name : 'Sem plano'} • JWT: {tokenPreview}
          </Text>
        </View>
        {isInstructor && onOpenInstructor && (
          <Action
            style={[styles.primaryButton, compactBtn, { marginTop: 8 }]}
            onPress={onOpenInstructor}
            accessibilityLabel="Abrir Painel do Professor e Upload S3"
          >
            <CloudUpload accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
            <Text style={[styles.primaryButtonText, { fontSize: 13 }]}>Abrir Painel do Professor (S3)</Text>
          </Action>
        )}
      </View>

      {/* Photo Card */}
      <View style={[styles.progressCard, { padding: 16, marginBottom: 14 }]}>
        <Text accessibilityRole="header" style={compactHeading}>
          Foto de perfil (câmera ou galeria)
        </Text>
        <Text style={[styles.description, { fontSize: 13, lineHeight: 19, marginBottom: 12 }]}>
          A permissão do sistema é solicitada somente ao acionar o recurso. Caso seja recusada, o app continua funcionando normalmente.
        </Text>

        {!photoSupport.camera && <StatusBanner variant="warning" message={photoSupport.message} />}

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: profile.avatarUri ? 8 : 0 }}>
          {photoSupport.camera && (
            <Action
              style={[styles.primaryButton, compactBtn, { flex: 1 }]}
              disabled={working}
              onPress={() => takePhoto(PHOTO_SOURCE.CAMERA)}
              accessibilityLabel="Tirar foto com a câmera"
              accessibilityHint="Solicita a permissão de câmera e abre a câmera do dispositivo"
            >
              <Camera accessible={false} importantForAccessibility="no" size={15} color="#fff" />
              <Text style={[styles.primaryButtonText, { fontSize: 13 }]}>Câmera</Text>
            </Action>
          )}
          {photoSupport.available && (
            <Action
              style={[styles.outlineButton, compactBtn, { flex: 1 }]}
              disabled={working}
              onPress={() => takePhoto(PHOTO_SOURCE.LIBRARY)}
              accessibilityLabel="Escolher foto da galeria"
              accessibilityHint="Solicita a permissão de acesso às fotos e abre a galeria do dispositivo"
            >
              <View style={styles.inlineRow}>
                <Images accessible={false} importantForAccessibility="no" size={15} color={COLORS.ink} />
                <Text style={[styles.outlineButtonText, { fontSize: 13 }]}>Galeria</Text>
              </View>
            </Action>
          )}
        </View>

        {!!profile.avatarUri && (
          <Action
            style={[styles.dangerOutlineButton, compactBtn]}
            disabled={working}
            onPress={async () => {
              if (await removeProfilePhoto()) onAnnounce('Foto de perfil removida deste dispositivo.');
            }}
            accessibilityLabel="Remover a foto de perfil"
          >
            <View style={styles.inlineRow}>
              <Trash accessible={false} importantForAccessibility="no" size={14} color={COLORS.errorText} />
              <Text style={[styles.dangerOutlineButtonText, { fontSize: 13 }]}>Remover foto atual</Text>
            </View>
          </Action>
        )}

        {!!device.message && (
          <View style={{ marginTop: 10 }}>
            <StatusBanner variant={problem ? 'error' : 'info'} message={device.message} style={{ marginBottom: 0 }} />
          </View>
        )}
      </View>

      {/* Public Identity Card */}
      <View style={[styles.progressCard, { padding: 16, marginBottom: 14 }]}>
        <Text accessibilityRole="header" style={compactHeading}>
          Identificação pública
        </Text>
        <Text style={[styles.fieldLabel, { fontSize: 13 }]}>Nome de exibição</Text>
        <View style={[styles.inputBox, { marginBottom: 12 }]}>
          <UserRound accessible={false} importantForAccessibility="no" size={15} color={COLORS.muted} />
          <TextInput
            accessibilityLabel="Nome de exibição"
            accessibilityHint="Usado no perfil, no progresso e no certificado"
            placeholder="Como você quer aparecer no aplicativo"
            placeholderTextColor={COLORS.muted}
            value={draftName}
            onChangeText={setDraftName}
            maxLength={60}
            style={[styles.searchInput, { fontSize: 14, minHeight: 38 }]}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
          <Action
            style={[styles.primaryButton, compactBtn, { flex: 1 }]}
            onPress={saveName}
            accessibilityLabel="Salvar nome de exibição"
          >
            <Text style={[styles.primaryButtonText, { fontSize: 13 }]}>Salvar nome</Text>
          </Action>
          <Action
            style={[styles.outlineButton, compactBtn, { flex: 1 }]}
            onPress={onExplore}
            accessibilityLabel="Ir para o catálogo"
          >
            <Text style={[styles.outlineButtonText, { fontSize: 13 }]}>Catálogo</Text>
          </Action>
        </View>

        <Action
          style={[styles.dangerOutlineButton, compactBtn]}
          onPress={logout}
          accessibilityLabel="Sair da conta"
          accessibilityHint="Revoga o token de sessão e retorna para o login"
        >
          <View style={styles.inlineRow}>
            <LogOut accessible={false} importantForAccessibility="no" size={14} color={COLORS.errorText} />
            <Text style={[styles.dangerOutlineButtonText, { fontSize: 13 }]}>Sair da conta</Text>
          </View>
        </Action>
      </View>
    </View>
  );
}
