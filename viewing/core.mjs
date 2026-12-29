// The rules, with no page or network code, so they can be tested alone.
import { plain, topicOf } from './topics.mjs';

export const DELAY_MS = 24 * 3600 * 1000;
export const STEP = 20;            // videos added by each "Show more"
export const PER_CHANNEL = 2;      // in each step of a mixed list, so large channels do not fill it
export const KEEP_MS = 30 * 24 * 3600 * 1000;  // YouTube data is never kept longer
const MAX_GAP_S = 90;              // a longer gap means the device was asleep

export const THEMES = ['History', 'Geopolitics', 'Politics', 'Science', 'Computational science', 'General', 'Entertainment'];
export const SORTED = THEMES.slice(0, 5);  // topics a sorted video can get

export const freshState = () => ({
  v: 3, channels: [], funMinutes: 30, everFun: [], pending: [], usage: {}, later: [], positions: {},
  topics: { videos: {}, series: {} },  // the user's corrections, '' means no topic
});

// The setup text carries channels, the budget and topic corrections to another device, never the access key.
export const exportSetup = (s) => JSON.stringify({ app: 'viewingRoom', funMinutes: s.funMinutes, everFun: s.everFun, channels: s.channels, topics: s.topics });
// Accepted only while the list is empty, so it cannot be used to skip the 24-hour delay.
export function importSetup(s, text) {
  if (s.channels.length) throw new Error('This device already has channels.');
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('The channel list is incomplete. Copy it again.'); }
  const good = (c) => /^UC[\w-]{22}$/.test(c?.id) && typeof c.name === 'string' && ['serious', 'fun'].includes(c.kind)
    && Array.isArray(c.themes) && c.themes.every((x) => THEMES.includes(x));
  if (d?.app !== 'viewingRoom' || !Array.isArray(d.channels) || !d.channels.length || !d.channels.every(good)
    || !(d.funMinutes >= 0 && d.funMinutes <= 1440)) throw new Error('This is not a Viewing Room channel list.');
  const channels = d.channels.map((c) => ({ id: c.id, name: c.name, themes: c.themes, kind: c.kind, broad: !!c.broad, shorts: !!c.shorts,
    ...(c.sorted && { sorted: true }), ...(SORTED.includes(c.lean) && { lean: c.lean }) }));
  const everFun = [...(d.everFun || []), ...channels.filter((c) => c.kind === 'fun').map((c) => c.id)].filter((id) => /^UC[\w-]{22}$/.test(id));
  const valid = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, t]) => t === '' || SORTED.includes(t)));
  const topics = { videos: valid(d.topics?.videos),
    series: Object.fromEntries(Object.entries(d.topics?.series || {}).map(([id, o]) => [id, valid(o)])) };
  return { ...s, funMinutes: d.funMinutes, channels, everFun: [...new Set(everFun)], topics };
}

export const dayKey = (now) => {
  const d = new Date(now);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};

// ---- changes: tightening is immediate, loosening waits 24 hours
const put = (s, channel) => ({
  ...s, channels: [...s.channels.filter((c) => c.id !== channel.id), channel],
  everFun: channel.kind === 'fun' ? [...new Set([...s.everFun, channel.id])] : s.everFun,
});
const queue = (s, change, now) => ({
  ...s, pending: [...s.pending.filter((p) => p.key !== change.key), { ...change, applyAt: now + DELAY_MS }],
});
const unqueue = (s, key) => ({ ...s, pending: s.pending.filter((p) => p.key !== key) });

export function setChannel(s, channel, now) {
  const old = s.channels.find((c) => c.id === channel.id);
  const key = 'channel:' + channel.id;
  const waits = channel.kind === 'fun' ? !old : s.everFun.includes(channel.id) && old?.kind !== 'serious';
  return waits ? queue(s, { key, channel }, now) : put(unqueue(s, key), channel);
}
export const removeChannel = (s, id) =>
  ({ ...unqueue(s, 'channel:' + id), channels: s.channels.filter((c) => c.id !== id) });
export function setBudget(s, minutes, now) {
  if (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440) throw new Error('Enter a number of minutes.');
  return minutes > s.funMinutes
    ? queue(s, { key: 'budget', minutes }, now)
    : { ...unqueue(s, 'budget'), funMinutes: minutes };
}
export const cancelPending = unqueue;
export function applyPending(s, now) {
  const due = s.pending.filter((p) => p.applyAt <= now);
  if (!due.length) return s;
  const rest = { ...s, pending: s.pending.filter((p) => p.applyAt > now) };
  return due.reduce((acc, p) => (p.channel ? put(acc, p.channel) : { ...acc, funMinutes: p.minutes }), rest);
}

