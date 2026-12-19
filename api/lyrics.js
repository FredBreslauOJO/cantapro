import { authenticatedUser, database } from '../server/billing.js';
import { buildSong, preview } from '../server/lyrics.js';

async function lrclib(path) {
  const response = await fetch('https://lrclib.net/api/' + path, {
    headers: { 'User-Agent': 'Canta.Pro (https://www.canta.pro)' },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Lyrics provider unavailable');
  return response.json();
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  if(req.method !== 'POST') return res.status(405).end();
  const db = database();
  let user;
  try { user = await authenticatedUser(req, db); }
  catch { return res.status(401).json({error:'LOGIN'}); }
  const { title, artist, trackId, synced, requestId } = req.body || {};
  try {
    if (trackId === undefined) {
      if (typeof title !== 'string' || !title.trim() || title.length>200 ||
          typeof artist !== 'string' || artist.length>200) return res.status(400).end();
      const query = new URLSearchParams(artist ? {track_name:title, artist_name:artist} : {q:title});
      const results = await lrclib('search?' + query);
      return res.status(200).json(results.filter(r=>r.plainLyrics || r.syncedLyrics).map(preview));
    }
    if(!Number.isSafeInteger(trackId) || trackId<=0 || typeof synced!=='boolean' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId)) return res.status(400).end();
    const song = buildSong(await lrclib('get/'+trackId), synced);
    if(!song.lyrics_text.trim()) return res.status(422).json({error:'EMPTY_LYRICS'});
    const {data,error}=await db.rpc('import_online_song',{p_user:user.id,p_request:requestId,p_song:song});
    if(error){
      if(error.message.includes('FREE_DOWNLOADS')) return res.status(409).json({error:'FREE_DOWNLOADS'});
      if(error.message.includes('10 músicas')) return res.status(409).json({error:'FREE_LIBRARY'});
      throw error;
    }
    return res.status(200).json({id:data});
  } catch { return res.status(502).json({error:'UNAVAILABLE'}); }
}
