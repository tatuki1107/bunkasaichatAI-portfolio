import { useState } from 'react'
import YuiScene from './components/YuiScene'
import ChatInterface from './components/ChatInterface'
import './App.css'

function App() {
  const [emotion, setEmotion] = useState<string>('neutral')
  const [isSpeaking, setIsSpeaking] = useState(false)

  return (
    <div className="app">
      {/* 3Dシーン */}
      <YuiScene emotion={emotion} isSpeaking={isSpeaking} />

      {/* チャットインターフェース */}
      <ChatInterface
        onEmotionChange={setEmotion}
        onSpeakingChange={setIsSpeaking}
      />

      {/* ヘッダー */}
      <header className="app-header">
        <h1>🤖 AI受付アプリ「ユイ」</h1>
        <p>マイクボタンを押して話しかけてください</p>
      </header>
    </div>
  )
}

export default App
