# データベースや Redis を別のサーバに移す（管理者専用）

> 対象：kazamap のサーバを動かす人。
> 英語版はコアの [`docs/guide/moving.md`](../../../../../docs/guide/moving.md)。**見出しの番号は英語版と揃えること**。
> コマンドは同梱の構成の形。ホストの `stack/` で、bash か zsh で実行する。

---

## 1. 移せるもの

同梱のデータベースと Valkey で使い始めて、後から自分で用意したサーバ（Amazon RDS・ElastiCache など）に移せます。ユーザ・レイヤ・地図・定期取り込みはそのまま残ります。2 つの移行は別々にできます。片方だけでも、両方を 1 つずつでも構いません。

| 移すもの | やり方 | なくなるもの |
|---|---|---|
| 同梱のデータベース → 自分の PostgreSQL | `pg_dump` でデータをコピーしてから、画面で接続先を変える（§2） | 写しを取った後の変更 |
| 同梱の Valkey → 自分の Redis・Valkey | 接続先を変えるだけ（§3） | ログインの状態（全員ログインし直し）と、順番待ちのジョブ |
| kazamap 全体 → 別のマシン | バックアップして復元する（[バックアップと復元](backup.md) §2・§3） | バックアップの後の変更 |

先にバックアップを取ってください（[バックアップと復元](backup.md) §2）。同梱のデータベースは、新しい方で問題なく動くと分かるまで残しておきます。元に戻すときにも使います（§2.7）。

## 2. 同梱のデータベースから自分のデータベースへ

**先にデータを写し、それから接続先を変えます。** 空のデータベースに接続先を変えると、kazamap はそこで空の状態から始まります。レイヤ・地図・ユーザは写されません（写されるのは、管理者として操作した本人だけです）。

### 2.1 新しいデータベースを用意する

- PostgreSQL。メジャーバージョンは同梱（17）と同じか、それより新しいもの。PostGIS が使えること
- まだ使っていないデータベース名と、ロールとデータベースを作れる DB 管理ユーザ（RDS ならマスターユーザ）
- kazamap を動かしているマシンから接続できること。AWS ではセキュリティグループでポートを許可します

接続先を設定します。`read` は DB 管理ユーザのパスワードの入力を待ちます（入力しても画面には何も出ません）。

```bash
H=xxx.rds.amazonaws.com   # 新しいサーバ
U=postgres                # その管理ユーザ
D=kazamap                 # 作るデータベース
read -rs PGPASSWORD; export PGPASSWORD PGSSLMODE=require
new() { docker compose exec -T -e PGPASSWORD -e PGSSLMODE db "$1" -h "$H" -U "$U" "${@:2}"; }

new psql -d postgres -c 'SELECT version()'
```

`new` は、同梱のデータベースのコンテナに入っている PostgreSQL のツールを、新しいサーバに向けて実行します。何もインストールしなくて済みます。サーバが TLS を使わないときは `PGSSLMODE=disable` にします。

### 2.2 ロールを作る

ダンプにはロールが入りません。次のコマンドは、同梱のデータベースにあるロールと、そのパスワード（ハッシュ）・所属を書き出します。復元に必要なので、新しい DB 管理ユーザがそのロールとして動けるようにもします。

```bash
umask 077
docker compose exec -T db psql -U kazamap -d kazamap -At > roles.sql <<'SQL'
SELECT format('CREATE ROLE %I %s;', rolname,
         CASE WHEN rolcanlogin THEN coalesce('LOGIN PASSWORD ' || quote_literal(rolpassword), 'LOGIN') ELSE 'NOLOGIN' END)
  FROM pg_authid WHERE rolname !~ '^pg_'
UNION ALL
SELECT format('GRANT %I TO %I WITH INHERIT %s, SET %s;', r.rolname, m.rolname, a.inherit_option::text, a.set_option::text)
  FROM pg_auth_members a JOIN pg_roles r ON r.oid = a.roleid JOIN pg_roles m ON m.oid = a.member
 WHERE m.rolname !~ '^pg_'
UNION ALL
SELECT format('GRANT %I TO CURRENT_USER WITH INHERIT TRUE, SET TRUE;', rolname)
  FROM pg_authid WHERE rolname !~ '^pg_';
SQL
cat roles.sql
```

