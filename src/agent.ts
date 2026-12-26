/** @module workmedia/agent — only the visible lease holder may consume a request. */
import { workflow } from '@mentalok.io/app-sdk/workflow';
import { onLifecycle } from '@mentalok.io/app-sdk/web';
import type { RequestState } from './media.js';
import type { Session } from './session.js';

type Lease = {token?:string; until?:number; readonly?:boolean; request?:RequestState};
export function listen(stage:HTMLElement, active:()=>Session | null) {
  let stopped=false, shown=true, timer=0, token='', until=0;
  let previous:{token:string;ticket:string;result:unknown}|undefined;
  let running='';
  const visible=()=>!stopped && shown && document.visibilityState==='visible';
  const changed=()=>active()?.changed();
  const events=['loadstart','play','pause','seeking','ended','emptied','ratechange'];
  for (const event of events) stage.addEventListener(event,changed,true);

  async function handle(key:string,session:Session,request:RequestState) {
    const media=stage.querySelector<HTMLMediaElement>('video,audio');
    const current=()=>visible() && key===token && active()===session && until>Date.now() && request.token===key && request.expires>Date.now();
    if (!current() || running) return;
    running=request.ticket;
    try {
      if (previous?.ticket!==request.ticket) {
        let result:unknown={error:'no active media'};
        if (media && media.currentSrc===session.source.url) {
          try {
            result=await session.run(media,request.operation,request.args,()=>current() && stage.contains(media) && media.currentSrc===session.source.url);
          } catch(error) {
            const allowed=['stale','range','not ready','seek timeout','busy','cancelled','invalid subtitles','video required'];
            result={error:error instanceof Error && allowed.includes(error.message)?error.message:'playback failed'};
          }
        }
        // Loss of authorization after an action must never cause a duplicate execution.
        if (key!==token) return;
        previous={token:key,ticket:request.ticket,result:current()?result:{error:'stale'}};
      }
      if(current() && previous.token===key) await workflow.run({operation:'ack',input:previous});
    } finally {if(running===request.ticket) running='';}
  }
  async function tick(key:string) {
    try {
      const lease=await workflow.run({operation:'register',input:{token:key}}) as Lease;
      if(key!==token || !visible()) return;
      until=lease?.token===key && !lease.readonly ? lease.until??0 : 0;
      const session=active();
      // Heartbeats continue while the user chooses a destination. Never replay an unacknowledged write.
      if(session && lease?.request && until>Date.now()) void handle(key,session,lease.request).catch(()=>{});
    } catch {if(key===token) until=0;}
    finally {if(key===token && visible()) timer=window.setTimeout(()=>void tick(key),750);}
  }
  function refresh() {
    clearTimeout(timer);
    const old=token;
    token='';until=0;previous=undefined;running='';
    if(old) void workflow.run({operation:'leave',input:{token:old}}).catch(()=>{});
    if(visible() && active()) {changed();token=crypto.randomUUID();void tick(token);}
  }
  const unsubscribe=onLifecycle(state=>{
    if(state==='disposed') stopped=true;
    if(shown!==(state==='visible')) {shown=state==='visible';refresh();}
  });
  document.addEventListener('visibilitychange',refresh);
  refresh();
  return {refresh,stop(){
    stopped=true;refresh();unsubscribe();document.removeEventListener('visibilitychange',refresh);
    for(const event of events) stage.removeEventListener(event,changed,true);
  }};
}
