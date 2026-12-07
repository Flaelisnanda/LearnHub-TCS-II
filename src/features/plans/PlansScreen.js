import React from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { BadgeCheck, Check } from 'lucide-react-native';
import { Action } from '../../shared/components/Action.js';
import { StatusBanner } from '../../shared/components/StatusBanner.js';
import { COLORS, styles } from '../../shared/theme/styles.js';
import { plans } from '../catalog/catalogData.js';

export function PlansScreen({ selectedId, onSelect, pendingCourse = null }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;
  const innerStyle = isDesktop ? styles.pageInner : styles.pageInnerMobile;
  const planWidth = width >= 940 ? '33.333%' : '100%';

  return (
    <View style={[innerStyle, { paddingTop: 28 }]}>
      <View style={{ maxWidth: 680, marginBottom: 24 }}>
        <Text style={styles.eyebrow}>Assinaturas Demonstrativas</Text>
        <Text accessibilityRole="header" style={[styles.sectionHeadingLarge, { marginTop: 4 }]}>
          Planos pensados para o seu ritmo de estudo
        </Text>
        <Text style={styles.description}>
          Escolha um plano de assinatura (modo demonstração, sem cobrança real) para liberar matrículas, apostilas PDF e certificados em todos os cursos do LearnHub.
        </Text>
      </View>

      {pendingCourse && !selectedId && (
        <StatusBanner
          variant="info"
          message={`Escolha um plano abaixo para desbloquear a matrícula em "${pendingCourse.title}" (${pendingCourse.price}) e liberar todos os módulos e PDFs.`}
        />
      )}

      <View style={styles.trackGrid}>
        {plans.map(plan => {
          const featured = plan.id === 2;
          const selected = selectedId === plan.id;
          return (
            <View key={plan.id} style={[styles.courseGridCell, { width: planWidth }]}>
              <View style={[styles.planCard, featured && styles.planCardFeatured]}>
                <View>
                  {featured && (
                    <View style={[styles.badgeNew, { marginBottom: 12 }]}>
                      <Text style={styles.badgeNewText}>Melhor custo-benefício</Text>
                    </View>
                  )}
                  <View style={styles.planHeader}>
                    <Text style={styles.planName}>{plan.name}</Text>
                    <BadgeCheck accessible={false} importantForAccessibility="no" size={20} color={COLORS.primary} />
                  </View>
                  {!!plan.subtitle && <Text style={styles.metaText}>{plan.subtitle}</Text>}

                  <Text style={styles.planPrice}>{plan.price}</Text>
                  <Text style={styles.planPeriod}>{plan.period || 'modo demonstração'}</Text>
                  <Text style={styles.planDescription}>{plan.description}</Text>

                  {(plan.features || []).map(feat => (
                    <View key={feat} style={[styles.includesRow, { marginBottom: 9 }]}>
                      <Check accessible={false} importantForAccessibility="no" size={16} color={COLORS.primary} />
                      <Text style={styles.includesText}>{feat}</Text>
                    </View>
                  ))}
                </View>

                <Action
                  style={[selected ? styles.secondaryButton : styles.primaryButton, { marginTop: 18 }]}
                  accessibilityLabel={`Selecionar plano ${plan.name} em modo demonstração`}
                  accessibilityHint="Marca o plano como selecionado sem realizar cobrança"
                  accessibilityState={{ selected }}
                  onPress={() => onSelect(plan)}
                >
                  <Text style={selected ? styles.secondaryButtonText : styles.primaryButtonText}>
                    {selected ? '✓ Plano selecionado' : 'Selecionar plano (demo)'}
                  </Text>
                </Action>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
