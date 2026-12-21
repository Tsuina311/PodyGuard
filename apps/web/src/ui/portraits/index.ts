import type { PAINTED_AVATARS } from '@podyguard/shared';

export type PortraitId = (typeof PAINTED_AVATARS)[number];

export const portraits = {
  archivist: { label: 'Bird', title: 'The Archivist' },
  instigator: { label: 'Goblin', title: 'The Instigator' },
  tidekeeper: { label: 'Merfolk', title: 'The Tidekeeper' },
  opportunist: { label: 'Fox', title: 'The Opportunist' },
  cultivator: { label: 'Elf', title: 'The Cultivator' },
  timekeeper: { label: 'Spirit', title: 'The Timekeeper' },
  guardian: { label: 'Angel', title: 'The Guardian' },
  elegist: { label: 'Skeleton', title: 'The Elegist' },
  stitcher: { label: 'Zombie', title: 'The Stitcher' },
  socialite: { label: 'Vampire', title: 'The Socialite' },
  hoarder: { label: 'Dragon', title: 'The Hoarder' },
  swarmmaster: { label: 'Rat', title: 'The Swarmmaster' },
  countermage: { label: 'Human', title: 'The Countermage' },
  duelist: { label: 'Cat', title: 'The Duelist' },
  captain: { label: 'Rhino', title: 'The Captain' },
} satisfies Record<PortraitId, { label: string; title: string }>;

export function isPortrait(id: string): id is PortraitId {
  return Object.hasOwn(portraits, id);
}

type Artwork = Record<PortraitId, string>;
let loaded: Artwork | undefined;
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

export function warmPortraits() {
  if (loaded || loading) return;
  loading = import('./portrait-art').then(({ artwork }) => {
    loaded = artwork;
    for (const notify of listeners) notify();
  }).catch(() => {
    // Keep the initial visible. A new mount or reconnect can try again.
    loading = undefined;
  });
}

export function subscribeToPortraits(notify: () => void) {
  if (loaded) return () => {};
  listeners.add(notify);
  if (listeners.size === 1) window.addEventListener('online', warmPortraits);
  warmPortraits();
  return () => {
    listeners.delete(notify);
    if (!listeners.size) window.removeEventListener('online', warmPortraits);
  };
}

export function getPortraits() {
  return loaded;
}
