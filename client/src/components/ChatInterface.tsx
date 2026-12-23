import { useState, useRef, useEffect } from 'react'
import axios from 'axios'
import './ChatInterface.css'

interface ChatInterfaceProps {
  onEmotionChange: (emotion: string) => void
  onSpeakingChange: (speaking: boolean) => void
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8787'

function ChatInterface({ onEmotionChange, onSpeakingChange }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [isRecording, setIsRecording] = useState(false)
  const [statusMessage, setStatusMessage] = useState('マイクを押すと発話を文字に変換し、OpenAI に送信します')
  const [statusType, setStatusType] = useState<'idle' | 'listening' | 'processing' | 'speaking' | 'error'>('idle')
  const [isMicActive, setIsMicActive] = useState(false)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const silenceTimerRef = useRef<number | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const recordingAnalyserRef = useRef<AnalyserNode | null>(null)
  const maxRecordingTimeRef = useRef<number | null>(null)
  const isMicActiveRef = useRef<boolean>(false) // refで管理
  const isRecordingRef = useRef<boolean>(false) // 録音状態もrefで管理
  const isProcessingRef = useRef<boolean>(false) // 処理中もrefで管理
  const messagesEndRef = useRef<HTMLDivElement | null>(null) // 自動スクロール用

  // メッセージが更新されたら自動スクロール
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages])

  // マイク初期化（常時オープン）
  const initializeMicrophone = async () => {
    try {
      console.log('🎤 マイク初期化を開始...')
      // マイクゲインを上げる設定を追加
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true // 自動ゲイン調整を有効化
        }
      })
      streamRef.current = stream
      console.log('✅ マイクストリーム取得成功')

      // 音声レベル検出用のAudioContextを作成
      const audioContext = new AudioContext()
      const analyser = audioContext.createAnalyser()
      const microphone = audioContext.createMediaStreamSource(stream)

      // ゲインノードを追加して音量を増幅
      const gainNode = audioContext.createGain()
      gainNode.gain.value = 2.0 // 音量を2倍に増幅

      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.8

      // マイク → ゲイン → アナライザー
      microphone.connect(gainNode)
      gainNode.connect(analyser)

      audioContextRef.current = audioContext
      analyserRef.current = analyser

      console.log('✅ AudioContext初期化完了（ゲイン: 2.0倍）')

      isMicActiveRef.current = true // refを更新
      setIsMicActive(true)
      setStatusMessage('✅ マイク準備完了')
      setStatusType('idle')

      // 音声検出ループ開始
      detectVoiceActivity()
      console.log('✅ 音声検出ループ開始（閾値: 3）')
    } catch (error) {
      console.error('❌ マイクエラー:', error)
      setStatusMessage('❌ マイクへのアクセスが拒否されました')
      setStatusType('error')
    }
  }

  // 音声アクティビティ検出（VAD）
  const detectVoiceActivity = () => {
    if (!analyserRef.current) {
      console.error('❌ analyserRef.current が null です')
      return
    }

    const analyser = analyserRef.current
    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    let frameCount = 0
    let lastRecordingTime = 0 // 最後に録音した時刻
    const RECORDING_COOLDOWN = 3000 // 録音後3秒間は次の録音を開始しない（クールダウン）

    // 音量の移動平均を計算（スムージング）
    const volumeHistory: number[] = []
    const HISTORY_SIZE = 5 // 過去5フレームの平均

    const checkAudioLevel = () => {
      // refを使ってチェック（stateではなく）
      if (!isMicActiveRef.current) {
        console.log('🔇 マイクが非アクティブ - 音声検出停止')
        return
      }

      analyser.getByteFrequencyData(dataArray)

      // 平均音量を計算
      const average = dataArray.reduce((a, b) => a + b) / bufferLength

      // 音量履歴に追加
      volumeHistory.push(average)
      if (volumeHistory.length > HISTORY_SIZE) {
        volumeHistory.shift()
      }

      // 移動平均を計算（スムージング）
      const smoothedAverage = volumeHistory.reduce((a, b) => a + b, 0) / volumeHistory.length

      // デバッグ: 3秒ごとに音量レベルを表示（頻度を下げる）
      frameCount++
      if (frameCount % 180 === 0) {
        console.log('🔊 音量レベル:', smoothedAverage.toFixed(2), '(生値:', average.toFixed(2), ')')
      }

      // 閾値を超えたら録音開始（音声検出）
      const VOICE_THRESHOLD = 100 // はっきりとした音声のみ検出
      const now = Date.now()

      // クールダウン期間中は録音しない
      if (now - lastRecordingTime < RECORDING_COOLDOWN) {
        requestAnimationFrame(checkAudioLevel)
        return
      }

      // スムージングされた音量で判定（安定した検出）
      if (smoothedAverage > VOICE_THRESHOLD && !isRecordingRef.current && !isProcessingRef.current) {
        console.log('🎤 音声検出！ (平均:', smoothedAverage.toFixed(2), '生値:', average.toFixed(2), ') - 録音開始')
        lastRecordingTime = now
        startRecording()
      }

      requestAnimationFrame(checkAudioLevel)
    }

    checkAudioLevel()
  }

  // 録音中の無音検出
  const detectSilenceWhileRecording = () => {
    if (!recordingAnalyserRef.current) {
      console.error('❌ recordingAnalyserRef.current が null です')
      return
    }

    const analyser = recordingAnalyserRef.current
    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    let silenceDuration = 0
    const SILENCE_THRESHOLD = 80 // 無音と判定する閾値（騒がしい会場用に高めに設定）
    const SILENCE_DURATION = 2000 // 2秒間無音が続いたら停止（ミリ秒）
    const CHECK_INTERVAL = 100 // 100msごとにチェック
    const MIN_RECORDING_TIME = 800 // 最小録音時間（ミリ秒）

    let logCounter = 0
    let recordingStartTime = Date.now()

    const checkSilence = () => {
      // refで録音中かチェック
      if (!isRecordingRef.current) {
        console.log('🔇 録音終了 - 無音検出停止')
        return
      }

      analyser.getByteFrequencyData(dataArray)
      const average = dataArray.reduce((a, b) => a + b) / bufferLength

      const recordingTime = Date.now() - recordingStartTime

      // 1秒ごとにログ出力（頻度を下げる）
      logCounter++
      if (logCounter % 10 === 0) {
        console.log('📊 音量:', average.toFixed(2), '無音:', silenceDuration, 'ms 録音時間:', Math.floor(recordingTime / 1000), 's')
      }

      if (average < SILENCE_THRESHOLD) {
        silenceDuration += CHECK_INTERVAL

        // 最小録音時間を超えている場合のみ無音検出で停止
        if (silenceDuration >= SILENCE_DURATION && recordingTime >= MIN_RECORDING_TIME) {
          console.log('🔇 無音検出 (', silenceDuration, 'ms) - 録音停止 (録音時間:', Math.floor(recordingTime / 1000), 's)')
          stopRecording()
          return
        }
      } else {
        // 音声があればカウンターリセット
        silenceDuration = 0
      }

      silenceTimerRef.current = window.setTimeout(checkSilence, CHECK_INTERVAL)
    }

    checkSilence()
  }

  // 音声録音開始
  const startRecording = () => {
    // 二重起動防止
    if (!streamRef.current || isRecordingRef.current) {
      console.log('⚠️ 録音スキップ（既に録音中）')
      return
    }

    try {
      // 録音フラグを即座に立てる
      isRecordingRef.current = true
      setIsRecording(true)

      const mediaRecorder = new MediaRecorder(streamRef.current)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = async () => {
        console.log('🎤 録音停止 - データチャンク数:', audioChunksRef.current.length)

        // 録音フラグをリセット
        isRecordingRef.current = false

        if (audioChunksRef.current.length === 0) {
          console.error('❌ 録音データが空です')
          setStatusMessage('❌ 録音データがありません')
          setStatusType('error')
          setIsRecording(false)
          return
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        console.log('📦 音声Blobサイズ:', audioBlob.size, 'bytes', 'タイプ:', audioBlob.type)

        if (audioBlob.size < 1000) {
          console.error('❌ 録音データが小さすぎます:', audioBlob.size, 'bytes')
          setStatusMessage('❌ もう一度話してください')
          setStatusType('error')
          setIsRecording(false)
          return
        }

        await processAudio(audioBlob)
      }

      // タイムスライスを設定（100msごとにデータを記録）
      mediaRecorder.start(100)
      setStatusMessage('🎤 録音中... 話してください')
      setStatusType('listening')
      console.log('🎤 録音開始 - MediaRecorder起動 (タイムスライス: 100ms)')

      // 録音中用のAnalyserを使用して無音検出
      if (analyserRef.current) {
        recordingAnalyserRef.current = analyserRef.current
        console.log('🔍 無音検出ループを開始（最小録音時間: 0.8秒、無音判定: 2秒）')
        detectSilenceWhileRecording()
      } else {
        console.error('❌ analyserRef.current が null です - 無音検出できません')
      }

      // 最大録音時間（30秒）でタイムアウト
      maxRecordingTimeRef.current = window.setTimeout(() => {
        console.log('⏱️ 最大録音時間到達 - 録音停止')
        stopRecording()
      }, 30000) // 最大30秒
    } catch (error) {
      console.error('録音エラー:', error)
      isRecordingRef.current = false
      setIsRecording(false)
    }
  }

  // 音声録音停止
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecordingRef.current) {
      console.log('🛑 録音停止処理開始')

      // タイマーをクリア
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
        silenceTimerRef.current = null
      }
      if (maxRecordingTimeRef.current) {
        clearTimeout(maxRecordingTimeRef.current)
        maxRecordingTimeRef.current = null
      }

      mediaRecorderRef.current.stop()
      setIsRecording(false)
      setStatusMessage('⏳ 処理中...')
      setStatusType('processing')
      recordingAnalyserRef.current = null
    }
  }

  // 音声処理（STT → GPT → TTS）
  const processAudio = async (audioBlob: Blob) => {
    isProcessingRef.current = true

    try {
      console.log('🔄 音声処理開始 - Blobサイズ:', audioBlob.size, 'bytes')

      // 1. 音声認識（STT）
      setStatusMessage('🎧 音声を認識中...')
      setStatusType('processing')
      const formData = new FormData()
      // ファイル名を適切な拡張子に変更
      const fileName = audioBlob.type.includes('webm') ? 'audio.webm' : 'audio.wav'
      formData.append('audio', audioBlob, fileName)

      console.log('📤 STTサーバーへ送信:', fileName, audioBlob.size, 'bytes')

      const sttResponse = await axios.post(`${API_URL}/api/stt`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      const userText = sttResponse.data.text?.trim() || ''

      // テキストが空の場合はスキップ
      if (!userText || userText.length === 0) {
        console.warn('⚠️ 認識されたテキストが空です')
        setStatusMessage('⚠️ もう一度話してください')
        setStatusType('error')
        isProcessingRef.current = false
        return
      }

      // 今回の発話だけを送信
      const chatResponse = await axios.post(`${API_URL}/api/chat`, {
        message: userText
      })

      const yuiText = chatResponse.data.response
      const emotion = chatResponse.data.emotion || 'neutral'

      // 感情を反映
      onEmotionChange(emotion)

      // メッセージ追加
      const assistantMessage: Message = {
        role: 'assistant',
        content: yuiText,
        timestamp: new Date().toISOString()
      }
      setMessages(prev => [...prev, assistantMessage])

      // 3. 音声合成（TTS）
      setStatusMessage('🔊 音声を生成中...')
      setStatusType('processing')
      const ttsResponse = await axios.post(
        `${API_URL}/api/tts`,
        { text: yuiText },
        { responseType: 'blob' }
      )

      // 音声再生
      const audioUrl = URL.createObjectURL(ttsResponse.data)
      const audio = new Audio(audioUrl)
      audioRef.current = audio

      audio.onplay = () => {
        onSpeakingChange(true)
        setStatusMessage('🗣️ ユイが話しています...')
        setStatusType('speaking')
      }

      audio.onended = () => {
        onSpeakingChange(false)
        setStatusMessage('🎤 話しかけてください')
        setStatusType('idle')
        URL.revokeObjectURL(audioUrl)

        // 音声再生終了後に処理完了フラグをリセット
        console.log('✅ 音声再生完了 - 次の音声を待機')
      }

      await audio.play()
      console.log('🔊 音声再生開始')

    } catch (error: any) {
      const errorMsg = error.response?.data?.error || error.message
      setStatusMessage(`❌ エラー: ${errorMsg}`)
      setStatusType('error')

      // エラー時も確実にフラグをリセット
      isProcessingRef.current = false
    } finally {
      isProcessingRef.current = false
    }
  }

  useEffect(() => {
    // クリーンアップ
    return () => {
      console.log('🧹 クリーンアップ実行')
      isMicActiveRef.current = false
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
      if (audioContextRef.current) {
        audioContextRef.current.close()
      }
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
      }
      if (maxRecordingTimeRef.current) {
        clearTimeout(maxRecordingTimeRef.current)
      }
    }
  }, [])

  // マイクボタンクリック（オン/オフ切り替え）
  const handleMicClick = () => {
    if (isMicActive) {
      // マイクを停止
      isMicActiveRef.current = false
      setIsMicActive(false)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
      if (audioContextRef.current) {
        audioContextRef.current.close()
      }
      setStatusMessage('⏸️ マイクが停止しています')
      setStatusType('idle')
    } else {
      // マイクを再開
      initializeMicrophone()
    }
  }

  return (
    <div className="chat-interface">
      {/* ステータス表示 */}
      <div className="status-bar">
        <div className={`status-message ${statusType}`}>
          {statusMessage}
        </div>
      </div>

      {/* メッセージ履歴（ユイの応答のみ表示） */}
      <div className="messages-container">
        {messages
          .filter(msg => msg.role === 'assistant') // ユイの応答のみ表示
          .map((msg, index) => (
            <div key={index} className={`message ${msg.role}`}>
              <div className="message-icon">
                🤖
              </div>
              <div className="message-content">
                <p>{msg.content}</p>
                <span className="message-time">
                  {new Date(msg.timestamp).toLocaleTimeString('ja-JP')}
                </span>
              </div>
            </div>
          ))}
        {/* 自動スクロール用のダミー要素 */}
        <div ref={messagesEndRef} />
      </div>

      {/* マイクボタン（オン/オフ切り替え） */}
      <div className="mic-controls">
        <button
          className={`mic-button ${isMicActive ? 'active' : ''} ${isRecording ? 'recording' : ''}`}
          aria-label={isMicActive ? 'マイクを停止' : 'マイクを開始'}
          onClick={handleMicClick}
        >
          {isRecording ? '🔴' : isMicActive ? '🎤' : '🎤'}
        </button>
        <div className="mic-status">
          {isMicActive ? '常時待機中' : 'マイクOFF'}
        </div>
      </div>
    </div>
  )
}

export default ChatInterface
