import { expect, it } from 'vitest';
import golden from './fixtures/original-flights.json';
import { flightTrace } from './helpers/trace';

it('matches every original body and observation through two-carrier saves on all four layouts', () => {
  expect([36, 37, 38, 39].map(flightTrace)).toEqual(golden);
  expect(golden.every(({ hits }) => hits > 0)).toBe(true);
});
