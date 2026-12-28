export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.speechSynthesis && typeof window.SpeechSynthesisUtterance !== 'undefined');
}

export function createSpeechRecognition({
  lang = 'ru-RU',
  onInterim,
  onFinal,
  onStart,
  onEnd,
  onError,
}) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';

  recognition.onstart = () => {
    finalTranscript = '';
    onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) {
        finalTranscript += piece;
      } else {
        interim += piece;
      }
    }

    const combined = `${finalTranscript}${interim}`.trim();
    onInterim?.(combined);
  };

  recognition.onerror = (event) => {
    onError?.(event.error || 'unknown');
  };

  recognition.onend = () => {
    const result = finalTranscript.trim();
    if (result) {
      onFinal?.(result);
    }
    onEnd?.();
  };

  return recognition;
}

export function cleanTextForSpeech(text = '') {
  return String(text || '')
    .replace(/\[([^\]]+)\]\s*\((https?:\/\/[^\s)]+)\)/gi, '$1')
    .replace(/https?:\/\/[^\s<>()]+/gi, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/[`#_~>]/g, ' ')
    .replace(/[•▪◦]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickRussianVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  if (!voices.length) return null;

  const ruVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith('ru'));
  if (!ruVoices.length) return null;

  return (
    ruVoices.find((v) => /google|microsoft|irina|dmitry|svetlana|milena|yuri/i.test(v.name)) ||
    ruVoices[0]
  );
}

export function stopSpeaking() {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors
  }
}

export function speakText(text, { onStart, onEnd, onError } = {}) {
  if (!isSpeechSynthesisSupported()) {
    onError?.('unsupported');
    return false;
  }

  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    onEnd?.();
    return false;
  }

  stopSpeaking();

  const utterance = new window.SpeechSynthesisUtterance(cleaned);
  utterance.lang = 'ru-RU';
  utterance.rate = 1.02;
  utterance.pitch = 1.0;

  const voice = pickRussianVoice();
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = (err) => {
    onError?.(err?.error || 'speech_error');
    onEnd?.();
  };

  try {
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
