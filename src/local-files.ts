/** @module workmedia/local-files — native choices only, no caller-supplied paths. */
import { files } from '@mentalok.io/app-sdk/files';
import { maxSubtitleBytes, parseSubtitles } from './features.js';

export async function chooseSubtitles(current:()=>boolean,preview:boolean) {
  if (preview) {
    const input = document.createElement('input');
    input.type='file'; input.accept='.srt,.vtt';
    const file = await new Promise<File | undefined>(resolve=>{
      input.onchange=()=>resolve(input.files?.[0]);input.oncancel=()=>resolve(undefined);input.click();
    });
    if (!file) throw Error('cancelled');
    if (file.size>maxSubtitleBytes) throw Error('invalid subtitles');
    return parseSubtitles(file.name,await file.text());
  }
  const file=await files.pickOpen();
  if (!file) throw Error('cancelled');
  try {
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let size=0,text='';
    for await (const part of files.readStream(file)) {
      if (!current()) throw Error('stale');
      size+=part.length;
      if(size>maxSubtitleBytes) throw Error('invalid subtitles');
      text+=decoder.decode(part,{stream:true});
    }
    return await parseSubtitles(file.name,text+decoder.decode());
  } finally { await files.close(file); }
}

export async function captureFrame(media:HTMLMediaElement,current:()=>boolean,preview:boolean) {
  if (!(media instanceof HTMLVideoElement) || media.readyState<2 || media.seeking || !media.videoWidth || media.videoWidth*media.videoHeight>16777216) throw Error('video required');
  const canvas=document.createElement('canvas');
  canvas.width=media.videoWidth;canvas.height=media.videoHeight;
  const at=media.currentTime;
  canvas.getContext('2d')!.drawImage(media,0,0);
  const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('capture failed')),'image/png'));
  if (!current()) throw Error('stale');
  const name=`frame-${Math.round(at*1000)}.png`;
  if (preview) {
    const link=document.createElement('a');link.href=URL.createObjectURL(png);link.download=name;
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    return {downloadRequested:true,at};
  }
  const file=await files.pickSave(name);
  if (!file) throw Error('cancelled');
  try {
    if (!current()) throw Error('stale');
    // Recheck before every chunk and before the SDK commits its staged write.
    async function* chunks() {
      for (let i=0;i<png.size;i+=524288) {
        const part=new Uint8Array(await png.slice(i,i+524288).arrayBuffer());
        if(!current()) throw Error('stale');
        yield part;
      }
      if (!current()) throw Error('stale');
    }
    await files.writeStream(file,chunks());
    return {saved:true,at,bytes:png.size};
  } finally { await files.close(file); }
}
