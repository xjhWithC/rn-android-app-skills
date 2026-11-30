import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme/tokens.generated';
import type { Summary } from '../domain/habits';

interface Props {
  summary: Summary;
}

/** 汇总卡：左「今日完成 2/4」右「最佳连续 6」 */
export function SummaryCard({ summary }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.col}>
        <Text style={styles.label}>今日完成</Text>
        <Text style={styles.value}>
          {summary.doneToday}/{summary.total}
        </Text>
      </View>
      <View style={[styles.col, styles.right]}>
        <Text style={styles.label}>最佳连续</Text>
        <Text style={[styles.value, styles.accent]}>{summary.bestStreak}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  col: {
    flex: 1,
  },
  right: {
    alignItems: 'flex-end',
  },
  label: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  value: {
    ...typography.display,
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  accent: {
    color: colors.accent,
  },
});
