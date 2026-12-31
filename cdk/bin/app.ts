#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { EnergyStack } from '../lib/energy-stack';

const app = new cdk.App();
new EnergyStack(app, 'GrafanaDailyMonthlyDuctusDynamodbStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? 'ap-northeast-1' },
});
