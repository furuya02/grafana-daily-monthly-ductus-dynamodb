// ---------------------------------------------------------------
// ダミーの電力量（kWh / 10 分）。値は JST の日時だけで決まり、何度実行しても同じになる
// ---------------------------------------------------------------
export const STEP = 600_000; // 10 分
export const JST = 9 * 3_600_000;
export const METERS = ['line-a', 'line-b', 'utility'] as const;
export type Meter = (typeof METERS)[number];

// 日ごとの負荷率（0.85〜1.00）。JST の日付（日）で決める
const load = (dayOfMonth: number) => 0.85 + 0.03 * (dayOfMonth % 6);

/** t（epoch ミリ秒）から始まる 10 分間の電力量（kWh） */
export function energyAt(id: Meter, t: number): number {
  const j = new Date(t + JST); // UTC のメソッドで JST の壁時計を読む
  const hour = j.getUTCHours();
  const weekday = j.getUTCDay() >= 1 && j.getUTCDay() <= 5;
  const k = load(j.getUTCDate());
  let v: number;
  if (id === 'line-a') {
    // プレスライン: 平日の日勤（8:00〜17:00、12 時台は昼休み）だけ稼働。ほかは待機電力
    v = weekday && hour >= 8 && hour < 17 && hour !== 12 ? 6.0 * k : 0.3;
  } else if (id === 'line-b') {
    // 成形ライン: 月曜 8:00 から土曜 8:00 まで 24 時間稼働。ほかは保温だけ
    const d = j.getUTCDay();
    const run = (d >= 2 && d <= 5) || (d === 1 && hour >= 8) || (d === 6 && hour < 8);
    v = run ? 4.0 * k : 0.8;
  } else {
    // ユーティリティ（コンプレッサ・空調）: 平日 7:00〜19:00 は高く、ほかは低い
    v = weekday && hour >= 7 && hour < 19 ? 2.5 * k : 0.6;
  }
  return Math.round(v * 100) / 100;
}

/** 書き込む期間: 2 か月前の 1 日 0:00（JST）から、現在の直前の 10 分まで */
export function seedRange(now = Date.now()): { start: number; end: number } {
  const j = new Date(now + JST);
  const start = Date.UTC(j.getUTCFullYear(), j.getUTCMonth() - 2, 1) - JST;
  return { start, end: Math.floor(now / STEP) * STEP - STEP };
}
