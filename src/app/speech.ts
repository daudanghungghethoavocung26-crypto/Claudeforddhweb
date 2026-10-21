/**
 * Zero-dependency Web Speech API helper for native pronunciation
 * Supports English, Korean, Japanese, and Chinese without external APIs or cost.
 */
export function playPronunciation(term: string, language: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(term);

    const langCodes: Record<string, string> = {
      en: "en-US",
      ko: "ko-KR",
      ja: "ja-JP",
      zh: "zh-CN",
    };

    utterance.lang = langCodes[language] || "en-US";
    utterance.rate = 0.88; // Calm, clear pace for language learners
    window.speechSynthesis.speak(utterance);
  } catch {
    // Fail silently if browser blocks speech
  }
}
