// Everything that talks to YouTube.
import { playlistId, seconds } from './core.mjs';

async function api(path, params, key) {
  const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams({ ...params, key }));
  const body = await r.json();
  if (r.ok) return body;
  throw Object.assign(new Error(body.error?.message?.replace(/<[^>]*>/g, '') || 'YouTube error ' + r.status), { status: r.status });
}
// One page of 50 videos, newest first, with their details. Costs two units of the daily allowance.
export async function fetchPage(channel, pageToken, key) {
  const list = await api('playlistItems', { part: 'contentDetails', playlistId: playlistId(channel), maxResults: 50, ...(pageToken && { pageToken }) }, key);
  const ids = list.items.map((i) => i.contentDetails.videoId);
  const details = ids.length ? await api('videos', { part: 'snippet,contentDetails,status,statistics,topicDetails', id: ids.join(','), maxResults: 50 }, key) : { items: [] };
  const videos = details.items
    .filter((v) => v.snippet.liveBroadcastContent === 'none')
    .map((v) => ({ id: v.id, channelId: channel.id, title: v.snippet.title, published: v.snippet.publishedAt,
      length: seconds(v.contentDetails.duration), views: Number(v.statistics?.viewCount) || 0,
      ...(!v.status.embeddable && { out: true }),
      ...(channel.sorted && { about: v.snippet.description.replace(/https?:\S+/g, '').replace(/\s+/g, ' ').slice(0, 300),
        labels: (v.topicDetails?.topicCategories || []).map((u) => u.split('/').pop().split('_(')[0]) }) }));
  return { ids, videos, next: list.nextPageToken || '' };
}
export async function findChannel(query, key) {
  const r = await api('channels', { part: 'snippet', ...query }, key);
  if (!r.items?.length) throw new Error('YouTube has no channel at that address.');
  return { id: r.items[0].id, name: r.items[0].snippet.title };
}

let ready;
const loadPlayer = () => (ready ??= new Promise((resolve, reject) => {
  window.onYouTubeIframeAPIReady = () => resolve(window.YT);
  const s = Object.assign(document.createElement('script'), { src: 'https://www.youtube.com/iframe_api' });
  s.onerror = () => { ready = undefined; reject(new Error('The YouTube player could not load. Check the connection, or whether youtube.com is blocked.')); };
  document.head.append(s);
}));
export async function createPlayer(node, video, start, on) {
  const YT = await loadPlayer();
  if (!node.isConnected) return null;
  return new YT.Player(node, {
    videoId: video.id, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
    playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: Math.floor(start), origin: location.origin },
    events: { onStateChange: (e) => on.state(e.data), onError: (e) => on.error(e.data) },
  });
}
