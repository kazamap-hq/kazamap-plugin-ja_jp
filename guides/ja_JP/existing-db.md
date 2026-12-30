# 既存の PostgreSQL（RDS など）に kazamap を入れる

> 対象：セットアップ画面で「既存の DB に接続」を選ぶ人（DB の管理者）。同梱の DB で始めるなら、このページは要らない。
> 英語版はコアの [`docs/guide/existing-db.md`](../../../../../docs/guide/existing-db.md)。セットアップ画面からも開ける（画面の言語が日本語ならこちら）。**節の番号は英語版と揃えること**（画面のリンクが「§3.2」のように番号で飛ぶ。`webui/src/guides/`）。

---

## 1. 考え方（なぜこうなっているか）

kazamap は**あなたの DB に間借りする**アプリです。次の 4 つを守るように作ってあります。

1. **あなたのテーブル・スキーマに手を入れない**：トリガを貼らない・既存のスキーマの所有者を変えない・`REVOKE` しない。kazamap が作るのは、自分専用のスキーマとロールだけ
2. **強いユーザはセットアップのときだけ使う**：「DB 管理ユーザ」（RDS のマスターユーザなど）はセットアップの間だけ使い、**保存しない**。普段は権限の小さい「アプリ用ユーザ」で動く
3. **kazamap の持ち物は、ログインできない専用のロールに持たせる**：テーブルの所有者を DB 管理ユーザにすると、アプリ用ユーザが書けない・`_live`（マテリアライズドビュー）を作り直せない（`REFRESH` は所有者にしかできず、`GRANT` で渡せない）。そこで所有者を NOLOGIN のロール（`system_role`）にし、アプリ用ユーザをそのメンバにする
4. **守りの境界は「アプリ用ユーザの権限」だけ**：SQL を書ける機能があるので、kazamap の中の権限設定ではなく、**アプリ用ユーザに何を GRANT したか**が、そのまま kazamap で触れる範囲になる

### できあがる形

```
 [管理ユーザ] postgres（RDS のマスター）……セットアップのときだけ使う。保存しない
     │ セットアップで作る
     ▼
 [持ち主のロール] kazamap_a1b2c3（NOLOGIN）── 持ち主 ──▶ スキーマ kazamap_a1b2c3（api のテーブル）
 [持ち主のロール] kazamap_a1b2c3_tile（NOLOGIN）── 持ち主 ──▶ スキーマ kazamap_tile（tile-server のテーブル）
                                                 └ 持ち主 ──▶ スキーマ kazamap_tile_cache（地図のキャッシュの表）
     ▲ メンバ（持ち主と同じことができる）
     │
 [普段のユーザ] kazamap_app（LOGIN）……あなたが先に作るか、セットアップが作る。kazamap は普段これでつなぐ
     │ あなたが GRANT した範囲だけ
     ▼
 あなたのデータ（public や data スキーマのテーブル）
```

- `kazamap_a1b2c3` の 6 桁は、セットアップ画面が自動で決める（ほかの kazamap と重ならないように）
- tile-server のスキーマは既定で `kazamap_tile`（固定の名前）。同じデータベースに 2 つ目の kazamap を入れると、tile-server のスキーマは共有になる（§6）
- 地図のキャッシュの表は専用のスキーマ `kazamap_tile_cache`（tile-server のスキーマ＋`_cache`）に置く。セットアップとバージョンアップが作る

---

## 2. あなたがやること（チェックリスト）

セットアップの**前に**：

- [ ] **DB 管理ユーザを決める**（§3.1）。RDS ならマスターユーザでよい
- [ ] **アプリ用ユーザを決める**（§3.2）。DB 管理ユーザに `CREATEROLE` があれば、無いユーザはセットアップが作る（LOGIN だけ）。無ければ先に作る。パスワードは英数字だけにする（画面の「自動で作る」を使ってよい。その値で作る）
- [ ] **PostGIS が使えるか確認する**（§3.1。入っていなければ DB 管理ユーザが入れられること）
- [ ] **アプリ用ユーザに、見せたいデータだけを GRANT する**（§3.3）
- [ ] **PostgreSQL 14 以前なら、public の CREATE を閉じる**（§3.4）
- [ ] RDS なら SSL を ON にする（画面がホスト名を見て既定で ON にする）

セットアップの**後に**：

- [ ] 画面の完了画面に出る自動で作った値（パスワードなど）を控える。**閉じると二度と見られない**
- [ ] kazamap のバージョンを上げたら、管理者が DB 管理ユーザで api と tile-server のバージョンを上げる（§5.1。起動時には上がらない）

やってはいけないこと：

- アプリ用ユーザを superuser・`rds_superuser` にする（SQL を書ける人が DB の全権を持つ）
- DB 管理ユーザをアプリ用ユーザにもする（画面が止める）
- 所有者のロール（`kazamap_xxxxxx`）をほかの用途に使う・ログインできるようにする・人に GRANT する（kazamap のテーブルを消せる権限を渡すのと同じ）
- kazamap のスキーマに手でテーブルを作る・所有者を変える
- 別の kazamap と同じスキーマ名を選ぶ（相乗りになる。意図してやるなら自分の責任で）

---

