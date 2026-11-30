import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  borderTokens,
  cardTokens,
  colors,
  habitColors,
  radius,
  spacing,
  typography,
} from '../theme/tokens.generated';
import { componentTokens } from '../theme/tokens.generated';
import type { Habit } from '../domain/habits';
import { streak } from '../domain/habits';
import { WeekStrip } from './WeekStrip';

interface Props {
  habit: Habit;
  days: string[];
  today: string;
  onToggle: (id: string) => void;
  onLongPress: (habit: Habit) => void;
}

export function HabitRow({ habit, days, today, onToggle, onLongPress }: Props) {
  const done = habit.checkins.includes(today);
  const s = streak(habit, today);

  return (
    <Pressable
      onLongPress={() => onLongPress(habit)}
      delayLongPress={450}
      style={styles.card}
      android_ripple={{ color: colors.accentSoft }}>
      <View style={styles.topRow}>
        <View
          style={[styles.dot, { backgroundColor: habitColors[habit.colorKey] }]}
        />
        <View style={styles.names}>
          <Text style={styles.name} numberOfLines={1}>
            {habit.name}
          </Text>
          <Text style={styles.sub}>每周 {habit.targetPerWeek} 次</Text>
        </View>
        <Pressable
          onPress={() => onToggle(habit.id)}
          hitSlop={10}
          style={[styles.check, done && styles.checkDone]}>
          {done ? <Text style={styles.checkMark}>✓</Text> : null}
        </Pressable>
      </View>

      <View style={styles.bottomRow}>
        <WeekStrip days={days} checkins={habit.checkins} />
        <Text style={[styles.streak, s > 0 && styles.streakActive]}>
          连续 {s} 天
        </Text>
      </View>
    </Pressable>
  );
}

const checkSize = spacing.huge + spacing.md; // 44

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    elevation: cardTokens.elevation,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: cardTokens.shadowOffsetY },
    shadowOpacity: cardTokens.shadowOpacity,
    shadowRadius: cardTokens.shadowBlur,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: componentTokens.dot.size,
    height: componentTokens.dot.size,
    borderRadius: componentTokens.dot.size / 2,
  },
  names: {
    flex: 1,
    marginLeft: spacing.md,
  },
  name: {
    ...typography.title,
    color: colors.textPrimary,
  },
  sub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs / 2,
  },
  check: {
    width: checkSize,
    height: checkSize,
    borderRadius: checkSize / 2,
    borderWidth: borderTokens.width,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  checkMark: {
    color: colors.onAccent,
    fontSize: componentTokens.checkMark.size,
    fontWeight: '700',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  streak: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  streakActive: {
    color: colors.streak,
  },
});
