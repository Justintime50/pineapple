// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = ['pineapple/js/pineapple.js', 'pineapple/dist/js/pineapple.js', 'pineapple/dist/js/pineapple.min.js'];

describe('pineapple in Node', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(files)('requires and imports %s without initializing the DOM', (file) => {
    const path = join(root, file);
    const script = `
      import assert from 'node:assert/strict';
      import { createRequire } from 'node:module';
      const require = createRequire(import.meta.url);
      const required = require(process.argv[1]);
      const imported = await import(process.argv[2]);
      assert.equal(required, imported.default);
      assert.equal(required.disableSmoothScrolling, false);
      assert.equal(required.navFadeThreshold, 500);
      assert.equal(typeof required.ajax, 'function');
      assert.equal(typeof required.pageLoader, 'function');
      assert.equal(required.scrollOffset, undefined);
      assert.equal(Object.hasOwn(required, 'polyfill'), false);
      assert.equal(typeof globalThis.window, 'undefined');
      assert.equal(typeof globalThis.document, 'undefined');
    `;
    expect(() =>
      execFileSync(process.execPath, ['--input-type=module', '-e', script, path, pathToFileURL(path).href], {
        stdio: 'pipe',
      })
    ).not.toThrow();
  });

  it.each([
    { name: 'window without document', window: {}, document: undefined },
    { name: 'document without window', window: undefined, document: {} },
  ])('exports Pineapple without initializing with $name', ({ window, document }) => {
    vi.stubGlobal('window', window);
    vi.stubGlobal('document', document);
    for (const file of files) {
      const path = join(root, file);
      const module = { exports: {} };
      vm.runInThisContext('(function (module, exports) {' + readFileSync(path, 'utf8') + '\n});', {
        filename: path,
      })(module, module.exports);
      expect(module.exports.disableSmoothScrolling).toBe(false);
      expect(typeof module.exports.ajax).toBe('function');
      expect(module.exports.scrollOffset).toBeUndefined();
      expect(module.exports).not.toHaveProperty('polyfill');
    }
  });
});
