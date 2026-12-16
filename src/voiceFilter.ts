import type { VoiceOption } from './types';

export const PRIMARY_LANGUAGES = ['de', 'en'] as const;

/**
 * Extracts the lowercase primary language subtag (e.g. "de-DE" -> "de", "en_US" -> "en").
 */
export function getBaseLang(lang: string): string {
  const normalized = lang.trim().toLowerCase().replace('_', '-');
  if (!normalized) {
    return '';
  }
  const dashIdx = normalized.indexOf('-');
  return dashIdx === -1 ? normalized : normalized.slice(0, dashIdx);
}

/**
 * Infers the primary language code of a selected voice URI, or "" if not found.
 */
export function getPreferredLangFromVoice(voices: VoiceOption[], voiceUri: string): string {
  if (!voiceUri) {
    return '';
  }
  const matched = voices.find((v) => v.voiceURI === voiceUri);
  return matched ? getBaseLang(matched.lang) : '';
}

/**
 * Filters voices by primary language code. Empty string or "all" returns all voices.
 */
export function filterVoicesByLang(voices: VoiceOption[], langFilter: string): VoiceOption[] {
  const target = getBaseLang(langFilter);
  if (!target || target === 'all') {
    return voices;
  }
  return voices.filter((v) => getBaseLang(v.lang) === target);
}

/**
 * Returns sorted unique primary language codes excluding Deutsch ("de") and English ("en").
 */
export function getOtherLanguages(voices: VoiceOption[]): string[] {
  const others = new Set<string>();
  for (const voice of voices) {
    const base = getBaseLang(voice.lang);
    if (base && base !== 'de' && base !== 'en') {
      others.add(base);
    }
  }
  return Array.from(others).sort((a, b) => a.localeCompare(b));
}

/**
 * Picks a default voice for the given language, preferring localService voices.
 */
export function pickDefaultVoiceForLang(voices: VoiceOption[], lang: string): VoiceOption | null {
  const matches = filterVoicesByLang(voices, lang);
  if (matches.length === 0) {
    return null;
  }
  return matches.find((v) => v.localService) ?? matches[0] ?? null;
}
