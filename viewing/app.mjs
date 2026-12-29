import * as core from './core.mjs';
import { findChannel, createPlayer } from './youtube.mjs';
import { library, openLibrary, updateLibrary, forgetChannel, forgetAll, unread } from './library.mjs';

const STATE = 'viewingRoom.v1', KEY = 'viewingRoom.key.v1';
const CHECK_EVERY = 3600e3;
const isPhone = /iPhone|Mobile/.test(navigator.userAgent);
const $ = (id) => document.getElementById(id);
const read = (k) => JSON.parse(localStorage.getItem(k) || 'null');

// State is read again before every change, so two open tabs share one budget.
const load = () => core.applyPending(read(STATE) || core.freshState(), Date.now());
const change = (fn) => { const s = fn(load()); localStorage.setItem(STATE, JSON.stringify(s)); return s; };
const key = () => localStorage.getItem(KEY) || '';

const ui = { view: 'videos', theme: '', channelId: '', query: '', sort: 'newest', limit: core.STEP, error: '', busy: false, playing: null };
const SORTS = [['newest', 'Newest'], ['viewed', 'Most viewed'], ['archive', 'From the archive']];

// ---- small helpers
function el(tag, props = {}, ...kids) {
  const { on, attrs, ...rest } = props;
  const n = Object.assign(document.createElement(tag), rest);
  Object.entries(on || {}).forEach(([k, f]) => n.addEventListener(k, f));
  Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v));
  n.append(...kids.filter((k) => k !== null && k !== undefined && k !== ''));
  return n;
}
const button = (text, click, props = {}) => el('button', { type: 'button', textContent: text, on: { click }, ...props });
const clock = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
const spent = (s) => s < 60 ? 'under 1 min' : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
const when = (t) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const shortDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// ---- archive
// Redraws only when it cannot interrupt a video, a dialog or typing.
const redraw = () => { if (!ui.playing && !$('dialog').open && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) render(); };
const progress = () => {
  const left = unread(load().channels), n = library.videos.size.toLocaleString('en-GB');
  $('progress').textContent = ui.busy && left ? `Reading older videos: ${n} so far, ${left} channels to go. Keep the app open.` : '';
};
async function refresh(every = CHECK_EVERY) {
  if (!key() || ui.busy) return;
  ui.busy = true; ui.error = ''; redraw();
  try {
    await updateLibrary(load().channels, key(), { every, progress,
      wanted: (id) => load().channels.some((c) => c.id === id), onNewest: () => { redraw(); progress(); } });
  } catch (e) { ui.error = /API key not valid/.test(e.message) ? 'Google does not recognise the access key saved here. Replace it in Settings.' : 'The archive is not complete yet. It continues the next time you open the app. ' + e.message; }
  ui.busy = false; redraw(); progress();
}

// ---- player
function play(video) {
  stop();
  const s = load(), channel = s.channels.find((c) => c.id === video.channelId);
  const reason = core.whyBlocked(s, channel, isPhone, Date.now());
  if (reason) { ui.error = reason; return render(); }
  ui.error = '';
  ui.playing = { video, channel, player: null, running: false, last: 0, warned: false, timer: setInterval(tick, 1000), over: '' };
  render(); scrollTo(0, 0);
  const session = ui.playing;
  createPlayer($('player'), video, s.positions[video.id]?.s || 0, {
    state: (code) => {
      if (ui.playing !== session) return;
      tick();
      session.running = code === 1; session.last = Date.now();
      if (code === 0) finish('Finished.', true);
    },
    error: () => { if (ui.playing === session) finish('YouTube cannot play this video here.', false); },
  }).then((p) => { session.player = p; }, (e) => { if (ui.playing === session) finish(e.message, false); });
}
function tick() {
  const p = ui.playing;
  if (!p?.running) return;
  const now = Date.now(), at = p.player.getCurrentTime();
  if (!p.player.getVideoUrl().includes(p.video.id)) return finish('Only the video you chose can play.', false);
  const s = change((x) => {
    const y = core.addTime(x, p.channel, (now - p.last) / 1000, now, core.themesOf(p.video, p.channel, x)[0] || 'Other');
    return { ...y, positions: { ...y.positions, [p.video.id]: { s: at, at: now } } };
  });
  p.last = now;
  showBudget(s);
  if (p.channel.kind === 'fun' && !p.warned && core.funLeft(s, now) <= 0) {
    p.warned = true;
    $('warning').textContent = 'Your entertainment time is used up. You can finish this video, but no other can start today.';
    $('warning').hidden = false;
  }
}
function stop() {
  const p = ui.playing;
  if (!p) return;
  tick(); clearInterval(p.timer); p.player?.destroy?.(); ui.playing = null;
}
function finish(message, done) {
  const p = ui.playing;
  if (done) change((s) => {
    const { [p.video.id]: _, ...positions } = s.positions;
    return { ...s, positions, later: s.later.filter((l) => l.id !== p.video.id) };
  });
  p.running = false; stop();
  ui.playing = { video: p.video, channel: p.channel, over: message };
  render();
}
const close = () => { stop(); render(); };

