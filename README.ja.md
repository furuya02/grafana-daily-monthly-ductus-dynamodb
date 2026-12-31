# grafana-daily-monthly-ductus-dynamodb

[English](README.md) | 日本語

DynamoDB に 10 分ごとに記録した電力量（kWh）を、日本時間の日付で日別・月別に合計し、Grafana の棒グラフで表示するサンプルです。データの読み出しには OSS の [Ductus（dynamodb-timeseries-api）](https://github.com/furuya02/dynamodb-timeseries-api) を使います。Ductus のコードは変えず、設定ファイル（ductus/datasets.yaml）とダッシュボードだけを用意しています。

| パネル | クエリ | 内容 |
|---|---|---|
| 日別の電力量（tz=Asia/Tokyo） | interval=1d・agg=sum・tz=Asia/Tokyo | 日本時間の 0 時で区切った日別の合計 |
| 日別の電力量（tz なし） | interval=1d・agg=sum | tz を省略した場合。UTC の 0 時（日本時間の 9 時）で区切られる |
| 表示期間の合計 | 上と同じ | 日別の値を Grafana で合計（Stat） |
| 月別の電力量 | 上と同じ | 日別の値を Transformations（Format time → Group by）で月ごとに合計（Bar chart）。Format time の Set timezone は Asia/Tokyo（空のままだと、ブラウザのタイムゾーンで月が決まる） |

電力量計（キー）は line-a（プレスライン）、line-b（成形ライン）、utility（コンプレッサ・空調）の 3 台です。

## 構成

```
.
├── cdk/                          電力量テーブルを作る CDK
├── scripts/
│   ├── model.ts                  ダミーデータの式（JST の曜日と時刻で決まる）
│   ├── seed.ts                   ダミーデータ（10 分ごと、2 か月前の 1 日から現在まで）の投入
│   └── expected.ts               同じ式から日別・月別の合計を計算（AWS は使わない）
├── ductus/datasets.yaml          Ductus の設定
└── grafana/
    ├── dashboards/               ダッシュボード
    ├── alerting/                 空（Ductus のサンプルのアラートを読み込まないため）
    └── docker-compose.override.yml Ductus の docker-compose.yml に重ねる設定
```

## 必要なもの

- Node.js 22 以上、pnpm 10 以上
- Docker（ローカルの Grafana）
- AWS CLI v2、CDK の bootstrap が済んだ AWS アカウント

## 構築手順

2 つのリポジトリを、同じディレクトリに並べて置きます（docker-compose.override.yml の相対パスがこの配置を前提にしています）。

### 1. テーブルの作成とデータの投入

```bash
git clone https://github.com/furuya02/grafana-daily-monthly-ductus-dynamodb.git
cd grafana-daily-monthly-ductus-dynamodb
pnpm install
export AWS_REGION=ap-northeast-1
pnpm cdk-deploy
pnpm seed
```

### 2. Ductus のデプロイ

Ductus を取得し、このリポジトリの ductus/datasets.yaml を指定してデプロイします。

```bash
cd ..
git clone --branch v0.1.0 https://github.com/furuya02/dynamodb-timeseries-api.git
cd dynamodb-timeseries-api
pnpm install
pnpm cdk-deploy -c config=$(pwd)/../grafana-daily-monthly-ductus-dynamodb/ductus/datasets.yaml -c auth=apiKey
```

Ductus のスタック名は DynamodbTimeseriesApiStack です。同じアカウント・リージョンに、ほかの用途の Ductus がデプロイされていないことを確かめてから実行してください（上書きになります）。

### 3. Grafana の起動

デプロイの出力に表示される GetApiKeyCommand で API キーを取得し、このリポジトリの docker-compose.override.yml を重ねて起動します。

```bash
export TSAPI_API_KEY=$(aws apigateway get-api-key --api-key <API キー ID> --include-value --query value --output text)
pnpm grafana-config
docker compose -f grafana/docker-compose.yml -f ../grafana-daily-monthly-ductus-dynamodb/grafana/docker-compose.override.yml up -d
```

デプロイの直後は、API キーが 403 Forbidden になることがあります。1〜2 分待ってから開いてください。

## 動作確認

1. http://localhost:3000/ を開き、「Dashboards」→「dynamodb-timeseries-api」→「Energy daily / monthly (Ductus)」を選びます。表示期間は先月（Previous month）です
2. 「日別の電力量（tz=Asia/Tokyo）」に、先月の日数と同じ本数の棒が表示されることを確かめます
3. このリポジトリのディレクトリで `pnpm expected` を実行し、先月の合計（--- monthly の行）が「表示期間の合計（tz=Asia/Tokyo）」と一致することを確かめます
4. 「日別の電力量（tz なし）」の棒が 9 時間分だけ右にずれ、合計が変わることを確かめます（`pnpm expected --tz 0` の日別の値と一致します）
5. 「月別の電力量（tz=Asia/Tokyo）」に 3 か月分の棒が表示され、「月別の電力量（tz なし）」には 3 か月前の月の棒が現れることを確かめます

## 片付け

```bash
# Ductus のディレクトリで（TSAPI_API_KEY が未設定だと docker compose がエラーになるため、ダミーの値を渡す）
TSAPI_API_KEY=x docker compose -f grafana/docker-compose.yml -f ../grafana-daily-monthly-ductus-dynamodb/grafana/docker-compose.override.yml down
pnpm cdk-destroy -c config=$(pwd)/../grafana-daily-monthly-ductus-dynamodb/ductus/datasets.yaml -c auth=apiKey
# このリポジトリのディレクトリで
cd ../grafana-daily-monthly-ductus-dynamodb
pnpm cdk-destroy
```

## 費用

DynamoDB（オンデマンド）の書き込み（3 か月分で約 4 万件）と、API Gateway・Lambda・DynamoDB のリクエスト課金、CloudWatch Logs です。数時間の確認であれば、ap-northeast-1 で $0.1 未満の見込みです。

## ライセンス

MIT
