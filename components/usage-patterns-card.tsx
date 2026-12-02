import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIcon } from './app-icon';
import { Shadows, Spacing } from '../constants/theme';
import type { WordPattern } from '../constants/b2-vertrag-patterns';
import { makeStyles, useColors } from '../hooks/use-theme';

export const USAGE_PATTERNS_TITLE = 'Tipik Kullanım Kalıpları';

/**
 * Kelime detayındaki "Tipik Kullanım Kalıpları" kartı. Kalıp yoksa HİÇBİR şey çizmez (kart görünmez).
 * Metinler satır sınırı olmadan sarılır (uzun Almanca bileşikler/Türkçe çeviriler taşmaz); renkler tema yardımcısından
 * gelir, bu yüzden açık ve koyu temada okunur kalır.
 */
export function UsagePatternsCard({ patterns }: { patterns: readonly WordPattern[] }) {
  const styles = useStyles();
  const colors = useColors();
  if (patterns.length === 0) return null;

  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <AppIcon name="text.quote" size={16} color={colors.secondary} />
        <Text style={styles.title} accessibilityRole="header">{USAGE_PATTERNS_TITLE}</Text>
      </View>
      {patterns.map((pattern, index) => (
        <View key={`${pattern.de}-${index}`} style={[styles.item, index > 0 && styles.itemSeparated]}>
          <Text style={styles.pattern} selectable>{pattern.de}</Text>
          <Text style={styles.meaning}>{pattern.tr}</Text>
          {!!pattern.note && <Text style={styles.note}>{pattern.note}</Text>}
          <Text style={styles.example} selectable>{pattern.example}</Text>
          <Text style={styles.exampleTr}>{pattern.exampleTr}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(Colors => StyleSheet.create({
  card: { backgroundColor: Colors.surfaceContainerLowest, borderRadius: 20, padding: Spacing.md, ...Shadows.level1, gap: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: Colors.primary },
  item: { gap: 4 },
  itemSeparated: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.outlineVariant, paddingTop: Spacing.sm },
  pattern: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: Colors.primary },
  meaning: { flexShrink: 1, fontSize: 14, color: Colors.onSurface },
  note: { flexShrink: 1, fontSize: 12, fontStyle: 'italic', color: Colors.onSurfaceVariant },
  example: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: Colors.primary, marginTop: 2 },
  exampleTr: { flexShrink: 1, fontSize: 13, color: Colors.onSurfaceVariant },
}));
