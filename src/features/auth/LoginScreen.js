import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, GraduationCap, Lock, Mail, UserRound } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { announce, triggerHaptic } from '../accessibility/accessibility.js';
import { useAuth } from './AuthProvider.js';

export function LoginScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 860;

  const { busy, error, login, register, continueAsGuest, clearError } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student'); // 'student' | 'instructor'

  const switchMode = nextMode => {
    setMode(nextMode);
    clearError();
  };

  const handleSubmit = async () => {
    const ok =
      mode === 'login'
        ? await login({ email, password })
        : await register({ name, email, password, role });
    if (ok) {
      // Clear password from memory immediately after authentication
      setPassword('');
      triggerHaptic('success');
      announce(mode === 'login' ? 'Login realizado com sucesso.' : 'Cadastro realizado com sucesso.');
    } else {
      triggerHaptic('error');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.navbarOuter}>
        <View style={[styles.navbarInner, !isWide && { paddingHorizontal: 14, paddingVertical: 8, gap: 8 }]}>
          <View style={[styles.brandButton, { flexShrink: 1, minWidth: 0 }]}>
            <View style={[styles.brandLogoBox, !isWide && { width: 30, height: 30, borderRadius: 8 }]}>
              <GraduationCap accessible={false} importantForAccessibility="no" size={isWide ? 18 : 16} color="#FFF" />
            </View>
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={[styles.brandWordmark, !isWide && { fontSize: 18 }]}>
                LearnHub
              </Text>
              {width >= 420 && <Text numberOfLines={1} style={styles.brandTag}>Trilhas de Estudo</Text>}
            </View>
          </View>
          <Action
            style={[styles.outlineButton, !isWide && { paddingHorizontal: 12, paddingVertical: 8, minHeight: 38 }]}
            disabled={busy}
            onPress={continueAsGuest}
            accessibilityLabel="Explorar catálogo como visitante"
          >
            <Text style={[styles.outlineButtonText, !isWide && { fontSize: 13 }]}>
              {width >= 400 ? 'Modo visitante' : 'Visitante'}
            </Text>
          </Action>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={
            isWide
              ? styles.authSplitRow
              : { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 28 }
          }
          keyboardShouldPersistTaps="handled"
        >
          {isWide && (
            <View style={styles.authPromoCol}>
              <Text style={styles.eyebrow}>Aprendizagem Estruturada</Text>
              <Text style={[styles.sectionHeadingLarge, { fontSize: 32, lineHeight: 38, marginTop: 6 }]}>
                Organize seus estudos em trilhas claras e conectadas
              </Text>
              <Text style={[styles.description, { fontSize: 15, marginTop: 8 }]}>
                Descubra cursos práticos, estude com vídeo e PDF e acompanhe sua evolução com sincronização segura e suporte offline.
              </Text>
              <View style={{ gap: 10, marginTop: 10 }}>
                {[
                  'Trilhas de Mobile, Engenharia Back-end e UX Design',
                  'Autenticação com hash scrypt e armazenamento seguro de sessão',
                  'Progresso preservado mesmo sem conexão com o servidor',
                ].map(item => (
                  <View key={item} style={styles.includesRow}>
                    <Check accessible={false} importantForAccessibility="no" size={18} color={COLORS.primary} />
                    <Text style={[styles.includesText, { fontSize: 14, fontWeight: '600' }]}>{item}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={isWide ? styles.authFormCol : { width: '100%', maxWidth: 440, alignSelf: 'center' }}>
            <Text accessibilityRole="header" style={[styles.sectionHeadingLarge, { marginBottom: 14 }]}>
              {mode === 'login' ? 'Acesse sua conta' : 'Crie sua conta gratuita'}
            </Text>

            <View style={styles.authCard}>
              <View style={styles.authModeRow}>
                <Action
                  style={[styles.authModeTab, mode === 'login' && styles.authModeTabActive]}
                  accessibilityLabel="Modo entrar"
                  accessibilityState={{ selected: mode === 'login' }}
                  onPress={() => switchMode('login')}
                >
                  <Text style={[styles.chipText, mode === 'login' && styles.chipTextActive]}>Entrar</Text>
                </Action>
                <Action
                  style={[styles.authModeTab, mode === 'register' && styles.authModeTabActive]}
                  accessibilityLabel="Modo criar conta"
                  accessibilityState={{ selected: mode === 'register' }}
                  onPress={() => switchMode('register')}
                >
                  <Text style={[styles.chipText, mode === 'register' && styles.chipTextActive]}>Cadastrar</Text>
                </Action>
              </View>

              {mode === 'register' && (
                <>
                  <Text style={styles.fieldLabel}>Tipo de perfil</Text>
                  <View style={[styles.authModeRow, { marginBottom: 14 }]}>
                    <Action
                      style={[styles.authModeTab, role === 'student' && styles.authModeTabActive]}
                      accessibilityLabel="Perfil Estudante"
                      accessibilityState={{ selected: role === 'student' }}
                      onPress={() => setRole('student')}
                    >
                      <Text style={[styles.chipText, role === 'student' && styles.chipTextActive]}>
                        Estudante
                      </Text>
                    </Action>
                    <Action
                      style={[styles.authModeTab, role === 'instructor' && styles.authModeTabActive]}
                      accessibilityLabel="Perfil Professor"
                      accessibilityState={{ selected: role === 'instructor' }}
                      onPress={() => setRole('instructor')}
                    >
                      <Text style={[styles.chipText, role === 'instructor' && styles.chipTextActive]}>
                        Professor (S3)
                      </Text>
                    </Action>
                  </View>

                  <Text style={styles.fieldLabel}>Nome de exibição</Text>
                  <View style={styles.inputBox}>
                    <UserRound accessible={false} importantForAccessibility="no" size={16} color={COLORS.muted} />
                    <TextInput
                      accessibilityLabel="Nome completo"
                      placeholder="Seu nome"
                      placeholderTextColor={COLORS.muted}
                      value={name}
                      onChangeText={value => {
                        setName(value);
                        if (error) clearError();
                      }}
                      maxLength={60}
                      style={styles.searchInput}
                    />
                  </View>
                </>
              )}

              <Text style={styles.fieldLabel}>E-mail</Text>
              <View style={styles.inputBox}>
                <Mail accessible={false} importantForAccessibility="no" size={16} color={COLORS.muted} />
                <TextInput
                  accessibilityLabel="E-mail"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="voce@exemplo.com"
                  placeholderTextColor={COLORS.muted}
                  value={email}
                  onChangeText={value => {
                    setEmail(value);
                    if (error) clearError();
                  }}
                  style={styles.searchInput}
                />
              </View>

              <Text style={styles.fieldLabel}>Senha</Text>
              <View style={styles.inputBox}>
                <Lock accessible={false} importantForAccessibility="no" size={16} color={COLORS.muted} />
                <TextInput
                  accessibilityLabel="Senha"
                  accessibilityHint="Mínimo de 6 caracteres"
                  secureTextEntry
                  placeholder="Mínimo de 6 caracteres"
                  placeholderTextColor={COLORS.muted}
                  value={password}
                  onChangeText={value => {
                    setPassword(value);
                    if (error) clearError();
                  }}
                  style={styles.searchInput}
                />
              </View>

              {!!error && <StatusBanner variant="error" message={error} />}

              <Action
                style={styles.primaryButton}
                disabled={busy}
                onPress={handleSubmit}
                accessibilityLabel={mode === 'login' ? 'Entrar na conta' : 'Criar conta e entrar'}
              >
                <Text style={styles.primaryButtonText}>
                  {busy ? 'Validando...' : mode === 'login' ? 'Entrar no LearnHub' : 'Criar minha conta'}
                </Text>
              </Action>

              <Action
                style={[styles.outlineButton, { marginTop: 12 }]}
                disabled={busy}
                onPress={continueAsGuest}
                accessibilityLabel="Continuar como visitante"
                accessibilityHint="Acessa o catálogo sem criar conta, salvando os dados neste dispositivo"
              >
                <Text style={styles.outlineButtonText}>Continuar sem conta (visitante)</Text>
              </Action>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
