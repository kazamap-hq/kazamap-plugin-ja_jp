# 書体を追加する

> 対象：kazamap のイメージに入っていない書体（中国語や韓国語の字形など）で地図の文字を出したい管理者と、閉域網で kazamap を動かす人。
> 本体（英語）の手引き `docs/guide/fonts.md` の日本語訳。**節の番号は英語版と揃える。**

---

## 1. kazamap の書体の仕組み

地図の文字は、pbf の形の書体のファイル（MapLibre と画像タイルが読むグリフ）で描きます。見る人のパソコンに入っている書体は使わないので、どこで見ても同じ見た目になります。

- **組み込みの書体**：kazamap のイメージを作るときに入れたもの（Noto Sans と、ビルドに入れた地域パックの書体。日本なら Noto Sans CJK JP）
- **追加した書体**：イメージを作り直さずに、管理者が後から追加したもの。`font_store` の volume に置き、組み込みのものより先に配ります

漢字は中国語・日本語・韓国語で Unicode の符号が同じですが、字形は地域で違います。たとえば中国本土の字形で出すには、そのための書体（Noto Sans CJK SC など）を追加します。

## 2. 書体を追加する

**システム設定** → **国・地域と地図** → **書体** → **zip を渡して追加** で zip を渡すか（手引き「システム設定」§8.5）、セットアップの画面の「ほかの書体を追加しますか？」で選びます。追加した書体はレイヤのラベルで選べます。

追加と削除は管理者だけができます（API キーでは使えません）。API は `POST /api/system/fonts`（本文が zip。`Content-Type: application/zip`。`?label=` で表示名）と `DELETE /api/system/fonts/<id>` です。

## 3. zip の形

```
Noto Sans CJK SC Regular/0-255.pbf
Noto Sans CJK SC Regular/256-511.pbf
...
Noto Sans CJK SC Bold/0-255.pbf
...
LICENSE.txt
kazamap-font.json        （任意）
```

- **書体（fontstack）ごとのディレクトリ**：書体の名前のディレクトリに、範囲ごとの pbf（`<数字>-<数字>.pbf`）を入れます。`0-255.pbf` は必須です。名前に使えるのは英数字・空白・`-`・`_` です
- **ライセンスの全文**：`LICENSE.txt`・`LICENSE`・`OFL.txt` など。根か書体のディレクトリの中に置きます
- **ほかのファイルは入れない**：ほかのファイル（HTML・スクリプト・深い階層・`..` を含むパス）が 1 つでもあると、zip ごと受け付けません。macOS が追加するファイル（`__MACOSX`・`.DS_Store`）は無視します
- **上限**：zip は 512 MB まで、書体は 16 まで、書体ごとに pbf は 256 個・合計 128 MB まで、pbf 1 つは 4 MB まで
- **重ねない**：イメージの中かほかの追加した書体と同じ名前の書体は受け付けません。先に古いものを消してください

### 3.1 kazamap-font.json

任意です。無ければ、id は `custom_` と zip の SHA-256 の先頭 8 桁、表示名は先頭の書体の名前、並びは名前に `Regular` を含むものが先頭になります。

```json
{
  "id": "noto_sans_cjk_sc",
  "label": { "en_US": "Noto Sans CJK SC (Simplified Chinese)", "ja_JP": "Noto Sans CJK SC（簡体字）" },
  "fonts": ["Noto Sans CJK SC Regular", "Noto Sans CJK SC Bold"],
  "license": "OFL-1.1",
  "version": "Sans2.004"
}
```

- `id`：英小文字・数字・`_`（64 文字まで）
- `label`：文字列か、ロケール → 名前
- `fonts`：追加する書体と並び（先頭が既定）。zip にあっても書かなかった書体は追加しません
- `license`・`version`：一覧に出すだけです

### 3.2 zip を作る

公開リポジトリ `kazamap-hq/kazamap-fonts` に、OTF・TTF の書体を `build_pbf_glyphs` でこの形の zip にするスクリプト（`pack.sh`）とレシピがあります。同じレシピからは同じバイトの zip ができます。zip を配る前に書体のライセンスを確認してください。Noto の書体は SIL Open Font License です。

## 4. 手で置く

閉域網や、volume を直接扱うときは、渡さずに手で置けます。kazamap が書く volume と同じ並びにします。

```
<font_store>/
  Noto Sans CJK SC Regular/0-255.pbf ...
  Noto Sans CJK SC Bold/0-255.pbf ...
  .installed/noto_sans_cjk_sc.json
```

目録 `.installed/<id>.json` で、どの書体（fontstack）がその書体に属するかを伝えます。`id`（ファイル名と同じ）・`label`・`fonts` は必須で、ほかは任意です。

```json
{
  "id": "noto_sans_cjk_sc",
  "label": { "en_US": "Noto Sans CJK SC" },
  "fonts": ["Noto Sans CJK SC Regular", "Noto Sans CJK SC Bold"],
  "license": "OFL-1.1",
  "version": "Sans2.004"
}
```

kazamap は `.installed` のディレクトリが変わると目録を読み直します。形の違う目録・`0-255.pbf` が無い書体・組み込みの書体と重なるものは使いません（api のログに警告を 1 回出します）。ファイルは webui のコンテナから読めるようにしてください（nginx がそのまま配ります）。

## 5. 文字が出ないとき

- **一覧に書体が出ない**：api のログの `[FONTS]` の警告を見てください（§4）
- **「追加できません」と出る**：`font_store` の volume が api に付いていないか、書けません。compose では api（読み書き）と webui（読むだけ）に付けています
- **一部の文字だけ出ない**：zip にその範囲の pbf がありません。MapLibre は無い範囲の文字を出しません
