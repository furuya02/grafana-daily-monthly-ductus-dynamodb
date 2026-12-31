// ---------------------------------------------------------------
// 電力量を 10 分ごとに記録するテーブル（Ductus で日別・月別に集計する題材）
// オンデマンド課金。cdk destroy でテーブルごと削除する
// ---------------------------------------------------------------
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import type { Construct } from 'constructs';

export class EnergyStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);
    // meterId = line-a など、ts = epoch ミリ秒（10 分間の先頭の時刻）
    // 属性: energy（その 10 分間に使った電力量 kWh）
    new dynamodb.Table(this, 'Energy', {
      tableName: 'grafana-daily-monthly-ductus-dynamodb-energy',
      partitionKey: { name: 'meterId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'ts', type: dynamodb.AttributeType.NUMBER },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
  }
}
