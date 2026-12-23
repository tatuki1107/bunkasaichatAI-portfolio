# ユイ | 文化祭で話せる3Dキャラクター

文化祭の展示として、マイクに話しかけると、キャラクターが声と動きで応えるアプリを個人で開発しました。来場者がキーボードを使わずに、短い会話を楽しめるように設計しています。

## 声から動きまで

```mermaid
flowchart LR
  A[ブラウザで発話を検出] --> B[faster-whisper]
  B -->|日本語テキスト| C[GPT-4o-mini]
  C -->|返答本文| D[VOICEVOX]
  C -->|感情タグ| E[Babylon.js]
  D --> F[ブラウザで音声再生]
  E --> F
```

| 課題 | 実装 |
| --- | --- |
| 周囲の物音で録音が始まりやすい | [Web Audio API で音量を平滑化](client/src/components/ChatInterface.tsx)し、[音声認識でも無音区間を除去](stt_server/app.py)します。 |
| 長い回答は聞き取りにくい | [対話 API](server/src/routes/chat.ts) で回答を原則1〜2文にするよう指示し、感情タグを取り除いてから音声合成に渡します。 |
| 返答に合った動きをつけたい | [3Dシーン](client/src/components/YuiScene.tsx) で感情と発話状態に応じてモデルのアニメーションを切り替えます。 |

## ローカルで試す

Node.js 22、Python 3.11、マイク対応ブラウザを想定しています。各コマンドはリポジトリ直下から別々の端末で実行します。

1. **音声認識**　Python の仮想環境で `python -m pip install -r stt_server/requirements.txt` を実行し、`python stt_server/app.py` で起動します。初回はモデルのダウンロードが必要です。
2. **音声合成**　VOICEVOX ENGINE をローカルのポート 50021 で起動します。標準設定は VOICEVOX:四国めたん です。
3. **API**　`server/.env.example` を `server/.env` にコピーして `OPENAI_API_KEY` を設定します。`cd server` → `npm ci` → `npm run build` → `npm start` の順に実行します。
4. **画面**　`cd client` → `npm ci` → `npm run dev` の順に実行し、[localhost:5173](http://localhost:5173) を開きます。マイクをオンにして「どんな仕組みで動くの？」と話しかけてみてください。もう一度押すとマイクが停止します。

展示用の3Dモデルは同梱していません。モデルがない場合は簡易オブジェクトを表示します。アニメーションを試す場合は対応する GLB を `client/public/models/yui.glb` に配置してください。

## データの扱い

公開版は一問一答形式です。マイクをオンにすると発話を自動検出します。音声はローカルで文字に変換し、今回の発話文を OpenAI API に送信します。利用料金が発生します。個人情報を含む発話は避けてください。

アプリには会話のファイル保存、ログ閲覧 API、外部通知の機能を含めていません。画面に残った応答は利用者が交代する前にページの再読み込みで消してください。ローカルでの動作確認を想定しており、サービスを直接インターネットに公開するための認証機能はありません。
