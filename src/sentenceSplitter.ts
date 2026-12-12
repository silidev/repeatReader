const MAX_TITLE_LENGTH = 48;

interface SegmentData {
  segment: string;
}

interface SegmenterInstance {
  segment(input: string): Iterable<SegmentData>;
}

interface SegmenterConstructor {
  new (locales?: string | string[], options?: { granularity: 'sentence' }): SegmenterInstance;
}

function getSentenceSegmenter(): SegmenterInstance | null {
  const intlWithSegmenter = Intl as typeof Intl & { Segmenter?: SegmenterConstructor };
  if (typeof intlWithSegmenter.Segmenter !== 'function') {
    return null;
  }
  return new intlWithSegmenter.Segmenter(undefined, { granularity: 'sentence' });
}

function splitLineRegex(line: string): string[] {
  const matches = line.match(/[^.!?…]+[.!?…]+(?:\s|$)|[^.!?…]+$/g);
  return matches ? matches : [line];
}

/**
 * Splits input text into trimmed, non-empty sentences.
 * Splits on newlines first, then applies Intl.Segmenter or a regex fallback.
 */
export function splitSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  const segmenter = getSentenceSegmenter();
  const lines = trimmed.split(/\r?\n+/);
  const sentences: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    if (segmenter) {
      for (const part of segmenter.segment(line)) {
        const cleaned = part.segment.trim();
        if (cleaned) {
          sentences.push(cleaned);
        }
      }
    } else {
      for (const part of splitLineRegex(line)) {
        const cleaned = part.trim();
        if (cleaned) {
          sentences.push(cleaned);
        }
      }
    }
  }

  return sentences;
}

/**
 * Derives a short display title from the first non-empty line of text.
 */
export function deriveTitle(text: string, fallback = 'Untitled text'): string {
  const firstLine = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);

  if (!firstLine) {
    return fallback;
  }

  if (firstLine.length <= MAX_TITLE_LENGTH) {
    return firstLine;
  }

  return `${firstLine.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`;
}
