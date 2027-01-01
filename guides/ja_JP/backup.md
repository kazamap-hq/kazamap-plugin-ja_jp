# バックアップと復元（管理者専用）

> 対象：kazamap のサーバを動かす人。
> 英語版はコアの [`docs/guide/backup.md`](../../../../../docs/guide/backup.md)。**見出しの番号は英語版と揃えること**。
> コマンドは同梱の構成の形。ホストの `stack/` で実行する。

---

## 1. バックアップするもの

取り込んだデータと、kazamap で作ったもの（地図・レイヤ・ユーザ・定期取り込み）のほとんどはデータベースに入っています。設定・暗号化の鍵・一部のファイルは Docker のボリュームに入っています。

| ボリューム | 中身 | なくすと |
|---|---|---|
| `db_store` | 同梱のデータベース。取り込んだデータと kazamap 自身のデータ | 上に挙げたものが全部なくなる |
| `config_store`・`tile_config_store` | api と tile-server の設定（データベースの接続・ログイン・メールなど） | セットアップからやり直し |
| `key_store`・`tile_key_store` | 設定のシークレットを暗号化する鍵 | シークレットが読めなくなる（[設定のシークレットの暗号化](config-secrets.md) §6） |
| `raster_store` | 取り込んだラスタ | ラスタのレイヤに何も出ない |
| `tile_pmtiles_store` | kazamap が作った PMTiles のファイル | 作り直しが必要 |
| `font_store` | システム設定で追加したフォント | 追加し直す |
| `import_reports` | 取り込みの報告（住所が入ることがある） | 報告を開けない |

`stack/` に `.env` と `docker-compose.override.yml` があれば、それも残してください。どのボリュームにも入っていません。`.env` にはシークレットが書かれています。

次のものはバックアップ不要です。

- `ingest_temp`：取り込みの一時ファイル
- `tile_api_key`：`.env` に `TILE_SERVER_API_KEY` が無いときの、api と tile-server の間のキー。なくなっても、tile-server が次の起動時に新しく作ります
- Redis（Valkey）：ログインし直しになり、実行待ちだったジョブはなくなります。定期取り込みの予定は、api の起動時にデータベースから登録し直されます
- S3 などの外の出力先に書き出したタイル：ボリュームには入っていません。出力先の側で保護してください

自分で用意したデータベースを使っている場合は、データベースを §4、ほかのボリュームを §2 の手順でバックアップします。

## 2. 同梱の構成のバックアップ

kazamap を止め、ボリュームをコピーして、起動し直します。止めるのは、データベースとほかのファイルの内容を同じ時点にそろえるためです。**データベースを動かしたまま `db_store` をコピーすると、起動できないバックアップになることがあります。**

`P` は compose のプロジェクト名です。`COMPOSE_PROJECT_NAME` で変えていなければ `kazamap` です（`docker compose ls` で確認できます）。

```bash
P=kazamap
B="$HOME/kazamap-backup/$(date +%Y%m%d-%H%M)"
umask 077
mkdir -p "$B/data" "$B/keys"

docker compose stop

for v in db_store config_store tile_config_store raster_store tile_pmtiles_store font_store import_reports; do
  docker run --rm --log-driver none --entrypoint tar -v "${P}_$v:/v:ro" valkey/valkey:9-alpine -C /v -czf - . > "$B/data/$v.tar.gz" || echo "FAILED: $v"
done
for v in key_store tile_key_store; do
  docker run --rm --log-driver none --entrypoint tar -v "${P}_$v:/v:ro" valkey/valkey:9-alpine -C /v -czf - . > "$B/keys/$v.tar.gz" || echo "FAILED: $v"
done
cp .env docker-compose.override.yml "$B/keys/" 2>/dev/null
git rev-parse HEAD > "$B/version.txt"

docker compose start
```

`FAILED` の行が出ていないことと、ファイルが読めることを確認します。

```bash
gzip -t "$B"/data/*.gz "$B"/keys/*.gz && ls -lh "$B"/*
```

- **`keys/` は `data/` と別の場所に移してください。** 一緒に置くと、バックアップを手に入れた人がシークレットを読めます
- どちらも別のマシンにコピーしてください。同じディスクに置いたバックアップは、ディスクが壊れると一緒になくなります
- `version.txt` は、バックアップを取ったときの kazamap のバージョンです。復元には同じバージョンを使います（§3）
- `--log-driver none` は、バックアップの中身がコンテナのログにも書かれるのを防ぎます。付けないと、一時的に何倍ものディスクを使います
- 必要になる前に、一度復元を試してください（§3.1）

