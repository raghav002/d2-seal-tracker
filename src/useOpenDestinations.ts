import { useState } from 'react';

const KEY = 'd2-seal-tracker:open-destinations';

/**
 * Which destination sections on the Collectibles page are expanded. All start collapsed;
 * the ones the player opens are remembered in this browser when storage allows.
 */
export function useOpenDestinations(): [Set<string>, (destination: string, open: boolean) => void] {
  const [open, setOpen] = useState<Set<string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      return new Set(Array.isArray(saved) ? saved.filter((d) => typeof d === 'string') : []);
    } catch {
      return new Set();
    }
  });
  const toggle = (destination: string, isOpen: boolean) => {
    setOpen((prev) => {
      if (prev.has(destination) === isOpen) return prev;
      const next = new Set(prev);
      if (isOpen) next.add(destination);
      else next.delete(destination);
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]));
      } catch {
        // Storage blocked: sections still open and close for this visit.
      }
      return next;
    });
  };
  return [open, toggle];
}