## 3. サンプル SQL

以下の名前は例です。`gis` はデータベース名、`kazamap_app` はアプリ用ユーザ。**psql などで DB 管理ユーザでつないで実行する**。

### 3.1 DB 管理ユーザ（セットアップのときだけ使う）

DB 管理ユーザに要るもの：

| 要るもの | 何に使う | RDS のマスターユーザ |
|---|---|---|
| `CREATEROLE` | 所有者のロールを作り、アプリ用ユーザをメンバにする | ある |
| データベースの `CREATE` | kazamap のスキーマを作る | ある |
| PostGIS を入れる権限（superuser か `rds_superuser`） | 入っていなければ入れる。**入っていれば要らない** | ある |

**パターン A（簡単）**：RDS のマスターユーザをそのまま DB 管理ユーザにする。kazamap は保存しないので、セットアップの後に残るものは無い。

**パターン B（マスターを渡したくない）**：セットアップ専用のユーザを作り、拡張は先にマスターで入れておく。

```sql
-- マスターユーザで流す
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE ROLE kazamap_setup LOGIN CREATEROLE PASSWORD 'ここに長いパスワード';
GRANT CREATE ON DATABASE gis TO kazamap_setup;

-- セットアップが終わったらログインできなくしておく（バージョンを上げるときにまた使うので、消さずに眠らせる。§5.1）
-- ALTER ROLE kazamap_setup NOLOGIN;
-- 使うときは ALTER ROLE kazamap_setup LOGIN;
```

### 3.2 アプリ用ユーザ

DB 管理ユーザに `CREATEROLE` があれば、セットアップが作る（LOGIN だけ。パスワードはサーバのログに平文で残らない形で渡す）ので、この節は飛ばしてよい。先に作るなら：

```sql
CREATE ROLE kazamap_app LOGIN PASSWORD 'ここに英数字のパスワード';

-- 任意：管理者が画面から重いクエリを止める機能を使うなら
GRANT pg_signal_backend TO kazamap_app;
```

- `SUPERUSER`・`CREATEROLE`・`CREATEDB` は付けない
- kazamap の持ち物への権限は、セットアップが所有者のロールのメンバにして渡す。**ここで付けなくてよい**
- tile-server も同じユーザでつないでよい（分けるなら、tile-server のユーザを kazamap_app より広くしないこと）
- cache のレイヤ（行の少ないクエリのレイヤ・大きいテーブルの低ズーム）は、レイヤのロールの持ち物の表として作る。**アプリ用ユーザと使う `pg_role` には、`kazamap_tile_cache` の USAGE・CREATE だけ**を付ける。**`kazamap_tile` に CREATE を付けない**（tile-server 自身の表を置くスキーマ。tile-server の普段の接続の search_path は `pg_catalog, pg_temp` だけで、置かれたものを引かないが、マイグレーションと、スキーマの所有者のロールで動くものはその外。付けていれば起動時に警告が出る）

```sql
GRANT USAGE, CREATE ON SCHEMA kazamap_tile_cache TO kazamap_app, analyst;   -- 使う pg_role ごとに
```

#### 任意：tile-server の描画ユーザ（簡易モードだけ）

簡易モードの tile-server は、レイヤの SQL を自分の接続の上でレイヤのロールに切り替えて実行する。レイヤの SQL（VIEW の中の関数・RLS のポリシーも）は `RESET ROLE` で tile-server のログインしたロールに戻れる。そのロールは tile-server の表の所有者なので、ほかのレイヤの SQL を書き換えられる。**描画ユーザ**は、何も持たない tile-server の 2 つ目のログインで、tile-server はユーザの SQL をすべてこちらで実行する。戻った先には書けるものが無い。この節を飛ばせば、今までどおり 1 ユーザで動く。

```sql
CREATE ROLE kazamap_render LOGIN PASSWORD 'ここに英数字のパスワード';   -- LOGIN だけ。ほかは何も付けない

-- PostgreSQL 16 以降：使う pg_role ごとに。普段のユーザは、tile-server を別のユーザでつなぐ構成のときだけ（下の表）
GRANT analyst TO kazamap_render WITH INHERIT FALSE, SET TRUE;
GRANT kazamap_app TO kazamap_render WITH INHERIT FALSE, SET TRUE;
-- PostgreSQL 15 以前
ALTER ROLE kazamap_render NOINHERIT;
GRANT analyst, kazamap_app TO kazamap_render;
```

tile-server の `db.yaml` に追加して、tile-server を再起動する（`host`・`port`・`database`・`ssl`・`max_connection` は任意。省けば本体の接続と同じ）：

```yaml
render:
  user: kazamap_render
  password: 'ここに英数字のパスワード'
```

- **今までの設定はそのまま**：tile-server のユーザはロールのメンバーのまま（前のキャッシュテーブルを所有者として消す）。`kazamap_tile_cache` の USAGE・CREATE もアプリ用ユーザと `pg_role` に付けたまま。描画ユーザには `kazamap_tile` の権限を**付けない**。tile-server のユーザも GRANT しない
- **何が守られるかは、tile-server のつなぎ方で決まる**：

