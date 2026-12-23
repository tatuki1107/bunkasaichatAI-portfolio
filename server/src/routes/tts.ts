import { Router, Request, Response } from 'express';
import axios from 'axios';

const router = Router();

// TTSエンドポイント（VOICEVOX Engineと連携）
router.post('/', async (req: Request, res: Response) => {
  try {
    const { text, speaker = process.env.VOICEVOX_SPEAKER_ID || '2' } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'テキストが必要です' });
    }

    const voicevoxUrl = process.env.VOICEVOX_URL || 'http://127.0.0.1:50021';

    // 音声合成クエリ生成
    const queryResponse = await axios.post(
      `${voicevoxUrl}/audio_query`,
      {},
      {
        params: {
          text: text,
          speaker: speaker
        }
      }
    );

    // 音声合成
    const synthesisResponse = await axios.post(
      `${voicevoxUrl}/synthesis`,
      queryResponse.data,
      {
        params: {
          speaker: speaker
        },
        responseType: 'arraybuffer'
      }
    );

    // WAVファイルとして返却
    res.set({
      'Content-Type': 'audio/wav',
      'Content-Length': synthesisResponse.data.length
    });
    res.send(Buffer.from(synthesisResponse.data));

  } catch {
    res.status(502).json({ error: 'tts の処理に失敗しました' });
  }
});

// 利用可能な話者リストを取得
router.get('/speakers', async (req: Request, res: Response) => {
  try {
    const voicevoxUrl = process.env.VOICEVOX_URL || 'http://127.0.0.1:50021';
    const response = await axios.get(`${voicevoxUrl}/speakers`);

    res.json(response.data);
  } catch {
    res.status(502).json({ error: 'tts の処理に失敗しました' });
  }
});

export default router;
