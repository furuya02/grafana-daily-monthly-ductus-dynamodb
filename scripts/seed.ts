// ---------------------------------------------------------------
// 3 台の電力量計の値（kWh / 10 分）を書き込む（2 か月前の 1 日から現在まで）
//   pnpm seed
// ---------------------------------------------------------------
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { BatchWriteCommand, DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { energyAt, METERS, STEP, seedRange } from './model.ts';

const TABLE = 'grafana-daily-monthly-ductus-dynamodb-energy';
const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION ?? 'ap-northeast-1' }));

const { start, end } = seedRange();
const items: Record<string, unknown>[] = [];
for (let t = start; t <= end; t += STEP) {
  for (const id of METERS) items.push({ meterId: id, ts: t, energy: energyAt(id, t) });
}

for (let i = 0; i < items.length; i += 25) {
  await doc.send(new BatchWriteCommand({ RequestItems: { [TABLE]: items.slice(i, i + 25).map((Item) => ({ PutRequest: { Item } })) } }));
  if (i % 2500 === 0) process.stdout.write(`\r${i} / ${items.length}`);
}
console.log(`\r${items.length} items -> ${TABLE} (${new Date(start).toISOString()} - ${new Date(end).toISOString()})`);