| 構成 | レイヤの SQL から戻って届く先 |
|---|---|
| tile-server を別のユーザでつなぐ | tile-server の表には届かない。アプリ用ユーザの権限（kazamap の users の表）には、`kazamap_app` の GRANT 経由で届く |
| tile-server をアプリ用ユーザでつなぐ（既定） | `kazamap_app` は描画ユーザに GRANT **しない**（tile-server 自身のユーザを GRANT したことになり、守りにならない。起動時に `[SECURITY]` で知らせる）。GRANT しなければ、`pg_role` を持つ利用者のレイヤは tile-server の表にも kazamap の表にも届かない。ロールの無い利用者のレイヤは今までどおり tile-server の接続で流れる（元からアプリ用ユーザの権限で動くので、変わらない） |
| 利用者の全員に `pg_role` を付け、`kazamap_app` を描画ユーザに GRANT **しない** | tile-server の表にも kazamap の表にも届かない |

- tile-server を別のユーザでつなぐときは、そのユーザにアプリ用ユーザと使う `pg_role` を GRANT しておく（`GRANT kazamap_app TO kazamap_tile_user WITH INHERIT FALSE, SET TRUE;`。`pg_role` ごとにも。無いと地図のレイヤが `permission_denied` になる。足りないロールは tile-server が起動時のログに `[CONFIG] tile-server's DB user … cannot SET ROLE to DB role(s) used by layers` で挙げる）
- **描画ユーザを使えないときも地図は出る**：描画ユーザが切り替えられないロール（GRANT していない `pg_role`・アプリ用ユーザ）のレイヤ、`pg_role` の無いレイヤ（tile-server を api なしで使うときだけ。api を通せばレイヤには必ずロールが付く）と、描画ユーザでログインできない・`render` に `user` が無いときは、今までどおり tile-server の接続で実行する。そのぶんは守られていないので、tile-server が `[SECURITY]` で知らせる。GRANT やパスワードを直したら tile-server を再起動する。起動時のログインが一時的な理由（接続数の上限・タイムアウト・まだ届かない）で失敗したときは、tile-server が 30 秒おきにつなぎ直し、つながれば自動で描画ユーザに戻る
- 使うのは簡易モードだけ。厳格モード（`sql_mode: strict`）は、ユーザの SQL をロールごとのログインで実行するので `render` を見ない
- tile-server は起動時に描画ユーザを確認する：tile-server のユーザ・tile-server のスキーマの所有者・DB の所有者・強い権限のロールに届く、`kazamap_tile` に権限がある、レイヤが使うロールに切り替えられない、`pg_role` の無いレイヤがある、ログインできない → `[SECURITY]`
- **tile-server を api なしで使うとき**：`pg_role` の無いレイヤは描画ユーザを通らない（上のとおり tile-server の接続で流れる）。描画ユーザで守りたいレイヤには `pg_role` を付け、そのロールを描画ユーザに GRANT する

### 3.3 データを見せる・取り込ませる

kazamap のユーザに DB のロール（`pg_role`）を割り当てなければ、その人は**アプリ用ユーザの権限そのまま**で動く。まずは「アプリ用ユーザに何を許すか」を決める。

**最低限はセットアップでも付けられる**（簡易モードだけ）：PostgreSQL 15 以降はアプリ用ユーザが public にテーブルを作れないので、テーブルを作れるスキーマが無いと取り込みとテーブルの作成ができない。アプリ用ユーザを DB 管理ユーザと分けるときは、セットアップ画面の DB のフォームに「データ用のスキーマ「data」を作って、アプリ用ユーザに権限を付ける」が出る（既定はオン）。オンのままなら、セットアップが DB 管理ユーザで下の例 2 の最初の 2 行（`CREATE SCHEMA IF NOT EXISTS data AUTHORIZATION <管理ユーザ>` と `GRANT USAGE, CREATE ON SCHEMA data TO <普段のユーザ>`）を実行し、取り込みと新しいテーブルの既定の置き場所（app.yaml の `import.default_schema`）を `data` にする。`data` がすでにあり、所有者が DB 管理ユーザでなければ止める。全部自分で付けるときは外す（YAML では `grant_data_schema: false`）。今あるテーブルを読ませるには、どちらにしても下の GRANT が要る。

**例 1：public のテーブルを読むだけ**

```sql
GRANT USAGE ON SCHEMA public TO kazamap_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO kazamap_app;
-- これから作られるテーブルも読めるように（テーブルを作るロールごとに書く）
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON TABLES TO kazamap_app;
```

**例 2：kazamap 用のデータのスキーマを分けて、取り込み・編集もさせる**（おすすめ）

```sql
CREATE SCHEMA data;
GRANT USAGE, CREATE ON SCHEMA data TO kazamap_app;   -- CREATE は取り込みでテーブルを作るのに要る
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA data TO kazamap_app;
```

取り込みで作ったテーブルの所有者は、取り込んだ人の使用中のロール（ここでは kazamap_app）になる。

**例 3：人によって見せる範囲を変える**（kazamap のユーザに `pg_role` を割り当てる）

