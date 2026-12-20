import type { PAINTED_AVATARS } from '@podyguard/shared';
import archivist from './archivist.webp';
import instigator from './instigator.webp';
import tidekeeper from './tidekeeper.webp';
import opportunist from './opportunist.webp';
import cultivator from './cultivator.webp';
import timekeeper from './timekeeper.webp';
// The Angel is available even on a cold profile without a second network request.
import guardian from './guardian.webp?inline';
import elegist from './elegist.webp';
import stitcher from './stitcher.webp';
import socialite from './socialite.webp';
import hoarder from './hoarder.webp';
import swarmmaster from './swarmmaster.webp';
import countermage from './countermage.webp';
import duelist from './duelist.webp';
import captain from './captain.webp';

export type PortraitId = (typeof PAINTED_AVATARS)[number];

export const portraits = {
  archivist: { src: archivist, label: 'Bird', title: 'The Archivist' },
  instigator: { src: instigator, label: 'Goblin', title: 'The Instigator' },
  tidekeeper: { src: tidekeeper, label: 'Merfolk', title: 'The Tidekeeper' },
  opportunist: { src: opportunist, label: 'Fox', title: 'The Opportunist' },
  cultivator: { src: cultivator, label: 'Elf', title: 'The Cultivator' },
  timekeeper: { src: timekeeper, label: 'Spirit', title: 'The Timekeeper' },
  guardian: { src: guardian, label: 'Angel', title: 'The Guardian' },
  elegist: { src: elegist, label: 'Skeleton', title: 'The Elegist' },
  stitcher: { src: stitcher, label: 'Zombie', title: 'The Stitcher' },
  socialite: { src: socialite, label: 'Vampire', title: 'The Socialite' },
  hoarder: { src: hoarder, label: 'Dragon', title: 'The Hoarder' },
  swarmmaster: { src: swarmmaster, label: 'Rat', title: 'The Swarmmaster' },
  countermage: { src: countermage, label: 'Human', title: 'The Countermage' },
  duelist: { src: duelist, label: 'Cat', title: 'The Duelist' },
  captain: { src: captain, label: 'Rhino', title: 'The Captain' },
} satisfies Record<PortraitId, { src: string; label: string; title: string }>;

export function isPortrait(id: string): id is PortraitId {
  return Object.hasOwn(portraits, id);
}

// Start the picker downloads during sign-in, without competing with Google or
// adding the full portrait collection to every player's initial JS download.
const warming = new Map<string, HTMLImageElement>();
export function warmPortraits() {
  for (const { src } of Object.values(portraits)) {
    if (warming.has(src)) continue;
    const image = new Image();
    warming.set(src, image);
    image.fetchPriority = 'low';
    image.onerror = () => warming.delete(src);
    image.src = src;
    void image.decode?.().catch(() => warming.delete(src));
  }
}
