import { useState } from 'react';

const KEY = 'd2-seal-tracker:hide-completed';

/** The "hide completed" toggle, remembered in this browser when storage allows. */
export function useHideCompleted(): [boolean, (hide: boolean) => void] {
  const [hide, setHide] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'true';
    } catch {
      return false;
    }
  });
  const update = (next: boolean) => {
    setHide(next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      // Storage blocked (private window, cleared site data): the toggle still works for this visit.
    }
  };
  return [hide, update];
}
