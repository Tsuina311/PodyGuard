// Development-only validation and static publication. Never imported by the frontend.
import fs from 'node:fs/promises';
const root = new URL('../apps/web/src/artwork-quiz/', import.meta.url);
const candidates = JSON.parse(await fs.readFile(new URL('candidates.json', root), 'utf8'));
const cards = JSON.parse(await fs.readFile(new URL('card-cache.json', root), 'utf8'));
const wizard = 'https://magic.wizards.com/en/';
const battles1 = wizard + 'news/making-magic/choosing-your-battles-part-1';
const battles2 = wizard + 'news/making-magic/choosing-your-battles-part-2';
const checkin = wizard + 'news/feature/checking-planeswalkers-2015-2015-08-19';
// Native origin, never a planeswalker's destination or the location of a reprint.
const origins = {
  'Boggart Harbinger':'Lorwyn', 'Goblin Guide':'Zendikar', 'Slobad, Goblin Tinkerer':'Mirrodin',
  'Krenko, Mob Boss':'Ravnica', 'Goblin Bushwhacker':'Zendikar', 'Mardu Scout':'Tarkir',
  'Kiki-Jiki, Mirror Breaker':'Kamigawa', 'Imperious Perfect':'Lorwyn', 'Ezuri, Renegade Leader':'Mirrodin',
  'Savra, Queen of the Golgari':'Ravnica', 'Harald, King of Skemfar':'Kaldheim',
  'Olivia Voldaren':'Innistrad', 'Drana, Kalastria Bloodchief':'Zendikar', 'Vona, Butcher of Magan':'Ixalan',
  'Bloodline Keeper':'Innistrad', 'Anje Falkenrath':'Innistrad', 'Kumena, Tyrant of Orazca':'Ixalan',
  'Sygg, River Guide':'Lorwyn', 'Sigarda, Host of Herons':'Innistrad', 'Aurelia, the Warleader':'Ravnica',
  'Linvala, Keeper of Silence':'Zendikar', 'Dragonlord Dromoka':'Tarkir', 'Niv-Mizzet, the Firemind':'Ravnica',
  'Erebos, God of the Dead':'Theros', 'Bontu the Glorified':'Amonkhet', 'Hazoret the Fervent':'Amonkhet',
  'Purphoros, God of the Forge':'Theros', 'Toralf, God of Fury':'Kaldheim', 'Ilharg, the Raze-Boar':'Ravnica',
  'Liliana Vess':'Dominaria', 'Sorin Markov':'Innistrad', 'Jace Beleren':'Vryn', 'Ral Zarek':'Ravnica',
  'Gideon Jura':'Theros', 'Elspeth Tirel':'Capenna', 'Nahiri, the Harbinger':'Zendikar',
  'Narset Transcendent':'Tarkir', 'Sarkhan Vol':'Tarkir', 'Koth of the Hammer':'Mirrodin',
  'Tamiyo, the Moon Sage':'Kamigawa', 'Narset, Parter of Veils':'Tarkir', 'Vraska the Unseen':'Ravnica',
  'Kiora, the Crashing Wave':'Zendikar', 'Ajani Goldmane':'Alara', 'Nahiri, the Lithomancer':'Zendikar',
  'Arlinn Kord':'Innistrad', 'Vivien Reid':'Skalla', 'Daretti, Scrap Savant':'Fiora',
  'Chandra Nalaar':'Avishkar', 'Jaya Ballard':'Dominaria', 'Samut, the Tested':'Amonkhet',
  'Huatli, Warrior Poet':'Ixalan', 'Huatli, Radiant Champion':'Ixalan', 'Saheeli Rai':'Avishkar',
  'Rowan Kenrith':'Eldraine', 'Chandra, Torch of Defiance':'Avishkar', 'Tyvar Kell':'Kaldheim', 'Nissa Revane':'Zendikar',
};
const planeSources = {
  Lorwyn: wizard + 'news/magic-story/planeswalkers-guide-to-lorwyn-eclipsed', Mirrodin: wizard + 'story/mirrodin-plane',
  Ravnica: wizard + 'news/feature/flavorful-guide-guilds-ravnica-2018-10-03',
  Tarkir: wizard + 'news/feature/planeswalkers-guide-khans-tarkir-part-2-2014-09-10',
  Kamigawa: checkin,
  Kaldheim: wizard + 'news/feature/legends-kaldheim-2021-01-21',
  Innistrad: wizard + 'story/innistrad-plane',
  Ixalan: wizard + 'news/feature/planeswalkers-guide-to-the-lost-caverns-of-ixalan',
  Zendikar: wizard + 'story/zendikar-plane', Theros: wizard + 'story/theros-plane',
  Amonkhet: wizard + 'news/making-magic/rabiah-scale-part-1-2018-11-12',
  Dominaria: battles1, Vryn: battles1, Alara: battles2,
  Avishkar: wizard + 'news/feature/planeswalkers-guide-to-aetherdrift-part-1', Eldraine: battles1,
};
// Each editorial lore fact has a primary Wizards reference, separate from Oracle assertions.
const lore = [
  ['Ugin helped Nahiri and Sorin bind the Eldrazi on Zendikar. Bolas did not build that prison.', 'news/magic-story/battle-zendikar-story-summary-2015-12-23'],
  ['Sorin created Avacyn to protect the humans of Innistrad. Edgar is his grandfather, not her creator.', 'story/innistrad-plane'],
  ['Nahiri lured Emrakul to Innistrad for revenge against Sorin. Liliana fought the ensuing invasion.', 'news/feature/planeswalkers-guide-to-innistrad-midnight-hunt'],
  ['Emrakul was sealed inside Innistrad\'s moon with Tamiyo\'s spell. Kozilek was defeated on Zendikar.', 'news/making-magic/eldritch-perfect-part-1-2016-07-11'],
  ['Urza created the silver golem Karn. Mishra was Urza\'s brother, not Karn\'s creator.', 'story/karn-planeswalker'],
  ['Yawgmoth ruled Old Phyrexia as the Father of Machines. Gix was one of his praetors.', 'news/feature/planeswalkers-guide-to-phyrexia-all-will-be-one'],
  ['Ajani was compleated during Dominaria United, then later cured. Teferi was not compleated.', 'news/feature/legends-youll-find-dominaria-united-2022-09-01'],
  ['Tamiyo became the first successfully compleated planeswalker in Neon Dynasty, before Nissa\'s compleation.', 'news/feature/kamigawa-neon-dynastys-booster-fun-lights-it-2022-01-27'],
  ['Griselbrand was one of the four demons in Liliana\'s pact. Rakdos was not one of those creditors.', 'news/making-magic/stories-dominaria-part-1-2018-04-16'],
  ['Gideon gave his life to save Liliana from the consequences of defying Bolas. Jace did not make that sacrifice.', 'news/magic-story/the-legends-of-reality-fracture'],
  ['Niv-Mizzet is the Izzet League\'s parun, or founder. Ral is a much later Izzet leader.', 'news/feature/flavorful-guide-guilds-ravnica-2018-10-03'],
  ['Szadek founded House Dimir. Lazav became its guildmaster much later.', 'news/feature/flavorful-guide-guilds-ravnica-2018-10-03'],
  ['Razia was the founding angel of the Boros Legion. Aurelia is a later guildmaster.', 'news/feature/flavorful-guide-guilds-ravnica-2018-10-03'],
  ['Jace became the Living Guildpact after completing the Implicit Maze. Ral did not hold that role.', 'news/feature/flavorful-guide-guilds-ravnica-allegiance-2019-02-07'],
  ['Azor wrote the original Guildpact and founded the Azorius. Isperia led the guild later.', 'news/making-magic/rivals-no-other-part-1-2018-01-08'],
  ['Sarkhan served Nicol Bolas and guarded the Eye of Ugin at his command. Ugin opposed his twin.', 'news/magic-story/the-madness-of-sarkhan'],
  ['Nicol Bolas and Ugin are twins. Chromium belongs to their wider Elder Dragon family.', 'story/ugin-planeswalker'],
  ['Saheeli and Huatli are romantic partners. Narset is not Huatli\'s partner.', 'news/magic-story/the-legends-of-reality-fracture'],
  ['Mishra is Urza\'s younger brother. Tawnos was Urza\'s apprentice.', 'news/magic-story/the-brothers-war-episode-3-sword-one'],
  ['Edgar Markov is Innistrad\'s first vampire and Sorin\'s grandfather. Sorin belongs to a later generation.', 'news/making-magic/here-and-vow-part-1-2021-11-15'],
];

