// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const error = 'Pineapple is only supported in browser environments.';

describe('pineapple in Node', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    { name: 'no window or document', window: undefined, document: undefined },
    { name: 'window without document', window: {}, document: undefined },
  ])('throws when loaded with $name', ({ window, document }) => {
    const sourcePath = join(root, 'pineapple/js/pineapple.js');
    vi.stubGlobal('window', window);
    vi.stubGlobal('document', document);
    expect(() =>
      vm.runInThisContext('(function () {' + readFileSync(sourcePath, 'utf8') + '\n})();', { filename: sourcePath })
    ).toThrow(new Error(error));
  });

  it.each(['pineapple/dist/js/pineapple.js', 'pineapple/dist/js/pineapple.min.js'])(
    'throws when requiring %s in Node',
    (file) => {
      const require = createRequire(import.meta.url);
      const path = join(root, file);
      delete require.cache[require.resolve(path)];
      let caught;
      try {
        require(path);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(Error);
      expect(caught.message).toBe(error);
    }
  );
});
