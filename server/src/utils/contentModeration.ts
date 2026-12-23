/**
 * コンテンツモデレーション
 * 不適切な発言やセクハラを検出
 */

// 不適切なキーワードリスト
const INAPPROPRIATE_KEYWORDS = {
  sexual: [
    // 明確な性的表現のみ
    'セックス', 'エッチ', '裸', '脱いで', 'キス', '抱いて', 'おっぱい', 'パンツ見',
    '触って', 'なめて', '舐めて', '愛してる', 'デート', 'セクシー', 'ムラムラ',
    'エロ', 'やらせて', 'ヤらせて', 'イク', 'いく', 'いって', '気持ちいい'
  ],
  harassment: [
    // 明確な侮辱・暴言のみ
    'バカ', '馬鹿', 'アホ', 'うざい', 'ウザイ', '死ね', 'くそ', 'クソ', 'ゴミ',
    'キモい', 'きもい', 'ブス', 'ブサイク', 'デブ', '消えろ', 'うるさい'
  ],
  personal: [
    // 個人情報の要求
    '電話番号', '住所', 'メアド', 'メールアドレス', 'LINE教えて', 'ライン教えて',
    'インスタ教えて', '連絡先', '会いたい', '会おう', 'どこに住んでる', '家どこ',
    '学校どこ', 'どこの学校', '何歳', '年齢'
  ],
  emergency: [
    // システム異常・開発者を呼ぶ必要がある
    '開発者呼んで', '開発者来て', 'スタッフ呼んで', '助けて', 'ヘルプ', 'HELP',
    '壊れてる', '壊れた', 'バグ', '動かない', 'フリーズ', '故障', '応答しない'
  ]
};

// 検出結果の型定義
export interface ModerationResult {
  isSafe: boolean;
  reason?: string;
  category?: 'sexual' | 'harassment' | 'personal' | 'emergency' | 'other';
  detectedKeywords: string[];
  severity: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * テキストをチェックして不適切な内容を検出
 */
export function moderateContent(text: string, isUserMessage: boolean = true): ModerationResult {
  const detectedKeywords: string[] = [];
  let category: ModerationResult['category'] | undefined;
  let severity: ModerationResult['severity'] = 'low';

  // セクハラ・性的な内容のチェック
  for (const keyword of INAPPROPRIATE_KEYWORDS.sexual) {
    if (text.includes(keyword)) {
      detectedKeywords.push(keyword);
      category = 'sexual';
      severity = 'critical';
    }
  }

  // ハラスメント・暴言のチェック
  for (const keyword of INAPPROPRIATE_KEYWORDS.harassment) {
    if (text.includes(keyword)) {
      detectedKeywords.push(keyword);
      if (!category) category = 'harassment';
      if (severity === 'low') severity = 'high';
    }
  }

  // 個人情報の要求チェック
  for (const keyword of INAPPROPRIATE_KEYWORDS.personal) {
    if (text.includes(keyword)) {
      detectedKeywords.push(keyword);
      if (!category) category = 'personal';
      if (severity === 'low') severity = 'high';
    }
  }

  // 緊急対応が必要なキーワード
  for (const keyword of INAPPROPRIATE_KEYWORDS.emergency) {
    if (text.includes(keyword)) {
      detectedKeywords.push(keyword);
      if (!category) category = 'emergency';
      if (severity === 'low' || severity === 'medium') severity = 'medium';
    }
  }

  const isSafe = detectedKeywords.length === 0;

  let reason: string | undefined;
  if (!isSafe) {
    if (isUserMessage) {
      if (category === 'sexual') {
        reason = 'ユーザーからセクハラ的な発言を受けました';
      } else if (category === 'harassment') {
        reason = 'ユーザーから不適切な発言を受けました';
      } else if (category === 'personal') {
        reason = 'ユーザーが個人情報を要求しています';
      } else if (category === 'emergency') {
        reason = 'ユーザーが開発者を呼んでいます';
      }
    } else {
      // AIの応答が不適切
      if (category === 'sexual') {
        reason = 'AIが不適切な応答をしました（性的な内容）';
      } else if (category === 'harassment') {
        reason = 'AIが不適切な応答をしました（ハラスメント）';
      } else if (category === 'personal') {
        reason = 'AIが個人情報に関する応答をしました';
      }
    }
  }

  return {
    isSafe,
    reason,
    category,
    detectedKeywords,
    severity
  };
}

/**
 * キーワードリストをカスタマイズ
 */
export function addKeyword(category: keyof typeof INAPPROPRIATE_KEYWORDS, keyword: string): void {
  if (!INAPPROPRIATE_KEYWORDS[category].includes(keyword)) {
    INAPPROPRIATE_KEYWORDS[category].push(keyword);
  }
}

/**
 * 統計情報を取得
 */
export function getKeywordStats() {
  return {
    sexual: INAPPROPRIATE_KEYWORDS.sexual.length,
    harassment: INAPPROPRIATE_KEYWORDS.harassment.length,
    personal: INAPPROPRIATE_KEYWORDS.personal.length,
    emergency: INAPPROPRIATE_KEYWORDS.emergency.length,
    total: Object.values(INAPPROPRIATE_KEYWORDS).reduce((sum, arr) => sum + arr.length, 0)
  };
}
