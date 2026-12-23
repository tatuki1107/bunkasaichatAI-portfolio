#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AI受付アプリ「ユイ」 STTサーバー
faster-whisperを使用した音声認識API
"""

from flask import Flask, request, jsonify

from faster_whisper import WhisperModel
import os
from io import BytesIO
import logging

# ロギング設定
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 11 * 1024 * 1024

# Whisperモデルの初期化
# モデルサイズ: tiny, base, small, medium, large-v2, large-v3
# CPU環境では"small"、GPU環境では"medium"または"large-v3"を推奨
MODEL_SIZE = os.getenv("WHISPER_MODEL_SIZE", "small")
DEVICE = os.getenv("WHISPER_DEVICE", "cpu")  # "cuda" for GPU
COMPUTE_TYPE = "int8" if DEVICE == "cpu" else "float16"

logger.info(f"🎤 Whisperモデルを読み込み中... (size={MODEL_SIZE}, device={DEVICE})")
model = WhisperModel(MODEL_SIZE, device=DEVICE, compute_type=COMPUTE_TYPE)
logger.info("✅ Whisperモデル読み込み完了")


@app.route('/health', methods=['GET'])
def health_check():
    """ヘルスチェックエンドポイント"""
    return jsonify({
        'status': 'ok',
        'message': 'STTサーバー稼働中',
        'model': MODEL_SIZE,
        'device': DEVICE
    })


@app.route('/transcribe', methods=['POST'])
def transcribe():
    """
    音声ファイルを受け取り、テキストに変換する

    Request:
        - audio: 音声ファイル（WAV, MP3, M4A等）

    Response:
        {
            "text": "変換されたテキスト",
            "language": "ja",
            "segments": [...] (オプション)
        }
    """
    try:
        # ファイルの取得
        if 'audio' not in request.files:
            return jsonify({'error': '音声ファイルが必要です'}), 400

        audio_file = request.files['audio']

        if audio_file.filename == '':
            return jsonify({'error': 'ファイルが選択されていません'}), 400

        audio = BytesIO(audio_file.read())
        # Whisperで音声認識
        # VADフィルター有効化（無音部分を除去して精度向上）
        # initial_promptで文脈を与えて精度向上
        segments, info = model.transcribe(
            audio,
            language="ja",  # 日本語指定
            beam_size=10,  # ビームサイズを増やして精度向上（5→10）
            vad_filter=True,  # VADフィルター有効化
            vad_parameters={
                "threshold": 0.5,  # 音声判定の閾値
                "min_speech_duration_ms": 250,  # 最小音声長（ミリ秒）
                "min_silence_duration_ms": 500  # 最小無音長（ミリ秒）
            },
            initial_prompt="こんにちは。文化祭の展示について質問があります。AIについて教えてください。すごいですね。ありがとうございます。",  # 文脈を与える
            temperature=0.0,  # より決定的な認識（0.0-1.0）
            condition_on_previous_text=False  # 前のテキストに依存しない（短い発話向け）
        )

        # セグメントからテキストを抽出
        segments_list = list(segments)
        full_text = " ".join([segment.text for segment in segments_list])

        # レスポンス
        response = {
            'text': full_text.strip(),
            'language': info.language,
            'language_probability': info.language_probability,
            'duration': info.duration
        }

        # 詳細セグメント情報（オプション）
        if request.args.get('include_segments') == 'true':
            response['segments'] = [
                {
                    'text': seg.text,
                    'start': seg.start,
                    'end': seg.end
                }
                for seg in segments_list
            ]

        return jsonify(response)

    except Exception:
        return jsonify({'error': '音声認識に失敗しました'}), 500


@app.route('/models', methods=['GET'])
def list_models():
    """利用可能なモデル一覧"""
    return jsonify({
        'current_model': MODEL_SIZE,
        'available_models': ['tiny', 'base', 'small', 'medium', 'large-v2', 'large-v3'],
        'device': DEVICE
    })


if __name__ == '__main__':
    port = int(os.getenv('PORT', 5001))
    app.run(host='127.0.0.1', port=port, debug=False)
