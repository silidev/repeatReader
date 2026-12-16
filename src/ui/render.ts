import type { ControllerSnapshot, TextDocument, VoiceOption } from '../types';
import { filterVoicesByLang, getBaseLang, getOtherLanguages } from '../voiceFilter';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element: #${id}`);
  }
  return el as T;
}

export function renderPlayerSnapshot(snapshot: ControllerSnapshot): void {
  const sentenceEl = byId<HTMLElement>('currentSentenceText');
  const badgeEl = byId<HTMLElement>('progressBadge');
  const repeatEl = byId<HTMLElement>('repeatBadge');
  const errorEl = byId<HTMLElement>('statusError');
  const playBtn = byId<HTMLButtonElement>('playPauseBtn');
  const prevBtn = byId<HTMLButtonElement>('prevSentenceBtn');
  const nextBtn = byId<HTMLButtonElement>('nextSentenceBtn');
  const rateSlider = byId<HTMLInputElement>('rateSlider');
  const rateValue = byId<HTMLElement>('rateValue');
  const pauseSlider = byId<HTMLInputElement>('pauseSlider');
  const pauseValue = byId<HTMLElement>('pauseValue');
  const voiceSelect = byId<HTMLSelectElement>('voiceSelect');
  const listEl = byId<HTMLOListElement>('sentenceList');

  const total = snapshot.sentences.length;
  const active = snapshot.sentences[snapshot.currentIndex];

  if (total === 0 || !active) {
    sentenceEl.textContent = 'Paste or load a text in "Texts" to start.';
    sentenceEl.classList.add('is-empty');
    badgeEl.textContent = '0 / 0';
  } else {
    sentenceEl.textContent = active;
    sentenceEl.classList.remove('is-empty');
    badgeEl.textContent = `${snapshot.currentIndex + 1} / ${total}`;
  }

  repeatEl.textContent =
    snapshot.playbackState === 'playing'
      ? `Repeating · ${snapshot.repeatCount + 1}×`
      : snapshot.playbackState === 'paused'
        ? 'Paused'
        : 'Ready';

  if (snapshot.lastError) {
    errorEl.textContent = snapshot.lastError;
    errorEl.hidden = false;
  } else {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  const isPlaying = snapshot.playbackState === 'playing';
  playBtn.textContent = isPlaying ? 'Pause' : 'Play';
  playBtn.setAttribute('aria-pressed', String(isPlaying));
  playBtn.disabled = total === 0;
  prevBtn.disabled = total === 0 || snapshot.currentIndex <= 0;
  nextBtn.disabled = total === 0 || snapshot.currentIndex >= total - 1;

  rateSlider.value = snapshot.settings.rate.toFixed(1);
  rateValue.textContent = `${snapshot.settings.rate.toFixed(1)}×`;

  pauseSlider.value = String(snapshot.settings.pauseMs);
  pauseValue.textContent = `${(snapshot.settings.pauseMs / 1000).toFixed(1)} s`;

  if (voiceSelect.value !== snapshot.settings.voiceUri) {
    voiceSelect.value = snapshot.settings.voiceUri;
  }

  renderSentenceList(listEl, snapshot.sentences, snapshot.currentIndex);
}

function renderSentenceList(
  listEl: HTMLOListElement,
  sentences: string[],
  currentIndex: number
): void {
  listEl.replaceChildren();
  if (sentences.length === 0) {
    return;
  }

  const fragment = document.createDocumentFragment();
  sentences.forEach((sentence, idx) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = idx === currentIndex ? 'sentence-item is-active' : 'sentence-item';
    btn.dataset.index = String(idx);
    btn.title = `Jump to sentence ${idx + 1}`;
    btn.textContent = `${idx + 1}. ${sentence}`;
    li.appendChild(btn);
    fragment.appendChild(li);
  });

  listEl.appendChild(fragment);
  const activeBtn = listEl.querySelector<HTMLElement>('.sentence-item.is-active');
  activeBtn?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function formatLanguageLabel(code: string): string {
  try {
    const displayNames = new Intl.DisplayNames(['en'], { type: 'language' });
    const name = displayNames.of(code);
    if (name && name.toLowerCase() !== code.toLowerCase()) {
      return `${name} (${code})`;
    }
  } catch {
    // Fallback below when Intl.DisplayNames is unavailable
  }
  return code.toUpperCase();
}

export function renderVoiceOptions(
  voices: VoiceOption[],
  selectedUri: string,
  activeLang: string
): void {
  const normalizedLang = getBaseLang(activeLang);
  const langDeBtn = byId<HTMLButtonElement>('langDeBtn');
  const langEnBtn = byId<HTMLButtonElement>('langEnBtn');
  const otherLangSelect = byId<HTMLSelectElement>('otherLangSelect');
  const select = byId<HTMLSelectElement>('voiceSelect');

  const isDe = normalizedLang === 'de';
  const isEn = normalizedLang === 'en';
  langDeBtn.classList.toggle('is-active', isDe);
  langDeBtn.setAttribute('aria-pressed', String(isDe));
  langEnBtn.classList.toggle('is-active', isEn);
  langEnBtn.setAttribute('aria-pressed', String(isEn));

  otherLangSelect.replaceChildren();
  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = 'All languages';
  otherLangSelect.appendChild(allOpt);

  const otherLangs = getOtherLanguages(voices);
  for (const code of otherLangs) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = formatLanguageLabel(code);
    otherLangSelect.appendChild(opt);
  }
  otherLangSelect.value =
    normalizedLang && !isDe && !isEn && otherLangs.includes(normalizedLang) ? normalizedLang : 'all';

  const filteredVoices = filterVoicesByLang(voices, normalizedLang);
  select.replaceChildren();

  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent =
    filteredVoices.length > 0 ? 'System default voice' : 'Default (no voices listed)';
  select.appendChild(defaultOpt);

  for (const voice of filteredVoices) {
    const opt = document.createElement('option');
    opt.value = voice.voiceURI;
    opt.textContent = `${voice.name} (${voice.lang})`;
    select.appendChild(opt);
  }

  select.value = filteredVoices.some((v) => v.voiceURI === selectedUri) ? selectedUri : '';
}

export function renderDocumentList(
  docs: TextDocument[],
  activeDocId: string | null
): void {
  const listEl = byId<HTMLUListElement>('savedDocsList');
  const emptyEl = byId<HTMLElement>('savedDocsEmpty');
  listEl.replaceChildren();

  if (docs.length === 0) {
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;
  const fragment = document.createDocumentFragment();

  for (const doc of docs) {
    const li = document.createElement('li');
    li.className = doc.id === activeDocId ? 'doc-item is-active' : 'doc-item';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'doc-open-btn';
    openBtn.dataset.docId = doc.id;
    openBtn.title = `Open "${doc.title}"`;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'doc-title';
    titleSpan.textContent = doc.title;

    const metaSpan = document.createElement('span');
    metaSpan.className = 'doc-meta';
    metaSpan.textContent = `Sentence ${doc.currentIndex + 1} · ${new Date(doc.updatedAt).toLocaleDateString()}`;

    openBtn.append(titleSpan, metaSpan);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'doc-delete-btn';
    delBtn.dataset.deleteId = doc.id;
    delBtn.title = `Delete "${doc.title}"`;
    delBtn.textContent = 'Delete';

    li.append(openBtn, delBtn);
    fragment.appendChild(li);
  }

  listEl.appendChild(fragment);
}
