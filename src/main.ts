import {
  DEFAULT_SETTINGS,
  deleteDocument,
  getDocument,
  listDocuments,
  loadActiveDocId,
  loadSettings,
  saveActiveDocId,
  saveDocument,
  saveSettings
} from './db';
import { createRepeatController } from './repeatController';
import { forcePwaUpdate } from './pwaUpdate';
import { deriveTitle, splitSentences } from './sentenceSplitter';
import { createWebSpeechAdapter, MAX_RATE, MIN_RATE } from './speechAdapter';
import type { TextDocument } from './types';
import { showConfirmModal } from './ui/modal';
import {
  renderDocumentList,
  renderPlayerSnapshot,
  renderVoiceOptions
} from './ui/render';
import { getPreferredLangFromVoice, pickDefaultVoiceForLang } from './voiceFilter';
import { createWakeLockAdapter } from './wakeLock';
import './styles.css';

type ViewMode = 'player' | 'texts';

const SAMPLE_TEXT =
  'Welcome to RepeatReader. Tap Play to hear this sentence repeat. Tap Next Sentence when you are ready to move on.';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as T;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function initApp(): Promise<void> {
  const speech = createWebSpeechAdapter();
  const wakeLock = createWakeLockAdapter();
  const initialSettings = await loadSettings().catch(() => ({ ...DEFAULT_SETTINGS }));
  const controller = createRepeatController(speech, wakeLock, initialSettings);

  let activeDoc: TextDocument | null = null;
  let currentView: ViewMode = 'player';
  let indexSaveTimer: ReturnType<typeof setTimeout> | null = null;

  const tabPlayer = byId<HTMLButtonElement>('tabPlayerBtn');
  const tabTexts = byId<HTMLButtonElement>('tabTextsBtn');
  const playerView = byId<HTMLElement>('playerView');
  const textsView = byId<HTMLElement>('textsView');
  const textInput = byId<HTMLTextAreaElement>('textEditorInput');
  const titleInput = byId<HTMLInputElement>('textTitleInput');

  function setView(view: ViewMode): void {
    currentView = view;
    const isPlayer = view === 'player';
    playerView.hidden = !isPlayer;
    textsView.hidden = isPlayer;
    tabPlayer.classList.toggle('is-active', isPlayer);
    tabTexts.classList.toggle('is-active', !isPlayer);
    tabPlayer.setAttribute('aria-selected', String(isPlayer));
    tabTexts.setAttribute('aria-selected', String(!isPlayer));
  }

  function loadDocIntoReader(doc: TextDocument): void {
    activeDoc = doc;
    titleInput.value = doc.title;
    textInput.value = doc.content;
    controller.setSentences(splitSentences(doc.content), doc.currentIndex);
    void saveActiveDocId(doc.id);
  }

  async function refreshDocList(): Promise<void> {
    const docs = await listDocuments();
    renderDocumentList(docs, activeDoc?.id ?? null);
  }

  function scheduleIndexPersist(index: number): void {
    if (!activeDoc || activeDoc.currentIndex === index) {
      return;
    }
    activeDoc = { ...activeDoc, currentIndex: index, updatedAt: Date.now() };
    if (indexSaveTimer !== null) {
      clearTimeout(indexSaveTimer);
    }
    const snapshotDoc = activeDoc;
    indexSaveTimer = setTimeout(() => {
      void saveDocument(snapshotDoc);
    }, 250);
  }

  controller.subscribe((snapshot) => {
    renderPlayerSnapshot(snapshot);
    scheduleIndexPersist(snapshot.currentIndex);
  });

  const syncVoices = () => {
    const voices = speech.getVoices();
    const current = controller.getSnapshot().settings;
    const activeLang =
      current.voiceLang || getPreferredLangFromVoice(voices, current.voiceUri);
    renderVoiceOptions(voices, current.voiceUri, activeLang);
  };
  syncVoices();
  speech.onVoicesChanged(syncVoices);

  const savedActiveId = await loadActiveDocId();
  const docs = await listDocuments();
  const initialDoc =
    (savedActiveId ? docs.find((d) => d.id === savedActiveId) : undefined) ?? docs[0];

  if (initialDoc) {
    loadDocIntoReader(initialDoc);
  } else {
    const starter: TextDocument = {
      id: createId(),
      title: 'Welcome Guide',
      content: SAMPLE_TEXT,
      currentIndex: 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await saveDocument(starter);
    loadDocIntoReader(starter);
  }
  await refreshDocList();

  tabPlayer.addEventListener('click', () => setView('player'));
  tabTexts.addEventListener('click', () => {
    void refreshDocList();
    setView('texts');
  });

  byId<HTMLButtonElement>('playPauseBtn').addEventListener('click', () => controller.togglePlay());
  byId<HTMLButtonElement>('nextSentenceBtn').addEventListener('click', () => controller.next());
  byId<HTMLButtonElement>('prevSentenceBtn').addEventListener('click', () => controller.previous());

  byId<HTMLOListElement>('sentenceList').addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-index]');
    if (!target) {
      return;
    }
    const idx = Number(target.dataset.index);
    if (Number.isInteger(idx)) {
      controller.jumpTo(idx);
    }
  });

  const applyRate = (nextRate: number) => {
    const clamped = Math.round(Math.min(MAX_RATE, Math.max(MIN_RATE, nextRate)) * 10) / 10;
    controller.updateSettings({ rate: clamped });
    void saveSettings(controller.getSnapshot().settings);
  };

  byId<HTMLInputElement>('rateSlider').addEventListener('input', (event) => {
    applyRate(Number((event.target as HTMLInputElement).value));
  });
  byId<HTMLButtonElement>('rateDownBtn').addEventListener('click', () => {
    applyRate(controller.getSnapshot().settings.rate - 0.1);
  });
  byId<HTMLButtonElement>('rateUpBtn').addEventListener('click', () => {
    applyRate(controller.getSnapshot().settings.rate + 0.1);
  });

  byId<HTMLInputElement>('pauseSlider').addEventListener('input', (event) => {
    const pauseMs = Number((event.target as HTMLInputElement).value);
    controller.updateSettings({ pauseMs });
    void saveSettings(controller.getSnapshot().settings);
  });

  byId<HTMLSelectElement>('voiceSelect').addEventListener('change', (event) => {
    const voiceUri = (event.target as HTMLSelectElement).value;
    controller.updateSettings({ voiceUri });
    void saveSettings(controller.getSnapshot().settings);
  });

  const selectLanguage = (lang: string) => {
    const voices = speech.getVoices();
    const voiceLang = lang === 'all' ? '' : lang;
    const picked = voiceLang ? pickDefaultVoiceForLang(voices, voiceLang) : null;
    const voiceUri = picked ? picked.voiceURI : '';
    controller.updateSettings({ voiceLang, voiceUri });
    void saveSettings(controller.getSnapshot().settings);
    renderVoiceOptions(voices, voiceUri, voiceLang);
  };

  byId<HTMLButtonElement>('langDeBtn').addEventListener('click', () => selectLanguage('de'));
  byId<HTMLButtonElement>('langEnBtn').addEventListener('click', () => selectLanguage('en'));
  byId<HTMLSelectElement>('otherLangSelect').addEventListener('change', (event) => {
    selectLanguage((event.target as HTMLSelectElement).value);
  });

  const forceUpdateBtn = byId<HTMLButtonElement>('forceUpdateBtn');
  forceUpdateBtn.addEventListener('click', async () => {
    forceUpdateBtn.disabled = true;
    forceUpdateBtn.textContent = 'Updating…';
    const result = await forcePwaUpdate();
    if (result === 'offline') {
      forceUpdateBtn.textContent = 'Offline';
      setTimeout(() => {
        forceUpdateBtn.textContent = '↻ Update';
        forceUpdateBtn.disabled = false;
      }, 1800);
    }
  });

  byId<HTMLButtonElement>('newTextBtn').addEventListener('click', () => {
    controller.stop();
    activeDoc = null;
    titleInput.value = '';
    textInput.value = '';
    textInput.focus();
  });

  byId<HTMLButtonElement>('saveTextBtn').addEventListener('click', async () => {
    const content = textInput.value.trim();
    if (!content) {
      return;
    }
    const now = Date.now();
    const title = titleInput.value.trim() || deriveTitle(content);
    const doc: TextDocument = activeDoc
      ? { ...activeDoc, title, content, currentIndex: 0, updatedAt: now }
      : { id: createId(), title, content, currentIndex: 0, createdAt: now, updatedAt: now };

    await saveDocument(doc);
    loadDocIntoReader(doc);
    await refreshDocList();
    setView('player');
  });

  byId<HTMLUListElement>('savedDocsList').addEventListener('click', async (event) => {
    const target = event.target as HTMLElement;
    const openBtn = target.closest<HTMLButtonElement>('[data-doc-id]');
    if (openBtn?.dataset.docId) {
      const doc = await getDocument(openBtn.dataset.docId);
      if (doc) {
        controller.stop();
        loadDocIntoReader(doc);
        await refreshDocList();
        setView('player');
      }
      return;
    }

    const delBtn = target.closest<HTMLButtonElement>('[data-delete-id]');
    if (delBtn?.dataset.deleteId) {
      const id = delBtn.dataset.deleteId;
      const confirmed = await showConfirmModal({
        title: 'Delete saved text?',
        message: 'This text will be permanently removed from this device.'
      });
      if (!confirmed) {
        return;
      }
      await deleteDocument(id);
      if (activeDoc?.id === id) {
        activeDoc = null;
        controller.stop();
        controller.setSentences([]);
        titleInput.value = '';
        textInput.value = '';
        await saveActiveDocId(null);
      }
      await refreshDocList();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (currentView !== 'player') {
      return;
    }
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      controller.togglePlay();
    } else if (event.code === 'ArrowRight') {
      event.preventDefault();
      controller.next();
    } else if (event.code === 'ArrowLeft') {
      event.preventDefault();
      controller.previous();
    }
  });
}

void initApp();
