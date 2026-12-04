/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import { ServerWakeScreen } from './ServerWakeScreen';
import { ThemeToggle } from './ThemeToggle';
import {
  ExplodingSentence,
  LETTER_BURST_MS,
  LETTER_FALL_MS,
  LETTER_FLY_MS,
  LETTER_RETURN_MS,
} from './ExplodingSentence';

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('en');
});

it('applies and keeps the theme selected on the server wake screen', () => {
  localStorage.setItem('podyguard-theme', 'light');
  try {
    const { rerender } = render(<MemoryRouter><ServerWakeScreen /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to sunset mode' }));

    expect(document.documentElement).toHaveAttribute('data-theme', 'sunset');
    expect(localStorage.getItem('podyguard-theme')).toBe('sunset');
    rerender(<MemoryRouter><ThemeToggle /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
    expect(document.documentElement).toHaveAttribute('data-theme', 'sunset');
  } finally {
    localStorage.removeItem('podyguard-theme');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.removeProperty('color-scheme');
  }
});

describe('wake sentence letters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('keeps the burst motion and brings the letter back', () => {
    render(<ExplodingSentence text="Waking" motion="burst" />);
    const titleLetter = screen.getByRole('button', { name: 'W' });
    fireEvent.click(titleLetter);
    expect(titleLetter).toHaveClass('letter-explode');
    act(() => {
      vi.advanceTimersByTime(LETTER_BURST_MS);
    });
    expect(titleLetter).toHaveClass('opacity-0');
    expect(screen.getByRole('button', { name: 'a' })).not.toHaveClass(
      'opacity-0',
    );

    act(() => {
      vi.advanceTimersByTime(LETTER_RETURN_MS + 32);
    });
    expect(titleLetter).not.toHaveClass('opacity-0');
    expect(titleLetter).toBeEnabled();
  });

  it('drops the hovered letter off the screen', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<MemoryRouter><ServerWakeScreen switchable /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'fall' }));
    expect(
      screen.getByRole('heading', { name: 'Waking the tables' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'host' })).toBeNull();

    const [hovered, neighbor] = screen.getAllByRole('button', { name: 'o' });
    fireEvent.pointerEnter(hovered!);
    expect(hovered).toHaveClass('letter-fall');
    expect(neighbor).not.toHaveClass('letter-fall');
    act(() => {
      vi.advanceTimersByTime(LETTER_FALL_MS);
    });
    expect(hovered).toHaveClass('opacity-0');
    expect(neighbor).not.toHaveClass('opacity-0');
  });

  it('throws a hovered letter off on a random heading', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<MemoryRouter><ServerWakeScreen switchable /></MemoryRouter>);
    const [hovered, neighbor] = screen.getAllByRole('button', { name: 'o' });
    fireEvent.pointerEnter(hovered!);
    expect(hovered).toHaveClass('letter-fly');
    expect(hovered?.style.getPropertyValue('--letter-fly-x')).toMatch(/vw$/);
    expect(hovered?.style.getPropertyValue('--letter-fly-y')).toMatch(/vh$/);
    expect(hovered?.style.getPropertyValue('--letter-burst-rot')).toMatch(/deg$/);
    expect(neighbor).not.toHaveClass('letter-fly');
    act(() => {
      vi.advanceTimersByTime(LETTER_FLY_MS);
    });
    expect(hovered).toHaveClass('opacity-0');
    expect(neighbor).not.toHaveClass('opacity-0');
  });

  it('switches back to the burst motion', () => {
    render(<MemoryRouter><ServerWakeScreen switchable /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'burst' }));
    const titleLetter = screen.getByRole('button', { name: 'W' });
    fireEvent.click(titleLetter);
    expect(titleLetter).toHaveClass('letter-explode');
  });

  it('bursts a letter when a finger touches it, before the tap ends', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    render(<ExplodingSentence text="Waking" motion="burst" />);
    const touched = screen.getByRole('button', { name: 'W' });
    fireEvent.pointerEnter(touched);
    expect(touched).not.toHaveClass('letter-explode');
    fireEvent.pointerDown(touched, {
      pointerType: 'touch',
      pointerId: 1,
      clientX: 4,
      clientY: 8,
      buttons: 1,
    });
    expect(touched).toHaveClass('letter-explode');
  });

  it('bursts each letter a finger slides across', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    render(<ExplodingSentence text="Waking" motion="burst" />);
    const first = screen.getByRole('button', { name: 'W' });
    const next = screen.getByRole('button', { name: 'a' });
    const at = (x: number) => (x < 10 ? first : next);
    document.elementFromPoint = (x: number) => at(x);
    document.elementsFromPoint = (x: number) => [at(x)];

    fireEvent.pointerDown(first, {
      pointerType: 'touch',
      pointerId: 1,
      clientX: 0,
      clientY: 8,
      buttons: 1,
    });
    expect(first).toHaveClass('letter-explode');
    expect(next).not.toHaveClass('letter-explode');

    fireEvent.pointerMove(first, {
      pointerType: 'touch',
      pointerId: 1,
      clientX: 20,
      clientY: 8,
      buttons: 1,
    });
    expect(next).toHaveClass('letter-explode');
  });

  it('picks one motion for the waiting screen and hides the switch', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(<MemoryRouter><ServerWakeScreen /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'fall' })).toBeNull();
    const titleLetter = screen.getByRole('button', { name: 'W' });
    fireEvent.click(titleLetter);
    expect(titleLetter).toHaveClass('letter-explode');
    vi.restoreAllMocks();
  });
});
