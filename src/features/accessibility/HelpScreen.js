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
        O LearnHub adota contraste WCAG AA (5,48:1), alertas com ícones para daltonismo, áreas mínimas de toque ergonômicas (Lei de Fitts), suporte a Reduzir Movimento e compatibilidade completa com VoiceOver e TalkBack.
      </Text>

      <View style={styles.whatYouLearnBox}>
        <Text accessibilityRole="header" style={[styles.sectionTitle, { marginTop: 0 }]}>
          Leitores de Tela, Movimento Reduzido e Navegação
        </Text>
        <Text style={styles.description}>
          Ao trocar de tela, o foco é transferido automaticamente para o cabeçalho principal e as ações concluídas são anunciadas com retorno tátil (háptico). Você também pode deslizar da esquerda para a direita em qualquer tela ou modal para voltar. Se a opção Reduzir Movimento estiver ativa no sistema, as animações de carregamento ficam estáticas.
        </Text>

        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Trilhas Diretas, Videoaulas HD, Apostilas PDF e Certificados
        </Text>
        <Text style={styles.description}>
          Toque em qualquer Trilha de Carreira para abrir o primeiro curso imediatamente com seus módulos no topo. Assista às videoaulas HD com controles nativos, abra as apostilas em PDF (armazenadas via LocalStack S3 com fallback local) e, ao concluir 100% dos módulos, emita e compartilhe seu Certificado Oficial em PDF.
        </Text>

        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Perfis (Estudante e Professor), Banco SQLite e Segurança
        </Text>
        <Text style={styles.description}>
          Contas de Professor (RBAC no JWT HS256) acessam o Painel Docente para publicar cursos e enviar mídias ao S3. Os dados são persistidos em banco relacional SQLite, tokens ficam protegidos no SecureStore (Keychain/Keystore) com expiração automática e toda comunicação externa exige HTTPS.
        </Text>

        <Action style={[styles.primaryButton, { alignSelf: 'flex-start', marginTop: 8 }]} onPress={onExplore}>
          <Text style={styles.primaryButtonText}>Explorar cursos</Text>
        </Action>
      </View>
    </View>
  );
}
