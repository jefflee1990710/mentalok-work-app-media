/** @module workmedia/features — bounded local annotations and timed playback. */
import { parseText } from 'media-captions';

export type Cue = {start:number;end:number;text:string};
export type Marker = {id:string;seconds:number;label:string};
export const maxSubtitleBytes = 2 * 1024 * 1024;
export async function parseSubtitles(name:string, text:string):Promise<Cue[]> {
  const type = name.split('.').pop()?.toLowerCase();
  if ((type !== 'srt' && type !== 'vtt') || new TextEncoder().encode(text).length > maxSubtitleBytes) throw Error('invalid subtitles');
  const {cues} = await parseText(text.replace(/^\uFEFF/,''),{type});
  if (!cues.length || cues.length > 30000) throw Error('invalid subtitles');
  return cues.map(({startTime:start,endTime:end,text}) => {
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || text.length > 2048) throw Error('invalid subtitles');
    return {start,end,text:text.replace(/<[^>]*>/g,'')};
  });
}
export function readCues(cues:Cue[],offset:number) {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > cues.length) throw Error('range');
  const page:Cue[] = [];
  let bytes = 0;
  for (const cue of cues.slice(offset,offset+25)) {
    bytes += new TextEncoder().encode(JSON.stringify(cue)).length;
    if (bytes > 16000) break;
    page.push(cue);
  }
  return {cues:page,total:cues.length,next:offset+page.length < cues.length ? offset+page.length : null};
}
export function changeMarkers(markers:Marker[],duration:number,action:{id:string}|{seconds:number;label:string}) {
  if ('id' in action) {
    if (!markers.some(marker=>marker.id===action.id)) throw Error('stale');
    return markers.filter(marker=>marker.id!==action.id);
  }
  const {seconds,label}=action;
  if (markers.length >= 64 || !Number.isFinite(seconds) || seconds < 0 || seconds > duration || !label?.trim() || label.length > 80) throw Error('range');
  return [...markers,{seconds,label:label.trim(),id:crypto.randomUUID()}].sort((a,b)=>a.seconds-b.seconds);
}
export function setSpeed(media:HTMLMediaElement,speed:number) {
  if (!Number.isFinite(speed) || speed < 0.25 || speed > 4) throw Error('range');
  media.playbackRate = speed;
}

const ranges = new WeakMap<HTMLMediaElement,{end:number;stop:()=>void}>();
export const rangeEnd = (media:HTMLMediaElement) => ranges.get(media)?.end ?? null;
export function clearRange(media:HTMLMediaElement) { ranges.get(media)?.stop(); }
export async function playRange(media:HTMLMediaElement,start:number,end:number,current:()=>boolean) {
  if (!Number.isFinite(media.duration) || !Number.isFinite(start) || !Number.isFinite(end) || start<0 || end<=start || end>media.duration) throw Error('range');
  if (!current()) throw Error('stale');
  clearRange(media);
  media.currentTime = start;
  if (media.seeking) await new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>{media.removeEventListener('seeked',done);reject(Error('seek timeout'));},3000);
    function done(){clearTimeout(timer);resolve();}
    media.addEventListener('seeked',done,{once:true});
  });
  if (!current() || Math.abs(media.currentTime-start)>0.15) throw Error('stale');
  const cancelEvents=['pause','ended','seeking','emptied','error'];
  function stop(){
    clearInterval(timer);
    for (const name of cancelEvents) media.removeEventListener(name,stop);
    media.removeEventListener('timeupdate',check);
    if (ranges.get(media)?.stop===stop) ranges.delete(media);
  }
  function check(){
    if (!media.isConnected && media.isConnected!==undefined) { stop(); return; }
    if (media.currentTime>=end) { stop(); media.pause(); }
  }
  // timeupdate is infrequent in Chromium; sample while the range is active too.
  const timer=setInterval(check,25);
  ranges.set(media,{stop,end});
  for(const name of cancelEvents) media.addEventListener(name,stop);
  media.addEventListener('timeupdate',check);
  try { await media.play(); } catch(error) { stop(); throw error; }
}