// ---- watch later
function askLater(video) {
  const input = el('input', { type: 'datetime-local' });
  const save = (at) => {
    change((s) => ({ ...s, later: [...s.later.filter((l) => l.id !== video.id), { id: video.id, at }] }));
    $('dialog').close(); render();
  };
  $('dialog').replaceChildren(el('h2', { textContent: 'Watch later' }), el('p', { textContent: video.title }),
    el('form', { on: { submit: (e) => { e.preventDefault(); save(input.value ? new Date(input.value).getTime() : null); } } },
      el('label', {}, 'When (optional)', input), el('button', { className: 'main', textContent: 'Save' }),
      button('Cancel', () => $('dialog').close())));
  $('dialog').showModal();
}

// ---- topic corrections
function askTopic(video) {
  const s = load(), channel = s.channels.find((c) => c.id === video.channelId);
  const now = core.themesOf(video, channel, s), series = core.seriesOf(video, channel, [...library.videos.values()]);
  const whole = el('input', { type: 'checkbox' });
  const save = (topic) => {
    const y = scrollY;
    change((x) => core.setTopic(x, video, channel, topic, whole.checked ? series : null));
    $('dialog').close(); render(); scrollTo(0, y);
  };
  $('dialog').replaceChildren(el('h2', { textContent: 'Topic' }), el('p', { textContent: video.title }),
    series ? el('label', { className: 'check' }, whole, el('span', { textContent: `Apply to all ${series.count} videos of "${series.name}"` })) : '',
    el('div', { className: 'options' }, ...[...core.SORTED, ''].map((t) => button(t || 'No topic', () => save(t), { ariaPressed: String(t ? now.includes(t) : !now.length) })),
      core.chosenTopic(video, channel, s) !== undefined ? button('Sort automatically', () => save(undefined)) : '',
      button('Cancel', () => $('dialog').close())));
  $('dialog').showModal();
}

// ---- pieces
function videoRow(v, s, plan) {
  const c = s.channels.find((x) => x.id === v.channelId);
  const saved = s.later.some((l) => l.id === v.id);
  return el('li', { className: 'video' },
    el(v.out ? 'a' : 'button', v.out ? { className: 'open', href: 'https://www.youtube.com/watch?v=' + v.id, target: '_blank' } : { type: 'button', className: 'open', on: { click: () => play(v) } },
      el('span', { className: 'thumb' }, el('img', { src: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, alt: '', loading: 'lazy' }), el('span', { textContent: clock(v.length) })),
      el('span', { className: 'title', textContent: v.title })),
    el('div', { className: 'meta' }, el('span', { textContent: (plan || `${c.name}, ${shortDate(v.published)}`) + (v.out ? '. Opens on YouTube' : '') }),
      el('div', {}, saved ? button('Remove', () => { change((x) => ({ ...x, later: x.later.filter((l) => l.id !== v.id) })); render(); }, { ariaLabel: 'Remove from Later: ' + v.title })
        : button('Later', () => askLater(v), { ariaLabel: 'Watch later: ' + v.title }),
        c.kind === 'fun' ? '' : button('Topic', () => askTopic(v), { ariaLabel: 'Change topic: ' + v.title }))));
}
const errorBox = () => ui.error && el('p', { className: 'notice', textContent: ui.error, attrs: { role: 'alert' } });