## 3. 同梱の構成の復元

**今のボリュームの中身は置き換わります。** 今のデータも使うかもしれないときは、先にバックアップしてください（§2）。

1. バックアップと同じバージョンの kazamap を用意し（`version.txt` のコミットを `git checkout`）、`.env` と `docker-compose.override.yml` を `stack/` に戻す
2. コンテナとボリュームを、起動せずに作る

   ```bash
   docker compose down
   docker compose up --no-start --build
   ```

3. 中身を戻す

   ```bash
   P=kazamap
   B="$HOME/kazamap-backup/20260101-0300"   # 復元するバックアップ

   for f in "$B"/data/*.tar.gz "$B"/keys/*.tar.gz; do
     v=$(basename "$f" .tar.gz)
     gzip -t "$f" || { echo "BROKEN: $v"; continue; }
     docker run --rm -i --entrypoint sh -v "${P}_$v:/v" valkey/valkey:9-alpine -c 'find /v -mindepth 1 -delete && tar -C /v --numeric-owner -xzf -' < "$f" || echo "FAILED: $v"
   done
   ```

4. `BROKEN`・`FAILED` の行が出ていなければ、起動して状態を確認する

   ```bash
   docker compose up -d
   docker compose exec api kazamap status
   ```

起動した直後は、データベースの準備が終わるまで `degraded` と出ることがあります。1 分ほど待って `kazamap status` をもう一度実行し、`ok` になることを確認してください。

ログインは、バックアップを取ったときのアカウントとパスワードで行います。地図とテーブルを開いて、データがあることを確認してください。

新しいバージョンに移るときは、先に元のバージョンで復元し、そのあとバージョンを上げます（[サーバ管理のコマンド](server-cli.md) §7）。

### 3.1 動いている kazamap の横で復元を試す

プロジェクト名とポートを変えれば、動いているものに触れずに復元できます。リポジトリを別のフォルダにコピーし、その `stack/.env` に `COMPOSE_PROJECT_NAME=kazamap-restore` と、使っていないポート（`WEBUI_PORT`・`API_PORT`・`TILE_PORT`・`BUILTIN_DB_PORT`）を書きます。あとはそのフォルダで、`P=kazamap-restore` として §3 の手順を行います。

**コピーの設定は元と同じです**。定期取り込みも動き、外の出力先にも同じように書き込み、通知も送ります。確認が済んだらすぐ止めてください。そのフォルダで `docker compose down -v` を実行すると、ボリュームごと消えます。コピーのほうのフォルダにいることを確認してから実行してください。

## 4. 自分で用意したデータベース

普段の方法でバックアップしてください（Amazon RDS ならスナップショットなど）。kazamap のための特別な手順はありません。ただし、データベース全体を対象にしてください。取り込んだデータのスキーマと kazamap のスキーマは、互いを参照しています。

`pg_dump` を使う場合：

```bash
pg_dump -h <host> -U <admin user> -Fc -f kazamap.dump <database>
```

`pg_dump` にはロールが入りません。別のクラスタに戻すときは、先に同じロールを作ってください。ないと、所有者と権限が戻りません。ロールは `pg_dumpall --globals-only` で書き出せます（マネージドのデータベースでは `--no-role-passwords` を付け、パスワードは設定し直します）。

```bash
createdb -h <host> -U <admin user> <database>
pg_restore -h <host> -U <admin user> -d <database> --exit-on-error kazamap.dump
```

`pg_dump` は同梱のデータベースにも使えます。kazamap を止める必要はありません。PostgreSQL のバージョンを変えて移すときはこちらを使います。`db_store` のファイルは、同じメジャーバージョンでしか使えません。同梱のデータベースから自分のデータベースに移すときは、[データベースや Redis を別のサーバに移す](moving.md) §2 の手順で行います。

```bash
docker compose exec -T db pg_dump -U kazamap -Fc kazamap > kazamap.dump
```

`db_store` 以外のボリュームは、近い時刻に §2 の手順で取ってください。復元したデータベースの接続先が変わったときは、システム設定で接続を変えます（[システム設定](system-settings.md) §2）。
