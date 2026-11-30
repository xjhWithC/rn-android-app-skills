/**
 * 领域层单测：与 Kotlin 侧 DomainTest.kt 使用同一张用例表（design/domain-spec.md 第 3 节）。
 * 固定「今天」为 2026-11-21，避免测试随系统时钟漂移。
 */
import {
  addDays,
  seedHabits,
  streak,
  summary,
  toggle,
  weekWindow,
  prettyDate,
  weekdayLabel,
} from '../src/domain/habits';

const TODAY = '2026-11-21';

describe('addDays / iso 边界', () => {
  test('跨月', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  test('跨年', () => {
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });
  test('闰年 2 月', () => {
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
  test('加零不变', () => {
    expect(addDays(TODAY, 0)).toBe(TODAY);
  });
});

describe('streak 四种状态（含阳性/阴性对照）', () => {
  const habits = seedHabits(TODAY);
  const byId = (id: string) => {
    const h = habits.find(x => x.id === id);
    if (!h) throw new Error(`missing ${id}`);
    return h;
  };

  test('今天命中且连续 → 6', () => {
    expect(streak(byId('h_early'), TODAY)).toBe(6);
  });
  test('今天命中但昨天断 → 1', () => {
    expect(streak(byId('h_read'), TODAY)).toBe(1);
  });
  test('今天没打、昨天打了 → 不清零，3', () => {
    expect(streak(byId('h_run'), TODAY)).toBe(3);
  });
  test('今天与昨天都没打 → 0（阴性对照）', () => {
    expect(streak(byId('h_meditate'), TODAY)).toBe(0);
  });
  test('空打卡 → 0', () => {
    expect(streak({ ...byId('h_run'), checkins: [] }, TODAY)).toBe(0);
  });
});

describe('summary', () => {
  test('种子数据：2/4，最佳 6', () => {
    expect(summary(seedHabits(TODAY), TODAY)).toEqual({
      doneToday: 2,
      total: 4,
      bestStreak: 6,
    });
  });
});

describe('weekWindow', () => {
  test('7 格升序，最后一格是今天', () => {
    const w = weekWindow(TODAY);
    expect(w).toHaveLength(7);
    expect(w[0]).toBe('2026-11-15');
    expect(w[6]).toBe(TODAY);
    expect(w).toEqual([...w].sort());
  });
});

describe('toggle 幂等与可逆', () => {
  const h = seedHabits(TODAY)[1]; // h_read，今天已打卡
  test('打卡 → 取消 → 回到原值', () => {
    const back = toggle(toggle(h, TODAY), TODAY);
    expect(back.checkins).toEqual(h.checkins);
  });
  test('不原地修改入参', () => {
    const before = JSON.stringify(h.checkins);
    toggle(h, TODAY);
    expect(JSON.stringify(h.checkins)).toBe(before);
  });
  test('不产生重复日期', () => {
    const h2 = { ...h, checkins: [...h.checkins, TODAY] };
    const t = toggle(h2, TODAY);
    expect(new Set(t.checkins).size).toBe(t.checkins.length);
  });
});

describe('文案', () => {
  test('prettyDate 不带前导零', () => {
    expect(prettyDate('2026-03-08')).toBe('3月8日');
  });
  test('weekdayLabel 周一..周日', () => {
    expect(weekdayLabel('2026-11-16')).toBe('一');
    expect(weekdayLabel('2026-11-22')).toBe('日');
  });
});