// "new-password" keeps the browser from filling in another password saved for this site.
const keyField = (label) => el('label', {}, label, el('input', { name: 'k', type: 'password', autocomplete: 'new-password' }));
// The other apps on this site share one unlock key, which a browser may fill in here by mistake.
const saveKey = (k) => {
  if (k === localStorage.getItem('appsKey.v1')) throw new Error('This is the unlock key of your other apps, not the YouTube access key. Your browser may have filled it in.');
  localStorage.setItem(KEY, k);
};
const listField = (label) => el('label', {}, label, el('textarea', { name: 'list', rows: 3, spellcheck: false, autocapitalize: 'off' }));
// Shown while the device has a key but no channel.
const listForm = () => el('form', { on: { submit: (e) => {
  e.preventDefault();
  const text = e.target.elements.list.value.trim();
  if (!text) return;
  try { ui.error = ''; change((s) => core.importSetup(s, text)); } catch (err) { ui.error = err.message; return render(); }
  document.activeElement.blur(); refresh(0);
} } }, listField('Paste your channel list. On the other device, open Settings and press "Copy channel list".'),
  el('button', { className: 'main', textContent: 'Load channels' }));

// ---- views
const views = {
  setup: (s) => [
    el('h2', { textContent: 'Set up' }),
    el('p', { textContent: 'Both stay on this device. To bring your channels from another device, open Settings there and press "Copy channel list".' }), errorBox(),
    el('form', { on: { submit: (e) => {
      e.preventDefault();
      const k = e.target.elements.k.value.trim();
      const list = e.target.elements.list?.value.trim();
      if (!k) return;
      ui.error = '';
      try { saveKey(k); if (list) change((s) => core.importSetup(s, list)); } catch (err) { localStorage.removeItem(KEY); ui.error = err.message; const p = $('view').querySelector('.notice'); p ? p.textContent = ui.error : e.target.before(errorBox()); return; }
      document.activeElement.blur(); refresh(0);
    } } }, keyField('Access key'),
      s.channels.length ? '' : listField('Channel list, if you have one from another device'), el('button', { className: 'main', textContent: 'Save and load videos' })),
    $('privacy').content.cloneNode(true)],

  player: () => {
    const { video, channel, over } = ui.playing;
    return [button('Back to the list', close, { className: 'link' }),
      over ? el('p', { className: 'notice', textContent: over, attrs: { role: 'status' } })
        : el('div', { className: 'player' + (channel.shorts && video.length <= 180 ? ' short' : '') }, el('div', { id: 'player' })),
      el('p', { id: 'warning', className: 'notice', hidden: true, attrs: { role: 'alert' } }),
      el('h2', { textContent: video.title }), el('p', { className: 'soft', textContent: `${channel.name}, ${shortDate(video.published)}` })];
  },

  videos: (s) => {
    if (!s.channels.length) return [el('h2', { textContent: 'No channels yet' }), errorBox(), listForm(),
      el('p', { className: 'soft', textContent: 'Or add channels one by one in Settings.' })];
    const { list, total } = core.pickList([...library.videos.values()], s, { ...ui, isPhone, now: Date.now() });
    const open = s.channels.filter((c) => !core.whyBlocked(s, c, isPhone, Date.now()));
    const shown = open.filter((c) => !ui.theme || c.sorted || c.themes.includes(ui.theme)).sort((a, b) => a.name.localeCompare(b.name));
    const set = (x) => { Object.assign(ui, { limit: core.STEP, ...x }); render(); };
    const chips = (label, items, now, pick) => el('div', { className: 'chips', attrs: { role: 'group', 'aria-label': label } },
      ...items.map(([id, text]) => button(text, () => pick(id), { ariaPressed: String(now === id) })));
    return [
      el('form', { attrs: { role: 'search' }, on: { submit: (e) => { e.preventDefault(); set({ query: e.target.elements.q.value }); } } },
        el('input', { name: 'q', type: 'search', value: ui.query, placeholder: 'Search these videos', ariaLabel: 'Search these videos', enterKeyHint: 'search', on: { search: (e) => { if (!e.target.value && ui.query) set({ query: '' }); } } })),
      chips('Theme', [['', 'All'], ...core.THEMES.filter((t) => open.some((c) => c.themes.includes(t) || (c.sorted && core.SORTED.includes(t)))).map((t) => [t, t])], ui.theme, (theme) => set({ theme, channelId: '' })),
      el('select', { ariaLabel: 'Channel', className: 'wide', on: { change: (e) => set({ channelId: e.target.value }) } },
        ...[{ id: '', name: 'All channels' }, ...shown].map((c) => el('option', { value: c.id, textContent: c.name, selected: c.id === ui.channelId }))),
      chips('Order', SORTS, ui.sort, (sort) => set({ sort })),
      errorBox(), ui.busy && !list.length ? el('p', { className: 'end', textContent: 'Loading your channels.' }) : '',
      el('ul', {}, ...list.map((v) => videoRow(v, s))),
      ui.busy && !list.length ? '' : el('p', { className: 'end', textContent: list.length ? `${list.length} of ${total.toLocaleString('en-GB')} videos` : 'No videos here.' }),
      ui.query && !total && (ui.theme || ui.channelId) ? button(`Search every channel for "${ui.query}"`, () => set({ theme: '', channelId: '' }), { className: 'wide' }) : '',
      list.length < total ? button('Show more', () => { const y = scrollY; ui.limit += core.STEP; render(); scrollTo(0, y); }, { className: 'wide' }) : ''];
  },

  later: (s) => {
    const now = Date.now();
    const rows = s.later.map((l) => ({ ...l, v: library.videos.get(l.id) }))
      .filter((l) => l.v && !core.whyBlocked(s, s.channels.find((c) => c.id === l.v.channelId), isPhone, now)).sort((a, b) => (a.at || 0) - (b.at || 0));
    return [el('h2', { textContent: 'Watch later' }), errorBox(),
      rows.length ? el('ul', {}, ...rows.map((l) => videoRow(l.v, s, !l.at ? '' : l.at <= now ? 'Ready to watch' : 'Planned: ' + when(l.at))))
        : el('p', { className: 'soft', textContent: 'Nothing saved. Use "Later" next to a video.' })];
  },

  week: (s) => {
    const w = core.weekSummary(s, Date.now());
    const table = (title, rows) => [el('h2', { textContent: title }), ...rows.map(([n, t]) => el('div', { className: 'line' }, el('span', { textContent: n }), el('span', { className: 'num', textContent: spent(t) })))];
    return w.total ? [el('h2', { textContent: `Last 7 days: ${spent(w.total)}` }), el('p', { className: 'soft', textContent: 'Watched on this device.' }), ...table('By theme', w.themes), ...table('By channel', w.channels)]
      : [el('h2', { textContent: 'Last 7 days' }), el('p', { className: 'soft', textContent: 'Nothing watched yet on this device.' })];
  },

  settings: (s) => {
    const apply = (fn) => { try { ui.error = ''; change(fn); } catch (e) { ui.error = e.message; } render(); };
    const add = async (e) => {
      e.preventDefault();
      const f = e.target.elements;
      try {
        const found = await findChannel(core.parseChannel(f.link.value), key());
        const kind = f.theme.value === 'Entertainment' ? 'fun' : 'serious';
        ui.error = '';
        change((x) => core.setChannel(x, { broad: false, shorts: false, ...found, kind, themes: [f.theme.value] }, Date.now()));
        render(); refresh();
      } catch (err) { ui.error = err.message; render(); }
    };
    const option = (t) => el('option', { textContent: t });
    const row = (c) => el('li', { className: 'line' }, button(c.name, () => { Object.assign(ui, { view: 'videos', query: '', theme: '', channelId: c.id, limit: core.STEP }); render(); scrollTo(0, 0); }, { className: 'link', disabled: !!core.whyBlocked(s, c, isPhone, Date.now()) }),
      el('div', {}, button(c.kind === 'fun' ? 'Make serious' : 'Make entertainment', () => apply((x) => core.setChannel(x, c.kind === 'fun' ? { ...c, kind: 'serious', themes: ['General'] } : { ...c, kind: 'fun', themes: ['Entertainment'] }, Date.now()))),
        button('Remove', () => { if (confirm(`Remove ${c.name}?`)) { apply((x) => core.removeChannel(x, c.id)); forgetChannel(c.id); } }, { ariaLabel: 'Remove ' + c.name })));
    const group = (title, kind) => [el('h2', { textContent: title }), el('ul', {}, ...s.channels.filter((c) => c.kind === kind).sort((a, b) => a.name.localeCompare(b.name)).map(row))];
    return [errorBox(),
      ...(s.pending.length ? [el('h2', { textContent: 'Waiting 24 hours' }), ...s.pending.map((p) => el('div', { className: 'line' },
        el('span', { textContent: `${p.channel ? `${p.channel.name} as ${p.channel.kind === 'fun' ? 'entertainment' : 'serious'}` : `${p.minutes} min of entertainment a day`}, from ${when(p.applyAt)}` }),
        button('Cancel', () => apply((x) => core.cancelPending(x, p.key)))))] : []),
      el('h2', { textContent: 'Entertainment time' }),
      el('form', { on: { submit: (e) => { e.preventDefault(); const m = e.target.elements.m.valueAsNumber; apply((x) => core.setBudget(x, m, Date.now())); } } },
        el('label', {}, 'Minutes a day. Less applies now, more applies after 24 hours.', el('input', { name: 'm', type: 'number', min: 0, max: 1440, value: s.funMinutes, inputMode: 'numeric' })), button('Save', (e) => e.target.form.requestSubmit())),
      el('h2', { textContent: 'Add a channel' }),
      el('form', { on: { submit: add } }, el('label', {}, 'Channel link or @name', el('input', { name: 'link', autocapitalize: 'off', autocomplete: 'off', placeholder: 'youtube.com/@name' })),
        el('label', {}, 'Theme. Entertainment waits 24 hours.', el('select', { name: 'theme' }, ...core.THEMES.map(option))), el('button', { className: 'main', textContent: 'Add channel' })),
      library.missing.size ? el('p', { className: 'notice', textContent: 'No video list found for: ' + s.channels.filter((c) => library.missing.has(c.id)).map((c) => c.name).join(', ') }) : '',
      ...group('Serious channels', 'serious'), ...group('Entertainment channels', 'fun'),
      el('h2', { textContent: 'Access key' }),
      el('form', { on: { submit: (e) => { e.preventDefault(); const k = e.target.elements.k.value.trim(); if (!k) return; ui.error = ''; try { saveKey(k); } catch (err) { ui.error = err.message; render(); return scrollTo(0, 0); } document.activeElement.blur(); ui.view = 'videos'; refresh(0); render(); scrollTo(0, 0); } } },
        keyField('Replace the key saved on this device'), button('Save key', (e) => e.target.form.requestSubmit())),
      s.channels.length ? button('Copy channel list', (e) => navigator.clipboard.writeText(core.exportSetup(s)).then(() => { e.target.textContent = 'Copied. Paste it on the other device'; }, () => { e.target.textContent = 'Copying was refused by the browser'; }), { className: 'wide' }) : '',
      $('privacy').content.cloneNode(true),
      button('Delete all data', () => { if (confirm('Delete the key, channels, saved videos and watch time from this device?')) { [STATE, KEY].forEach((k) => localStorage.removeItem(k)); forgetAll(); render(); } })];
  },
};

