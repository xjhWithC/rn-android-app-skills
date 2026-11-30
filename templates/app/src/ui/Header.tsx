import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme/tokens.generated';
import { prettyDate } from '../domain/habits';

interface Props {
  today: string;
}

/** 顶部：小英文标 + 大标题「今天 · 11月21日」 */
export function Header({ today }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.kicker}>HABITLAB</Text>
      <Text style={styles.title}>今天 · {prettyDate(today)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  kicker: {
    ...typography.caption,
    color: colors.textSecondary,
    letterSpacing: 2,
  },
  title: {
    ...typography.display,
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
});
