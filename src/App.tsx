'use client';
import {agentActions,agentFrame} from '@mentalok.io/app-sdk/agent';
/** @module workmedia/app */
import { useEffect, useReducer, useRef, useState } from 'react';
import { files, type FileHandle } from '@mentalok.io/app-sdk/files';
import { getInfo } from '@mentalok.io/app-sdk/web';
import { createSource, formats, type Args, type Operation } from './media.js';
import { listen } from './agent.js';
import { Player } from './Player.js';
import { Controls } from './Controls.js';
import { Session } from './session.js';
import { clearRange } from './features.js';
import * as t from './labels.js';

export function App() {
  const [owner] = useState(createSource);
  const [,render]=useReducer(n=>n+1,0);
  const [preview,setPreview] = useState(false);
  const [message,setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLElement>(null);
  const active = useRef<Session | null>(null);
  const agent = useRef<ReturnType<typeof listen> | null>(null);
  const session=active.current;
  const provider=()=>stage.current?.querySelector<HTMLMediaElement>('video,audio');

  async function open(file:FileHandle | File) {
    setMessage(t.loading);
    try {
      const next = await owner.open(file.name,'handle' in file ? files.readStream(file) : [file]);
      const media=provider();
      if(media) clearRange(media);
      active.current = new Session(next,render);
      agent.current?.refresh();
      render();setMessage('');
    } catch (error) {
      if (!(error instanceof Error && error.message === 'superseded')) setMessage(t.failed);
      throw error;
    }
  }
  useEffect(() => {
    document.documentElement.lang=t.locale;
    const unsubscribe = files.onOpen(open);
    const host=stage.current!;
    try { agent.current = listen(host, () => active.current); }
    catch {
      if (import.meta.env.DEV) void getInfo().catch(error => {
        if (error.code === 'SDK_UNAVAILABLE') setPreview(true);
      });
    }
    return () => {
      unsubscribe();agent.current?.stop();active.current=null;owner.close();
      const media=host.querySelector<HTMLMediaElement>('video,audio');
      if(media) clearRange(media);
    };
  },[owner]);

  async function pick() {
    if (preview) return input.current?.click();
    const file = await files.pickOpen();
    if (!file) return;
    try { await open(file); } finally { await files.close(file); }
  }
  async function run(op:Operation,args:Args={}) {
    const media=provider();
    if(!media || !session) return;
    setMessage('');
    if(op==='add_marker') args.seconds=media.currentTime;
    try {await session.run(media,op,{...args,revision:session.revision},()=>active.current===session && provider()===media,preview);}
    catch(error){if(active.current===session && !(error instanceof Error && error.message==='cancelled')) setMessage(t.failed);}
  }
  return <main>
    <header><strong>WorkMedia</strong><button onClick={() => void pick().catch(() => setMessage(t.failed))}>{t.openFile}</button></header>
    {preview && <input hidden type="file" ref={input} accept={Object.keys(formats).map(ext=>'.'+ext).join(',')} onChange={event => {
      const file = event.target.files?.[0]; event.target.value = '';
      if (file) void open(file).catch(()=>{});
    }}/>}
    <section ref={stage}>
      {session ? <Player key={session.source.url} session={session} onError={()=>setMessage(t.failed)} /> :
        <div><h1>{t.title}</h1><p>MP3 · WAV · OGG · M4A · FLAC · MP4 · WebM</p></div>}
    </section>
    {session && <Controls key={session.source.url} session={session} run={run} share={preview?undefined:(start,end,frame)=>{
      const media=provider();
      if(!media||media.currentSrc!==session.source.url)return setMessage(t.failed);
      const title=session.source.name;
      try{
        if(frame&&media instanceof HTMLVideoElement){
          agentActions({context:[agentFrame(media,`${title} · ${media.currentTime.toFixed(2)}s`)],actions:['Describe this frame','Extract visible text','Translate the captions']});return;
        }
        const text=session.cues.filter(c=>c.start<end&&c.end>start).map(c=>`[${c.start}–${c.end}] ${c.text}`).join('\n');
        agentActions({context:[{type:'selection',title,range:`${start}–${end}s`,text}],actions:['Summarize this segment','Translate subtitles preserving timestamps','Generate chapters','Extract highlights','Write a YouTube description','Create meeting notes','Write a short video script']});
      }catch{setMessage(t.failed);}
    }}/>}
    <footer role="status">{message || session?.source.name || (preview ? t.previewLabel : t.offline)}</footer>
  </main>;
}