```sql
CREATE ROLE kazamap_viewer NOLOGIN;
GRANT USAGE ON SCHEMA data TO kazamap_viewer;
GRANT SELECT ON ALL TABLES IN SCHEMA data TO kazamap_viewer;

CREATE ROLE kazamap_editor NOLOGIN;
GRANT USAGE, CREATE ON SCHEMA data TO kazamap_editor;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA data TO kazamap_editor;
-- editor が取り込んだテーブルを viewer も読めるように
ALTER DEFAULT PRIVILEGES FOR ROLE kazamap_editor IN SCHEMA data GRANT SELECT ON TABLES TO kazamap_viewer;

-- 普段のユーザが切り替えられるように（SET ROLE できるのはメンバのロールだけ）
GRANT kazamap_viewer, kazamap_editor TO kazamap_app;
```

> PostgreSQL 16 以降で、superuser でない DB 管理ユーザ（`CREATEROLE` のユーザ。RDS のマスターユーザも）が実行すると、`ALTER DEFAULT PRIVILEGES FOR ROLE kazamap_editor` が `permission denied to change default privileges` で断られることがある（自分で作ったロールでも、既定ではそのロールの権限を引き継がないため）。そのときは先に `GRANT kazamap_editor TO CURRENT_USER WITH INHERIT TRUE;` をしてから実行する（PG17 で確認した）。

> **注意（簡易モード）**：簡易モードの `pg_role` は**守りの境界にならない**。SQL を書ける機能（SQL タブ・クエリのレイヤ）を閉じても同じで、テーブルに仕込んだトリガ・VIEW の中の関数・RLS のポリシーは、kazamap がそのテーブルを読み書きしたときにアプリ用ユーザ（tile-server では tile-server のユーザ）の権限に戻れる（確認した）。人によって本当に分けたいなら、**api と tile-server の両方**を厳格モードにし、pg_role ごとに LOGIN 付きのロールを作って接続を書く。厳格モードでは、テーブル・地図・SQL・取り込みのユーザのテーブルに触る処理がそのログイン接続で流れ、戻れるのはそのロールまでになる。roles に無い pg_role のユーザは 403 になる。ロールの無いユーザ（admin も）は、テーブル・地図・SQL・取り込みが 403 `role_required` になる：「ユーザの管理」の「使える DB ロールを変更」でロールを付けると、本人が画面の上でいまのロールを選べる。アプリ用ユーザ・tile-server のユーザは、pg_role のメンバーのまま要る（REFRESH・キャッシュテーブルの DROP のため）。ログインロールは pg_role に SET ROLE できること（`IN ROLE` で作れば既定でできる）、pg_role はキャッシュのスキーマ `kazamap_tile_cache` に USAGE・CREATE が要る（`kazamap_tile` に CREATE は付けない）

```yaml
# api と tile-server の両方の db.yaml（tile-server はスタンドアロンなので、自分の db.yaml にも書く）
sql_mode: strict
roles:
  kazamap_viewer:            # users.pg_role の値
    user: kazamap_viewer_login   # LOGIN 付きのロール（kazamap_viewer のメンバー）。省略すると pg_role と同じ名前
    password: "…"
    max_connection: 10       # tile-server はタイルを並べて作るので多めに（既定 2）
```

> **厳格モードには PostgreSQL 16 以降を勧める。** 16 以降なら、アプリ用ユーザと tile-server のユーザに、pg_role の権限を持たせずに切り替えだけを許せる。例 3 の最後の `GRANT` の代わりに `GRANT kazamap_viewer, kazamap_editor TO kazamap_app WITH INHERIT FALSE, SET TRUE;` を実行する。（tile-server のユーザを分けているなら、そのユーザにも同じように実行する）
> 15 以前でも厳格モードは動く。ただし、この 2 つのユーザがすべての pg_role の権限をいつも持つので、その接続で動くコードに欠陥があったとき、届くデータの範囲が広くなる。

> **セットアップで厳格モードを選ぶとき**：セットアップ画面のデータベースのフォームで、「運用モード」の「厳格モード」を選ぶ。（最初の画面の「ユーザごとに見られるデータを分けたい」からでもよい）
> 既存の DB では、kazamap はロールを作らず、権限も付けない。先に DB の管理者に作ってもらう：pg_role は例 3 のとおり、pg_role ごとに LOGIN 付きのロールも作る。（例：`CREATE ROLE kazamap_viewer_login LOGIN PASSWORD '…' IN ROLE kazamap_viewer;`）
> 画面には、ロールごとにロールの名前・ログイン用のロール・パスワードを入れる。「接続テスト」は、ログイン用のロールごとにつないで、足りないもの（ロール・LOGIN・ログイン用のロールのメンバーシップ・アプリ用ユーザと tile-server のユーザの SET ROLE・キャッシュのスキーマ）と、DB の管理者が実行する SQL を出す。kazamap はこの SQL を実行しない。確認画面にも同じものを出す。
> キャッシュのスキーマ `kazamap_tile_cache` は tile-server の初期化で作るので、その `GRANT USAGE, CREATE` はセットアップの後でないと実行できない。（実行するまで、そのロールでキャッシュを使うレイヤがあると、tile-server は起動のたびに `[CONFIG]` の警告をログに出す）
> セットアップは api と tile-server の両方の db.yaml に `sql_mode: strict` と `roles` を書き、設定のシークレットを必ず暗号化する。（鍵はバックアップする）
> 最初の管理者にはロールを付ける：パスワードのログインなら「管理者の登録」の「使える DB ロール」と「既定のロール」、OIDC・Firebase なら認証のフォームの「最初の管理者が使えるロール」で選ぶ。ログイン接続の host・port などは YAML でだけ書ける。

