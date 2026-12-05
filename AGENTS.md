## 変更後の確認

- ソースファイルを更新したら、ビルドとテストのため `pnpm run ci` を実行する。

## AI エージェント環境での CI 実行

- `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK` と `Read-only file system` が出た場合は、コマンドの権限確認を許可してサンドボックス外で `pnpm run ci` を実行する。この方法でビルドとテストが成功することを確認済み。
- コマンドが見つからない場合は、AI エージェントの非対話シェルが通常の対話シェルと異なる `PATH` で起動している可能性がある。利用するシェルに対応する rc ファイル（bash は `~/.bashrc`、zsh は `~/.zshrc`）を読み込んでからコマンドを実行する。例: bash では `source "$HOME/.bashrc"`、zsh では `source "$HOME/.zshrc"`。シェルを特定できない場合は、その環境の起動設定に記載された PATH を実行環境へ引き継ぐ。
