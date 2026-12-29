import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = join(root, 'pineapple/js/pineapple.js');
const source = readFileSync(sourcePath, 'utf8');

function loadPineapple() {
  vm.runInThisContext('(function () {' + source + '\n;globalThis.__pineapple = pineapple;\n})();', {
    filename: sourcePath,
  });
  return globalThis.__pineapple;
}

describe('pineapple', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete globalThis.__pineapple;
  });

  it('replaces a container with fetched HTML', async () => {
    document.body.innerHTML = '<div id="pa-ajax-content">old</div>';
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ text: () => Promise.resolve('<p>new</p>') }))
    );
    const pineapple = loadPineapple();
    pineapple.ajax('ajax.html');
    await vi.waitFor(() => {
      expect(document.getElementById('pa-ajax-content').innerHTML).toBe('<p>new</p>');
    });
  });

  it('logs ajax failures', async () => {
    const error = new Error('nope');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(error))
    );
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const pineapple = loadPineapple();
    pineapple.ajax('missing.html', 'pa-ajax-content');
    await vi.waitFor(() => {
      expect(spy).toHaveBeenCalledWith(error);
    });
  });

  it('reveals the page after the loader interval', () => {
    document.body.innerHTML = '<div id="pa-loader"></div><div id="pa-loader-div" style="display:none"></div>';
    const pineapple = loadPineapple();
    pineapple.pageLoader(1000);
    expect(document.getElementById('pa-loader').style.display).toBe('');
    vi.advanceTimersByTime(1000);
    expect(document.getElementById('pa-loader').style.display).toBe('none');
    expect(document.getElementById('pa-loader-div').style.display).toBe('block');
  });

  it('counts down and shows the finished message', () => {
    document.body.innerHTML = '<div id="timer"></div>';
    const pineapple = loadPineapple();
    const future = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 3000).toISOString();
    pineapple.countdown.init(future, 'timer', 'done');
    vi.advanceTimersByTime(1000);
    expect(document.getElementById('timer').innerHTML).toContain('days');
    vi.advanceTimersByTime(3 * 24 * 60 * 60 * 1000);
    expect(document.getElementById('timer').innerHTML).toBe('done');
  });

  it('smooth scrolls to an existing anchor and ignores a missing one', () => {
    document.body.innerHTML =
      '<a class="pa-scroll" href="#target">go</a><a class="pa-scroll" href="#missing">missing</a><div id="target"></div>';
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    loadPineapple();

    const missing = document.querySelector('a[href="#missing"]');
    const missingEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    missing.dispatchEvent(missingEvent);
    expect(missingEvent.defaultPrevented).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();

    const link = document.querySelector('a[href="#target"]');
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(scrollTo).toHaveBeenCalled();
  });

  it('fades the navbar after scrolling past the threshold', () => {
    document.body.innerHTML = '<nav class="pa-nav-fade"><a href="#x">link</a></nav>';
    const pineapple = loadPineapple();
    pineapple.navFadeThreshold = 100;
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 150 });
    window.dispatchEvent(new Event('scroll'));
    expect(document.querySelector('.pa-nav-fade').classList.contains('opaque')).toBe(true);
    expect(document.querySelector('.pa-nav-fade a').classList.contains('opaque')).toBe(true);

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    window.dispatchEvent(new Event('scroll'));
    expect(document.querySelector('.pa-nav-fade').classList.contains('opaque')).toBe(false);
  });

  it('uses the banner height as the navbar fade threshold', () => {
    document.body.innerHTML = '<div class="pa-banner"></div><nav class="pa-nav-fade"></nav>';
    Object.defineProperty(document.querySelector('.pa-banner'), 'offsetHeight', { configurable: true, value: 80 });
    loadPineapple();
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 90 });
    window.dispatchEvent(new Event('scroll'));
    expect(document.querySelector('.pa-nav-fade').classList.contains('opaque')).toBe(true);
  });

  it('slides elements into view on scroll', () => {
    document.body.innerHTML = '<div class="pa-slideanim"></div>';
    const element = document.querySelector('.pa-slideanim');
    element.getBoundingClientRect = () => ({ top: 10 });
    loadPineapple();
    window.dispatchEvent(new Event('scroll'));
    expect(element.classList.contains('pa-slide')).toBe(true);
  });

  it('does not smooth scroll links that opt out or lack a scroll class', () => {
    document.body.innerHTML =
      '<nav class="navbar"></nav><a href="#target">plain</a><a class="pa-scroll pa-noscroll" href="#target">skip</a><a class="nav-link" href="#target">nav</a><div id="target"></div>';
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    loadPineapple();
    document
      .querySelector('a[href="#target"]')
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    document.querySelector('.pa-noscroll').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(scrollTo).not.toHaveBeenCalled();
    document.querySelector('.nav-link').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('falls back to setting the hash when pushState is unavailable', () => {
    document.body.innerHTML = '<a class="navbar-brand" href="#target">brand</a><div id="target"></div>';
    vi.stubGlobal('scrollTo', vi.fn());
    const original = history.pushState;
    history.pushState = undefined;
    try {
      loadPineapple();
      document
        .querySelector('.navbar-brand')
        .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      expect(window.location.hash).toBe('#target');
    } finally {
      history.pushState = original;
    }
  });

  it('leaves slide animations alone while they are below the viewport', () => {
    document.body.innerHTML = '<div class="pa-slideanim"></div>';
    const element = document.querySelector('.pa-slideanim');
    element.getBoundingClientRect = () => ({ top: 5000 });
    loadPineapple();
    window.dispatchEvent(new Event('scroll'));
    expect(element.classList.contains('pa-slide')).toBe(false);
  });

  it('waits for DOMContentLoaded before binding smooth scrolling', () => {
    document.body.innerHTML = '<a class="btn" href="#target">btn</a><div id="target"></div>';
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    Object.defineProperty(document, 'readyState', { configurable: true, value: 'loading' });
    loadPineapple();
    document.querySelector('.btn').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(scrollTo).not.toHaveBeenCalled();
    Object.defineProperty(document, 'readyState', { configurable: true, value: 'complete' });
    document.dispatchEvent(new Event('DOMContentLoaded'));
    document.querySelector('.btn').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(scrollTo).toHaveBeenCalled();
  });
});