> **後から厳格モードに切り替えるとき**（簡易モードで始めた後）：システム設定の「データベース」の「厳格モードに切り替える」を使う（[システム設定](system-settings.md) §2.1）。既存の DB では、先に DBA にセットアップのときと同じものを用意してもらう：pg_role、pg_role ごとの LOGIN のロール、GRANT。簡易モードで取り込んだテーブルはアプリ用ユーザの持ち物なので、それらにも pg_role が要る権限を付けてもらう（kazamap は付けない）。キャッシュのスキーマ `kazamap_tile_cache` はもうあるので、その GRANT は切り替えの前に実行できる。確認の画面のロールの検査が、足りないものと DBA が実行する SQL を出す（kazamap は実行しない）。切り替えは両方の db.yaml に `sql_mode: strict` と `roles` を書き、設定のシークレットの暗号化をオンにし、あなたが選んだロールを付け、ロールの記録が無いレイヤと定期取り込みを保存し直す。api が知らない tile-server は切り替わらないので、その db.yaml に `sql_mode: strict` と `roles` を書く。厳格モードでは、ロールの無い admin もテーブル・地図・SQL・取り込みが 403 `role_required` になる（「ユーザの管理」・設定などのシステムの画面は使える）。ロールは「ユーザの管理」の「使える DB ロールを変更」で付ける。前にロールの無いユーザが保存したレイヤは厳格モードでは配信しない：レイヤの一覧に「ロールを選び直してください」と出るので、画面の上でロールを選んでから、レイヤのメニューの「編集」→「いまのロールで保存し直す」を押す。

> 見せたくない列（個人情報など）は、列単位の `GRANT` で外すか、列を落とした VIEW を見せる。レイヤのタイルは URL を知っていれば誰でも読める。

### 3.4 public の CREATE を閉じる（PostgreSQL 14 以前）

PostgreSQL 14 以前は、既定で**誰でも public にオブジェクトを作れる**。誰かが置いた関数が、ほかのロールの SQL の中で呼ばれうる（CVE-2018-1058 と同じ型）。kazamap は起動時に警告を出すだけで、閉じはしない。

```sql
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
```

### 3.5 セットアップの前に自分で確認する

画面の「接続テスト」（`inspect_db`）も同じことを見る。

```sql
-- 管理ユーザでつないで
SELECT rolname, rolsuper, rolcreaterole FROM pg_roles WHERE rolname = current_user;
SELECT has_database_privilege(current_database(), 'CREATE') AS can_create_schema;
SELECT name, default_version, installed_version
  FROM pg_available_extensions WHERE name = 'postgis';

-- 普段のユーザがあり、ログインできるか
SELECT rolname, rolcanlogin, rolsuper FROM pg_roles WHERE rolname = 'kazamap_app';

-- 誰でも CREATE できるスキーマ（何か出たら §3.4）
SELECT nspname FROM pg_namespace
 WHERE has_schema_privilege('public', nspname, 'CREATE')
   AND nspname NOT LIKE 'pg\_%' AND nspname <> 'information_schema';
```

---

## 4. セットアップ画面に入れるもの

| 画面の欄 | 入れるもの（例） |
|---|---|
| 接続文字列 | `postgres://postgres:<マスターのパスワード>@xxx.rds.amazonaws.com:5432/gis?sslmode=require`（ユーザ・パスワードは DB 管理ユーザの欄に入る） |
| DB 管理ユーザ | `postgres`（パターン B なら `kazamap_setup`） |
| SSL | RDS のホストなら自動で ON になり、「証明書を検証しない（暗号化だけ）」に印が付く。検証するときは印を外し、リージョンの RDS の CA の束（`https://truststore.pki.rds.amazonaws.com/<リージョン>/<リージョン>-bundle.pem`）を「CA の証明書（PEM）」に貼る（リージョンの束だけ。全リージョンの束は大きすぎて保存できない）。RDS Proxy のエンドポイントなら CA は空のまま（証明書は Amazon Trust Services の発行で、Node に組み込まれた CA で検証できる） |
| アプリ用ユーザ | `kazamap_app` と §3.2 のパスワード |
| スキーマ | 既定のまま（`kazamap_<6 桁>`）。前に入れた kazamap を使い直すなら候補から選ぶ |
| 詳細の `system_role` | 空のまま（スキーマと同じ名前になる） |
| 運用モード | 「簡易モード（標準）」。利用者ごとに見られるデータを分けるなら「厳格モード」と、DB の管理者が作ったロール（§3.3） |

---

## 5. 入れた後

### 5.1 バージョンを上げる

DB 管理ユーザとアプリ用ユーザを分けた構成では、kazamap の新しいイメージにしても**起動時にバージョンを上げない**（アプリ用ユーザで上げると、新しく作るテーブルの所有者がばらけるため）。バージョンが古いあいだ、画面は「データベースのバージョンが古い」と出し、上げるコマンドを案内する。**管理者が DB 管理ユーザで、api と tile-server を 1 回ずつ上げる**。

