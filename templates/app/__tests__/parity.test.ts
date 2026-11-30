/**
 * 对账向量：与 Kotlin 侧 DomainTest.parityVector() 打印同一行字符串。
 * tools/check_parity.mjs 把两侧的这行抓出来逐字符比较 —— 业务规则只要有一侧漂了，门禁就红。
 */
import { seedHabits, streak, summary, weekWindow } from '../src/domain/habits';

const TODAY = '2026-11-21';

test('parity vector', () => {
  const habits = seedHabits(TODAY);
  const s = summary(habits, TODAY);
  const w = weekWindow(TODAY);
  const parts = [
    ...habits.map(h => `${h.id}=${streak(h, TODAY)}`),
    `done=${s.doneToday}`,
    `total=${s.total}`,
    `best=${s.bestStreak}`,
    `w0=${w[0]}`,
    `w6=${w[6]}`,
  ];
  const line = `PARITY::${parts.join(';')}`;
  console.log(line);
  expect(parts).toContain('h_run=3'); // 阳性对照：不清零那条规则
});