const includes = (c, text) => c.oracleText.toLowerCase().includes(text.toLowerCase());
const keyword = (c, name) => c.keywords.includes(name);
const predicates = {
  'Cannot block': c => includes(c, "can't block"),
  'Has reach': c => keyword(c, 'Reach'),
  'Not flying': c => !keyword(c, 'Flying'),
  'Protection from Dragons': c => includes(c, 'protection from Demons and from Dragons'),
  'Protection from everything': c => includes(c, 'protection from everything'),
  'Lose the game': c => includes(c, 'you lose the game'),
  'Cannot attack alone': c => includes(c, "can't attack or block alone"),
  'Cast from exile': c => includes(c, 'cast') && includes(c, 'from exile'),
  'No mana cost': c => c.manaCost === '',
  'Artifact creature': c => c.typeLine.includes('Artifact Creature'),
  'Bypasses indestructible': c => includes(c, '-X/-X'),
  'Eligible commander': c => includes(c, 'can be your commander'),
  Changeling: c => keyword(c, 'Changeling'),
  'Five-colour mana': c => includes(c, 'one mana of any color'),
  'Actually a creature': c => c.typeLine.includes('Creature'),
  'Has annihilator': c => keyword(c, 'Annihilator'),
  'Has infect': c => keyword(c, 'Infect'),
  'Not legendary': c => !c.typeLine.includes('Legendary'),
};
const mechanicsNotes = {
  'Cannot block': 'Bloodghast cannot block. Vampire Nighthawk can block and has flying, deathtouch and lifelink.',
  'Has reach': 'Cloudthresher has reach. Force of Nature has trample but no reach.',
  'Not flying': 'Deathmist Raptor has deathtouch and megamorph, but no flying. Thunderbreak Regent has flying.',
  'Protection from Dragons': 'Baneslayer Angel has protection from Demons and Dragons. Akroma, Angel of Wrath has protection from black and red instead.',
  'Protection from everything': 'Progenitus has protection from everything. This Emrakul has protection from spells that are one or more colors.',
  'Lose the game': 'Reanimating Phage triggers a loss because she was not cast from your hand. Platinum Angel prevents its controller from losing.',
  'Cannot attack alone': 'Mogg Flunkies cannot attack or block alone. Mogg Fanatic has no such restriction.',
  'Cast from exile': 'Squee, the Immortal can be cast from your graveyard or from exile. Goblin Nabob only returns from the graveyard to your hand.',
  'No mana cost': 'Ancestral Vision has no mana cost and uses suspend. Ancestral Recall costs one blue mana.',
  'Artifact creature': 'Wurmcoil Engine is an artifact creature. Worldspine Wurm is a green creature without the artifact type.',
  'Bypasses indestructible': 'Toxic Deluge can reduce toughness to zero, which kills even indestructible creatures. Damnation destroys, so indestructible stops it.',
  'Eligible commander': 'Temporal Archmage explicitly allows itself to be your commander. Hero of Dominaria has no such permission in normal Commander rules.',
  Changeling: 'Mirror Entity has changeling, making it every creature type. Clone has no changeling ability of its own; its types depend on what it copies.',
  'Five-colour mana': 'Birds of Paradise can produce one mana of any of the five colors. Noble Hierarch only produces green, white or blue.',
  'Actually a creature': 'The Reality Chip is a legendary artifact creature with reconfigure. Shadowspear is equipment and is not a creature.',
  'Has annihilator': 'Emrakul, the Aeons Torn has annihilator 6. The Promised End instead has a cast trigger that controls an opponent during their next turn.',
  'Has infect': 'Blightsteel Colossus has infect. Darksteel Colossus has trample and indestructible but no infect.',
  'Not legendary': 'Platinum Angel is not legendary. Memnarch is a legendary artifact creature.',
};

