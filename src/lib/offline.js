import {t} from '../lib/locale.js';
import { fetchAll } from './data.js';
import { readCache, userCache, removeLegacyContentCopies } from './userCache.js';
import { flushOfflineStore, supportsOfflineStore } from './offlineStore.js';
export function formatPlayItems(items) {
  return items.map(item => {
    if (item.item_type === 'divider') return { id: item.id, title: item.content || t("PAUSA", "BREAK", "PAUSA"), isSeparator: true,
      lyrics_text: [item.content || t("PAUSA", "BREAK", "PAUSA"), item.performance_notes].filter(Boolean).join('\n\n') };
    if (!item.songs) throw new Error(t("Uma música do repertório não está disponível.", "A song in this setlist is unavailable.", "Una canción del repertorio no está disponible."));
    return item.songs;
  });
}
export function getOfflineSnapshot(userId) {
  const value = readCache(userId, 'offline_snapshot');
  return value && Array.isArray(value.songs) && Array.isArray(value.setlists) && value.shows && typeof value.shows === 'object' ? value : null;
}
export async function prepareOffline(client, user, isCurrent = () => true) {
  const songs = await fetchAll(() => client.from('songs').select('*').eq('owner_id', user.id).order('id'));
  const members = await fetchAll(() => client.from('setlist_members').select('setlist_id').eq('user_id', user.id).order('setlist_id'));
  const owned = await fetchAll(() => client.from('setlists').select('*').eq('owner_id', user.id).order('id'));
  const setlistMap = new Map(owned.map(row => [row.id, row]));
  for (const { setlist_id } of members) {
    if (setlistMap.has(setlist_id)) continue;
    const shared = await fetchAll(() => client.from('setlists').select('*').eq('id', setlist_id).order('id'));
    if (shared.length !== 1) throw new Error(t("Um repertório compartilhado não está disponível.", "A shared setlist is unavailable.", "Un repertorio compartido no está disponible."));
    setlistMap.set(setlist_id, shared[0]);
  }
  const shows = {};
  const setlists = [];
  for (const setlist of setlistMap.values()) {
    const items = await fetchAll(() => client.from('setlist_items').select('id,setlist_id,item_type,content,performance_notes,order_index,songs(*)')
      .eq('setlist_id', setlist.id).order('order_index').order('id'));
    if (!isCurrent()) throw new Error(t("A sessão ou o conteúdo mudou.", "Session or content changed.", "La sesión o el contenido ha cambiado."));
    shows[setlist.id] = { setlistName: setlist.event_name, songs: formatPlayItems(items), items };
    const tracks = items.filter(item => item.item_type === 'song');
    setlists.push({ ...setlist, isShared: setlist.owner_id !== user.id, songCount: tracks.length,
      totalDurationSeconds: tracks.reduce((total, item) => total + (item.songs?.duration_seconds || 0), 0) });
  }
  const snapshot = { version: 1, savedAt: new Date().toISOString(), songs, setlists, shows };
  if (!isCurrent()) throw new Error(t("A sessão ou o conteúdo mudou. Prepare o show novamente.", "Session or content changed. Prepare your show again.", "La sesión o el contenido cambió. Vuelve a preparar el show."));
  // Atomic write: partial downloads cannot replace the previous complete copy.
  if (!userCache.setItem(user.id, 'offline_snapshot', JSON.stringify(snapshot))) throw new Error(t("A sessão mudou.", "Session changed.", "La sesión cambió."));
  await flushOfflineStore();
  if (!isCurrent()) throw new Error(t("A sessão ou o conteúdo mudou.", "Session or content changed.", "La sesión o el contenido ha cambiado."));
  if (supportsOfflineStore()) removeLegacyContentCopies(user.id);
  window.dispatchEvent(new CustomEvent('canta-snapshot-ready'));
  return snapshot;
}
