# grafana-daily-monthly-ductus-dynamodb

English | [日本語](README.ja.md)

A sample that sums energy consumption (kWh) recorded in DynamoDB every 10 minutes into daily and monthly totals by Japan time dates, and shows them as bar charts in Grafana. Data is read through the OSS [Ductus (dynamodb-timeseries-api)](https://github.com/furuya02/dynamodb-timeseries-api). The Ductus code is not modified; this repository only provides a configuration file (ductus/datasets.yaml) and a dashboard.

| Panel | Query | Description |
|---|---|---|
| Daily energy (tz=Asia/Tokyo) | interval=1d, agg=sum, tz=Asia/Tokyo | Daily totals split at 0:00 Japan time |
| Daily energy (no tz) | interval=1d, agg=sum | Without tz. Split at 0:00 UTC (9:00 Japan time) |
| Total of the displayed period | Same as above | Daily values summed in Grafana (Stat) |
| Monthly energy | Same as above | Daily values summed per month with Transformations (Format time → Group by) (Bar chart). Set timezone of Format time is Asia/Tokyo (if left empty, the month is decided by the browser time zone) |

There are three meters (keys): line-a (press line), line-b (molding line), and utility (compressor and air conditioning).

## Structure

```
.
├── cdk/                          CDK that creates the energy table
├── scripts/
│   ├── model.ts                  Formula of the dummy data (determined by JST weekday and time)
│   ├── seed.ts                   Writes dummy data (every 10 minutes, from the 1st of two months ago until now)
│   └── expected.ts               Calculates daily and monthly totals from the same formula (no AWS access)
├── ductus/datasets.yaml          Ductus configuration
└── grafana/
    ├── dashboards/               Dashboard
    ├── alerting/                 Empty (so that the Ductus sample alerts are not loaded)
    └── docker-compose.override.yml Override for the Ductus docker-compose.yml
```

## Requirements

- Node.js 22 or later, pnpm 10 or later
- Docker (local Grafana)
- AWS CLI v2, and an AWS account where CDK bootstrap is done

## Setup

Place the two repositories side by side in the same directory (the relative paths in docker-compose.override.yml assume this layout).

### 1. Create the table and write the data

```bash
git clone https://github.com/furuya02/grafana-daily-monthly-ductus-dynamodb.git
cd grafana-daily-monthly-ductus-dynamodb
pnpm install
export AWS_REGION=ap-northeast-1
pnpm cdk-deploy
pnpm seed
```

### 2. Deploy Ductus

Get Ductus and deploy it with ductus/datasets.yaml of this repository.

```bash
cd ..
git clone --branch v0.1.0 https://github.com/furuya02/dynamodb-timeseries-api.git
cd dynamodb-timeseries-api
pnpm install
pnpm cdk-deploy -c config=$(pwd)/../grafana-daily-monthly-ductus-dynamodb/ductus/datasets.yaml -c auth=apiKey
```

The Ductus stack name is DynamodbTimeseriesApiStack. Make sure no other Ductus is deployed in the same account and region before you run this (it would be overwritten).

### 3. Start Grafana

Get the API key with GetApiKeyCommand shown in the deployment outputs, and start Grafana with docker-compose.override.yml of this repository.

```bash
export TSAPI_API_KEY=$(aws apigateway get-api-key --api-key <API key ID> --include-value --query value --output text)
pnpm grafana-config
docker compose -f grafana/docker-compose.yml -f ../grafana-daily-monthly-ductus-dynamodb/grafana/docker-compose.override.yml up -d
```

Right after the deployment, the API key may return 403 Forbidden. Wait 1 to 2 minutes before opening Grafana.

## Verification

1. Open http://localhost:3000/ and select "Dashboards" → "dynamodb-timeseries-api" → "Energy daily / monthly (Ductus)". The time range is the previous month
2. Check that the daily panel with tz=Asia/Tokyo shows as many bars as the days of the previous month
3. Run `pnpm expected` in this repository and check that the total of the previous month (the rows after --- monthly) matches the total panel with tz=Asia/Tokyo
4. Check that the bars of the daily panel without tz are shifted to the right by 9 hours and the total changes (it matches the daily values of `pnpm expected --tz 0`)
5. Check that the monthly panel with tz=Asia/Tokyo shows bars for three months, and that the monthly panel without tz shows an extra bar for the month three months ago

## Cleanup

```bash
# In the Ductus directory (docker compose fails when TSAPI_API_KEY is not set, so pass a dummy value)
TSAPI_API_KEY=x docker compose -f grafana/docker-compose.yml -f ../grafana-daily-monthly-ductus-dynamodb/grafana/docker-compose.override.yml down
pnpm cdk-destroy -c config=$(pwd)/../grafana-daily-monthly-ductus-dynamodb/ductus/datasets.yaml -c auth=apiKey
# In the directory of this repository
cd ../grafana-daily-monthly-ductus-dynamodb
pnpm cdk-destroy
```

## Cost

DynamoDB (on-demand) writes (about 40,000 items for three months), request charges of API Gateway, Lambda and DynamoDB, and CloudWatch Logs. For a few hours of verification, it is expected to be less than $0.1 in ap-northeast-1.

## License

MIT
