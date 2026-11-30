import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Habit } from '../domain/habits';

/**
 * 持久化层：唯一 key，版本化 payload。
 * 规格：design/domain-spec.md 第 5 节
 * 与 Kotlin 侧 `HabitStore`（SharedPreferences）行为对齐：读不到 = null（触发种子），
 * 读到坏数据 = 抛错（由 UI 显示红字，绝不静默吞掉）。
 */

const KEY = 'habitlab.state.v1';
const VERSION = 1;

interface Payload {
  version: number;
  habits: Habit[];
}

function isValidHabit(x: unknown): x is Habit {
  if (!x || typeof x !== 'object') return false;
  const h = x as Record<string, unknown>;
  return (
    typeof h.id === 'string' &&
    typeof h.name === 'string' &&
    typeof h.colorKey === 'string' &&
    typeof h.targetPerWeek === 'number' &&
    Array.isArray(h.checkins) &&
    h.checkins.every(c => typeof c === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c))
  );
}

/** 无数据 → null；有数据 → Habit[]；损坏 → 抛错 */
export async function loadHabits(): Promise<Habit[] | null> {
  const text = await AsyncStorage.getItem(KEY);
  if (text == null) return null;
  const parsed = JSON.parse(text) as Payload;
  if (!parsed || parsed.version !== VERSION || !Array.isArray(parsed.habits)) {
    throw new Error(`存储格式不符（version=${String(parsed?.version)}）`);
  }
  const habits = parsed.habits.filter(isValidHabit);
  if (habits.length !== parsed.habits.length) {
    throw new Error(`存储中有 ${parsed.habits.length - habits.length} 条无效习惯`);
  }
  return habits;
}

export async function saveHabits(habits: Habit[]): Promise<void> {
  const payload: Payload = { version: VERSION, habits };
  await AsyncStorage.setItem(KEY, JSON.stringify(payload));
}

/** 调试用：清空存储（长按标题触发不了，留给 adb 验收脚本用不到，仅便于手测） */
export async function clearHabits(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
