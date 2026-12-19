/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import '../i18n';
import { FeedbackProvider } from '../feedback/FeedbackContext';
import { AppMenu } from './AppMenu';

afterEach(cleanup);
it('keeps profile and utility actions in the burger without a main-menu entry', async () => {
  render(<MemoryRouter><FeedbackProvider><AppMenu /></FeedbackProvider></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Navigation menu' }));
  const menu = await screen.findByRole('navigation', { name: 'Navigation menu' });
  expect(within(menu).queryByRole('link', { name: 'Main menu' })).toBeNull();
  expect(within(menu).getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
  expect(within(menu).getByRole('link', { name: 'History' })).toHaveAttribute('href', '/history');
  expect(within(menu).getByRole('link', { name: 'My playgroups' })).toHaveAttribute('href', '/account');
  expect(within(menu).getByTestId('wake-demo-link')).toHaveAttribute('href', '/wake');
  expect(within(menu).queryByTestId('developer-mode-toggle')).toBeNull();
});
