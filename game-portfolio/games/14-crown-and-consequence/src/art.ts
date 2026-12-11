import { CHARACTERS } from './content';

const affiliations = [3, 2, 0, 3, 1, 2, 3, 1, 1, 0, 2, 0];
export function affiliation(id: string) {
  return affiliations[CHARACTERS.findIndex((c) => c.id === id)] ?? 0;
}