// ---- time
export const funUsed = (s, now) => s.usage[dayKey(now)]?.fun || 0;
export const funLeft = (s, now) => Math.max(0, s.funMinutes * 60 - funUsed(s, now));
export function addTime(s, channel, seconds, now, theme = channel.themes[0]) {
  const add = Math.min(Math.max(seconds, 0), MAX_GAP_S);
  const key = dayKey(now);
  const day = s.usage[key] || { fun: 0, serious: 0, channels: {} };
  const row = channel.id + '|' + theme;
  const seen = day.channels[row] || { name: channel.name, theme, s: 0 };
  return { ...s, usage: { ...s.usage, [key]: {
    ...day, [channel.kind]: day[channel.kind] + add,
    channels: { ...day.channels, [row]: { ...seen, s: seen.s + add } },
  } } };
}
// Returns '' when the video may start, otherwise the reason.
export function whyBlocked(s, channel, isPhone, now) {
  if (!channel) return 'This channel is not on your list.';
  if (channel.kind !== 'fun') return '';
  if (!isPhone) return 'Entertainment plays on your phone only.';
  return funLeft(s, now) > 0 ? '' : 'Your entertainment time is used up for today.';
}
export function weekSummary(s, now) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return dayKey(d.getTime());
  });
  const rows = days.flatMap((d) => Object.values(s.usage[d]?.channels || {}));
  const sum = (field) => Object.entries(rows.reduce((acc, r) => ({ ...acc, [r[field]]: (acc[r[field]] || 0) + r.s }), {}))
    .sort((a, b) => b[1] - a[1]);
  return { themes: sum('theme'), channels: sum('name'), total: rows.reduce((t, r) => t + r.s, 0) };
}

// ---- filter for broad channels: lifestyle and self-promotion, judged on the title
const LIFESTYLE = ['recettes?', 'recipes?', 'cooking', 'cuisines des terroirs', 'invitation au voyage', 'ecolo mon cul',
  'savons?', 'shampo\\w*', 'cosmetiques?', 'maquillage', 'make-?up', 'skincare', 'fashion week', 'jardinage', 'gardening',
  'decoration interieure', 'bien-etre', 'wellness', 'lifestyle', 'art de vivre', 'minceur', 'sake'];
const PROMOTION = ['bande-annonce', 'teaser', 'trailer', 'abonnez-vous', 'soutenez-nous', 'rejoignez-nous', 'faites un don',
  'appel aux dons', 'campagne de dons', 'portes ouvertes', 'offre d\'abonnement', 'donate', 'support us', 'join us',
  'christmas challenge', 'nous recrutons', 'film institutionnel'];
const FILTER = new RegExp('(^|[^a-z0-9])(' + [...LIFESTYLE, ...PROMOTION].join('|') + ')(?![a-z0-9])');
export const isFiltered = (title, channel) =>
  channel.broad && (FILTER.test(plain(title)) || plain(title).trim() === plain(channel.name) || plain(title).trim() === 'le ' + plain(channel.name));

