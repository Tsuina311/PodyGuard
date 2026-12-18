import type { PAINTED_AVATARS } from '@podyguard/shared';
import archivist from './archivist.webp';
import instigator from './instigator.webp';
import pactmaker from './pactmaker.webp';
import tidekeeper from './tidekeeper.webp';
import opportunist from './opportunist.webp';
import cultivator from './cultivator.webp';
import timekeeper from './timekeeper.webp';
import guardian from './guardian.webp';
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
  archivist: { src: archivist, label: 'Owl', title: 'The Archivist' },
  instigator: { src: instigator, label: 'Goblin', title: 'The Instigator' },
  pactmaker: { src: pactmaker, label: 'Human', title: 'The Pactmaker' },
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
  countermage: { src: countermage, label: 'Wizard', title: 'The Countermage' },
  duelist: { src: duelist, label: 'Cat Warrior', title: 'The Duelist' },
  captain: { src: captain, label: 'Rhino Soldier', title: 'The Captain' },
} satisfies Record<PortraitId, { src: string; label: string; title: string }>;

export function isPortrait(id: string): id is PortraitId {
  return Object.hasOwn(portraits, id);
}
