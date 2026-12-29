import { parsePublicURL } from "../services/httpMedia.js";

export const normalizeSearch = (text) => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
export const cleanText = (value, fallback = "") => typeof value === "string"
  ? value.replace(/[\x00-\x1f\x7f*_~`]/g, " ").replace(/\s+/g, " ").trim().slice(0, 180) || fallback : fallback;
export function jamendoURL(value, { clientId = "", page = false } = {}) {
  try {
    const url = new URL(value);
    if (url.hostname !== "jamendo.com" && !url.hostname.endsWith(".jamendo.com")) return null;
    if (page && !["jamendo.com", "www.jamendo.com"].includes(url.hostname)) return null;
    if (url.protocol === "http:") url.protocol = "https:";
    const safe = parsePublicURL(url.href);
    if (safe.href.length > 4096 || safe.searchParams.has("client_id") || (clientId && safe.href.includes(clientId))) return null;
    return safe.href;
  } catch { return null; }
}
export function ccLicense(value) {
  try {
    const url = new URL(value);
    if (!["creativecommons.org", "www.creativecommons.org"].includes(url.hostname) || url.username || url.password || url.port) return null;
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const match = /^\/licenses\/(by(?:-nc)?(?:-sa|-nd)?)\/(\d\.\d)\/(?:deed\.[a-z-]+)?$/i.exec(url.pathname);
    if (!match) return null;
    return { name: `CC ${match[1].toUpperCase()} ${match[2]}`, url: `https://creativecommons.org/licenses/${match[1].toLowerCase()}/${match[2]}/` };
  } catch { return null; }
}
export function normalizeTrack(track, clientId = "") {
  if (!track || !/^\d{1,15}$/.test(String(track.id)) || typeof track.name !== "string" || !track.name.trim() ||
    typeof track.artist_name !== "string" || !track.artist_name.trim()) return null;
  const license = ccLicense(track.license_ccurl);
  const download = track.audiodownload_allowed === true && license ? jamendoURL(track.audiodownload, { clientId }) : null;
  const releasedate = /^\d{4}-\d{2}-\d{2}$/.test(track.releasedate) && Number.isFinite(Date.parse(track.releasedate)) ? track.releasedate : null;
  return {
    source: "jamendo", id: String(track.id), name: cleanText(track.name), artist: cleanText(track.artist_name),
    album: cleanText(track.album_name, "Single"), duration: Number.isFinite(Number(track.duration)) && Number(track.duration) >= 0 ? Math.floor(Number(track.duration)) : null,
    releasedate, cover: jamendoURL(track.image || track.album_image, { clientId }),
    page: jamendoURL(track.shareurl, { clientId, page: true }) || `https://www.jamendo.com/track/${track.id}`,
    license, download, downloadAllowed: !!download,
  };
}
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function trackScore(track, query) {
  const search = normalizeSearch(query); const tokens = search.split(" ").slice(0, 12);
  let score = 0;
  for (const [field, weight] of [[track.name, 5], [track.artist, 4], [track.album, 2]]) {
    const normalized = normalizeSearch(field);
    if (normalized === search) score += weight * 100;
    if (normalized.includes(search)) score += weight * 20;
    const words = normalized.split(/[^a-z0-9]+/).filter(Boolean).slice(0, 30);
    for (const token of tokens) {
      if (words.includes(token)) score += weight * 10;
      else if (token.length >= 4 && token.length <= 30 && words.some((word) => word.length <= 30 && Math.abs(word.length - token.length) <= 1 && distance(word, token) <= 1)) score += weight * 4;
    }
  }
  return score;
}
export function rankTracks(tracks, query) {
  return tracks.map((track, index) => ({ track, index, score: trackScore(track, query) }))
    .sort((a, b) => b.score - a.score || a.index - b.index).map(({ track }) => track);
}
export function durationText(seconds) {
  return seconds === null || !Number.isFinite(seconds) ? "—" : `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