// ---- lists
const automatic = new WeakMap();
// Series names follow a separator: "Title | ARTE Regards". Episode numbers are dropped.
const parts = (title) => title.split(/\s+\|\s+|\s+[-\u2013\u2014]\s+/).slice(1)
  .map((name) => ({ name: name.trim(), id: plain(name).replace(/\(\d+\/\d+\)|#\d+|\b(s|e|ep)\. ?\d+/g, '').trim() }));
const NOT_SERIES = /^((spring|summer|autumn|fall|winter)? ?\d{4}([-/]\d{2,4})?|\d*|documentaire|reportage)$/;
// The largest series this video belongs to, with at least 5 videos.
export function seriesOf(video, channel, videos) {
  const mine = parts(video.title).filter((p) => !NOT_SERIES.test(p.id) && p.id !== plain(channel.name));
  if (!mine.length) return null;
  const names = videos.filter((v) => v.channelId === channel.id).map((v) => new Set(parts(v.title).map((p) => p.id)));
  return mine.map((p) => ({ ...p, count: names.filter((n) => n.has(p.id)).length }))
    .filter((p) => p.count >= 5).sort((a, b) => b.count - a.count)[0] || null;
}
// The user's choice for the video, else for its series. Undefined when there is none.
export function chosenTopic(video, channel, s) {
  const own = s.topics?.videos, rules = s.topics?.series?.[channel.id];
  if (own && Object.hasOwn(own, video.id)) return own[video.id];
  const hit = rules && parts(video.title).find((p) => Object.hasOwn(rules, p.id));
  return hit ? rules[hit.id] : undefined;
}
// topic undefined returns to automatic sorting. With a series, the choice covers all its videos.
export function setTopic(s, video, channel, topic, series) {
  const { [video.id]: _, ...videos } = s.topics?.videos || {};
  const all = s.topics?.series || {}, { [series?.id]: __, ...rules } = all[channel.id] || {};
  const add = topic === undefined ? {} : { [series ? series.id : video.id]: topic };
  return { ...s, topics: series ? { videos, series: { ...all, [channel.id]: { ...rules, ...add } } }
    : { videos: { ...videos, ...add }, series: all } };
}
export function themesOf(video, channel, s) {
  if (channel.kind === 'fun') return channel.themes;
  const chosen = chosenTopic(video, channel, s);
  if (chosen !== undefined) return chosen ? [chosen] : [];
  if (!channel.sorted) return channel.themes;
  if (!automatic.has(video)) automatic.set(video, topicOf(video, channel.lean));
  return automatic.get(video) ? [automatic.get(video)] : [];
}
// "UULF" playlists hold a channel's ordinary videos without Shorts. "UU" holds every upload.
export const playlistId = (c) => (c.shorts ? 'UU' : 'UULF') + c.id.slice(2);

// A stable number between 0 and 1 for a text (FNV-1a hash).
const chance = (text) => {
  const h = [...text].reduce((a, ch) => Math.imul(a ^ ch.codePointAt(0), 16777619), 2166136261);
  const m = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((m ^ (m >>> 13)) >>> 0) / 4294967296;
};
const SORTS = {
  newest: () => (v) => v.published,
  viewed: () => (v) => v.views,
  archive: (now) => (v) => chance(dayKey(now) + v.id),  // same order all day, new each day
};
const ranked = (videos, score) => videos.map((v) => [score(v), v])
  .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)).map((x) => x[1]);
const words = (t) => plain(t).split(/\s+/).filter(Boolean);

// Returns the first "limit" videos and how many match in all.
export function pickList(videos, s, { isPhone, now, theme = '', channelId = '', query = '', sort = 'newest', limit = STEP }) {
  const open = new Map(s.channels.filter((c) => !whyBlocked(s, c, isPhone, now)
    && (!channelId || c.id === channelId)).map((c) => [c.id, c]));
  const wanted = words(query);
  const matches = (v, c) => {
    const text = plain(v.title + ' ' + c.name + ' ' + (v.about || ''));
    return wanted.every((w) => text.includes(w));
  };
  // "out" marks a video that only plays on youtube.com, where entertainment time cannot be counted.
  const keep = (v, c) => c && !(v.out && c.kind === 'fun') && !isFiltered(v.title, c)
    && (!theme || themesOf(v, c, s).includes(theme)) && (!wanted.length || matches(v, c));
  const found = videos.filter((v) => keep(v, open.get(v.channelId)));
  const score = SORTS[sort](now);
  if (wanted.length) {  // matches in the title come before matches in the description
    const inTitle = (v) => { const t = plain(v.title); return wanted.every((w) => t.includes(w)); };
    const { yes = [], no = [] } = Object.groupBy(found, (v) => (inTitle(v) ? 'yes' : 'no'));
    return { list: [...ranked(yes, score), ...ranked(no, score)].slice(0, limit), total: found.length };
  }
  if (channelId) return { list: ranked(found, score).slice(0, limit), total: found.length };

  // Mixed list: each step takes the best 20 among the next two videos of every channel.
  const cross = sort === 'archive' ? (v) => chance(v.id + dayKey(now)) : score;
  const queues = Object.values(Object.groupBy(found, (v) => v.channelId)).map((q) => ranked(q, score));
  const step = ({ list, left }) => {
    const taken = new Set(ranked(left.flatMap((q) => q.slice(0, PER_CHANNEL)), cross).slice(0, STEP));
    return { list: [...list, ...ranked([...taken], cross)], left: left.map((q) => q.filter((v, i) => i >= PER_CHANNEL || !taken.has(v))) };
  };
  const { list } = Array.from({ length: Math.ceil(limit / STEP) }).reduce(step, { list: [], left: queues });
  return { list, total: found.length };
}

export const seconds = (iso) => {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || '');
  return m ? [86400, 3600, 60, 1].reduce((t, f, i) => t + f * (Number(m[i + 1]) || 0), 0) : 0;
};
export function parseChannel(text) {
  const t = text.trim();
  const id = /(?:^|channel\/)(UC[\w-]{22})(?:$|[/?])/.exec(t)?.[1];
  if (id) return { id };
  const handle = /(?:^|youtube\.com\/)@([\p{L}\p{N}_.·-]+)/u.exec(decodeURI(t))?.[1];
  if (handle) return { forHandle: '@' + handle };
  throw new Error('Paste a channel link such as youtube.com/@name, or its @name.');
}
