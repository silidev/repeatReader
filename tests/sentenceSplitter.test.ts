import { fileURLToPath } from 'node:url';
import { describe, it } from 'vitest';
import { deriveTitle, splitSentences } from '../src/sentenceSplitter';
import { assertEquals } from './testUtils';

const FILE_PATH = fileURLToPath(import.meta.url);

describe('sentenceSplitter', () => {
  it('splits standard English and German sentences', () => {
    const input = 'Hello world. Wie geht es dir? Alles gut!';
    assertEquals(
      splitSentences(input),
      ['Hello world.', 'Wie geht es dir?', 'Alles gut!'],
      'splits standard English and German sentences',
      FILE_PATH
    );
  });

  it('splits on newlines and ignores blank lines', () => {
    const input = '\n  First line without period  \n\nSecond sentence. Third!\n';
    assertEquals(
      splitSentences(input),
      ['First line without period', 'Second sentence.', 'Third!'],
      'splits on newlines and ignores blank lines',
      FILE_PATH
    );
  });

  it('returns empty array for whitespace-only input', () => {
    assertEquals(
      splitSentences('   \n\t  '),
      [],
      'returns empty array for whitespace-only input',
      FILE_PATH
    );
  });

  it('derives a truncated title from the first non-empty line', () => {
    const longLine = `\n   ${'A'.repeat(60)}\nSecond line`;
    assertEquals(
      deriveTitle(longLine),
      `${'A'.repeat(47)}…`,
      'derives a truncated title from the first non-empty line',
      FILE_PATH
    );
  });

  it('uses fallback title when text is empty', () => {
    assertEquals(
      deriveTitle('   ', 'Empty'),
      'Empty',
      'uses fallback title when text is empty',
      FILE_PATH
    );
  });
});
