import { basename } from 'node:path';
import { expect } from 'vitest';

/**
 * Equality assertion that logs test name, file name, and full path on failure.
 */
export function assertEquals<T>(
  actual: T,
  expected: T,
  testName: string,
  filePath: string
): void {
  try {
    expect(actual).toEqual(expected);
  } catch (error) {
    const fileName = basename(filePath);
    console.error(
      `[TEST FAILED] test="${testName}" file="${fileName}" path="${filePath}"`
    );
    throw error;
  }
}
