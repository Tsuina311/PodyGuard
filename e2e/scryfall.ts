import type { Page } from '@playwright/test';

type Card = {
  oracleId: string;
  cardId: string;
  name: string;
  typeLine: string;
  oracleText: string;
  keywords: string[];
  artCropUri: string;
};

function printing(card: Card) {
  return {
    id: card.cardId,
    oracle_id: card.oracleId,
    name: card.name,
    type_line: card.typeLine,
    oracle_text: card.oracleText,
    keywords: card.keywords,
    image_uris: { art_crop: card.artCropUri },
  };
}

export async function stubScryfall(page: Page, cards: Card[], partner?: {
  primary: Card;
  secondary: Card;
}) {
  const queries: string[] = [];
  await page.route('https://api.scryfall.com/cards/**', route => {
    const url = new URL(route.request().url());
    const headers = { 'Access-Control-Allow-Origin': '*' };
    if (partner && url.pathname === '/cards/' + partner.primary.cardId) {
      return route.fulfill({ headers, json: printing(partner.primary) });
    }
    if (url.pathname !== '/cards/search') return route.abort();
    const query = url.searchParams.get('q') ?? '';
    queries.push(query);
    const results = partner && query.startsWith(partner.secondary.name)
      ? [partner.secondary] : cards;
    const data = query.startsWith('oracleid:')
      ? results.filter(card => 'oracleid:' + card.oracleId === query)
      : results;
    return route.fulfill({ headers, json: { data: data.map(printing), has_more: false } });
  });
  return queries;
}
