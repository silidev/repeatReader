import { MAX_RATE, MIN_RATE } from './speechAdapter';
import type {
  ControllerSnapshot,
  PlaybackState,
  ReaderSettings,
  SpeechAdapter,
  WakeLockAdapter
} from './types';

export const MIN_PAUSE_MS = 0;
export const MAX_PAUSE_MS = 3000;

export type SnapshotListener = (snapshot: ControllerSnapshot) => void;

export interface RepeatController {
  getSnapshot(): ControllerSnapshot;
  subscribe(listener: SnapshotListener): () => void;
  setSentences(sentences: string[], index?: number): void;
  play(): void;
  pause(): void;
  stop(): void;
  togglePlay(): void;
  next(): boolean;
  previous(): boolean;
  jumpTo(index: number): boolean;
  updateSettings(partial: Partial<ReaderSettings>): void;
  destroy(): void;
}

function clampRate(rate: number): number {
  const clamped = Math.min(MAX_RATE, Math.max(MIN_RATE, rate));
  return Math.round(clamped * 10) / 10;
}

function clampPause(pauseMs: number): number {
  return Math.round(Math.min(MAX_PAUSE_MS, Math.max(MIN_PAUSE_MS, pauseMs)));
}

function clampIndex(index: number, length: number): number {
  if (length <= 0) {
    return 0;
  }
  return Math.min(length - 1, Math.max(0, Math.floor(index)));
}

/**
 * Pure state machine that loops the active sentence until the user advances or pauses.
 */
export function createRepeatController(
  speech: SpeechAdapter,
  wakeLock: WakeLockAdapter,
  initialSettings: ReaderSettings
): RepeatController {
  let playbackState: PlaybackState = 'idle';
  let sentences: string[] = [];
  let currentIndex = 0;
  let repeatCount = 0;
  let lastError: string | null = null;
  let settings: ReaderSettings = {
    rate: clampRate(initialSettings.rate),
    pauseMs: clampPause(initialSettings.pauseMs),
    voiceUri: initialSettings.voiceUri,
    voiceLang: initialSettings.voiceLang
  };
  let repeatTimer: ReturnType<typeof setTimeout> | null = null;
  let sessionToken = 0;
  const listeners = new Set<SnapshotListener>();

  function clearTimer(): void {
    if (repeatTimer !== null) {
      clearTimeout(repeatTimer);
      repeatTimer = null;
    }
  }

  function emit(): void {
    const snap = getSnapshot();
    for (const listener of listeners) {
      listener(snap);
    }
  }

  function getSnapshot(): ControllerSnapshot {
    return {
      playbackState,
      sentences: [...sentences],
      currentIndex,
      settings: { ...settings },
      repeatCount,
      lastError
    };
  }

  function speakCurrent(): void {
    clearTimer();
    const sentence = sentences[currentIndex];
    if (playbackState !== 'playing' || !sentence) {
      return;
    }

    const token = ++sessionToken;
    speech.speak(sentence, settings, {
      onEnd: () => {
        if (token !== sessionToken || playbackState !== 'playing') {
          return;
        }
        repeatCount += 1;
        emit();
        repeatTimer = setTimeout(() => {
          if (token === sessionToken && playbackState === 'playing') {
            speakCurrent();
          }
        }, settings.pauseMs);
      },
      onError: (message) => {
        if (token !== sessionToken) {
          return;
        }
        lastError = message;
        playbackState = 'paused';
        void wakeLock.release();
        emit();
      }
    });
  }

  function setSentences(nextSentences: string[], index = 0): void {
    const wasPlaying = playbackState === 'playing';
    sessionToken += 1;
    clearTimer();
    speech.cancel();

    sentences = nextSentences.filter((s) => s.trim().length > 0);
    currentIndex = clampIndex(index, sentences.length);
    repeatCount = 0;
    lastError = null;

    if (sentences.length === 0) {
      playbackState = 'idle';
      void wakeLock.release();
      emit();
      return;
    }

    if (wasPlaying) {
      speakCurrent();
    }
    emit();
  }

  function play(): void {
    if (sentences.length === 0) {
      lastError = 'Add some text before starting playback.';
      emit();
      return;
    }
    lastError = null;
    playbackState = 'playing';
    void wakeLock.acquire();
    emit();
    speakCurrent();
  }

  function pause(): void {
    if (playbackState !== 'playing') {
      return;
    }
    sessionToken += 1;
    clearTimer();
    speech.cancel();
    playbackState = 'paused';
    void wakeLock.release();
    emit();
  }

  function stop(): void {
    sessionToken += 1;
    clearTimer();
    speech.cancel();
    playbackState = 'idle';
    repeatCount = 0;
    void wakeLock.release();
    emit();
  }

  function togglePlay(): void {
    if (playbackState === 'playing') {
      pause();
    } else {
      play();
    }
  }

  function moveTo(targetIndex: number): boolean {
    if (sentences.length === 0) {
      return false;
    }
    const clamped = clampIndex(targetIndex, sentences.length);
    if (clamped === currentIndex && playbackState !== 'playing') {
      return false;
    }
    currentIndex = clamped;
    repeatCount = 0;
    lastError = null;
    if (playbackState === 'playing') {
      speakCurrent();
    }
    emit();
    return true;
  }

  function next(): boolean {
    if (currentIndex >= sentences.length - 1) {
      return false;
    }
    return moveTo(currentIndex + 1);
  }

  function previous(): boolean {
    if (currentIndex <= 0) {
      return false;
    }
    return moveTo(currentIndex - 1);
  }

  function jumpTo(index: number): boolean {
    if (index < 0 || index >= sentences.length) {
      return false;
    }
    return moveTo(index);
  }

  function updateSettings(partial: Partial<ReaderSettings>): void {
    const prevRate = settings.rate;
    const prevVoice = settings.voiceUri;
    const prevLang = settings.voiceLang;

    settings = {
      rate: partial.rate !== undefined ? clampRate(partial.rate) : settings.rate,
      pauseMs: partial.pauseMs !== undefined ? clampPause(partial.pauseMs) : settings.pauseMs,
      voiceUri: partial.voiceUri !== undefined ? partial.voiceUri : settings.voiceUri,
      voiceLang: partial.voiceLang !== undefined ? partial.voiceLang : settings.voiceLang
    };

    const speechParamsChanged =
      settings.rate !== prevRate ||
      settings.voiceUri !== prevVoice ||
      settings.voiceLang !== prevLang;
    if (playbackState === 'playing' && speechParamsChanged) {
      speakCurrent();
    }
    emit();
  }

  function subscribe(listener: SnapshotListener): () => void {
    listeners.add(listener);
    listener(getSnapshot());
    return () => listeners.delete(listener);
  }

  function destroy(): void {
    sessionToken += 1;
    clearTimer();
    speech.cancel();
    void wakeLock.release();
    listeners.clear();
  }

  return {
    getSnapshot,
    subscribe,
    setSentences,
    play,
    pause,
    stop,
    togglePlay,
    next,
    previous,
    jumpTo,
    updateSettings,
    destroy
  };
}
