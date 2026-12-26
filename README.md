# Gene Research / Sequence Workbench

[![CI](https://github.com/light-suzuki/Gene-research/actions/workflows/ci.yml/badge.svg)](https://github.com/light-suzuki/Gene-research/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/light-suzuki/Gene-research?sort=semver)](https://github.com/light-suzuki/Gene-research/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)


A local-first sequence analysis GUI for Windows. The browser and React frontend run on Windows; FastAPI, NCBI BLAST+, and Primer3 run in WSL2 Ubuntu. Your genomes and BLAST databases stay on your computer.

Windows向けのローカル配列解析GUIです。ブラウザとReact frontendはWindows、FastAPI・NCBI BLAST+・Primer3はWSL2 Ubuntuで動きます。ゲノムとBLAST DBは利用者のPC内に置きます。

## 画面の使い方 / Navigation

上段の「配列」「プライマー」「マーカー」「BLAST」で作業を選び、下段でツールを切り替えます。
同じウィンドウで別のグループから戻ると、最後に使ったツールと入力内容が残っています。
「配列」のワークフローからは、入力を別のツールへ送れます。右上の「？」で使い方と環境を確認できます。

Choose Sequence, Primers, Markers or BLAST in the top bar, then select a tool below.
Switching groups keeps each tool's input and returns to the last tool used in that group.
The Workflow view under Sequence sends input to other tools. Open **?** for help and environment details.

## 同じ配列を複数の方法で調べる / Following a sequence across analyses

BLAST検索、既存プライマーの確認、マーカー設計を同じローカル作業環境から使えます。プライマー設計は組み込みの `primerblast-oss` を呼び出し、GUIとCLIが共通の解析結果を扱います。配列相同性を示すヒットと、プライマーペアが作り得る産物は別々の根拠として確認できます。

Search a local reference, inspect an existing primer pair, and design markers in one workbench. The GUI and CLI use the embedded primer engine and share its evidence. Inspect the alignment for a homology question and the paired product for a PCR question. [Worked examples and implementation](backend/bioapi/tests/test_embedded_primer_engine.py)

## Features / 機能

Workbench is the upper application for breeding and gene-research workflows.
It embeds [PrimerBLAST OSS](https://github.com/light-suzuki/primerblast-oss) as a
Python library for PCR design and specificity; no second Primer web server is needed.
See [the responsibility boundary](docs/WORKBENCH_ARCHITECTURE.md).

Workbenchは育種・遺伝子研究の流れをまとめる上位アプリです。PrimerBLAST OSSを
内部ライブラリとして使い、PCR設計・特異性確認を担当させます。

- Sequence summary, GC, ORF, restriction sites, and SeqViz
- Primer3 primer design and local specificity checks
- Local BLAST and alignment inspection
- CDS/exon and sequencing-primer workflows
- Existing-primer lookup and predicted amplicons
- BLAST database registration
- CAPS marker candidate design
- Japanese/English UI selector

## Requirements / 必要条件

- Windows 10 or 11
- WSL2 with Ubuntu
- Node.js 20 or newer on Windows
- In WSL: Python 3, `python3-venv`, NCBI BLAST+, Primer3, and `netcat-openbsd`
- At least one user-supplied FASTA/BLAST database for BLAST workflows

Windows版Primer3はサポートしません。Primer3は安定したWSL版だけを使用します。

## Clean installation / 新規環境への導入

Open PowerShell:

```powershell
wsl --install -d Ubuntu
```

Restart Windows if requested, open Ubuntu once, create its Linux user, then install the backend tools:

```powershell
wsl -d Ubuntu -- bash -lc "sudo apt update && sudo apt install -y python3 python3-venv ncbi-blast+ primer3 netcat-openbsd"
```

Clone and start:

```powershell
git clone https://github.com/light-suzuki/Gene-research.git
cd Gene-research
.\start_windows.bat
```

The first start runs `npm ci`, creates the Python environment at
`~/.sequence_workbench/venvs/bioapi` inside WSL, installs Python packages,
starts the WSL backend on port 8000, starts the Windows UI on port 5173, and
opens <http://127.0.0.1:5173/>.

初回起動は依存関係を自動導入するため時間がかかります。Python仮想環境はリポジトリ内や
Windowsファイルシステムではなく、WSLの `~/.sequence_workbench/venvs/bioapi` に作成されます。

Stop all processes started by the launcher:

```powershell
.\stop_windows.ps1
```

## Use your own genome / 手持ちゲノムを使う

Store the genome outside this repository. Build the indexes in WSL under the
default database directory, then reload the list in **DB Manager**.

```bash
mkdir -p ~/.sequence_workbench/blast_databases
makeblastdb \
  -in ~/sequence-workbench-data/my_genome.fa \
  -dbtype nucl \
  -out ~/.sequence_workbench/blast_databases/my_genome
```

Select `my_genome` from the list. The full WSL prefix is:

```text
/home/<your-wsl-user>/.sequence_workbench/blast_databases/my_genome
```

For a different index directory, set `BLAST_DATABASES_DIR` in `.env.wsl` and
restart. For protein databases use `-dbtype prot`.

WSLの既定フォルダに索引を作成し、DB管理で一覧を再読み込みします。
別の場所を使う場合は、`.env.wsl` の `BLAST_DATABASES_DIR` に索引のあるフォルダを指定して再起動します。

## Optional configuration / 任意設定

Copy the WSL example only when tools or data are outside their default paths:

```powershell
Copy-Item backend\bioapi\.env.wsl.example backend\bioapi\.env.wsl
```

Values in `.env.wsl` must be Linux paths such as `/usr/bin/primer3_core` or
`/home/user/blastdb`. A Windows path such as `C:\data` is rejected at startup.

## Architecture / 構成

```text
Windows browser
  -> React/Vite UI       127.0.0.1:5173
  -> localhost proxy     127.0.0.1:8000
       -> WSL FastAPI    0.0.0.0:8000 inside WSL
            -> primer3_core
            -> blastn / blastp / makeblastdb
            -> user-supplied data outside this repository
```

The proxy exists because Windows-to-WSL localhost forwarding differs between
Windows/WSL configurations. The API rejects non-loopback Host headers by default.

## Focused repositories / 機能別repo

- [SequenceInspector](https://github.com/light-suzuki/SequenceInspector) — offline browser-only sequence checks
- [LocalBlastWorkbench](https://github.com/light-suzuki/LocalBlastWorkbench) — BLAST, BLAST-OR, and DB management
- [PrimerWorkbench](https://github.com/light-suzuki/PrimerWorkbench) — primer design, specificity checks, and primer lookup
- [MarkerWorkbench](https://github.com/light-suzuki/MarkerWorkbench) — CDS/exon, sequencing-primer, and CAPS workflows

These are real source-level distributions. They contain only their relevant
top-level UI panels instead of hiding the other tabs at runtime.

各repoは表示だけを隠した複製ではなく、不要なトップレベルパネルをソースから除いた配布版です。

### Sync check / 同期チェック

focused repo の共通ファイル（backend / tools / launcher / security-critical な箇所）が
親と同一であることは、`tools/check-focused-distributions.mjs` で機械的に検証できます。
意図的な差分（`focusedTabs.ts`、repo 固有 README など）は
`tools/focused-distributions.json` の allowlist に理由つきで記録されており、
false positive にはなりません。

各製品の `App.tsx` と `styles.css` は個別に管理します。共通パネルの変更に新しいスタイルが必要な場合は、
該当する製品の CSS にも反映してください。同期スクリプトはこの2ファイルを上書きしません。

Each distribution owns its navigation and stylesheet. When shared panels need new styling,
apply those rules to each affected distribution. Sync preserves its `App.tsx` and `styles.css`.

```powershell
node tools\check-focused-distributions.mjs              # drift チェック（一時領域に shallow clone）
node tools\check-focused-distributions.mjs --self-test  # fixture による動作確認
node tools\check-focused-distributions.mjs --record     # 同期後に source revision を manifest へ記録
```

exit code 0 = 同期済み / 1 = drift あり。親側で共通ファイルを変更したら、各 focused repo へ
反映し、`--record` で parentRevision / revision を更新してください。CI は毎週月曜に
このチェックを実行します（`.github/workflows/focused-distributions.yml`）。

改行だけが異なるときは、両方のファイルを Git に登録したときの内容が一致する場合に限り同一と判定します。
チェックは毎回専用の一時フォルダで行います。チェックや同期に `--work-dir` を指定する場合は専用フォルダを使ってください。
未コミットの変更、未追跡ファイル、Git の無視対象ファイルやローカルだけのコミットが残る場合は、新しいフォルダを指定してください。

## Verification / 検証

Frontend:

```powershell
npm --prefix frontend\workbench ci
npm --prefix frontend\workbench run typecheck
npm --prefix frontend\workbench run build
npm --prefix frontend\workbench audit --audit-level=moderate
```

Backend in WSL:

```powershell
wsl -d Ubuntu -- bash -lc "cd '$(wslpath -u '$PWD')/backend/bioapi' && ~/.sequence_workbench/venvs/bioapi/bin/python -m pytest"
```

Runtime:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8000/blast/local_dbs
```

## Troubleshooting / トラブルシュート

| Symptom / 症状 | Action / 対処 |
| --- | --- |
| `WSL2 with Ubuntu is required` | Run `wsl --install -d Ubuntu`, reboot if requested, and open Ubuntu once |
| `python3 not found` | Install the listed apt packages in Ubuntu |
| Primer3 is unavailable | Run `wsl which primer3_core`; do not install the Windows build |
| BLAST DB is not listed | Check the WSL index directory and `BLAST_DATABASES_DIR`, then reload the list |
| Port 5173 or 8000 is in use | Stop the process using that port, or run this repo's `stop_windows.ps1` |
| Startup fails | Read `.runtime\backend.error.log`, `proxy.error.log`, and `frontend.error.log` |
| Browser shows an old UI | Stop, delete `frontend\workbench\node_modules\.vite`, and start again |

## Clean removal / 完全削除

Run `stop_windows.ps1`, then delete the clone. The WSL environment in
`~/.sequence_workbench/venvs/bioapi` and local database files may be shared by
other Workbench installations. Check their use and back up research data before
removing any of those files.

## Privacy and repository hygiene / プライバシー

No genome, BLAST database, private accession, API key, machine-specific absolute
path, or research result is bundled. Runtime files, `.env.wsl`, dependencies,
and logs are ignored by Git. The default workflow makes no cloud upload.

ゲノム、研究固有ID、配列、個人パス、APIキー、解析結果は同梱していません。通常利用で外部へアップロードしません。

## License, citation, and contributors

MIT License. Citation metadata is in [CITATION.cff](CITATION.cff). Contributors
and AI assistance are documented in [CONTRIBUTORS.md](CONTRIBUTORS.md).
