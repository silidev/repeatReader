import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { createRepeatController } from '../src/repeatController';
import type {
  ReaderSettings,
  SpeakCallbacks,
  SpeechAdapter,
  WakeLockAdapter
} from '../src/types';
import { assertEquals } from './testUtils';

const FILE_PATH = fileURLToPath(import.meta.url);

interface SpeakCall {
  text: string;
  settings: ReaderSettings;
  callbacks: SpeakCallbacks;
}

function createMocks() {
  const speakCalls: SpeakCall[] = [];
  let cancelCount = 0;
  let acquireCount = 0;
  let releaseCount = 0;

  const speech: SpeechAdapter = {
    isSupported: () => true,
    getVoices: () => [],
    onVoicesChanged: () => () => undefined,
    speak: (text, settings, callbacks) => {
      speakCalls.push({ text, settings: { ...settings }, callbacks });
    },
    cancel: () => {
      cancelCount += 1;
    }
  };

  const wakeLock: WakeLockAdapter = {
    acquire: async () => {
      acquireCount += 1;
    },
    release: async () => {
      releaseCount += 1;
    }
  };

  return {
    speech,
    wakeLock,
    speakCalls,
    getCancelCount: () => cancelCount,
    getAcquireCount: () => acquireCount,
    getReleaseCount: () => releaseCount
  };
}

describe('repeatController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('repeats the current sentence after pauseMs until next() is called', () => {
    const mocks = createMocks();
    const ctrl = createRepeatController(mocks.speech, mocks.wakeLock, {
      rate: 1.0,
      pauseMs: 400,
      voiceUri: '',
      voiceLang: ''
    });
    ctrl.setSentences(['First.', 'Second.']);

    ctrl.play();
    assertEquals(mocks.speakCalls.length, 1, 'initial speak count', FILE_PATH);
    assertEquals(mocks.speakCalls[0]?.text, 'First.', 'initial sentence', FILE_PATH);

    mocks.speakCalls[0]?.callbacks.onEnd();
    vi.advanceTimersByTime(399);
    assertEquals(mocks.speakCalls.length, 1, 'waits full pauseMs', FILE_PATH);

    vi.advanceTimersByTime(1);
    assertEquals(mocks.speakCalls.length, 2, 'repeats first sentence', FILE_PATH);
    assertEquals(mocks.speakCalls[1]?.text, 'First.', 'repeated text', FILE_PATH);

    ctrl.next();
    assertEquals(mocks.speakCalls.length, 3, 'speaks next immediately', FILE_PATH);
    assertEquals(mocks.speakCalls[2]?.text, 'Second.', 'second sentence', FILE_PATH);
    assertEquals(ctrl.getSnapshot().currentIndex, 1, 'updated index', FILE_PATH);
  });

  it('clamps speed down to 0.1 and restarts current sentence on rate change', () => {
    const mocks = createMocks();
    const ctrl = createRepeatController(mocks.speech, mocks.wakeLock, {
      rate: 0.02,
      pauseMs: 0,
      voiceUri: '',
      voiceLang: ''
    });
    assertEquals(ctrl.getSnapshot().settings.rate, 0.1, 'clamped initial rate', FILE_PATH);

    ctrl.setSentences(['Slow sentence.']);
    ctrl.play();
    ctrl.updateSettings({ rate: 0.15 });
    assertEquals(ctrl.getSnapshot().settings.rate, 0.2, 'rounded rate', FILE_PATH);
    assertEquals(mocks.speakCalls.length, 2, 'restarted speaking on rate change', FILE_PATH);

    ctrl.updateSettings({ rate: 0.1 });
    assertEquals(ctrl.getSnapshot().settings.rate, 0.1, 'supports 0.1x speed', FILE_PATH);
    assertEquals(mocks.speakCalls[2]?.settings.rate, 0.1, 'passes 0.1x to speech', FILE_PATH);
  });

  it('ignores stale onEnd callbacks after pause and releases wake lock', () => {
    const mocks = createMocks();
    const ctrl = createRepeatController(mocks.speech, mocks.wakeLock, {
      rate: 1.0,
      pauseMs: 200,
      voiceUri: '',
      voiceLang: ''
    });
    ctrl.setSentences(['One.', 'Two.']);
    ctrl.play();
    assertEquals(mocks.getAcquireCount(), 1, 'wake lock acquired', FILE_PATH);

    const firstCallbacks = mocks.speakCalls[0]?.callbacks;
    ctrl.pause();
    assertEquals(mocks.getReleaseCount(), 1, 'wake lock released', FILE_PATH);
    assertEquals(ctrl.getSnapshot().playbackState, 'paused', 'paused state', FILE_PATH);

    firstCallbacks?.onEnd();
    vi.advanceTimersByTime(500);
    assertEquals(mocks.speakCalls.length, 1, 'stale onEnd does not replay', FILE_PATH);
  });

  it('supports previous() and jumpTo() within bounds', () => {
    const mocks = createMocks();
    const ctrl = createRepeatController(mocks.speech, mocks.wakeLock, {
      rate: 1.0,
      pauseMs: 100,
      voiceUri: '',
      voiceLang: ''
    });
    ctrl.setSentences(['A.', 'B.', 'C.']);

    assertEquals(ctrl.jumpTo(2), true, 'jumpTo valid index', FILE_PATH);
    assertEquals(ctrl.getSnapshot().currentIndex, 2, 'index after jumpTo', FILE_PATH);
    assertEquals(ctrl.previous(), true, 'previous from 2', FILE_PATH);
    assertEquals(ctrl.getSnapshot().currentIndex, 1, 'index after previous', FILE_PATH);
    assertEquals(ctrl.jumpTo(99), false, 'out of bounds jumpTo', FILE_PATH);
  });
});
