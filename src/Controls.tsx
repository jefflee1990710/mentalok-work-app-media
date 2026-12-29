'use client';
/** @module workmedia/controls */
import {useState} from 'react';
import type {Args,Operation} from './media.js';
import type {Session} from './session.js';
import * as t from './labels.js';

export function Controls({session,run,share}:{share?:(start:number,end:number,frame:boolean)=>void;session:Session;run:(op:Operation,args?:Args)=>void}) {
  const [start,setStart]=useState('0'),[end,setEnd]=useState('5'),[label,setLabel]=useState('');
  return <aside>
    <div className="tools">
      <label>{t.start}<input type="number" min="0" step="0.1" value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label>{t.end}<input type="number" min="0" step="0.1" value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <button disabled={!start || !end} onClick={()=>run('play_range',{start:+start,end:+end})}>{t.range}</button>
      {share&&<><button disabled={!start||!end||+start<0||+end<=+start} onClick={()=>share(+start,+end,false)}>AI · SRT/VTT</button>
        {!session.source.audio&&<button onClick={()=>share(0,0,true)}>AI · JPEG</button>}</>}
      <select aria-label={t.speed} value="" onChange={e=>run('set_speed',{speed:+e.target.value})}>
        <option value="" disabled>{t.speed}</option>{[0.25,0.5,0.75,1,1.25,1.5,2,3,4].map(n=><option key={n} value={n}>{n}×</option>)}
      </select>
      {!session.source.audio && <button onClick={()=>run('capture_frame')}>{t.png}</button>}
      <button onClick={()=>run('load_subtitles')}>{t.subtitles} · SRT/VTT ({session.cues.length})</button>
    </div>
    <div className="tools"><input aria-label={t.marker} placeholder={t.marker} maxLength={80} value={label} onChange={e=>setLabel(e.target.value)}/>
      <button disabled={!label.trim()} onClick={()=>run('add_marker',{label})}>{t.add}</button>
      {session.markers.map(m=><span key={m.id}><button onClick={()=>run('seek',{seconds:m.seconds})}>{m.seconds.toFixed(2)}s · {m.label}</button>
        <button aria-label={`${t.remove} ${m.label}`} onClick={()=>run('remove_marker',{id:m.id})}>×</button></span>)}
    </div>
  </aside>;
}