中身を見て、持っていかないロールの行と、新しいサーバにもうあるロールの `CREATE ROLE` の行を消します。それから実行します。

```bash
new psql -d postgres -v ON_ERROR_STOP=1 -q < roles.sql && rm roles.sql
```

新しいサーバで superuser になるロールはありません。同梱のデータベースでは superuser の `kazamap` も、普通のロールになります。

次に、kazamap がどのユーザで接続しているかを見て、そのユーザに新しいパスワード（英数字）を付けます。§2.5 で画面に入力します。

```bash
docker compose exec api grep '^user:' /var/lib/kazamap/db.yaml
docker compose exec -e PGPASSWORD -e PGSSLMODE db psql -h "$H" -U "$U" -d postgres -c '\password kazamap'   # 上で表示されたユーザ
```

### 2.3 データベースを作る

```bash
new psql -d postgres -c "CREATE DATABASE \"$D\" OWNER kazamap"
new psql -d "$D" -c 'CREATE EXTENSION postgis'
```

自分のテーブルや SQL でほかの拡張を使っているときは、ここで一緒に作ります。同梱のデータベースにある拡張は次のコマンドで見られます（`postgis_topology`・`postgis_tiger_geocoder`・`fuzzystrmatch` は同梱のイメージに最初から入っているもので、kazamap は使いません）。

```bash
docker compose exec db psql -U kazamap -d kazamap -c '\dx'
```

### 2.4 データをコピーする

ここから §2.5 が終わるまで、kazamap は使えません。コピーしている間に中身が変わらないように、データベース以外を止めます。

```bash
docker compose stop webui api tile
docker compose exec -T db pg_dump -U kazamap -Fc \
  -N tiger -N tiger_data -N topology --exclude-extension='*' kazamap > kazamap.dump
new pg_restore -d "$D" --exit-on-error < kazamap.dump && echo OK
```

- 拡張は §2.3 で作ったので、ダンプから外しています。入れたままだと、新しいサーバの PostGIS のバージョンが違うときに復元が止まります
- `OK` と出れば成功です。エラーで止まったら、原因を直し、データベースを消して（`new psql -d postgres -c "DROP DATABASE \"$D\""`）、§2.3 からやり直します
- データが大きいと時間がかかります。topology の拡張を自分で使っているときは、`-N topology` を外し、同じバージョンの `postgis_topology` を作っておきます

### 2.5 接続先を変える

```bash
docker compose start api tile webui
```

管理者でログインして、すぐに次の操作をします。切り替えるまでは、kazamap は同梱のデータベースに書き込みます。その間の変更は新しい方に入りません。

1. システム設定の「データベース」で「接続先を変更する」を押す
2. 新しいホスト・ポート・データベース・ユーザ・パスワードを入力する。TLS については [既存の PostgreSQL（RDS など）に kazamap を入れる](existing-db.md) §4 の「SSL」を見てください
3. 「tile-server の接続先も変える」をオンにして「確認する」を押す
4. **確認の画面に「同じ kazamap（バージョンも最新）」と出ていることを見る。** 「空のデータベースへの切り替え」や「別の kazamap への切り替え」と出たら、切り替えないでください。指定した場所にデータが無いか、この kazamap の写しではありません
5. 「切り替える」を押す

全員ログインしたままです。ほかにも tile-server を動かしているときは、それぞれの `db.yaml` を別に変えます。

### 2.6 確認してから、同梱のデータベースを止める

```bash
docker compose exec api kazamap status
docker compose exec tile kazamap-tile status
```

地図とテーブルを開き、取り込みを 1 つ実行してみます。問題がなければ、同梱のデータベースが起動しないようにします。`stack/docker-compose.override.yml` に次を追加して、`docker compose up -d` を実行します。

```yaml
services:
  db:
    deploy:
      replicas: 0
```

- データはボリューム `kazamap_db_store` に残っています。元に戻す必要がなくなってから `docker volume rm` で消してください
- `kazamap.dump` には、すべてのデータが入っています。消すか、安全な場所に保管してください
- DB 管理ユーザとアプリ用ユーザを分けている構成では、これからのバージョンアップに新しいサーバの DB 管理ユーザを使います（`--su-user`。[サーバ管理のコマンド](server-cli.md) §7）
- これからは新しいデータベースをバックアップします（[バックアップと復元](backup.md) §4）。ほかのボリュームのバックアップも、引き続き必要です

