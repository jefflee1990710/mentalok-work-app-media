/** @module workmedia/session — a single live document shared by UI and tools. */
import { changeMarkers, clearRange, playRange, rangeEnd, readCues, setSpeed, type Cue, type Marker } from './features.js';
import { captureFrame, chooseSubtitles } from './local-files.js';
import { execute, type Args, type Operation, type Source } from './media.js';

export class Session {
  source:Source;
  revision:string = crypto.randomUUID();
  markers:Marker[]=[];
  cues:Cue[]=[];
  notify:()=>void;
  private busy=false;
  constructor(source:Source,notify:()=>void){this.source=source;this.notify=notify;}
  changed=()=>{this.revision=crypto.randomUUID();};
  async run(media:HTMLMediaElement,operation:Operation,args:Args,current:()=>boolean,preview=false) {
    if (!current() || media.currentSrc!==this.source.url || (operation!=='status' && args.revision!==this.revision)) throw Error('stale');
    if (this.busy) throw Error('busy');
    if (media.readyState<1 || media.error) throw Error('not ready');
    this.busy=true;
    const stillCurrent=()=>current() && this.revision===args.revision && media.currentSrc===this.source.url;
    let extra:object={};
    try {
      switch(operation) {
        case 'play_range': {
          // The initial seek triggers its own revision; later transport edits must still cancel playback.
          let first=true,interrupted=false;
          const seek=()=>{if(!first) interrupted=true;first=false;};
          const interrupt=()=>{interrupted=true;};
          media.addEventListener('seeking',seek);
          media.addEventListener('pause',interrupt);
          try {await playRange(media,args.start!,args.end!,()=>current() && !interrupted);}
          finally {media.removeEventListener('seeking',seek);media.removeEventListener('pause',interrupt);}
          break;
        }
        case 'set_speed':setSpeed(media,args.speed!);break;
        case 'capture_frame':extra=await captureFrame(media,stillCurrent,preview);break;
        case 'load_subtitles': {
          const cues=await chooseSubtitles(stillCurrent,preview);
          if(!stillCurrent()) throw Error('stale');
          this.cues=cues;this.notify();break;
        }
        case 'read_subtitles':extra=readCues(this.cues,args.offset!);break;
        case 'add_marker':case 'remove_marker':case 'list_markers': {
          if(operation!=='list_markers') {
            this.markers=changeMarkers(this.markers,media.duration,operation==='add_marker'?{label:args.label!,seconds:args.seconds!}:{id:args.id!});
            this.notify();
          }
          extra={markers:this.markers};break;
        }
        default:
          // Transport events rotate the public revision. Check the source throughout and return the actual new state.
          const before=this.revision;
          await execute(media,()=>current() && media.currentSrc===this.source.url ? before : '',operation,args);
          if (operation==='seek' || operation==='pause') clearRange(media);
      }
      if (!current()) throw Error('stale');
      if (!['status','list_markers','read_subtitles','capture_frame'].includes(operation)) this.changed();
      return {...extra,name:this.source.name,revision:this.revision,seconds:media.currentTime,duration:media.duration,paused:media.paused,ended:media.ended,
        rangeEnd:rangeEnd(media),speed:media.playbackRate,subtitleCount:this.cues.length,markerCount:this.markers.length};
    } finally {this.busy=false;}
  }
}
