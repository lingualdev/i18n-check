import path from 'path';
import { describe, expect, it } from 'vitest';
import { extractReactIntlKeys } from './reactIntlSrcParser.js';

const fixtureDir = path.join(
  process.cwd(),
  'translations/codeExamples/react-intl/src'
);

describe('extractReactIntlKeys', () => {
  it('extracts keys from JSX and formatMessage calls', () => {
    const result = extractReactIntlKeys([
      path.join(fixtureDir, 'App.tsx'),
      path.join(fixtureDir, 'Content.tsx'),
    ]);

    expect(result).toContainEqual({
      file: path.normalize(path.join(fixtureDir, 'App.tsx')),
      key: 'message.argument',
    });
    expect(result).toContainEqual({
      file: path.normalize(path.join(fixtureDir, 'App.tsx')),
      key: 'message.plural',
    });
    expect(result).toContainEqual({
      file: path.normalize(path.join(fixtureDir, 'Content.tsx')),
      key: 'test.drive.one',
    });
    expect(result).toContainEqual({
      file: path.normalize(path.join(fixtureDir, 'Content.tsx')),
      key: 'message.simple',
    });
  });
});
