# AWS の図の決まり

AWS の公式のアイコンの資料（2026-07-31 版、<https://aws.amazon.com/architecture/icons/>）から、図に要るところだけを書いた。★ はスクリプトが守る。

- ★ アイコンは、決まった大きさと色のまま使う。切り抜き・回転・変形をしない
- ★ 枠の中に枠を置くときは、四方に余白を取る
- 名前は正式名で書く。「Amazon S3」「AWS Lambda」のように、頭の Amazon と AWS も書く
- アイコンの素材集を配らない。draw.io に入っているものを名前で呼ぶ

## 枠

| `kind`              | 何の境目か                             | `label` を書かないときの名前     |
| ------------------- | -------------------------------------- | -------------------------------- |
| `aws-cloud`         | AWS の中と外                           | AWS Cloud                        |
| `account`           | アカウント                             | AWS アカウント                   |
| `region`            | リージョン                             | 東京リージョン（ap-northeast-1） |
| `vpc`               | VPC                                    | VPC                              |
| `availability-zone` | アベイラビリティーゾーン               | アベイラビリティーゾーン         |
| `public-subnet`     | インターネットに出入りできるサブネット | パブリックサブネット             |
| `private-subnet`    | 外から直接入れないサブネット           | プライベートサブネット           |

- 東京でないリージョンは、`label` に名前を書く
- VPC の外にあるもの（CloudFront・S3・DynamoDB・Cognito・SQS など）を、VPC の枠に入れない
- CloudFront・Route 53・WAF（CloudFront に付けるもの）は、リージョンの枠に入れない
- WAF は、図の問いで置き方を選ぶ。ふつうは、守る相手の真上か真下に置いて `sub` でつなぐ。届く前に止めることを見せたい図では、利用者と守る相手の間に置いて `main` でつなぐ

## 名前の付き方が分かりにくいアイコン

| 描きたいもの                             | `icon`                            |
| ---------------------------------------- | --------------------------------- |
| 利用者・開発者                           | `users`・`user`                   |
| ブラウザやパソコン・スマートフォン       | `client`・`mobile_client`         |
| ALB                                      | `application_load_balancer`       |
| ECS（Fargate で動かす）                  | `fargate`                         |
| AWS Certificate Manager                  | `certificate_manager_3`           |
| Amazon CloudWatch                        | `cloudwatch_2`                    |
| Amazon SES                               | `simple_email_service`            |
| AWS Systems Manager Session Manager      | `systems_manager_session_manager` |
| GitHub Actions（AWS の外）               | `github`                          |
| 外のサイト・チャット・メール（AWS の外） | `globe`・`chat`・`email`          |

一覧は `<スキル>/data/aws-icons.json` の `services` と `resources`。`shapes` は検査用で、`icon` に使えない名前も入っている。`github` だけは一覧に無く、`<スキル>/scripts/providers/aws.ts` で足している。

## アイコンの一覧を作り直す

draw.io の版を上げて新しいアイコンが増えたら、`<スキル>/scripts/updateIcons.ts` で作り直す。

- 使えるのは、31.4.2 までの draw.io。31.4.5 からは、アプリの中に元のファイルが入っていない（31.4.3 と 31.4.4 は確かめていない）
- 引数が無ければ、macOS の draw.io を読む。ほかの OS では、`app.asar` のあるフォルダを引数で渡す
- 作り直したら、リポジトリのルートの `NOTICE` にある draw.io の版と日付も直す