function showBudget(s) {
  const left = core.funLeft(s, Date.now());
  $('budget').textContent = !isPhone ? 'Entertainment: phone only' : left ? `Entertainment left: ${clock(left)}` : 'Entertainment: used up today';
}
function render() {
  const s = load();
  const name = !key() ? 'setup' : ui.playing ? 'player' : ui.view;
  showBudget(s);
  $('view').replaceChildren(...views[name](s).filter((n) => n));
  document.querySelectorAll('.chips [aria-pressed=true]').forEach((on) => { on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 16; });
  $('nav').hidden = name === 'setup';
  $('nav').replaceChildren(...[['videos', 'Videos'], ['later', 'Later'], ['week', 'Week'], ['settings', 'Settings']].map(([id, text]) =>
    button(text, () => { stop(); Object.assign(ui, { view: id, error: '', channelId: '', query: '', limit: core.STEP }); render(); scrollTo(0, 0); }, id === ui.view ? { attrs: { 'aria-current': 'page' } } : {})));
}

change((s) => ({ ...s, positions: Object.fromEntries(Object.entries(s.positions).filter(([, p]) => Date.now() - p.at < core.KEEP_MS)) }));
render();
openLibrary(new Set(load().channels.map((c) => c.id)), Date.now()).then(() => { redraw(); refresh(); },
  (e) => { ui.error = 'The saved archive could not be opened. ' + e.message; render(); });
navigator.storage?.persist?.();
document.addEventListener('visibilitychange', () => {
  tick();
  if (!document.hidden) refresh();
});
addEventListener('pagehide', tick);
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js');
