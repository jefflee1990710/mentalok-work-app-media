/** @module workmedia/media — local source ownership and live transport. */
export const formats = { mp3:'audio/mpeg', wav:'audio/wav', ogg:'audio/ogg', m4a:'audio/mp4', flac:'audio/flac', mp4:'video/mp4', webm:'video/webm' };
export type Source = { name:string; url:string; type:string; audio:boolean };
export function createSource() {
  let generation = 0, url = '';
  function close() {
    generation++;
    if (url) URL.revokeObjectURL(url);
    url = '';
  }
  return { close, async open(name:string, chunks:AsyncIterable<Uint8Array> | Blob[]) {
    const id = ++generation;
    const ext = name.slice(name.lastIndexOf('.')+1).toLowerCase();
    if (!Object.hasOwn(formats,ext)) throw Error('unsupported');
    const type = formats[ext as keyof typeof formats];
    const parts:BlobPart[] = [];
    for await (const chunk of chunks) {
      if (id !== generation) throw Error('superseded');
      parts.push(chunk instanceof Blob ? chunk : chunk.slice());
    }
    if (id !== generation) throw Error('superseded');
    const blob = new Blob(parts,{type});
    if (!blob.size) throw Error('empty');
    close();
    url = URL.createObjectURL(blob);
    // Vidstack recognizes WAV by extension only. A fragment keeps the Blob URL fetchable.
    return { name, url:ext === 'wav' ? url + '#media.wav' : url, type, audio:type.startsWith('audio/') };
  }};
}

export type Operation = 'status'|'seek'|'play'|'pause'|'play_range'|'set_speed'|'capture_frame'|'load_subtitles'|'read_subtitles'|'add_marker'|'list_markers'|'remove_marker';
export type Args = {revision?:string;seconds?:number;start?:number;end?:number;speed?:number;offset?:number;label?:string;id?:string};
export type RequestState = { ticket:string; token:string; expires:number; operation:Operation; args:Args };
export async function execute(media:HTMLMediaElement, revision:()=>string, operation:RequestState['operation'], args:RequestState['args']) {
  const before = revision();
  if (!before || (operation !== 'status' && args.revision !== before)) throw Error('stale');
  if (media.readyState < 1 || media.error || (operation==='seek' && !Number.isFinite(media.duration))) throw Error('not ready');
  if (operation === 'seek') {
    const time = args.seconds;
    if (typeof time !== 'number' || !Number.isFinite(time) || time < 0 || time > media.duration) throw Error('range');
    media.currentTime = time;
    if (media.seeking) await new Promise<void>((resolve,reject) => {
      const timer = setTimeout(() => { media.removeEventListener('seeked',done); reject(Error('seek timeout')); },3000);
      function done() { clearTimeout(timer); resolve(); }
      media.addEventListener('seeked',done,{once:true});
    });
  } else if (operation === 'play') await media.play();
  else if (operation === 'pause') media.pause();
  if (revision() !== before) throw Error('stale');
  return { revision:before, seconds:media.currentTime, duration:media.duration, paused:media.paused, ended:media.ended };
}
