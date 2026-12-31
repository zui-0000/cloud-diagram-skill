# cloud-diagram-skill

AWS の構成を言葉で伝えると、日本語の設計図を描く Claude Code のスキル。

![ECS の Web アプリの設計図。利用者の操作が WAF とロードバランサーを通って ECS に届き、データベースに保存されるまでを、番号付きの線で示している](examples/ecs-request.png)

- draw.io で開いて編集できる SVG と、PNG ができる
- アイコンの下に役割、図の横に流れの説明が付くので、AWS に詳しくない人にも伝わりやすい
- 線や文字の重なりと、枠からのはみ出しを調べ、1 つも無いときだけ書き出す

## 要るもの

- [Claude Code](https://code.claude.com/docs)
- Node.js 24 以上
- [draw.io のデスクトップ版](https://github.com/jgraph/drawio-desktop/releases)（snap 版では動かない）

macOS か Linux で使う。

## 入れ方

Claude Code で、次の 2 つを順に打つ。

```text
/plugin marketplace add zui-0000/cloud-diagram-skill
/plugin install cloud-diagram@cloud-diagram-skill
```

## 使い方

描きたい構成と、図で伝えたいことを頼む。

> ECS の Web アプリの構成図を描いて。画面は CloudFront と S3 で配る。API は WAF と ALB を通して、プライベートサブネットの Fargate で動かす。DB は Aurora、セッションは Valkey。利用者のリクエストの流れが分かるようにして。

次の 3 つのファイルができる。

| ファイル | 使い道 |
| --- | --- |
| `<図の名前>.drawio.svg` | draw.io で開いて編集する |
| `<図の名前>.png` | 文書やスライドに貼る |
| `<図の名前>.json` | 図の元。直して描き直すときに使う |

今ある draw.io の図を渡して「線や文字の重なりを調べて」と頼むこともできる。

## 見本

| 図 | 頼み方の例 |
| --- | --- |
| [ECS：リクエストの流れ](examples/ecs-request.png) | 上の「使い方」の文 |
| [ECS：運用の流れ](examples/ecs-operation.png) | 「同じアプリの、デプロイと、動きを調べるときの流れを別の図にして」 |
| [サーバーレス](examples/serverless.png) | 「API Gateway と Lambda のアプリの構成図を描いて。時間のかかる処理は SQS にためて、別の Lambda でこなす」 |

編集できる SVG と、元の JSON も [examples](examples) にある。

## 開発

[Vite+](https://viteplus.dev/) を使う。スキルの本体は [skills/cloud-diagram](skills/cloud-diagram) にある。

```bash
vp install     # 依存と、git のフックを入れる
vp run check   # フォーマット・lint・型・テスト
```

## ライセンス

[Apache License 2.0](LICENSE)。元にしたものの出どころは [NOTICE](NOTICE) にある。

AWS と draw.io の公式のものではない。AWS のアイコンの素材は入れておらず、draw.io に入っているものを使って描く。
