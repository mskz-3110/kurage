## 変更後の確認

- ソースファイルを更新したら、ビルドとテストのため `pnpm run ci` を実行する。

## AI エージェント環境での CI 実行

- `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK` と `Read-only file system` が出た場合は、コマンドの権限確認を許可してサンドボックス外で `pnpm run ci` を実行する。この方法でビルドとテストが成功することを確認済み。
