// ---------------------------------------------------------------
// seed と同じ式から、日別・月別の合計（kWh）を計算する（API の結果との突き合わせ用。AWS は使わない）
//   pnpm expected [--tz 9]   --tz は日付の区切りの UTC からの時間（既定 9 = JST、0 = UTC）
// ---------------------------------------------------------------
import { parseArgs } from 'node:util';
import { energyAt, METERS, STEP, seedRange } from './model.ts';

const { values: args } = parseArgs({ options: { tz: { type: 'string', default: '9' } } });
const off = Number(args.tz) * 3_600_000;
const { start, end } = seedRange();
const day = new Map<string, number[]>();
for (let t = start; t <= end; t += STEP) {
  const d = new Date(t + off).toISOString().slice(0, 10);
  const row = day.get(d) ?? METERS.map(() => 0);
  METERS.forEach((id, i) => { row[i] += energyAt(id, t); });
  day.set(d, row);
}
const month = new Map<string, number[]>();
for (const [d, row] of day) {
  const m = month.get(d.slice(0, 7)) ?? METERS.map(() => 0);
  month.set(d.slice(0, 7), m.map((v, i) => v + row[i]));
}
const print = (m: Map<string, number[]>) => {
  for (const [k, row] of m) console.log([k, ...row.map((v) => v.toFixed(2)), row.reduce((a, b) => a + b, 0).toFixed(2)].join('\t'));
};
console.log(['date', ...METERS, 'total'].join('\t'));
print(day);
console.log('--- monthly');
print(month);
