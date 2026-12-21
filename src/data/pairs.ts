/**
 * Featured projects come in pairs grouped by context. The same pairs become the
 * three zones of game mode, so `pair` is shared with the world later on.
 */
export const PAIRS = {
  tables: {
    title: 'Learning from tables',
    titleBlueprint: 'zone_01 / data science lab',
    blurb: 'Two models on messy real data. One sorts people, one predicts minutes.',
  },
  products: {
    title: 'Products people book',
    titleBlueprint: 'zone_02 / product studio',
    blurb: 'Two booking platforms. One for university office hours, one for paid expert sessions.',
  },
  robots: {
    title: 'Robots that learn',
    titleBlueprint: 'zone_03 / robotics bay',
    blurb: 'Agents that learn to walk and robots that learn to deliver.',
  },
} as const;

export type PairId = keyof typeof PAIRS;
export const PAIR_IDS = Object.keys(PAIRS) as [PairId, ...PairId[]];
