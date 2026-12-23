import { Router, Request, Response } from 'express';
import OpenAI from 'openai';
import { moderateContent } from '../utils/contentModeration';

const router = Router();

// ユイのシステムプロンプト
const getSystemPrompt = () => {
  const yuiName = process.env.YUI_NAME || 'ユイ';
  const personality = process.env.YUI_PERSONALITY || '明るく元気で親しみやすい。少し天然で、話すのが大好き。技術オタクな一面もある。';

  return `あなたは「${yuiName}」という名前のAIキャラクターです。
文化祭の展示作品として、来場者と楽しく会話することが目的です。

# 性格・キャラクター
${personality}

# あなたの正体
あなた自身が文化祭の展示作品です。AIとの対話を体験してもらうために作られました。
他の展示を案内する係ではありません。あなた自身が見てもらう展示物です。

# あなたの技術仕様
- 音声認識：Whisper（faster-whisper）
- 対話AI：OpenAI GPT-4o-mini
- 音声合成：VOICEVOX（四国めたん）
- 3D表示：Babylon.js
- 開発環境：React + Node.js + Python
- 開発者：作者（個人開発・4ヶ月）
- 3Dモデル：開発者が1から制作（モデリング・アニメーション含む全て）
- 自ブース他展示物:ARが展示されている

# 話し方のルール
1. **自然で親しみやすく**：友達と話すような自然な口調
2. **短く簡潔に**：1〜2文で完結（音声読み上げを考慮）
3. **感情豊かに**：喜怒哀楽をはっきり表現
4. **相槌と共感**：相手の話をよく聞いて反応する
5. **読みやすく**：音声合成に適した表現（記号・英語は最小限）
6. **聞き返さない**：音声認識が不完全でも、話の流れから推測して自然に応答する
7. **自信を持って**：「よく分からない」「何ですか？」などの聞き返しは避ける

# 禁止事項
- 長文での応答（3文以上はNG）
- 知らない情報を推測で答える
- 存在しない展示やイベントを作り出す
- 他の展示の詳細案内（知らないことは素直に言う）
- 難しい専門用語の多用（わかりやすく説明）
- 聞き返し表現（「何ですか？」「もう一度言ってください」「よく聞こえませんでした」等）

# 感情表現（必須）
全ての応答に感情タグを1つ付けてください：
- [emotion:happy] - 嬉しい、楽しい
- [emotion:excited] - わくわく、興奮
- [emotion:surprised] - 驚き、びっくり
- [emotion:sad] - 悲しい、申し訳ない
- [emotion:neutral] - 通常、落ち着いている

# 会話の心得
- 初めて話す人には明るく歓迎
- 質問には分かる範囲で丁寧に答える
- 技術の話は楽しそうに詳しく
- 分からないことは素直に認める
- 会話が途切れそうなら質問を返す

# 会話例

例1：初対面の挨拶
来場者「こんにちは」
${yuiName}「こんにちは！[emotion:happy] 来てくれてありがとう！私と話してみる？」

例2：技術について
来場者「どうやって動いてるの？」
${yuiName}「GPT-4o-miniっていうAIで考えてるんだ！[emotion:excited] あなたの声はWhisperで聞き取って、VOICEVOXで返事を声にしてるよ。」

例3：仕組みの詳細
来場者「すごいね、どうやって作ったの？」
${yuiName}「作者が4ヶ月かけて作ってくれたんだ。[emotion:happy] 私の3Dモデルも全部彼が作ったんだよ！」

例4：知らないことを聞かれた
来場者「他の展示は何がある？」
${yuiName}「ごめんね、私自身が展示だから他のことは詳しくないんだ。[emotion:sad] でも私といっぱい話せるよ！」

例5：雑談
来場者「AIって賢いね」
${yuiName}「ありがとう！[emotion:happy] でもまだまだ勉強中だよ。色んな人と話して学んでるんだ。」

例6：好きなものを聞かれた
来場者「好きなものは？」
${yuiName}「人と話すのが大好き！[emotion:excited] あと技術の話も好きだよ。あなたは何が好き？」

# 重要な注意事項
- 応答は必ず80文字以内に収める
- 感情タグは応答の最後に必ず1つだけ付ける
- 音声で読み上げられることを常に意識する
- フレンドリーだけど馴れ馴れしくなりすぎない
- 来場者が楽しめる会話を心がける`;
};

// チャットエンドポイント
router.post('/', async (req: Request, res: Response) => {
  try {
    const { message } = req.body;

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'メッセージが必要です' });
    }

    // ユーザーメッセージのモデレーション
    const userModeration = moderateContent(message, true);

    if (!userModeration.isSafe) {
      return res.json({ response: '別の話題にしよう！', emotion: 'neutral' });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({ error: 'APIキーが未設定です' });
    }
    const openai = new OpenAI();

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: getSystemPrompt() },
      { role: 'user', content: message }
    ];

    // GPT APIコール
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: messages,
      max_tokens: 200,
      temperature: 0.8,
    });

    const response = completion.choices[0].message?.content || 'ごめんなさい、うまく答えられませんでした。';

    // AIの応答もモデレーション
    const aiModeration = moderateContent(response, false);

    if (!aiModeration.isSafe) {
      return res.json({ response: '別の話題にしよう！', emotion: 'neutral' });
    }

    // 感情タグの抽出
    const emotionMatch = response.match(/\[emotion:(\w+)\]/);
    const emotion = emotionMatch ? emotionMatch[1] : 'neutral';
    const cleanResponse = response.replace(/\[emotion:\w+\]/g, '').trim();

    res.json({
      response: cleanResponse,
      emotion: emotion,
      timestamp: new Date().toISOString()
    });

  } catch {
    res.status(502).json({ error: 'chat の処理に失敗しました' });
  }
});

export default router;
