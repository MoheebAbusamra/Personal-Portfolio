/**
 * The delivery time model's answers. The model is retrained from the project's
 * notebook (tools/evidence/delivery.py) and asked about every mix, because a
 * browser can't run it.
 */
import data from '@/data/delivery-model.json';

export const KM = data.km;
export const NEAR = KM[0]!;
export const FAR = KM[KM.length - 1]!;

export const TRAFFIC = ['Low', 'Medium', 'High', 'Jam'] as const;
export const WEATHER = ['Sunny', 'Windy', 'Stormy', 'Sandstorm', 'Cloudy', 'Fog'] as const;
export const ORDERS = ['None', 'One', 'Two', 'Three'] as const;

export interface Mix {
  /** Places in the three lists above. */
  traffic: number;
  weather: number;
  orders: number;
}

export const START: Mix & { km: number } = { km: 7, traffic: 3, weather: 4, orders: 1 };

const place = ({ traffic, weather, orders }: Mix) =>
  (orders * WEATHER.length + weather) * TRAFFIC.length + traffic;

/** Predicted minutes for every distance. */
export const minutes = (mix: Mix): number[] => data.minutes[place(mix)]!;
/** What Linear Regression says at the nearest and the farthest distance. */
export const straight = (mix: Mix): number[] => data.line[place(mix)]!;
/** Real orders in the data with the same mix, within a kilometre. */
export const seen = (mix: Mix, km: number): number => data.seen[place(mix)]![KM.indexOf(km)]!;

/** Drawn in a box of 100 by 100, from 10 to 54 minutes like the real orders. */
export const LOW = 10;
export const HIGH = 54;
export const across = (km: number) => ((km - NEAR) / (FAR - NEAR)) * 100;
export const up = (min: number) => 100 - ((min - LOW) / (HIGH - LOW)) * 100;
const path = (points: [number, number][]) =>
  `M${points.map(([km, min]) => `${across(km).toFixed(2)},${up(min).toFixed(2)}`).join('L')}`;
export const curve = (mix: Mix) => path(minutes(mix).map((min, i) => [KM[i]!, min]));
export const line = (mix: Mix) => {
  const [first, last] = straight(mix);
  return path([
    [NEAR, first!],
    [FAR, last!],
  ]);
};
