import type { ReaderSettings, SpeakCallbacks, SpeechAdapter, VoiceOption } from './types';

export const MIN_RATE = 0.1;
export const MAX_RATE = 2.0;

function clampRate(rate: number): number {
  const clamped = Math.min(MAX_RATE, Math.max(MIN_RATE, rate));
  return Math.round(clamped * 10) / 10;
}

/**
 * Wraps the browser's Web Speech API with stale-utterance guards.
 */
export function createWebSpeechAdapter(): SpeechAdapter {
  let activeToken = 0;

  function getSynthesis(): SpeechSynthesis | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    return window.speechSynthesis;
  }

  function getVoices(): VoiceOption[] {
    const synth = getSynthesis();
    if (!synth) {
      return [];
    }

    return synth
      .getVoices()
      .map((voice) => ({
        voiceURI: voice.voiceURI,
        name: voice.name,
        lang: voice.lang,
        localService: voice.localService
      }))
      .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
  }

  function onVoicesChanged(listener: () => void): () => void {
    const synth = getSynthesis();
    if (!synth) {
      return () => undefined;
    }

    synth.addEventListener('voiceschanged', listener);
    return () => synth.removeEventListener('voiceschanged', listener);
  }

  function cancel(): void {
    activeToken += 1;
    getSynthesis()?.cancel();
  }

  function speak(text: string, settings: ReaderSettings, callbacks: SpeakCallbacks): void {
    const synth = getSynthesis();
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      callbacks.onError('Speech synthesis is not supported in this browser.');
      return;
    }

    activeToken += 1;
    const token = activeToken;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = clampRate(settings.rate);

    if (settings.voiceUri) {
      const matched = synth.getVoices().find((v) => v.voiceURI === settings.voiceUri);
      if (matched) {
        utterance.voice = matched;
        utterance.lang = matched.lang;
      } else if (settings.voiceLang) {
        utterance.lang = settings.voiceLang;
      }
    } else if (settings.voiceLang) {
      utterance.lang = settings.voiceLang;
    }

    utterance.onend = () => {
      if (token !== activeToken) {
        return;
      }
      callbacks.onEnd();
    };

    utterance.onerror = (event) => {
      if (token !== activeToken) {
        return;
      }
      if (event.error === 'canceled' || event.error === 'interrupted') {
        return;
      }
      callbacks.onError(`Speech error: ${event.error}`);
    };

    synth.speak(utterance);
  }

  return {
    isSupported: () => getSynthesis() !== null,
    getVoices,
    onVoicesChanged,
    speak,
    cancel
  };
}
