import React from 'react';
import { Text, TextInput, View, useWindowDimensions } from 'react-native';
import { ArrowLeft, GraduationCap, HelpCircle, Search, X } from 'lucide-react-native';
import { useFilters, useLearning } from '../../features/learning/LearningProvider.js';
import { ProfileAvatar } from '../../features/profile/ProfileAvatar.js';
import { COLORS, styles } from '../theme/styles.js';
import { Action } from './Action.js';

export function AppHeader({ activeTab, canGoBack, onBack, onNavigate }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;
  const { query, setQuery } = useFilters();
  const { enrolled } = useLearning();

  const handleQueryChange = text => {
    setQuery(text);
    if (activeTab !== 'home') {
      onNavigate('home');
    }
  };

  return (
    <View style={styles.navbarOuter}>
      <View style={styles.navbarInner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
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
            style={styles.brandButton}
            onPress={() => onNavigate('home')}
            accessibilityLabel="LearnHub — Ir para o início"
          >
            <View style={styles.brandLogoBox}>
              <GraduationCap accessible={false} importantForAccessibility="no" size={18} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.brandWordmark}>LearnHub</Text>
              {isDesktop && <Text style={styles.brandTag}>Trilhas de Estudo</Text>}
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

        <View style={styles.headerActions}>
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
            </View>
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
            <ProfileAvatar size={34} label="Foto de perfil do aluno" />
          </Action>
        </View>
      </View>
    </View>
  );
}
