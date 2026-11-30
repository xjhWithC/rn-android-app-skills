/**
 * HabitLab · RN 版
 * 领域规则见 design/domain-spec.md；样式全部来自 design/tokens.json 的生成物。
 * 不允许出现颜色/间距/字号字面量（除 0 与 1 这类结构性数值）。
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'react-native';

import { colors, spacing, typography } from './src/theme/tokens.generated';
import type { ColorKey, Habit } from './src/domain/habits';
import { seedHabits, summary as summarize, todayISO, toggle, weekWindow } from './src/domain/habits';
import { loadHabits, saveHabits } from './src/storage/habitsStore';
import { Header } from './src/ui/Header';
import { SummaryCard } from './src/ui/SummaryCard';
import { HabitRow } from './src/ui/HabitRow';
import { AddBar } from './src/ui/AddBar';

const COLOR_CYCLE: ColorKey[] = ['blue', 'green', 'orange', 'purple', 'amber'];

function TodayScreen() {
  const insets = useSafeAreaInsets();
  const today = useMemo(() => todayISO(), []);

  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const hydrated = useRef(false);

  // 首次水合：无数据 → 种子；坏数据 → 报错并回落到种子
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const stored = await loadHabits();
        if (!alive) return;
        setHabits(stored ?? seedHabits(today));
      } catch (e) {
        if (!alive) return;
        setLoadError(e instanceof Error ? e.message : String(e));
        setHabits(seedHabits(today));
      } finally {
        hydrated.current = true;
      }
    })();
    return () => {
      alive = false;
    };
  }, [today]);

  // 变更即落盘；失败必须可见，不静默
  useEffect(() => {
    if (!hydrated.current || habits == null) return;
    saveHabits(habits).then(
      () => setSaveError(null),
      (e: unknown) => setSaveError(e instanceof Error ? e.message : String(e)),
    );
  }, [habits]);

  const days = useMemo(() => weekWindow(today), [today]);
  const sum = useMemo(
    () => (habits ? summarize(habits, today) : { doneToday: 0, total: 0, bestStreak: 0 }),
    [habits, today],
  );

  const onToggle = useCallback(
    (id: string) => {
      setHabits(prev => (prev ? prev.map(h => (h.id === id ? toggle(h, today) : h)) : prev));
    },
    [today],
  );

  const onDelete = useCallback((habit: Habit) => {
    Alert.alert('删除习惯', `确定要删除「${habit.name}」吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => setHabits(prev => (prev ? prev.filter(h => h.id !== habit.id) : prev)),
      },
    ]);
  }, []);

  const onAdd = useCallback(() => {
    const name = draft.trim();
    if (!name) return;
    setHabits(prev => {
      const list = prev ?? [];
      const habit: Habit = {
        id: `h_${Date.now()}`,
        name,
        colorKey: COLOR_CYCLE[list.length % COLOR_CYCLE.length],
        targetPerWeek: 5,
        checkins: [],
      };
      return [...list, habit];
    });
    setDraft('');
  }, [draft]);

  if (habits == null) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <Header today={today} />
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Header today={today} />

      {(loadError || saveError) && (
        <Text style={styles.error}>
          {loadError ? `读取失败：${loadError}` : `保存失败：${saveError}`}
        </Text>
      )}

      <FlatList
        data={habits}
        keyExtractor={h => h.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <SummaryCard summary={sum} />
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        ListEmptyComponent={<Text style={styles.empty}>还没有习惯，先加一个吧</Text>}
        renderItem={({ item }) => (
          <HabitRow
            habit={item}
            days={days}
            today={today}
            onToggle={onToggle}
            onLongPress={onDelete}
          />
        )}
      />

      <AddBar value={draft} onChange={setDraft} onAdd={onAdd} bottomInset={insets.bottom} />
    </View>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      {/* API 35+ 起强制 edge-to-edge，StatusBar 的 backgroundColor 已失效（文档原文：
          deprecated in API level 35 and setting it will have no effect）。
          状态栏底色由根 View 的 background + insets 决定，不要再传 backgroundColor。 */}
      <StatusBar barStyle="dark-content" />
      <TodayScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  sep: {
    height: spacing.md,
  },
  headerWrap: {
    marginBottom: spacing.md,
  },
  error: {
    ...typography.caption,
    color: colors.danger,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
  },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.huge,
  },
});

export default App;
