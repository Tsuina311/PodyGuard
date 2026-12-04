// Development-only: no Scryfall metadata requests are made by the game.
// Run: node scripts/generate-artwork-quiz.mjs
import fs from 'node:fs/promises';
const root = new URL('../apps/web/src/artwork-quiz/', import.meta.url);
const seeds = JSON.parse(await fs.readFile(new URL('candidates.json', root), 'utf8'));
const cachePath = new URL('card-cache.json', root);
let cache = {};
// Pass --refresh when reviewing Oracle changes or adding new printings.
try { cache = JSON.parse(await fs.readFile(cachePath, 'utf8')); } catch {}
if (process.argv.includes('--refresh')) cache = {};
const names = [...new Set(seeds.flatMap(q => [q.correct, q.incorrect]))];
for (const name of names) {
  if (cache[name]) continue;
  // Oldest English, paper, non-promo printing: stable original artwork and release date.
  const query = '!' + JSON.stringify(name) + ' lang:en game:paper -is:promo';
  const url = new URL('https://api.scryfall.com/cards/search');
  Object.entries({q:query, unique:'prints', order:'released', dir:'asc'}).forEach(([k,v])=>url.searchParams.set(k,v));
  const response = await fetch(url, {headers:{'User-Agent':'PodyGuard-ArtworkQuiz/1.0 (static dataset generation)', Accept:'application/json'}});
  if (!response.ok) throw Error(name + ': HTTP ' + response.status);
  const result = await response.json();
  const c = result.data.find(card => (card.image_uris ?? card.card_faces?.[0]?.image_uris)?.art_crop && (card.image_uris ?? card.card_faces?.[0]?.image_uris)?.normal && card.image_status !== 'missing');
  if (!c) throw Error('No single-face artwork: ' + name);
  const images = c.image_uris ?? c.card_faces[0].image_uris;
  const face = c.card_faces?.[0] ?? c;
  cache[name] = {name:face.name,scryfallId:c.id,artUrl:images.art_crop,cardImageUrl:images.normal,
    sourceUrl:c.scryfall_uri.split('?')[0],backImageUrl:c.card_faces?.[1]?.image_uris?.normal,typeLine:face.type_line,oracleText:face.oracle_text??'',keywords:c.keywords??[],
    power:c.power??null,manaValue:c.cmc,manaCost:c.mana_cost??'',reserved:c.reserved,releasedAt:c.released_at,set:c.set,
    artist:c.artist,flavorText:c.flavor_text??''};
  await fs.writeFile(cachePath, JSON.stringify(cache,null,2)+'\n');
  console.log(Object.keys(cache).length+'/'+names.length+' '+name);
  await new Promise(resolve=>setTimeout(resolve,150));
}
console.log('Resolved '+names.length+' specific printings. Run curate-artwork-quiz.mjs to validate and publish.');
