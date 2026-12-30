import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import useFreshMorning, { AWAY } from './useFreshMorning';

global.IS_REACT_ACT_ENVIRONMENT = true;
jest.mock('./usePreview', () => ({ usePreviewStore: { getState: () => ({ now: null }) } }));
jest.mock('../store/playerStore', () => ({ usePlayer: { getState: () => ({ playing: false }) } }));

const show = (hidden) => act(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  document.dispatchEvent(new Event('visibilitychange'));
});

it('밤새 켜 둔 화면은 돌아올 때 새로 받고, 잠깐 다녀온 것·조합을 만들던 화면은 그대로', () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(0);
  const reload = jest.fn();
  const Page = () => { useFreshMorning(reload); return null; };
  act(() => createRoot(document.createElement('div')).render(<Page />));
  const away = (ms) => { show(true); now.mockReturnValue(Date.now() + ms); show(false); };
  away(AWAY - 1000);
  expect(reload).not.toHaveBeenCalled();
  away(AWAY);
  expect(reload).toHaveBeenCalledTimes(1);
  window.history.pushState({}, '', '/create');
  away(AWAY * 3);
  expect(reload).toHaveBeenCalledTimes(1);
  now.mockRestore();
});
