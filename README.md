# PITCH NOTE

マリノスを例にした、非公式のサッカー戦術学習アプリ。選手を操作するミニゲーム、動く戦術図、クイズで、試合の見方を練習できます。

- **大人**　入門12回と中級12回。選手をタップすると役割を確認できます。
- **こども**　7歳向けの12回。かな中心の説明と少人数の戦術図を使います。対応するブラウザでは日本語で読み上げます。
- **学習の流れ**　全36回。3つの場面で動きを追い、基本と応用の2問を解きます。全72問で選択肢の順をランダムにし、正解の理由を示します。
- **保存**　同じブラウザのローカルストレージにコース別の進捗を記録します。端末間の同期やログインはありません。ブラウザのサイトデータを削除すると記録も消えます。

## プレイ

[大人の5本](https://deepfunk45.github.io/pitch-note/#play/intro/mix) ／ [こどもの5本](https://deepfunk45.github.io/pitch-note/#play/kids/mix)

- 黄色の▼が操作する選手です。行き先をタップするか、左のスティックを動かします。青の味方をタップしてパス、ゴールの隅をタップしてシュート。パスが通ると操作する選手が替わります。移動やキックが終わると、次の操作まで試合の時間が止まります。
- キーボードでは矢印か WASD で移動、X でパス、Z でシュート、R で再スタート。オフサイドの練習では X でパスを呼び、守備では Z で寄せます。方向を聞かれたら上下キーで選べます。
- GKとの1対1、2対1、パスコース、ワンツー、サイドチェンジ、カウンター、3人目の動き、オフサイド、守備の9種類。選手も場面も架空です。レッスンの「マリノスの実例」では公式記録のある5つの得点を紹介しています。
- 「おまかせ」は5本ずつ。苦手な場面や復習時期のテーマを優先し、直前の2種類は外します。テーマを指定して練習することもできます。失敗したら同じ配置をやり直すか、次の配置へ進めます。
- 各テーマで成功するたびに星が1つ増え、3つで満点です。再挑戦時も記録できます。星が付くと守備の速さが変わり、2人からのパス先選びやGKとの1対1でボタンを使うと、狙いを自分で選ぶようになります。星は成功回数の目安です。
- 成功後は翌日が復習の目安です。復習日に成功すると次は3日後、7日後、以降は14日後に優先されます。失敗した場合は間隔をリセットします。大人とこどもの記録は別々です。
- オフサイドは専用練習で、パスを出した瞬間の位置をもとに受け手がボールに触れたときに判定します。身体の位置は足元の点で代表しています。他の練習は課題に集中できるよう、オフサイドやファウル等の判定を省略しています。

## 図と復習の使い方

- 黄色の矢印は選手、白い点線の矢印はボールを表します。青が右に攻めるため、画面の上が青の左サイドです。図は必要な選手だけを表示し、戦術の設問は図の条件を前提とします。
- [オフサイド](https://deepfunk45.github.io/pitch-note/#learn/intro/3)は、同じパスでも蹴った瞬間の位置を4通りに変えて判定を比べられます。[こどもの2対1](https://deepfunk45.github.io/pitch-note/#learn/kids/6)では、守る選手の位置を変えてパスとドリブルを選びます。
- 2問とも正解したらクリア。以前の正解は基本問題の記録として残し、応用が未回答のときは一覧に「½」を表示します。間違えた問題はその場で解き直せます。
- 初回の復習は翌日です。正解したら3日後、その次は7日後に出題します。これはこのアプリで選んだ間隔です。間違えた場合は解き直した翌日から再開します。ブラウザの日付を使い、外部には通知しません。
- 復習では、選択肢を見る前にどこを見たか声に出してみましょう。実際の試合でも同じ動きが見つかるか、各回の「観戦のヒント」で確かめられます。

## 開発

HTML、CSS、JavaScript と SVG で構成しています。ビルドや依存パッケージのインストールは不要です。

```sh
node test.mjs
node game-test.mjs
python3 -m http.server 8000 --bind 127.0.0.1
```

[ローカルで開く](http://127.0.0.1:8000/) 。テストは全場面と設問の座標、選択肢を入れ替えた採点、子ども向け表記、旧版の進捗の引き継ぎ、復習日、参照ファイルと構文を確認します。

ゲームのテストでは大人とこども、9テーマ、各300配置、星0〜3個の計21,600通りでクリアできる経路を確認します。反則や失敗の判定、復習日、記録の分離も検証します。

## 教材を編集する

ゲームの進行は `match.js`、選手とボールの動きは `soccer.js`、目標、ヒント、復習の優先順位は `playbook.js` にあります。描画は `arena.js`、`players.js`、`stadium.js` が担当します。

`intro.js` が入門、`advanced.js` が中級、`kids.js` がこども向けです。各回の `steps` と `balls` と `routes` が同じ3場面に対応します。選手はラベル、チーム（0がマリノス）、3場面の座標の順です。左上を原点に、右方向と下方向をそれぞれ0〜100で表します。`correct` はAが0、Bが1です。用語は `terms.js`、戦術図は `pitch.js`、画面は `app.js`、採点と復習は `practice.js` を参照してください。

各設問の `frame` は0から2で、判断に使う場面を指定します。応用問題は `transfer` に記述します。`moves` は選手の配列内の番号と新しい座標、`extra` は追加の選手、`ball` は変更後のボール位置です。配置を変えた場合、元の矢印は表示しません。

## GitHub Pages

`main` ブランチのルートを配信する構成です。URL のハッシュで各ページを切り替えるため、サブディレクトリへの配置やレッスンへの直接リンクにも対応しています。

- [大人の入門編](https://deepfunk45.github.io/pitch-note/#learn/intro/1)
- [大人の中級編](https://deepfunk45.github.io/pitch-note/#learn/advanced/1)
- [こども](https://deepfunk45.github.io/pitch-note/#learn/kids/1)

## 内容の確認に使った資料

- 競技規則　IFAB [第10条 得点](https://www.theifab.com/laws/latest/determining-the-outcome-of-a-match/)・[第11条 オフサイド](https://www.theifab.com/laws/latest/offside/)
- 攻撃の選択　FIFA Training Centre [2対1](https://www.fifatrainingcentre.com/en/practice/training-perspectives/2v1/attacking-down-the-centre.php)・[3人目の動き](https://www.fifatrainingcentre.com/en/game/game-analysis/in-possession/third-player-combinations.php)
- 位置と役割　Coaches’ Voice [ハーフスペース](https://learning.coachesvoice.com/cv/half-spaces-football-tactics-explained/)・[6番](https://learning.coachesvoice.com/cv/number-six-position-role-in-football/)・[8番](https://learning.coachesvoice.com/cv/number-8-football-tactics-henderson-kroos-modric-iniesta/)
- 図と説明を組み合わせ、間隔を空けて思い出す練習　米国教育省教育科学研究所 [Organizing Instruction and Study to Improve Student Learning](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/20072004.pdf)
