// Wizards' December 14, 2026 Game Changers list. Keep the categories with the
// rules version because Scryfall supplies artwork and may update its flags separately.
export const GAME_CHANGER_GROUPS = [
  { id: 'disruption', cards: [
    "Aura Shards",
    "Braids, Cabal Minion",
    "Cyclonic Rift",
    "Drannith Magistrate",
    "Farewell",
    "Fierce Guardianship",
    "Force of Will",
    "Glacial Chasm",
    "Grand Arbiter Augustin IV",
    "Humility",
    "Narset, Parter of Veils",
    "Notion Thief",
    "Opposition Agent",
    "Orcish Bowmasters",
    "Teferi's Protection",
    "Tergrid, God of Fright",
    "The Tabernacle at Pendrell Vale",
  ] },
  { id: 'tutors', cards: [
    "Crop Rotation",
    "Demonic Consultation",
    "Demonic Tutor",
    "Enlightened Tutor",
    "Entomb",
    "Gamble",
    "Gifts Ungiven",
    "Imperial Seal",
    "Intuition",
    "Mystical Tutor",
    "Natural Order",
    "Survival of the Fittest",
    "Tainted Pact",
    "Vampiric Tutor",
    "Worldly Tutor",
  ] },
  { id: 'resourceAdvantage', cards: [
    "Bolas's Citadel",
    "Field of the Dead",
    "Griselbrand",
    "Jeska's Will",
    "Mana Drain",
    "Necropotence",
    "Rhystic Study",
    "Seedborn Muse",
    "Smothering Tithe",
    "Sylvan Primordial",
    "The One Ring",
  ] },
  { id: 'permanentFastMana', cards: [
    "Ancient Tomb",
    "Chrome Mox",
    "Gaea's Cradle",
    "Gemstone Caverns",
    "Grim Monolith",
    "Lion's Eye Diamond",
    "Mana Vault",
    "Mishra's Workshop",
    "Mox Amber",
    "Mox Diamond",
    "Mox Opal",
    "Serra's Sanctum",
  ] },
  { id: 'comboPieces', cards: [
    "Ad Nauseam",
    "Displacer Kitten",
    "Thassa's Oracle",
    "Underworld Breach",
  ] },
] as const;

export function gameChangerBracket(selected: ReadonlySet<string>) {
  const fastCount = countPermanentFastMana(selected);
  if (selected.size > 6 || fastCount > 3) return 5;
  if (selected.size > 3 || fastCount > 0) return 4;
  return selected.size > 0 ? 3 : 1;
}

export function countPermanentFastMana(selected: ReadonlySet<string>) {
  return GAME_CHANGER_GROUPS.find((group) => group.id === 'permanentFastMana')
    ?.cards.filter((name) => selected.has(name)).length ?? 0;
}
