## Kurage スクリプト

- Kurage 用スクリプトを作成・変更するときは、`skills/kurage-create/SKILL.md` を読み、その指示に従う。特に Kurage API の確認、スクリプトの実行検証、完了前のルール照合を行う。

## 変更後の確認

- `src/` 以下のファイルを更新したら、ビルドとテストのため `pnpm run ci` を実行する。`src/` 以外のファイルだけを変更した場合は実行不要。

## Git コミット

- コミットは、ユーザーが「コミットして」など作成を明確に指示した場合に限って行う。「コミットしたい」「一旦コミット」などの意向表明だけでは作成しない。必要な変更を整えたうえで、明示的な指示を待つ。

## AI エージェント環境での CI 実行

- `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK` と `Read-only file system` が出た場合は、コマンドの権限確認を許可してサンドボックス外で `pnpm run ci` を実行する。この方法でビルドとテストが成功することを確認済み。
- `pnpm: command not found` など pnpm が見つからない場合は、通常の非対話シェルで rc ファイルを `source` するだけでは `PATH` が設定されないことがある。対話型 bash を起動して `pnpm run ci` を実行する（例: `bash -ic 'pnpm run ci'`）。
- 対話型 bash で `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK` と `Read-only file system` が出た場合は、コマンドの権限確認を許可してサンドボックス外で同じコマンド（例: `bash -ic 'pnpm run ci'`）を実行する。
