import type { PortraitId } from './index';
import archivist from './archivist.webp?inline';
import instigator from './instigator.webp?inline';
import tidekeeper from './tidekeeper.webp?inline';
import opportunist from './opportunist.webp?inline';
import cultivator from './cultivator.webp?inline';
import timekeeper from './timekeeper.webp?inline';
import guardian from './guardian.webp?inline';
import elegist from './elegist.webp?inline';
import stitcher from './stitcher.webp?inline';
import socialite from './socialite.webp?inline';
import hoarder from './hoarder.webp?inline';
import swarmmaster from './swarmmaster.webp?inline';
import countermage from './countermage.webp?inline';
import duelist from './duelist.webp?inline';
import captain from './captain.webp?inline';

// One on-demand download for the whole picker, independent of the app shell.
export const artwork = {
  archivist,
  instigator,
  tidekeeper,
  opportunist,
  cultivator,
  timekeeper,
  guardian,
  elegist,
  stitcher,
  socialite,
  hoarder,
  swarmmaster,
  countermage,
  duelist,
  captain,
} satisfies Record<PortraitId, string>;
