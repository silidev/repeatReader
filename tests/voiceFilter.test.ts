import { describe, it } from 'vitest';
import type { VoiceOption } from '../src/types';
import {
  filterVoicesByLang,
  getBaseLang,
  getOtherLanguages,
  getPreferredLangFromVoice,
  pickDefaultVoiceForLang
} from '../src/voiceFilter';
import { assertEquals } from './testUtils';

const FILE_PATH = import.meta.url;

const SAMPLE_VOICES: VoiceOption[] = [
  { voiceURI: 'de-hedda', name: 'Hedda', lang: 'de-DE', localService: true },
  { voiceURI: 'de-cloud', name: 'Stefan Cloud', lang: 'de-AT', localService: false },
  { voiceURI: 'en-cloud', name: 'Jenny', lang: 'en-US', localService: false },
  { voiceURI: 'en-local', name: 'Hazel', lang: 'en_GB', localService: true },
  { voiceURI: 'fr-1', name: 'Denise', lang: 'fr-FR', localService: true },
  { voiceURI: 'es-1', name: 'Elvira', lang: 'es-ES', localService: false }
];

describe('voiceFilter', () => {
  it('extracts normalized base language codes', () => {
    const name = 'extracts normalized base language codes';
    assertEquals(getBaseLang('de-DE'), 'de', name, FILE_PATH);
    assertEquals(getBaseLang('en_GB'), 'en', name, FILE_PATH);
    assertEquals(getBaseLang('FR'), 'fr', name, FILE_PATH);
    assertEquals(getBaseLang('  '), '', name, FILE_PATH);
  });

  it('filters voices by language or returns all when empty/all', () => {
    const name = 'filters voices by language or returns all when empty/all';
    assertEquals(
      filterVoicesByLang(SAMPLE_VOICES, 'de').map((v) => v.voiceURI),
      ['de-hedda', 'de-cloud'],
      name,
      FILE_PATH
    );
    assertEquals(
      filterVoicesByLang(SAMPLE_VOICES, 'en').map((v) => v.voiceURI),
      ['en-cloud', 'en-local'],
      name,
      FILE_PATH
    );
    assertEquals(
      filterVoicesByLang(SAMPLE_VOICES, '').length,
      SAMPLE_VOICES.length,
      name,
      FILE_PATH
    );
    assertEquals(
      filterVoicesByLang(SAMPLE_VOICES, 'all').length,
      SAMPLE_VOICES.length,
      name,
      FILE_PATH
    );
  });

  it('lists sorted other languages excluding de and en', () => {
    const name = 'lists sorted other languages excluding de and en';
    assertEquals(getOtherLanguages(SAMPLE_VOICES), ['es', 'fr'], name, FILE_PATH);
  });

  it('picks localService voice first when choosing default for language', () => {
    const name = 'picks localService voice first when choosing default for language';
    assertEquals(
      pickDefaultVoiceForLang(SAMPLE_VOICES, 'en')?.voiceURI ?? null,
      'en-local',
      name,
      FILE_PATH
    );
    assertEquals(
      pickDefaultVoiceForLang(SAMPLE_VOICES, 'es')?.voiceURI ?? null,
      'es-1',
      name,
      FILE_PATH
    );
    assertEquals(pickDefaultVoiceForLang(SAMPLE_VOICES, 'ja'), null, name, FILE_PATH);
  });

  it('infers preferred language from selected voiceUri', () => {
    const name = 'infers preferred language from selected voiceUri';
    assertEquals(getPreferredLangFromVoice(SAMPLE_VOICES, 'en-local'), 'en', name, FILE_PATH);
    assertEquals(getPreferredLangFromVoice(SAMPLE_VOICES, 'missing'), '', name, FILE_PATH);
  });
});
