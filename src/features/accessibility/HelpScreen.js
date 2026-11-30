import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { Action } from '../../shared/components/Action.js';
import { styles } from '../../shared/theme/styles.js';

export function HelpScreen({ onExplore }) {
  const { width } = useWindowDimensions();
  const innerStyle = width >= 860 ? styles.pageInner : styles.pageInnerMobile;

  return (
    <View style={[innerStyle, { paddingTop: 28, maxWidth: 820 }]}>
      <Text style={styles.eyebrow}>Inclusão &amp; Usabilidade</Text>
      <Text accessibilityRole="header" style={[styles.sectionHeadingLarge, { marginTop: 4 }]}>
        Guia de Acessibilidade e Uso
      </Text>
      <Text style={styles.description}>
        O LearnHub adota contraste WCAG AA, áreas mínimas de toque ergonômicas (Lei de Fitts) e compatibilidade com VoiceOver e TalkBack.
      </Text>

      <View style={styles.whatYouLearnBox}>
        <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0 }]}>
          Leitores de Tela (VoiceOver e TalkBack)
        </Text>
        <Text style={styles.description}>
          Ao trocar de tela, o foco é transferido automaticamente para o cabeçalho principal e as operações concluídas são anunciadas por regiões dinâmicas.
        </Text>

        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Trilhas, Aulas em Vídeo e Apostilas em PDF
        </Text>
        <Text style={styles.description}>
          Use a busca ou os filtros arredondados no Catálogo. Dentro de qualquer curso, expanda os módulos para abrir o player demonstrativo de vídeo ou o leitor de apostila em PDF.
        </Text>

        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Segurança, Privacidade e Recursos Nativos
        </Text>
        <Text style={styles.description}>
          Tokens de sessão são armazenados de forma protegida (Keychain/Keystore via SecureStore em dispositivos móveis) com expiração automática, e toda comunicação externa exige HTTPS. A foto de perfil é opcional e fica restrita ao seu armazenamento.
        </Text>

        <Action style={[styles.primaryButton, { alignSelf: 'flex-start', marginTop: 8 }]} onPress={onExplore}>
          <Text style={styles.primaryButtonText}>Explorar cursos</Text>
        </Action>
      </View>
    </View>
  );
}