1. DB 管理ユーザがログインできるようにする（パターン B で眠らせていたら。§3.1）

   ```sql
   ALTER ROLE kazamap_setup LOGIN;
   ```

2. kazamap の compose のあるディレクトリで、api と tile-server を上げる（サービス名は `api` と `tile`）

   ```bash
   docker compose run --rm api node migrate.js --su-user kazamap_setup
   docker compose run --rm tile node migrate.js --su-user kazamap_setup
   ```

   - パスワードは、何も渡さなければ**その場で聞かれる**（打った字は出ない）。これが一番安全
   - 出力の**最初の数行**（`checking migrate...`・起動時には migrate を実行しないという案内・データベースとイメージのバージョンの行）は、コンテナの起動時の確認なので気にしなくてよい。その後にバージョンアップの出力が続く
   - 最後に `[Migrate] version: 0.0.5 → 0.0.9 (ok)` のように出れば上がっている。api・tile-server は**再起動しなくてよい**（10〜20 秒ほどでバージョンが合ったことに気づき、画面の 503 が消えて、裏の仕事（予約の取り込み・レイヤの非同期のビルドなど）も始まる）
   - もう上がっていれば `[Migrate] No migrations to apply` と出るだけ（何度実行してもよい）
   - 同じデータベースの tile-server を共有している（§6）なら、tile のバージョンアップは**どれか 1 つの kazamap で 1 回**でよい

3. DB 管理ユーザをまた眠らせる（パターン B）

   ```sql
   ALTER ROLE kazamap_setup NOLOGIN;
   ```

**パスワードの渡し方**（上から順に見る）：

| 渡し方 | 例 | 注意 |
|---|---|---|
| 引数 | `--su-password '…'` | シェルの履歴・プロセスの一覧に残る。使ったら履歴を消す |
| 環境変数 | `docker compose run --rm -e PGPASSWORD api node migrate.js --su-user …`（手元の `PGPASSWORD` を渡す） | 同上 |
| `.pgpass` | 下 | 何度も上げるならこれ |
| その場で入力 | 何も渡さない | 端末でないとき（CI など）は聞けないので `SU_PASSWORD_NOT_FOUND` で止まる |

`.pgpass` は 1 行に `ホスト:ポート:データベース:ユーザ:パスワード`（`*` はどれでも）。ホスト・ポートは `db.yaml` と同じもの（コンテナから見た名前）。**パーミッションは 0600**（グループ・ほかに読めると無視される）。コンテナは root で動くので `/root/.pgpass` にマウントする。

```bash
printf '%s\n' 'xxx.rds.amazonaws.com:5432:gis:kazamap_setup:ここにパスワード' > ~/.pgpass-kazamap
chmod 600 ~/.pgpass-kazamap
docker compose run --rm -v ~/.pgpass-kazamap:/root/.pgpass:ro api node migrate.js --su-user kazamap_setup
```

**バージョンアップで止まったとき**（`[Migrate]` のエラーの行に下のコードが出る。migrate はロールバック済みなので、直してから実行し直してよい）：

| コード | 原因 | 直し方 |
|---|---|---|
| `SU_PASSWORD_NOT_FOUND` | パスワードを渡しておらず、端末でもない | `docker compose run` に `-T` を付けていないか。`.pgpass` を使う |
| `connect_failed` | パスワード違い・DB 管理ユーザがログインできない（NOLOGIN のまま）・`.pgpass` の行がホスト・ポートと合っていない | 手順 1・`.pgpass` を確認する |
| `SU_USER_IS_APP_USER` | `--su-user` にアプリ用ユーザを渡した | DB 管理ユーザを渡す |
| `db_owner_role_cannot_set` | DB 管理ユーザが所有者のロールに `SET ROLE` できない（セットアップと別のユーザで上げようとした） | マスターユーザで `GRANT kazamap_a1b2c3 TO kazamap_setup WITH SET TRUE;`（PostgreSQL 15 以前は `WITH SET TRUE` を付けない）。GRANT するのはバージョンを上げる DB 管理ユーザにだけ（ほかの人・アプリ用ユーザ以外のロールには渡さない。§2）。kazamap は自分では GRANT しない |
| `db_schema_owner_mismatch` | kazamap のスキーマの所有者が `db.yaml` の `system_role` でない | スキーマの所有者を手で変えていないか（§2 の「やってはいけないこと」） |
| `db_version_too_new` | イメージの方が DB より古い（イメージを戻した） | 新しいイメージで実行する |
| `statement timeout` | データが大きく、時間切れになった | `db.yaml` の `statement_timeout_sec` を一時的に延ばして実行し直す |

- 拡張（PostGIS）は、無ければ追加するだけで、**バージョンは上げない**（PostGIS の更新は DBA の判断で。RDS ではエンジンのバージョンと組で上げる）
- 同梱の DB や、DB 管理ユーザとアプリ用ユーザを分けていない構成は、今までどおり起動時に自動で上がる。何もしなくてよい

### 5.2 そのほか

