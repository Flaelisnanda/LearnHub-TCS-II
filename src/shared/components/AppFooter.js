import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { GraduationCap, ShieldCheck } from 'lucide-react-native';
import { COLORS, styles } from '../theme/styles.js';
import { Action } from './Action.js';

export function AppFooter({ onNavigate }) {
  const { width } = useWindowDimensions();
  const innerStyle = width >= 860 ? styles.pageInner : styles.pageInnerMobile;

  return (
    <View style={styles.footerOuter}>
      <View style={innerStyle}>
        <View style={styles.footerColumns}>
          <View style={{ maxWidth: 320, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.brandLogoBox, { width: 28, height: 28, borderRadius: 8 }]}>
                <GraduationCap accessible={false} importantForAccessibility="no" size={15} color="#FFF" />
              </View>
              <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '800' }}>LearnHub</Text>
            </View>
            <Text style={styles.footerLinkText}>
              Trilhas práticas de aprendizagem com acompanhamento contínuo, acessibilidade e sincronização offline-first.
            </Text>
          </View>

          <View style={{ gap: 2 }}>
            <Text style={[styles.footerLinkText, { color: COLORS.ink, fontWeight: '800', marginBottom: 4 }]}>
              Navegação
            </Text>
            <Action
              style={{ minHeight: 34, justifyContent: 'center' }}
              onPress={() => onNavigate('home')}
              accessibilityLabel="Explorar catálogo"
            >
              <Text style={styles.footerLinkText}>Catálogo e trilhas</Text>
            </Action>
            <Action
              style={{ minHeight: 34, justifyContent: 'center' }}
              onPress={() => onNavigate('progress')}
              accessibilityLabel="Ver minha jornada"
            >
              <Text style={styles.footerLinkText}>Minha jornada</Text>
            </Action>
            <Action
              style={{ minHeight: 34, justifyContent: 'center' }}
              onPress={() => onNavigate('plans')}
              accessibilityLabel="Ver planos"
            >
              <Text style={styles.footerLinkText}>Planos de estudo</Text>
            </Action>
          </View>

          <View style={{ gap: 2 }}>
            <Text style={[styles.footerLinkText, { color: COLORS.ink, fontWeight: '800', marginBottom: 4 }]}>
              Conta e Inclusão
            </Text>
            <Action
              style={{ minHeight: 34, justifyContent: 'center' }}
              onPress={() => onNavigate('profile')}
              accessibilityLabel="Abrir configurações de perfil"
            >
              <Text style={styles.footerLinkText}>Perfil e dispositivos</Text>
            </Action>
            <Action
              style={{ minHeight: 34, justifyContent: 'center' }}
              onPress={() => onNavigate('help')}
              accessibilityLabel="Abrir guia de acessibilidade"
            >
              <Text style={styles.footerLinkText}>Acessibilidade WCAG AA</Text>
            </Action>
          </View>

          <View style={{ alignItems: 'flex-start' }}>
            <View style={styles.footerLangBadge}>
              <ShieldCheck accessible={false} importantForAccessibility="no" size={14} color={COLORS.primary} />
              <Text style={{ color: COLORS.inkSoft, fontSize: 12, fontWeight: '700' }}>
                HTTPS • Sessão Protegida
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.footerBottomRow}>
          <Text style={{ color: COLORS.muted, fontSize: 12 }}>
            © 2026 LearnHub — Projeto Incremental • Tecnologia de Construção de Software II
          </Text>
          <Text style={{ color: COLORS.muted, fontSize: 12 }}>Português (Brasil)</Text>
        </View>
      </View>
    </View>
  );
}
