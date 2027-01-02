// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { Dialog } from './ui';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  history.replaceState(null, '');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const settle = () => act(() => new Promise((done) => setTimeout(done, 60)));

it('closes an open sheet with Back and keeps the screen', async () => {
  const closed = vi.fn(),
    here = location.href;
  render(
    <Dialog title="Likho" onClose={closed}>
      <p>andar</p>
    </Dialog>,
  );
  expect(history.state?.sheet).toBeTruthy();
  history.back();
  await settle();
  expect(closed).toHaveBeenCalledTimes(1);
  expect(location.href).toBe(here);
});
it('asks first when something is written, and stays open on a no', async () => {
  const closed = vi.fn();
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(
    <Dialog title="Likho" dirty onClose={closed}>
      <p>andar</p>
    </Dialog>,
  );
  history.back();
  await settle();
  expect(closed).not.toHaveBeenCalled();
  expect(screen.getByText('andar')).toBeTruthy();
  expect(history.state?.sheet).toBeTruthy();
});
it('takes its step out of the history when closed by hand', async () => {
  const { unmount } = render(
    <Dialog title="Likho" onClose={() => {}}>
      <p>andar</p>
    </Dialog>,
  );
  unmount();
  await settle();
  expect(history.state?.sheet).toBeUndefined();
});
