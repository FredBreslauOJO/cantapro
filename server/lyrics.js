export function preview({id,trackName,artistName,albumName,duration,plainLyrics,syncedLyrics}){
  const excerpt = text => text ? text.slice(0,160)+'…' : null;
  return {id,trackName,artistName,albumName,duration,plainLyrics:excerpt(plainLyrics),syncedLyrics:excerpt(syncedLyrics)};
}

export function buildSong(track,synced){
  const lines=(track.syncedLyrics || '').split('\n').flatMap(line=>{
    const match=line.match(/^\[(\d+):(\d+)(?:\.(\d+))?\](.*)/);
    if(!match) return [];
    return [{time:Number(match[1])*60+Number(match[2])+Number('0.'+(match[3]||0)),text:match[4].trim()}];
  });
  const blocks=[];
  if(synced) for(const {time,text} of lines){
    if(!text) continue;
    const next=lines.find(line=>line.time>time);
    blocks.push({block_id:'block_'+track.id+'_'+blocks.length,order_index:blocks.length,
      text_content:text,start_time:time,end_time:next?.time ?? time+5});
  }
  return {title:track.trackName.toUpperCase(),artist:(track.artistName||'').toUpperCase(),
    duration_seconds:Math.round(track.duration)||0,timecode_blocks:blocks,
    lyrics_text:track.plainLyrics || lines.map(line=>line.text).join('\n')};
}