### 2.7 元に戻す

切り替えた直後に問題が見つかったときは、前の接続先に戻します。切り替えた後の変更は、新しいデータベースに残ったままになります。

```bash
docker compose up -d db
docker compose exec api sh -c 'cd /var/lib/kazamap && cp -p db.yaml.bak db.yaml'
docker compose exec tile sh -c 'cd /var/lib/kazamap-tile && cp -p db.yaml.bak db.yaml'
docker compose restart api tile
```

- `docker-compose.override.yml` で `db` を `replicas: 0` にしていたら、先に外します
- `db.yaml.bak` に入っているのは 1 つ前の設定です。データベースの設定をもう一度変えると、この方法では戻せません

## 3. 同梱の Valkey から自分の Redis へ

コピーするものはありません。定期取り込みは、api が起動するときにデータベースから登録し直します。接続先は api と tile-server で別々です（同梱の構成では `redis-app` と `redis-tile`）。

### 3.1 新しいサーバを用意する

- Valkey、または Redis 6.2 以降
- **クラスタモードは無効にします。** kazamap はクラスタモードに対応していません。そのため ElastiCache Serverless も使えません
- `maxmemory-policy` を `noeviction` にします。ElastiCache では、カスタムのパラメータグループを作ります。既定の `volatile-lru` では順番待ちのジョブが消えることがあり、ログに `Eviction policy is volatile-lru` と出続けます
- サーバは 1 つで足ります。api と tile-server でデータベースの番号を分けます（下の例では 0 と 1）
- kazamap を動かしているマシンから接続できること

### 3.2 接続先を変える

実行中・順番待ちのジョブは引き継がれません。無くなるまで待ちます。

```bash
docker compose exec api kazamap queue list
docker compose exec tile kazamap-tile status
```

両方の `redis.yaml` に接続先を書きます。`read` はパスワード（ElastiCache では AUTH トークン）の入力を待ちます。

```bash
R=master.xxx.cache.amazonaws.com   # 新しいサーバ
read -rs RP
put() {
  printf "host: '%s'\nport: 6379\npassword: '%s'\ndb: %s\ntls: true\n" "$R" "$RP" "$3" |
    docker compose exec -T "$1" sh -c "cd $2 && cp -p redis.yaml redis.yaml.before && cat > redis.yaml"
}
put api /var/lib/kazamap 0
put tile /var/lib/kazamap-tile 1
docker compose restart api tile
```

- `tls: true` は、TLS を使うサーバ（ElastiCache の「転送中の暗号化」。AUTH トークンを使うなら必須）のためのものです。証明書は検証されます。ElastiCache の証明書はそのままで通ります。TLS を使わないサーバなら `tls: true` を、パスワードが無いなら `password` の行を外します
- api の接続先は、システム設定の「Redis 互換」でも変えられます（TLS を使うなら「TLS で接続する」をオンにします）。保存したら api を再起動します。tile-server の接続先は、`redis.yaml` でだけ変えられます

### 3.3 確認してから、同梱の Valkey を止める

```bash
docker compose exec api kazamap status
docker compose exec tile kazamap-tile status
```

全員ログインし直しになります。ログインして、システム設定が開くことを確認します。

この時点では、パスワードがファイルに平文で入っています。設定のシークレットを暗号化しているときは、システム設定の「情報」で「暗号化する」を押し、tile-server では次を実行します（[設定のシークレットの暗号化](config-secrets.md)）。

```bash
docker compose exec tile kazamap-tile config rekey --resume --yes
```

それから、同梱の Valkey が起動しないようにします。`stack/docker-compose.override.yml` に次を追加して、`docker compose up -d` を実行します。

```yaml
services:
  redis-app:
    deploy:
      replicas: 0
  redis-tile:
    deploy:
      replicas: 0
```

元に戻すときは、これを外して `docker compose up -d` を実行し、両方のコンテナで `redis.yaml.before` を `redis.yaml` に上書きして再起動します。`redis.yaml.before` は、要らなくなったら消してください。
