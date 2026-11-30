import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, componentTokens } from '../theme/tokens.generated';

interface Props {
  /** 时间升序的 7 个 ISO 日期，最后一个 = 今天 */
  days: string[];
  checkins: string[];
}

/**
 * 近 7 日格子：已打卡 = accent 实心；未打卡 = border 实心；
 * 今天未打卡 = accentSoft（给一个"待完成"的暗示）。
 */
export function WeekStrip({ days, checkins }: Props) {
  const set = new Set(checkins);
  const today = days[days.length - 1];
  return (
    <View style={styles.row}>
      {days.map((d, i) => {
        const done = set.has(d);
        const isToday = d === today;
        const bg = done
          ? colors.accent
          : isToday
          ? colors.accentSoft
          : colors.border;
        return (
          <View
            key={d}
            style={[
              styles.cell,
              { backgroundColor: bg },
              i === days.length - 1 && styles.lastCell,
            ]}
          />
        );
      })}
    </View>
  );
}

const { size, gap, radius } = componentTokens.dayCell;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cell: {
    width: size,
    height: size,
    borderRadius: radius,
    marginRight: gap,
  },
  lastCell: {
    marginRight: 0,
  },
});
