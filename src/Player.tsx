'use client';
/** @module workmedia/player */
import {useMemo} from 'react';
import { MediaPlayer, MediaProvider, Track, type PlayerSrc } from '@vidstack/react';
import { DefaultAudioLayout, DefaultVideoLayout, defaultLayoutIcons } from '@vidstack/react/player/layouts/default';
import '@vidstack/react/player/styles/default/theme.css';
import '@vidstack/react/player/styles/default/layouts/audio.css';
import '@vidstack/react/player/styles/default/layouts/video.css';
import type { Session } from './session.js';
import { subtitles,translations } from './labels.js';

export function Player({session,onError}:{session:Session;onError:()=>void}) {
  const {source,cues}=session;
  const Layout = source.audio ? DefaultAudioLayout : DefaultVideoLayout;
  const src = useMemo(()=>({src:source.url,type:source.type} as PlayerSrc),[source]);
  const content=useMemo(()=>({cues:cues.map(({start,end,text})=>({startTime:start,endTime:end,text}))}),[cues]);
  return <MediaPlayer title={source.name} src={src} viewType={source.audio?'audio':'video'} load="eager" playsInline onError={onError}>
    <MediaProvider>{cues.length>0 && <Track content={content} type="json" label={subtitles} kind="subtitles" default />}</MediaProvider>
    <Layout icons={defaultLayoutIcons} translations={translations} />
  </MediaPlayer>;
}
