# cloud-diagram-skill

AWS の構成を言葉で伝えると、日本語の設計図を描く Claude Code のスキル。できた図は draw.io で編集できる。

## こんな図ができる

どれも、スキルが書き出したままの図。番号を順にたどると、何がどの順に起きるかが分かる。画像を押すと、大きく見られる。

### AWS: ECS で動かす Web アプリ

利用者が画面を開いてから、データを読み書きして結果が返るまでの流れ。

![ECS の Web アプリの設計図。利用者の操作が WAF とロードバランサーを通って ECS に届き、データベースに保存されるまでを、番号付きの線で示している](examples/ecs-request.png)

ほかの見本: [ECS のデプロイと運用](examples/ecs-operation.png)・[サーバーレスの Web アプリ](examples/serverless.png)

## 動作環境

| 要るもの | 条件 |
| --- | --- |
| OS | macOS。Linux は動くように作ってあるが、試していない。Windows では動かない |
| [draw.io のデスクトップ版](https://github.com/jgraph/drawio-desktop/releases) | 33.0.9（2026-12-31 時点の最新版）で確かめた。古い版では、新しいアイコンが出ないことがある。Linux の snap 版では動かない |
| Node.js | 24 以上（24 と 26 で確かめた） |

## 入れ方

draw.io のデスクトップ版を、[Homebrew](https://brew.sh/ja/) で入れる。

```bash
brew install --cask drawio
```

もう入っていて古いときは、`brew upgrade --cask drawio` で新しくする。

次に、Claude Code で 2 つを順に打つ。

```text
/plugin marketplace add zui-0000/cloud-diagram-skill
/plugin install cloud-diagram@cloud-diagram-skill
```

## 使い方

描きたい構成と、図で伝えたいことを頼む。

> ECS の Web アプリの構成図を描いて。画面は CloudFront と S3 で配る。API は WAF と ALB を通して、Fargate で動かす。DB は Aurora。利用者のリクエストの流れが分かるようにして。

構成に分からないところがあれば、描く前に質問される。

作業中のフォルダか、頼んだ場所に、次の 3 つができる。

- `<図の名前>.drawio.svg`: draw.io で開いて編集する
- `<図の名前>.png`: 文書やスライドに貼る
- `<図の名前>.json`: 図の元。描き直すときに使う

できた図は「WAF を足して」のように頼んで直せる。draw.io でも編集できるが、そのあと頼んで描き直すと、手で直した分は消える。

今ある draw.io の図を渡して「重なりを調べて」と頼むこともできる。

## 開発

[Vite+](https://viteplus.dev/) と、[package.json](package.json) に書いた版の Node.js を使う。

```bash
vp install     # 依存と、git のフックを入れる
vp run check   # フォーマット・lint・型・テスト
```

## ライセンス

[Apache License 2.0](LICENSE)。元にしたものの出どころは [NOTICE](NOTICE) にある。AWS と draw.io の公式のものではない。
