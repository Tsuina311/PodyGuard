/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Brand } from './Brand';

afterEach(cleanup);

describe('version tip', () => {
  it('shows local build information without menu actions', () => {
    render(<Brand />);
    fireEvent.click(screen.getByRole('button', { name: /PodyGuard version/ }));
    const tip = screen.getByTestId('app-version');
    expect(tip).toHaveTextContent('Local development');
    expect(tip.querySelector('time')).toHaveAttribute('datetime', '2026-12-01T20:18:10.000Z');
    expect(screen.queryByTestId('developer-mode-toggle')).toBeNull();
    expect(screen.queryByTestId('wake-demo-link')).toBeNull();
  });

  it('keeps Developer mode off by default and exposes the toggle behind the title pulse', () => {
    localStorage.removeItem('podyguard.developer-mode');
    render(<Brand showDeveloperMode />);
    expect(screen.queryByTestId('developer-mode-toggle')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /PodyGuard version/ }));
    const toggle = screen.getByRole('button', { name: 'Developer mode off' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle);
    localStorage.removeItem('podyguard.developer-mode');
  });

  it('stays open when a tap focuses the dot and then clicks it', () => {
    render(<Brand />);
    const dot = screen.getByRole('button', { name: /PodyGuard version/ });
    fireEvent.focus(dot);
    fireEvent.click(dot);
    expect(screen.getByTestId('app-version')).toBeVisible();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('app-version')).toBeNull();
  });
});
