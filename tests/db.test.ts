import { fileURLToPath } from 'node:url';
import 'fake-indexeddb/auto';
import { afterEach, describe, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  closeDb,
  deleteDocument,
  getDocument,
  listDocuments,
  loadActiveDocId,
  loadSettings,
  saveActiveDocId,
  saveDocument,
  saveSettings
} from '../src/db';
import type { TextDocument } from '../src/types';
import { assertEquals } from './testUtils';

const FILE_PATH = fileURLToPath(import.meta.url);

afterEach(async () => {
  await closeDb();
});

describe('db (IndexedDB persistence)', () => {
  it('saves, lists, updates, and deletes documents', async () => {
    const docA: TextDocument = {
      id: 'doc-a',
      title: 'Doc A',
      content: 'Sentence one. Sentence two.',
      currentIndex: 0,
      createdAt: 100,
      updatedAt: 100
    };
    const docB: TextDocument = {
      id: 'doc-b',
      title: 'Doc B',
      content: 'Another sentence.',
      currentIndex: 1,
      createdAt: 200,
      updatedAt: 200
    };

    await saveDocument(docA);
    await saveDocument(docB);

    const list = await listDocuments();
    assertEquals(
      list.map((d) => d.id),
      ['doc-b', 'doc-a'],
      'lists documents sorted by updatedAt desc',
      FILE_PATH
    );

    const fetched = await getDocument('doc-a');
    assertEquals(fetched?.title, 'Doc A', 'reads saved document', FILE_PATH);

    await deleteDocument('doc-a');
    const afterDelete = await getDocument('doc-a');
    assertEquals(afterDelete, null, 'deletes document', FILE_PATH);
  });

  it('persists reader settings including 0.1x speed and activeDocId', async () => {
    const defaults = await loadSettings();
    assertEquals(defaults, DEFAULT_SETTINGS, 'returns default settings initially', FILE_PATH);

    await saveSettings({ rate: 0.1, pauseMs: 1200, voiceUri: 'voice-1', voiceLang: 'de' });
    const loaded = await loadSettings();
    assertEquals(
      loaded,
      { rate: 0.1, pauseMs: 1200, voiceUri: 'voice-1', voiceLang: 'de' },
      'persists custom settings',
      FILE_PATH
    );

    await saveActiveDocId('doc-b');
    assertEquals(await loadActiveDocId(), 'doc-b', 'persists activeDocId', FILE_PATH);
  });
});
