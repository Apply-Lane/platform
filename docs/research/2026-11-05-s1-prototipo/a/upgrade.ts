import type { CvContent, Location } from '../cv.js';

function splitLocation(location: Location): Location {
  if (typeof location !== 'string') return location;
  const comma = location.lastIndexOf(',');
  if (comma < 0) return { city: location.trim(), country: null };
  return { city: location.slice(0, comma).trim(), country: location.slice(comma + 1).trim() };
}

const upgrades: Record<number, (doc: CvContent) => CvContent> = {
  1: (doc) => ({
    ...doc,
    schemaVersion: 2,
    contact: doc.contact.location === undefined ? doc.contact : { ...doc.contact, location: splitLocation(doc.contact.location) },
  }),
};

export function upgrade(doc: CvContent, target: number): CvContent {
  let current = doc;
  while (current.schemaVersion < target) current = upgrades[current.schemaVersion](current);
  return current;
}
