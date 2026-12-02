import React from 'react';
import { Text, TextInput, View, useWindowDimensions } from 'react-native';
import { ArrowLeft, CloudUpload, GraduationCap, HelpCircle, Search, X } from 'lucide-react-native';
import { useAuth } from '../../features/auth/AuthProvider.js';
import { useFilters, useLearning } from '../../features/learning/LearningProvider.js';
import { ProfileAvatar } from '../../features/profile/ProfileAvatar.js';
import { COLORS, styles } from '../theme/styles.js';
import { Action } from './Action.js';

export function AppHeader({ activeTab, canGoBack, onBack, onNavigate }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isCompactMobile = width < 400;
  const { query, setQuery } = useFilters();
  const { enrolled } = useLearning();
  const auth = useAuth();
  const isInstructor = auth?.user?.role === 'instructor';

  const handleQueryChange = text => {
    setQuery(text);
    if (activeTab !== 'home') {
      onNavigate('home');
    }
  };

  return (
    <View style={styles.navbarOuter}>
      <View
        style={[
          styles.navbarInner,
          !isDesktop && { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: isCompactMobile ? 6 : 8, flexShrink: 1, minWidth: 0 }}>
          {canGoBack && (
            <Action
              style={styles.headerButton}
              onPress={onBack}
              accessibilityLabel="Voltar para a tela anterior"
            >
              <ArrowLeft accessible={false} importantForAccessibility="no" size={16} color={COLORS.ink} />
              {isDesktop && <Text style={styles.headerButtonText}>Voltar</Text>}
            </Action>
          )}

          <Action
            style={[styles.brandButton, { flexShrink: 1, minWidth: 0 }]}
            onPress={() => onNavigate('home')}
            accessibilityLabel="LearnHub — Ir para o início"
          >
            <View style={[styles.brandLogoBox, !isDesktop && { width: 30, height: 30, borderRadius: 8 }]}>
              <GraduationCap accessible={false} importantForAccessibility="no" size={isDesktop ? 18 : 16} color="#FFFFFF" />
            </View>
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={[styles.brandWordmark, !isDesktop && { fontSize: 17 }]}
              >
                LearnHub
              </Text>
              {isDesktop && <Text numberOfLines={1} style={styles.brandTag}>Trilhas de Estudo</Text>}
            </View>
          </Action>
        </View>

        {isDesktop && (
          <View style={styles.navSearchBar}>
            <Search accessible={false} importantForAccessibility="no" size={16} color={COLORS.muted} />
            <TextInput
              accessibilityLabel="Buscar cursos"
              accessibilityHint="Digite um tema ou tecnologia para filtrar os cursos."
              returnKeyType="search"
              placeholder="Buscar cursos, trilhas ou tecnologias..."
              placeholderTextColor={COLORS.muted}
              value={query}
              onChangeText={handleQueryChange}
              style={styles.searchInput}
            />
            {!!query && (
              <Action
                style={{ minHeight: 32, minWidth: 32, alignItems: 'center' }}
                onPress={() => setQuery('')}
                accessibilityLabel="Limpar busca"
              >
                <X accessible={false} importantForAccessibility="no" size={15} color={COLORS.muted} />
              </Action>
            )}
          </View>
        )}

        <View style={[styles.headerActions, !isDesktop && { gap: 6 }]}>
          {isDesktop && (
            <View style={styles.navLinksCluster}>
              <Action
                style={[styles.navLink, activeTab === 'home' && styles.navLinkActive]}
                onPress={() => onNavigate('home')}
                accessibilityLabel="Catálogo"
                accessibilityState={{ selected: activeTab === 'home' }}
              >
                <Text style={[styles.navLinkText, activeTab === 'home' && styles.navLinkTextActive]}>
                  Catálogo
                </Text>
              </Action>

              <Action
                style={[styles.navLink, activeTab === 'progress' && styles.navLinkActive]}
                onPress={() => onNavigate('progress')}
                accessibilityLabel="Minha jornada"
                accessibilityState={{ selected: activeTab === 'progress' }}
              >
                <Text style={[styles.navLinkText, activeTab === 'progress' && styles.navLinkTextActive]}>
                  Minha jornada
                </Text>
                {enrolled.length > 0 && (
                  <View style={styles.navBadgeCount}>
                    <Text style={styles.navBadgeCountText}>{enrolled.length}</Text>
                  </View>
                )}
              </Action>

              <Action
                style={[styles.navLink, activeTab === 'plans' && styles.navLinkActive]}
                onPress={() => onNavigate('plans')}
                accessibilityLabel="Planos"
                accessibilityState={{ selected: activeTab === 'plans' }}
              >
                <Text style={[styles.navLinkText, activeTab === 'plans' && styles.navLinkTextActive]}>
                  Planos
                </Text>
              </Action>

              {isInstructor && (
                <Action
                  style={[styles.navLink, activeTab === 'instructor' && styles.navLinkActive]}
                  onPress={() => onNavigate('instructor')}
                  accessibilityLabel="Painel do Professor"
                  accessibilityState={{ selected: activeTab === 'instructor' }}
                >
                  <CloudUpload
                    accessible={false}
                    importantForAccessibility="no"
                    size={15}
                    color={activeTab === 'instructor' ? COLORS.primary : COLORS.inkSoft}
                  />
                  <Text style={[styles.navLinkText, activeTab === 'instructor' && styles.navLinkTextActive]}>
                    Docente (S3)
                  </Text>
                </Action>
              )}
            </View>
          )}

          {!isDesktop && isInstructor && activeTab !== 'instructor' && (
            <Action
              style={styles.headerButton}
              onPress={() => onNavigate('instructor')}
              accessibilityLabel="Abrir Painel do Professor e Upload S3"
            >
              <CloudUpload accessible={false} importantForAccessibility="no" size={17} color={COLORS.primary} />
            </Action>
          )}

          {activeTab !== 'help' && (
            <Action
              style={styles.headerButton}
              onPress={() => onNavigate('help')}
              accessibilityLabel="Ajuda de acessibilidade"
              accessibilityHint="Abre instruções para usar o aplicativo com leitor de tela"
            >
              <HelpCircle accessible={false} importantForAccessibility="no" size={18} color={COLORS.ink} />
            </Action>
          )}

          <Action
            style={styles.avatarButton}
            onPress={() => onNavigate('profile')}
            accessibilityLabel="Abrir o perfil do aluno"
            accessibilityHint="Permite definir nome e foto usando a câmera ou a galeria"
          >
            <ProfileAvatar size={isDesktop ? 34 : 30} label="Foto de perfil do aluno" />
          </Action>
        </View>
      </View>
    </View>
  );
}
