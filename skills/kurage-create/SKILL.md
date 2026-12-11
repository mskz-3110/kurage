---
name: kurage-create
description: Kurage用の簡潔で正確、かつ実行可能なJavaScriptスクリプトを生成し、実行・検証・修正する。Kurage用スクリプトの作成や変更時に使用する。
---

# Kurage Create

## 目的

Kurage用スクリプトを簡潔かつ正確に生成し、実行・検証・修正を通じて完成させる。

## 生成前に確認すること

### Kurage API の確認

- ファイル、パス、色、プロセスなどの機能を使う前に、Kurage が提供する API を確認して優先する。例えばファイル操作は `kurage.spellbook` の `read`、`write`、`exists`、`stat`、`copy`、`rename`、`remove`、パス操作は `absolute`、`relative`、`dirname`、`basename` や `kurage.path`、色付けは `kurage.color.paint`、`kurage.color.get` を確認する。
- Kurage の公開 API を調べるには、`kurage eval "kurage.logger.out(kurage.spellbook.inspect(kurage));"` を使う。必要なら `kurage.spellbook.inspect(kurage.<対象>)` のように対象を絞って確認する。
- 外部コマンドを実行して失敗時に終了する場合は `kurage.$(args, options)` を使う。
- エラーメッセージを出力して終了する場合は、`kurage.logger.err(...)` と空メッセージの `kurage.process.abort('', code)` に分けず、`kurage.process.abort(message, code)` にまとめる。
- データを子プロセスの標準入力へ渡す場合はReadable Streamを `stdio[0]` に指定する。CommandがそのStreamを子プロセスのstdinへpipeする。

```js
await kurage.$(['command', ...args], {
  stdio: [$.readStream(path), 'inherit', 'inherit'],
});
```

- `$.readStream(path)` はファイルを逐次読み込み、大きな入力も全体をメモリに載せずに渡せる。必要なKurage APIを先に確認し、相当機能がない箇所だけ標準APIで補う。
- API の有無や使い方が不明な場合は、Node.js 標準 API を推測で選ばず、Kurage の実装・型・既存利用例を検索してから判断する。
- Kurage に相当機能がない場合や、権限・一時領域など OS 固有の機能が必要な場合は、理由に合う Node.js 標準 API を使ってよい。
- HTTP リクエストにタイムアウトが必要な場合は、`timeout` を含む `FetchOptions` を `kurage.spellbook.fetchAsync(url, options)` に渡す。`options.signal` が指定されていればタイムアウト信号と併用される。
- Kurage スクリプトで現在時刻を使う場合は、Kurage の時刻補正を反映する `kurage.time.new().date` を優先する。OS の実時刻が必要な場合に限り、標準の `Date` API を使う。
- 経過時間を計測する場合は `kurage.stopwatch.new()` を使い、`start()`、`stop()`、`duration` で計測する。`start()` と `stop()` はインスタンスを返すため、`kurage.stopwatch.new().start()` のようにチェーンできる。
- 更新ログに時刻を記録する場合は `timestamp: { start, end, duration }` の形式にし、開始・終了時刻はISO文字列、`duration` はミリ秒にする。バージョン更新の記録には、更新・ダウングレードのどちらにも使える `versions: { from, to }` を含める。

### CLI引数を使うスクリプト

`spellbook` API を使う場合は、import 群の後に空行を1行置いて `$` を宣言し、その直後にも空行を1行置く。次の形式にする。

```js
import { kurage } from 'kurage';

const $ = kurage.spellbook;

// 次の宣言・処理
```

CLI引数を使う場合は、次の形を必ず使う。引数パーサーの名前を固定文字列にせず、実行中スクリプトのファイル名（拡張子込み）から取得する。

```js
const argument = kurage.argument
  .new($.selfBasename(import.meta.url))
  .option('--example <VALUE>', 'Example option')
  .parse(kurage.process.args);
```

作成・修正後は、`kurage.argument.new(...)` にハードコードしたファイル名を渡していないことを確認する。

## 最終確認

スクリプトの作成・修正後、完了を報告する前に、このスキルのルールを最初から照合し、生成物がすべての該当ルールに従っていることを確認する。コード例がある場合は、要点を文章で済ませず、生成物とコード例を行単位で比較する。特に `spellbook` の import・`$` 宣言の前後の空行と、CLI引数の必須パターンを確認する。違反があれば修正し、もう一度照合する。

## ルール

- 要求を満たすために必要最小限のコードを生成する。
- Kurageの機能を適切に使用する。
- リポジトリ内のスクリプトでは、配置場所と実行方法に合った import 元を使う。通常のスクリプトでは静的 import の `import { kurage } from 'kurage';` を使い、`await import('kurage')` による動的 import は必要な理由がある場合に限る。
- `spellbook` API を使う場合は、上記の例の空行配置に従う。動的 import などで `kurage` の読み込みを変数宣言する場合も同じ配置にする。`spellbook` API を使わない場合は、`$` を宣言しない。

