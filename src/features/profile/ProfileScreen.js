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
  const innerStyle = width >= 860 ? styles.pageInner : styles.pageInnerMobile;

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

  return (
    <View style={[innerStyle, { paddingTop: 28, maxWidth: 780 }]}>
      <Text style={styles.eyebrow}>Conta &amp; Dispositivo</Text>
      <Text accessibilityRole="header" style={[styles.sectionHeadingLarge, { marginTop: 4 }]}>
        Perfil do estudante
      </Text>
      <Text style={styles.description}>
        Gerencie seu nome de exibição, foto nativa do dispositivo e segurança da sessão.
      </Text>

      <View style={styles.profileCard}>
        <ProfileAvatar
          size={96}
          label={profile.avatarUri ? 'Foto de perfil atual do aluno' : 'Perfil ainda sem foto'}
        />
        <Text style={styles.profileName}>{displayLabel}</Text>
        <Text style={styles.metaText}>
          {user?.email ? `E-mail: ${user.email}` : 'Modo visitante (armazenamento local)'}
          {mode === 'offline' ? ' • offline' : ''}
        </Text>
        <View style={[styles.footerLangBadge, { marginTop: 4 }]}>
          <ShieldCheck accessible={false} importantForAccessibility="no" size={14} color={COLORS.primary} />
          <Text style={{ color: COLORS.inkSoft, fontSize: 12, fontWeight: '600' }}>
            Perfil: {isInstructor ? 'Professor (Instrutor S3)' : 'Estudante'} • Plano: {activePlan ? activePlan.name : 'Sem assinatura'} • JWT: {tokenPreview}
          </Text>
        </View>
        {isInstructor && onOpenInstructor && (
          <Action
            style={[styles.primaryButton, { marginTop: 8 }]}
            onPress={onOpenInstructor}
            accessibilityLabel="Abrir Painel do Professor e Upload S3"
          >
            <CloudUpload accessible={false} importantForAccessibility="no" size={16} color="#FFF" />
            <Text style={styles.primaryButtonText}>Abrir Painel do Professor (S3)</Text>
          </Action>
        )}
        <Text style={[styles.metaText, { textAlign: 'center', marginTop: 4 }]}>
          {profile.avatarUri
            ? `Foto obtida da ${profile.avatarSource === PHOTO_SOURCE.CAMERA ? 'câmera' : 'galeria'} do dispositivo.`
            : 'Sem foto definida. Suas iniciais são exibidas automaticamente.'}
        </Text>
      </View>

      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Foto de perfil (câmera ou galeria)
      </Text>
      <Text style={styles.description}>
        A permissão do sistema é solicitada somente quando você aciona o recurso. Caso seja recusada, o aplicativo segue funcionando normalmente.
      </Text>

      {!photoSupport.camera && <StatusBanner variant="warning" message={photoSupport.message} />}

      <View style={[styles.externalActionRow, { marginTop: 0, marginBottom: 14 }]}>
        {photoSupport.camera && (
          <Action
            style={styles.primaryButton}
            disabled={working}
            onPress={() => takePhoto(PHOTO_SOURCE.CAMERA)}
            accessibilityLabel="Tirar foto com a câmera"
            accessibilityHint="Solicita a permissão de câmera e abre a câmera do dispositivo"
          >
            <Camera accessible={false} importantForAccessibility="no" size={16} color="#fff" />
            <Text style={styles.primaryButtonText}>Usar câmera</Text>
          </Action>
        )}
        {photoSupport.available && (
          <Action
            style={styles.outlineButton}
            disabled={working}
            onPress={() => takePhoto(PHOTO_SOURCE.LIBRARY)}
            accessibilityLabel="Escolher foto da galeria"
            accessibilityHint="Solicita a permissão de acesso às fotos e abre a galeria do dispositivo"
          >
            <View style={styles.inlineRow}>
              <Images accessible={false} importantForAccessibility="no" size={16} color={COLORS.ink} />
              <Text style={styles.outlineButtonText}>Escolher da galeria</Text>
            </View>
          </Action>
        )}
        {!!profile.avatarUri && (
          <Action
            style={styles.dangerOutlineButton}
            disabled={working}
            onPress={async () => {
              if (await removeProfilePhoto()) onAnnounce('Foto de perfil removida deste dispositivo.');
            }}
            accessibilityLabel="Remover a foto de perfil"
          >
            <View style={styles.inlineRow}>
              <Trash accessible={false} importantForAccessibility="no" size={16} color={COLORS.errorText} />
              <Text style={styles.dangerOutlineButtonText}>Remover foto</Text>
            </View>
          </Action>
        )}
      </View>

      {!!device.message && (
        <StatusBanner variant={problem ? 'error' : 'info'} message={device.message} />
      )}

      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Identificação pública
      </Text>
      <Text style={styles.fieldLabel}>Nome de exibição</Text>
      <View style={styles.inputBox}>
        <UserRound accessible={false} importantForAccessibility="no" size={16} color={COLORS.muted} />
        <TextInput
          accessibilityLabel="Nome de exibição"
          accessibilityHint="Usado no perfil, no progresso e no compartilhamento"
          placeholder="Como você quer aparecer no aplicativo"
          placeholderTextColor={COLORS.muted}
          value={draftName}
          onChangeText={setDraftName}
          maxLength={60}
          style={styles.searchInput}
        />
      </View>

      <View style={[styles.externalActionRow, { justifyContent: 'space-between', marginTop: 8 }]}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Action style={styles.primaryButton} onPress={saveName} accessibilityLabel="Salvar nome de exibição">
            <Text style={styles.primaryButtonText}>Salvar alterações</Text>
          </Action>
          <Action style={styles.outlineButton} onPress={onExplore} accessibilityLabel="Ir para o catálogo">
            <Text style={styles.outlineButtonText}>Ir para o catálogo</Text>
          </Action>
        </View>

        <Action
          style={styles.dangerOutlineButton}
          onPress={logout}
          accessibilityLabel="Sair da conta"
          accessibilityHint="Revoga o token de sessão e retorna para o login"
        >
          <View style={styles.inlineRow}>
            <LogOut accessible={false} importantForAccessibility="no" size={16} color={COLORS.errorText} />
            <Text style={styles.dangerOutlineButtonText}>Sair da conta</Text>
          </View>
        </Action>
      </View>
    </View>
  );
}
