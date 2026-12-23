import 'dotenv/config';
import express, { ErrorRequestHandler } from 'express';
import cors from 'cors';
import chat from './routes/chat';
import stt from './routes/stt';
import tts from './routes/tts';

const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());
app.get('/health', (_, res) => res.json({ status: 'ok' }));
app.use('/api/chat', chat);
app.use('/api/stt', stt);
app.use('/api/tts', tts);
const handleError: ErrorRequestHandler = (_err, _req, res, _next) => {
  res.status(400).json({ error: '入力を確認してください' });
};
app.use(handleError);
app.listen(Number(process.env.PORT || 8787), '127.0.0.1');
