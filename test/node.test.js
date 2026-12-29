// @vitest-environment node
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('pineapple in Node', () => {
  it('exports the library when loaded outside the browser', () => {
    const require = createRequire(import.meta.url);
    const dist = join(root, 'pineapple/dist/js/pineapple.js');
    delete require.cache[require.resolve(dist)];
    const pineapple = require(dist);
    expect(typeof pineapple.ajax).toBe('function');
    expect(typeof pineapple.pageLoader).toBe('function');
    expect(pineapple.polyfill).toBeUndefined();
  });

  it('skips browser setup and exports the source outside the browser', async () => {
    const { readFileSync } = await import('node:fs');
    const vm = await import('node:vm');
    const sourcePath = join(root, 'pineapple/js/pineapple.js');
    const source = readFileSync(sourcePath, 'utf8');
    const module = { exports: {} };
    vm.runInNewContext(source, { module, exports: module.exports, console }, { filename: sourcePath });
    expect(typeof module.exports.ajax).toBe('function');
  });
});