- **kazamap の外でテーブルを直したとき**（QGIS・psql・ほかのアプリ）：データの画面の地図はテーブルを直接読むので、直した結果がすぐ出る。保存したレイヤはタイルをキャッシュのテーブルに作り置きしていて、kazamap はユーザのテーブルにトリガを張らないので書き換えに気づけず、古い形のまま出る。レイヤの ⋮ →「構成を更新」で、レイヤとタイルのキャッシュを作り直す。地図の一覧なら地図の ⋮ →「構成を更新」で、その地図に置いた自分のレイヤをまとめて作り直す。使えるのはレイヤの所有者と admin だけ
- **アンインストール**：kazamap は自分では消さない。DB の管理者が消す

```sql
-- 中身ごと消える。名前を必ず確認してから
DROP SCHEMA kazamap_a1b2c3 CASCADE;
DROP SCHEMA kazamap_tile CASCADE;       -- ほかの kazamap の tile-server と共有していないときだけ
DROP SCHEMA kazamap_tile_cache CASCADE; -- 同上
DROP ROLE kazamap_a1b2c3;
DROP ROLE kazamap_a1b2c3_tile;          -- 同上
-- 普段のユーザも要らなければ（GRANT したものが残っていると消せない。そのときは先に DROP OWNED BY）
-- DROP OWNED BY kazamap_app; DROP ROLE kazamap_app;
```

> `DROP OWNED BY kazamap_app` は、**kazamap_app が所有者のもの（取り込んだテーブルなど）も消す**。データを残したいなら先に `REASSIGN OWNED BY kazamap_app TO <残す先>` する。

### 5.3 前のバージョンで kazamap を public に入れていたとき

kazamap のスキーマ（`system_schema`）に `public` は使えなくなった（2026-10。public はほかのユーザが関数を置けることがあり、kazamap の SQL の関数がすり替えられるため）。セットアップでは断るが、前に `public` で入れた構成は動いたまま残る。次の手順で別のスキーマへ移す（移すコマンドは無い）。テーブル名の接頭辞（`system_prefix`。public のときは既定で `kazamap_`）はそのままにする。

1. api と tile-server を止める
2. 移すものを確認する（接頭辞で拾うので、**kazamap のものでない名前が混じっていないか**を見る）

```sql
SET search_path = pg_catalog, pg_temp;
SELECT c.relname AS name, c.relkind AS kind
  FROM pg_catalog.pg_class c
 WHERE c.relnamespace = 'public'::regnamespace::oid AND c.relkind IN ('r', 'p', 'v', 'm')
   AND pg_catalog.starts_with(c.relname::text, 'kazamap_')
UNION ALL
SELECT p.oid::regprocedure::text, 'f'
  FROM pg_catalog.pg_proc p
 WHERE p.pronamespace = 'public'::regnamespace::oid AND pg_catalog.starts_with(p.proname::text, 'kazamap_')
ORDER BY 2, 1;
```

3. DB 管理ユーザ（superuser か、kazamap の表の所有者）で移す。混じっていた名前は `skip` に追加する。新しいスキーマの所有者は、今の kazamap の表の所有者（アプリ用ユーザ）にする
   - どちらの SQL も先頭で `search_path` を `pg_catalog, pg_temp` にする：移す DB はほかの人が public に関数を置けたかもしれない DB で、既定の search_path（`"$user", public`）のまま実行すると、置かれた関数が DB 管理ユーザの権限で動きうる。関数も `pg_catalog.` で書いてある
   - RDS には superuser が無い。マスターユーザが kazamap の表の所有者（アプリ用ユーザ）のメンバーでないと、`CREATE SCHEMA … AUTHORIZATION` と `ALTER … SET SCHEMA` が通らない

```sql
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
CREATE SCHEMA kazamap_a1b2c3 AUTHORIZATION kazamap_app;
DO $$
DECLARE
    src    text := 'public';
    dst    text := 'kazamap_a1b2c3';
    prefix text := 'kazamap_';
    skip   text[] := ARRAY[]::text[];   -- kazamap のものでない名前（例：ARRAY['kazamap_mydata']）
    r      record;
BEGIN
    FOR r IN SELECT c.relname, c.relkind FROM pg_catalog.pg_class c
              WHERE c.relnamespace = src::regnamespace::oid AND c.relkind IN ('r', 'p', 'v', 'm')
                AND pg_catalog.starts_with(c.relname::text, prefix) AND c.relname <> ALL (skip) AND NOT c.relispartition
    LOOP
        EXECUTE pg_catalog.format('ALTER %s %I.%I SET SCHEMA %I',
            CASE r.relkind WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW' ELSE 'TABLE' END,
            src, r.relname, dst);
    END LOOP;
    FOR r IN SELECT p.oid FROM pg_catalog.pg_proc p
              WHERE p.pronamespace = src::regnamespace::oid AND pg_catalog.starts_with(p.proname::text, prefix) AND p.proname <> ALL (skip)
    LOOP
        EXECUTE pg_catalog.format('ALTER FUNCTION %s SET SCHEMA %I', r.oid::regprocedure, dst);
    END LOOP;
END $$;
COMMIT;
```

