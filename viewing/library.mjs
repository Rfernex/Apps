// The archive: every video of every channel, kept in IndexedDB and refreshed monthly.
// A channel is read page by page. Progress is saved, so an interrupted reading resumes.
import { KEEP_MS } from './core.mjs';
import { fetchPage } from './youtube.mjs';

const RENEW_MS = 25 * 24 * 3600 * 1000;  // new reading starts here, so nothing reaches 30 days
const PAGES_PER_CHUNK = 10;
const READERS = 4;
const FORMAT = 2;                  // raise it when more is kept per video: archives are then read again

const asPromise = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
let opened;
const db = () => (opened ??= (() => {
  const req = indexedDB.open('viewingRoom', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('channels', { keyPath: 'id' });
    req.result.createObjectStore('chunks', { keyPath: ['id', 'gen', 'n'] });
  };
  return asPromise(req);
})());
async function write(fn) {
  const tx = (await db()).transaction(['channels', 'chunks'], 'readwrite');
  fn(tx.objectStore('channels'), tx.objectStore('chunks'));
  await new Promise((ok, no) => { tx.oncomplete = ok; tx.onabort = tx.onerror = () => no(tx.error); });
}
const all = async (store) => asPromise((await db()).transaction(store).objectStore(store).getAll());
const range = (id, from, to) => IDBKeyRange.bound([id, from], [id, to], false, true);

export const library = { videos: new Map(), channels: new Map(), missing: new Set() };
const remember = (videos) => videos.forEach((v) => library.videos.set(v.id, v));

export async function openLibrary(ids, now) {
  const [records, chunks] = await Promise.all([all('channels'), all('chunks')]);
  const good = (x) => ids.has(x.id) && now - x.gen < KEEP_MS;
  const bad = [...records, ...chunks].filter((x) => !good(x));
  if (bad.length) await write((c, k) => {
    records.filter((x) => !good(x)).forEach((x) => c.delete(x.id));
    chunks.filter((x) => !good(x)).forEach((x) => k.delete([x.id, x.gen, x.n]));
  });
  library.videos.clear(); library.missing.clear();
  library.channels = new Map(records.filter(good).map((r) => [r.id, r]));
  chunks.filter(good).sort((a, b) => a.gen - b.gen).forEach((k) => remember(k.videos));
}
export async function forgetChannel(id) {
  await write((c, k) => { c.delete(id); k.delete(range(id, 0, Infinity)); });
  library.channels.delete(id);
  library.videos.forEach((v, key) => { if (v.channelId === id) library.videos.delete(key); });
}
export async function forgetAll() {
  await write((c, k) => { c.clear(); k.clear(); });
  library.videos.clear(); library.channels.clear(); library.missing.clear();
}

async function save(record, videos) {
  const next = { ...record, n: record.n + 1 };
  await write((c, k) => {
    c.put(next);
    k.put({ id: record.id, gen: record.gen, n: record.n, videos });
    if (next.done) k.delete(range(record.id, 0, record.gen));
  });
  library.channels.set(record.id, next);
  remember(videos);
  return next;
}
// Newest page: starts a reading, or picks up what was published since the last check.
async function newest(channel, key, now) {
  const old = library.channels.get(channel.id);
  try {
    if (!old || old.format !== FORMAT || (old.done && now - old.gen > RENEW_MS)) {
      const p = await fetchPage(channel, '', key);
      await save({ id: channel.id, format: FORMAT, gen: now, n: 0, next: p.next, done: !p.next, checked: now }, p.videos);
    } else {
      const fresh = []; let token = '', caughtUp = false;
      while (!caughtUp) {
        const p = await fetchPage(channel, token, key);
        fresh.push(...p.videos.filter((v) => !library.videos.has(v.id)));
        token = p.next; caughtUp = !token || p.ids.some((id) => library.videos.has(id));
      }
      await save({ ...old, checked: now }, fresh);
    }
    library.missing.delete(channel.id);
  } catch (e) {
    if (e.status !== 404) throw e;
    library.missing.add(channel.id);
  }
}
async function older(channel, key, wanted, progress) {
  let r = library.channels.get(channel.id);
  while (r && !r.done && wanted(channel.id)) {
    const videos = []; let token = r.next, pages = 0;
    while (token && pages < PAGES_PER_CHUNK) {
      const p = await fetchPage(channel, token, key);
      videos.push(...p.videos); token = p.next; pages += 1;
    }
    if (!wanted(channel.id)) return;
    r = await save({ ...library.channels.get(channel.id), next: token, done: !token }, videos);
    progress();
  }
}
async function pool(items, job) {
  const queue = [...items];
  const worker = async () => { while (queue.length) await job(queue.shift()); };
  // The first error empties the queue, so the other readers stop as well.
  await Promise.all(Array.from({ length: READERS }, () => worker().catch((e) => { queue.length = 0; throw e; })));
}
// One tab at a time. onNewest runs once the recent videos are in, progress after each saved part.
export const updateLibrary = (channels, key, { every, wanted, onNewest, progress }) =>
  navigator.locks.request('viewingRoom', { ifAvailable: true }, async (lock) => {
    if (!lock) return;
    const now = Date.now();
    await pool(channels.filter((c) => library.channels.get(c.id)?.format !== FORMAT || now - library.channels.get(c.id).checked > every), (c) => newest(c, key, now));
    onNewest();
    await pool(channels, (c) => older(c, key, wanted, progress));
  });
export const unread = (channels) => channels.filter((c) => library.channels.get(c.id)?.done === false).length;
