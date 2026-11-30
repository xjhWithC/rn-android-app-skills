/**
 * HabitLab 领域层（纯函数，无 React / 无 IO）
 *
 * 规格真源：design/domain-spec.md
 * 这一段与 KMP 的 `commonMain/.../Domain.kt` 是同一套规则的两个实现，
 * 两侧必须给出完全相同的数字（由 tools/check_parity.mjs 对账）。
 */

export type ColorKey = 'blue' | 'green' | 'orange' | 'purple' | 'amber';

export interface Habit {
  id: string;
  name: string;
  colorKey: ColorKey;
  targetPerWeek: number;
  checkins: string[]; // 'YYYY-MM-DD'，集合语义
}

export interface Summary {
  doneToday: number;
  total: number;
  bestStreak: number;
}

/** 本地时区的 YYYY-MM-DD（绝不用 toISOString，那是 UTC，会差一天） */
export function isoOf(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 按日历加天数；以本地正午构造，绕开夏令时不存在/重复的小时 */
export function addDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  dt.setDate(dt.getDate() + delta);
  return isoOf(dt);
}

export function todayISO(now: Date = new Date()): string {
  return isoOf(now);
}

/**
 * 连续天数。今天没打卡但昨天打了 → 从昨天起算（不清零）。
 * 见 domain-spec 3.1 的四条阳性/阴性对照。
 */
export function streak(habit: Habit, today: string): number {
  const set = new Set(habit.checkins);
  let cursor: string;
  if (set.has(today)) {
    cursor = today;
  } else if (set.has(addDays(today, -1))) {
    cursor = addDays(today, -1);
  } else {
    return 0;
  }
  let n = 0;
  while (set.has(cursor)) {
    n += 1;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/** 近 7 日，时间升序：T-6 … T（最右 = 今天） */
export function weekWindow(today: string): string[] {
  return [-6, -5, -4, -3, -2, -1, 0].map(d => addDays(today, d));
}

export function summary(habits: Habit[], today: string): Summary {
  return {
    doneToday: habits.filter(h => h.checkins.includes(today)).length,
    total: habits.length,
    bestStreak: habits.reduce((max, h) => Math.max(max, streak(h, today)), 0),
  };
}

/** 切换打卡：返回新数组（不原地改） */
export function toggle(habit: Habit, today: string): Habit {
  const has = habit.checkins.includes(today);
  const next = has
    ? habit.checkins.filter(d => d !== today)
    : [...habit.checkins, today];
  return { ...habit, checkins: Array.from(new Set(next)).sort() };
}

/** 种子数据：与 domain-spec 第 2 节逐行对应 */
export function seedHabits(today: string): Habit[] {
  const d = (n: number) => addDays(today, -n);
  return [
    {
      id: 'h_early',
      name: '早起 6:30',
      colorKey: 'blue',
      targetPerWeek: 7,
      checkins: [d(0), d(1), d(2), d(3), d(4), d(5)].sort(),
    },
    {
      id: 'h_read',
      name: '阅读 20 分钟',
      colorKey: 'green',
      targetPerWeek: 5,
      checkins: [d(0), d(2), d(4)].sort(),
    },
    {
      id: 'h_run',
      name: '跑步 3 公里',
      colorKey: 'orange',
      targetPerWeek: 3,
      checkins: [d(1), d(2), d(3)].sort(),
    },
    {
      id: 'h_meditate',
      name: '冥想 10 分钟',
      colorKey: 'purple',
      targetPerWeek: 4,
      checkins: [d(6)].sort(),
    },
  ];
}

/** 「3月8日」这类标题 */
export function prettyDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}月${d}日`;
}

/** 周几标签，周一开始：一二三四五六日 */
export function weekdayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const idx = new Date(y, m - 1, d, 12).getDay(); // 0=周日
  return ['日', '一', '二', '三', '四', '五', '六'][idx];
}