4. api の `db.yaml` の `system_schema` を新しいスキーマ（例：`kazamap_a1b2c3`）にする。`system_prefix` は変えない
5. api と tile-server を起こす

- インデックス・シーケンス（`BIGSERIAL`）・トリガ・列の既定値はテーブルと一緒に移る。kazamap の関数の本文はスキーマ名を書いていないので、そのまま動く（PG17 で確認した）
- tile-server の既定のスキーマは `kazamap_tile` で、public にはならない。`TILE_SERVER_SYSTEM_SCHEMA=public` にしていたときは、表に接頭辞が無いので上の SQL では拾えない。`map_configs`・`materialized_queries`・`pmtiles_exports`・`db_versions`・関数 `gen_uid()`・`cache_` で始まる表を名指しで `ALTER … SET SCHEMA` し、tile-server の `db.yaml` の `system_schema` を変える
- 起動時に、kazamap のスキーマに所有者・superuser 以外が CREATE できると `[SECURITY]` の警告が出る（public 以外のスキーマでも）。出たら `REVOKE CREATE ON SCHEMA <スキーマ> FROM <ロール>` で閉じる

---

## 6. 同じデータベースに kazamap を 2 つ入れるとき

- api のスキーマ・所有者のロールは別々になる（6 桁が違う）
- tile-server のスキーマ `kazamap_tile` は**共有**になる（2 つ目は前からの所有者のロールを使い回し、自分のアプリ用ユーザをそのメンバにする）。バージョンを揃えること
- 共有したくなければ、stack ごとに `TILE_SERVER_SYSTEM_SCHEMA` を変える
- ロールはクラスタ（RDS のインスタンス）全体で共有。**別のデータベースでも同じロール名を指定すると所有者を共有する**ので、`system_role` を手で書くときは重ねない

---

## 7. よくあるエラーと直し方

| 画面に出るコード | よくある原因 | 直し方 |
|---|---|---|
| `DB_CONNECT_ERROR` | アプリ用ユーザが無い・パスワード違い・SSL | §3.2 で作ったか。RDS なら SSL を ON |
| `DB_USER_CANNOT_CREATE` | アプリ用ユーザが無く、DB 管理ユーザに `CREATEROLE` が無いので作れない | §3.2 で先に作る（か、`CREATEROLE` のある DB 管理ユーザにする。§3.1） |
| `TILE_SERVER_DB_USER_MISSING` | タイルサーバを別の DB にして、そこにアプリ用ユーザが無い（タイルサーバはユーザを作らない） | その DB で §3.2 のとおり先に作る |
| `DB_SU_CONNECT_ERROR` | DB 管理ユーザのパスワード違い・セキュリティグループ | 接続文字列・ネットワークを確認する |
| `db_system_schema_public` | スキーマを `public` にした | `public` 以外にする（既定のままでよい）。前のバージョンで public に入れたものは §5.3 |
| `db_system_schema_reserved` | スキーマを `$user`・`pg_` で始まる名前・`information_schema` にした | 別の名前にする（search_path で特別に扱われる。既定のままでよい） |
| `db_owner_role_needs_separate_user` | DB 管理ユーザとアプリ用ユーザを分けていないのに `system_role` を書いた | `system_role` を空にする（分けないときは所有者のロールを使わない。分けないで所有者のロールの形にするとバージョンを上げる手段が無くなる） |
| `db_owner_role_not_allowed` | `system_role` に、ログインできる・特別な権限がある・ほかのロールのメンバ・kazamap のスキーマの外に持ち物や権限（ほかの表の所有者・GRANT されたもの）があるロールを指定した | `system_role` を空にする（新しく作られる） |
| `db_schema_owner_mismatch` | 選んだスキーマが前からあり、所有者が違う | 別のスキーマ名にするか、`system_role` をそのスキーマの所有者にする |
| `db_owner_role_error` | DB 管理ユーザに `CREATEROLE`・データベースの `CREATE` が無い／PostGIS が入っておらず入れる権限も無い | §3.1 の表を確認する |
| `db_strict_roles_required` | 厳格モードなのに、ロールのログイン接続（`roles`）が 1 つも無い。tile-server を別の DB にしたときは、その DB の `roles` も要る | ロールとログイン用のロールを 1 つ以上入れる（§3.3）。tile-server の別の DB の `roles` は tile-server の設定（YAML）に書く |
| `db_roles_need_strict` | 簡易モードなのに `roles` を書いた | `sql_mode: strict` にするか、`roles` を消す |
| `db_role_connect_error` | ロールのログイン接続でつなげない（ログイン用のロールが無い・LOGIN が無い・パスワード違い） | どのロールかは「接続テスト」で分かる。（api のログにも出る）§3.3 のとおり直す |
| `TILE_SQL_MODE_MISMATCH` | tile-server がもう一方の運用モード（簡易／厳格）でセットアップ済み、または tile-server に書いた `sql_mode` が api と違う | tile-server の db.yaml に同じ `sql_mode` と `roles` を書く。または tile-server の db.yaml を消してからやり直す |
| `migrate_error` | 途中で失敗した | サーバのログを見る。作られたスキーマ・ロールは残る（消さない方針）ので、直してからやり直してよい |