- 引数定義・`.parse(...)`・定数など、メイン処理の実行に先立って確定できる準備はIIFE外に置く。
- 同じ外部コマンドを複数回実行している場合は、出力を利用するかどうかにかかわらず、実行回数を減らせるよう呼び出しをまとめる。実行順序や副作用が変わらないことを確認し、繰り返し自体が必要な場合はまとめない。
- 複数行のテキストを連続して出力する場合は、可能なら文字列を組み立てて `kurage.logger.out(...)` を一度だけ呼び出す。
- 改行コードが必要な文字列では、環境に合った改行を得るため `kurage.line.eol` を使う。
- スクリプトのメイン処理は `await (async () => { ... })();` にまとめる。
- 不必要な抽象化、コメント、回避策を避ける。
- 独立して理解・検証できる処理は小さな関数に分ける。単純な処理や一度しか使わない短い処理は、分割で読みやすくならない場合はそのままにする。
- 関数宣言の間には空行を1行置く。
- `try-catch` を入れ子にしない。後処理やログ記録も行う場合は処理を順に分け、最初のエラーを変数に保存して、後処理のエラーで上書きせず最後に最初のエラーを投げる。
- 変数を作る前に、参照回数と、その名前が処理の意味を明確にするかを確認する。値が一度だけ使われ、式を直接書いても読みやすさが下がらない場合はインライン化する。式が複雑で、意味のある名前を付けることで読みやすくなる場合や、値を再利用する場合は変数に保持する。関数へ一度だけ渡す値も、引数に直接書けるなら中間変数を省略する。
- 同じ値や式を複数回使う場合は、可能なら一度だけ計算・取得して変数に保持し、再利用する。
- 数値の `major.minor.patch` バージョンを解析するときは、`kurage.spellbook.parseSemver(version)` を使う。結果は `{ major, minor, patch }` または `undefined`。比較には `kurage.spellbook.compareSemver(left, right)` を使い、結果が `undefined` なら形式が不正か、安全な整数の範囲外として扱う。バージョン文字列全体を辞書順で比較しない。
- API のベース URL、作業ディレクトリ、ログパスなど、複数箇所や生成コード内で使う設定値は定数にまとめる。eval コードやシェルコマンドを文字列生成するときも元の定数を補間し、値を重複して埋め込まない。
- `kurage eval` は短いコード片の実行に使う。複数段階の処理はJavaScriptコードをシェル引数へ埋め込まず、専用のスクリプトファイルを用意し、必要な値をオプションで渡して `kurage run` から実行する。
- 複数スクリプトへ共通の設定値を渡す場合は、個別のCLIオプションを並べず、JSON設定ファイルを `-c, --config` で渡す。
- `kurage eval` 内ではグローバルの `kurage` と `$` を使う。`$` は `kurage.spellbook` のグローバル別名なので、`kurage.spellbook` を直接書いたり、`const $ = kurage.spellbook;` を追加したりしない。
- ローカルの定数や変数名は、特別な規約がない限り `camelCase` を使う。`UPPER_SNAKE_CASE` はプロジェクトで明示的に採用している場合に限る。
- `catch` 節の例外変数名には `e` を使う。
- 処理結果をログに記録する場合は `result` フィールドを使う。結果の記録が不要なら追加せず、既存の状態から値を決められる場合は同じ状態を表す変数を重複して持たない。
- 生成する JavaScript に値を埋め込む場合は `JSON.stringify` で文字列リテラル化し、シェル引数はシェル用の引用処理を行う。JavaScript の引用とシェルの引用を混同しない。
- メソッドを一度呼ぶためだけの中間オブジェクト変数を作らず、既存の値から直接チェーンする。たとえば `const command = kurage.command.new(args); await command.execAsync(options);` ではなく `await kurage.command.new(args).execAsync(options);` とする。複数回参照する場合や、名前を付けることで処理の意味が明確になる場合は変数を使う。
- 実際のKurageの構文と動作に従う。
- サポートされていない機能や構文を推測して使用しない。
- OSやロケールなど実行環境で異なる引数・出力形式は、実行環境を判別して適切に分岐する。

## エディタ設定

- インデントは `.editorconfig` の設定に従う。設定がない場合は2スペースにする。

## 検証

- 生成したスクリプトを実行して検証する。
- 外部コマンドの実際の動作や出力を調べる場合は、`kurage exec-json <command> [args...]` を使い、JSON の `exitCode`、`exception`、`stdio.stdout`、`stdio.stderr` を確認する。通常の実行で出力が見えない場合も、`exec-json` で標準出力と標準エラーを確認する。
- 実行環境の制限などで正常系を実測できない場合は、その制約を `exec-json` の結果で確認する。取得済みの実出力、または仕様に基づく代表的な入力を使って正常系の解析・変換処理を個別に実行し、期待値との一致を自動判定する。失敗系についても、エラー出力と終了コードが期待どおりか確認する。
- 隔離環境の権限やネットワーク制限で必要な実行確認ができない場合は、可能なら承認付きの隔離外実行で同じ確認を行う。隔離外実行が利用できない、または承認されない場合は、制限の内容と未検証の項目を明示し、実測したかのように報告しない。
- エラーが発生した場合は原因を特定し修正する。
- 修正後は再実行して確認する。
- 修正後は「エディタ設定」に沿ったインデントになっていることを確認する。
- 修正後の実行結果を要求や想定結果と照合し、出力・終了コード・副作用が想定どおりか確認する。想定と異なる場合は原因を特定して再修正し、同じ確認を繰り返す。
- 正常に実行できることを確認するまで必要に応じて繰り返す。
- 実行できない場合は、未検証であることを明示する。