const output = [];
for (const seed of candidates) {
  const correct = cards[seed.correct], incorrect = cards[seed.incorrect];
  if (!correct || !incorrect) throw Error('Missing metadata: ' + seed.id);
  let explanation, sourceUrl = correct.sourceUrl;
  const assertExclusive = predicate => {
    if (!predicate(correct) || predicate(incorrect)) throw Error('Ambiguous or false claim: ' + seed.id + ' ' + seed.affirmation);
  };
  if (seed.category === 'creature-type') {
    const negated = seed.affirmation.startsWith('Not ');
    const type = seed.affirmation.replace(/^Not /, '').toLowerCase();
    assertExclusive(c => {
      const hasType = c.typeLine.toLowerCase().split(/[^a-z]+/).includes(type) || keyword(c, 'Changeling');
      return negated ? !hasType : hasType;
    });
    explanation = `${correct.name}: ${correct.typeLine}. ${incorrect.name}: ${incorrect.typeLine}. These are their current Oracle types.`;
  } else if (seed.category === 'plane') {
    const plane = seed.affirmation.replace('From ', '');
    if (origins[correct.name] !== plane || !origins[incorrect.name] || origins[incorrect.name] === plane) throw Error('Ambiguous origin: ' + seed.id);
    explanation = `${correct.name} is native to ${plane}; ${incorrect.name} is from ${origins[incorrect.name]}.`;
    if (plane === 'Avishkar') explanation += ' Avishkar was formerly called Kaladesh.';
    sourceUrl = planeSources[plane];
    if (!sourceUrl) throw Error('Missing origin source: ' + seed.id);
  } else if (seed.category === 'lore') {
    const fact = lore[Number(seed.id.split('-').at(-1)) - 1];
    if (!fact) throw Error('Missing editorial lore review: ' + seed.id);
    [explanation, sourceUrl] = [fact[0], wizard + fact[1]];
  } else if (seed.category === 'mechanics') {
    if (seed.affirmation === 'Higher power' || seed.affirmation === 'Higher mana value') {
      const field = seed.affirmation === 'Higher power' ? 'power' : 'manaValue';
      if (!(Number(correct[field]) > Number(incorrect[field]))) throw Error('Invalid comparison: ' + seed.id);
      explanation = `${correct.name} has ${seed.affirmation === 'Higher power' ? 'power' : 'mana value'} ${correct[field]}; ${incorrect.name} has ${incorrect[field]}.`;
    } else {
      const predicate = predicates[seed.affirmation];
      if (!predicate) throw Error('Missing Oracle validator: ' + seed.affirmation);
      assertExclusive(predicate);
      explanation = mechanicsNotes[seed.affirmation];
    }
  } else {
    if (seed.affirmation === 'Printed earlier') {
      if (!(correct.releasedAt < incorrect.releasedAt)) throw Error('First printing order: ' + seed.id);
      explanation = `${correct.name} first appeared on ${correct.releasedAt}; ${incorrect.name} on ${incorrect.releasedAt}. Reprints do not change this order.`;
    } else if (seed.affirmation === 'Reserved List') {
      assertExclusive(c => c.reserved);
      sourceUrl = wizard + 'news/announcements/official-reprint-policy';
      explanation = `${correct.name} is on the Reserved List. ${incorrect.name} is not.`;
    } else if (seed.affirmation === 'Original planeswalker') {
      assertExclusive(c => c.set === 'lrw' && c.typeLine.includes('Planeswalker'));
      explanation = 'Garruk Wildspeaker debuted with the first five planeswalker cards in Lorwyn (2007). Elspeth, Knight-Errant debuted in Shards of Alara (2008).';
    } else if (seed.affirmation === 'From Alpha') {
      assertExclusive(c => c.set === 'lea');
      explanation = 'Royal Assassin appeared in Alpha in 1993. Visara the Dreadful debuted in Onslaught in 2002.';
    } else if (seed.affirmation === 'Original Elder Dragon') {
      assertExclusive(c => c.set === 'leg' && c.typeLine.includes('Elder Dragon'));
      explanation = 'Chromium was one of the five Elder Dragons printed in Legends in 1994. Ugin received his first planeswalker card in Fate Reforged in 2015.';
    } else if (seed.affirmation === 'Power Nine') {
      assertExclusive(c => ['Ancestral Recall','Black Lotus','Mox Emerald','Mox Jet','Mox Pearl','Mox Ruby','Mox Sapphire','Time Walk','Timetwister'].includes(c.name));
      explanation = 'Time Walk is one of the original Power Nine. Time Warp is a later extra-turn spell from Tempest.';
    } else throw Error('Missing history review: ' + seed.id);
  }
  const publicCard = ({name,scryfallId,artUrl,cardImageUrl,backImageUrl,sourceUrl,artist}) => ({name,scryfallId,artUrl,cardImageUrl,...(backImageUrl?{backImageUrl}:{}),sourceUrl,artist});
  const affirmation = seed.affirmation === 'Lose the game' ? 'Reanimation penalty' : seed.affirmation === 'Five-colour mana' ? 'Any-colour mana' : seed.affirmation;
  if (affirmation.split(/\s+/).length > 4) throw Error('Affirmation too long: ' + seed.id);
  output.push({id:seed.id,category:seed.category,difficulty:seed.difficulty,affirmation,correctCard:publicCard(correct),incorrectCard:publicCard(incorrect),explanation,sourceUrl});
}
if (new Set(output.map(q=>q.id)).size !== output.length) throw Error('Duplicate question IDs');
await fs.writeFile(new URL('questions.json', root), JSON.stringify(output,null,2)+'\n');
console.log(`Published ${output.length} questions; all mechanical, type and date comparisons passed Oracle validation.`);
