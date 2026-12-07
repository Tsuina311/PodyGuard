/** @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useControlsDismiss } from './use-controls-dismiss';

const surfaces: HTMLElement[] = [];
const listeners: [string, EventListener][] = [];
afterEach(() => {
  cleanup();
  for (const [type, listener] of listeners.splice(0)) document.removeEventListener(type, listener, true);
  for (const surface of surfaces.splice(0)) surface.remove();
});

function makeSurface() {
  const surface = document.createElement('section');
  surface.innerHTML = '<button data-life-button>+</button><button data-counter>Counter</button>';
  document.body.append(surface);
  surfaces.push(surface);
  return { surface: { current: surface }, life: surface.querySelector('button')!, counter: surface.querySelector('[data-counter]')! };
}
function pointer(target: Element, type: string) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail: 1 });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  act(() => { target.dispatchEvent(event); });
}
function mouse(target: Element, type: string) {
  act(() => { target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 })); });
}

it('blocks native document-level feedback through pointer-up and the compatibility click', () => {
  const { surface, life } = makeSurface();
  const onDismiss = vi.fn();
  const documentDown = vi.fn();
  const documentClick = vi.fn();
  for (const [type, listener] of [['pointerdown', documentDown], ['click', documentClick]] as const) {
    document.addEventListener(type, listener, true);
    listeners.push([type, listener]);
  }
  const { rerender } = renderHook(({ active }) => useControlsDismiss({ surface, active, blocked: false, onDismiss }), { initialProps: { active: true } });
  pointer(life, 'pointerdown');
  expect(onDismiss).not.toHaveBeenCalled(); // Keep hit-testing blocked for the entire press.
  expect(documentDown).not.toHaveBeenCalled();
  pointer(life, 'pointerup');
  expect(onDismiss).toHaveBeenCalledTimes(1);
  rerender({ active: false });
  mouse(life, 'mousedown');
  mouse(life, 'mouseup');
  mouse(life, 'click');
  expect(documentClick).not.toHaveBeenCalled();

  pointer(life, 'pointerdown');
  pointer(life, 'pointerup');
  mouse(life, 'click');
  expect(documentDown).toHaveBeenCalledTimes(1);
  expect(documentClick).toHaveBeenCalledTimes(1);
});

it('allows the revealed control buttons and ignores gestures while a sheet is open', () => {
  const { surface, life, counter } = makeSurface();
  const onDismiss = vi.fn();
  const counterClick = vi.fn();
  counter.addEventListener('click', counterClick);
  const { rerender } = renderHook(({ blocked }) => useControlsDismiss({ surface, active: true, blocked, onDismiss }), { initialProps: { blocked: false } });
  pointer(counter, 'pointerdown');
  pointer(counter, 'pointerup');
  mouse(counter, 'click');
  expect(counterClick).toHaveBeenCalledTimes(1);
  expect(onDismiss).not.toHaveBeenCalled();
  rerender({ blocked: true });
  pointer(life, 'pointerdown');
  pointer(life, 'pointerup');
  mouse(life, 'click');
  expect(onDismiss).not.toHaveBeenCalled();
});
