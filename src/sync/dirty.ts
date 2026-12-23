import AsyncStorage from '@react-native-async-storage/async-storage';
import { KEYS, loadJSON } from '../state/storage';

// Which parts of the person's data have changes the account has not received yet.
// Kept in memory (marks) and on the device (KEYS.dirty), so pending changes survive
// the app being killed. Each change gets a new mark number, so a push can clear only
// what it actually sent: a change made while the push was on its way stays dirty.

/** `profile` covers settings, the profile and the language. */
export type Section = 'favorites' | 'reviews' | 'profile';
export const SECTIONS: readonly Section[] = ['favorites', 'reviews', 'profile'];

/** Dirty sections and the mark of their latest change. */
export type DirtyMarks = ReadonlyMap<Section, number>;

const marks = new Map<Section, number>();
let counter = 0;
/** Writes go one after the other, so the last one stored is the latest state. */
let writes: Promise<void> = Promise.resolve();
const listeners = new Set<(change: 'mark' | 'clear') => void>();

const isSection = (s: unknown): s is Section => SECTIONS.includes(s as Section);
const list = () => SECTIONS.filter((s) => marks.has(s));

function persist(change: 'mark' | 'clear') {
  const value = JSON.stringify(list());
  writes = writes.then(() => AsyncStorage.setItem(KEYS.dirty, value)).catch(() => {});
  listeners.forEach((cb) => cb(change));
}

/** Records an edit; the sync pushes it shortly after. */
export function markDirty(section: Section): void {
  marks.set(section, ++counter);
  persist('mark');
}

/** Dirty sections, including those left over from an earlier run of the app. */
export async function readDirty(): Promise<Section[]> {
  await writes;
  const stored = await loadJSON<unknown>(KEYS.dirty, []);
  let added = false;
  for (const s of Array.isArray(stored) ? stored : []) {
    if (isSection(s) && !marks.has(s)) {
      marks.set(s, ++counter);
      added = true;
    }
  }
  if (added) listeners.forEach((cb) => cb('mark'));
  return list();
}

/** The dirty sections as known in memory right now (call readDirty once first). */
export function dirtyMarks(): DirtyMarks {
  return new Map(marks);
}

/**
 * Marks sections clean. With `since`, a section is only cleared if it has not changed
 * after that snapshot was taken (so an edit made during a push is not forgotten).
 */
export async function clearDirty(sections: readonly Section[], since?: DirtyMarks): Promise<void> {
  let changed = false;
  for (const s of sections) {
    if (!marks.has(s)) continue;
    if (since && since.get(s) !== marks.get(s)) continue;
    marks.delete(s);
    changed = true;
  }
  if (changed || !since) persist('clear');
  await writes;
}

/** Called after every change of the dirty set. */
export function subscribeDirty(cb: (change: 'mark' | 'clear') => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
