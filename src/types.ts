export type PlaybackState = 'idle' | 'playing' | 'paused';

export interface TextDocument {
  id: string;
  title: string;
  content: string;
  currentIndex: number;
  createdAt: number;
  updatedAt: number;
}

export interface ReaderSettings {
  rate: number;
  pauseMs: number;
  voiceUri: string;
  voiceLang: string;
}

export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

export interface SpeakCallbacks {
  onEnd: () => void;
  onError: (message: string) => void;
}

export interface SpeechAdapter {
  isSupported(): boolean;
  getVoices(): VoiceOption[];
  onVoicesChanged(listener: () => void): () => void;
  speak(text: string, settings: ReaderSettings, callbacks: SpeakCallbacks): void;
  cancel(): void;
}

export interface WakeLockAdapter {
  acquire(): Promise<void>;
  release(): Promise<void>;
}

export interface ControllerSnapshot {
  playbackState: PlaybackState;
  sentences: string[];
  currentIndex: number;
  settings: ReaderSettings;
  repeatCount: number;
  lastError: string | null;
}
