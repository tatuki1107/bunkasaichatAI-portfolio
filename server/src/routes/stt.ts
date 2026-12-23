import { Router, Request, Response } from 'express';
import multer from 'multer';
import axios from 'axios';
import FormData from 'form-data';

const router = Router();

// メモリ内でファイルを処理
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB制限
});

// STTエンドポイント（faster-whisperサーバーと連携）
router.post('/', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '音声ファイルが必要です' });
    }

    const sttUrl = process.env.STT_URL || 'http://127.0.0.1:5001';

    // FormDataを作成してSTTサーバーに送信
    const formData = new FormData();
    formData.append('audio', req.file.buffer, {
      filename: 'audio.wav',
      contentType: req.file.mimetype
    });

    const response = await axios.post(`${sttUrl}/transcribe`, formData, {
      headers: formData.getHeaders(),
      timeout: 30000 // 30秒タイムアウト
    });

    res.json({
      text: response.data.text,
      language: response.data.language || 'ja',
      timestamp: new Date().toISOString()
    });

  } catch {
    res.status(502).json({ error: 'stt の処理に失敗しました' });
  }
});

export default router;
