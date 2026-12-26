/** @module workmedia/features-test */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const load = () => import('../src/features.ts');
test('range stops at end, cancels on user seek and never starts on a stale document',async()=>{
  const {playRange} = await load();
  const media = Object.assign(new EventTarget(),{duration:12,currentTime:0,paused:true,async play(){this.paused=false},pause(){this.paused=true}});
  await assert.rejects(playRange(media,2,14,()=>true),/range/);
  await assert.rejects(playRange(media,2,4,()=>false),/stale/);
  assert.equal(media.currentTime,0);
  await playRange(media,2,4,()=>true);
  assert.equal(media.currentTime,2);
  media.currentTime=4.1;media.dispatchEvent(new Event('timeupdate'));
  assert.equal(media.paused,true);
  await playRange(media,2,4,()=>true);
  media.dispatchEvent(new Event('seeking'));
  media.currentTime=7;media.dispatchEvent(new Event('timeupdate'));
  assert.equal(media.paused,false);
});
test('SRT and VTT parse into bounded, paginated, plain text cues',async()=>{
  const {parseSubtitles,readCues} = await load();
  const srt=await parseSubtitles('test.SRT','1\r\n00:00:00,200 --> 00:00:03,000\r\nHi\r\n');
  assert.deepEqual(srt,[{start:0.2,end:3,text:'Hi'}]);
  const vtt=await parseSubtitles('test.vtt','WEBVTT\n\n00:01.000 --> 00:02.500\nText\n');
  assert.deepEqual(vtt,[{start:1,end:2.5,text:'Text'}]);
  assert.equal(readCues([...srt,...vtt],1).cues[0].text,'Text');
  await assert.rejects(parseSubtitles('bad.vtt','not captions'));
  await assert.rejects(parseSubtitles('bad.srt','x'.repeat(2097153)));
});
test('markers respect duration and stable IDs; speed is bounded',async()=>{
  const {changeMarkers,setSpeed}=await load();
  const markers = changeMarkers([],10,{seconds:2,label:'intro'});
  assert.equal(markers[0].label,'intro');
  assert.throws(()=>changeMarkers(markers,10,{id:'gone'}),/stale/);
  assert.throws(()=>changeMarkers(markers,10,{seconds:11,label:'bad'}));
  assert.deepEqual(changeMarkers(markers,10,{id:markers[0].id}),[]);
  const media={playbackRate:1};
  assert.throws(()=>setSpeed(media,5));
  setSpeed(media,1.5);assert.equal(media.playbackRate,1.5);
});
test('all advanced operations require token, revision and exact bounded inputs',()=>{
  const run=vm.runInNewContext(readFileSync('public/automation.js','utf8')+';run');
  const token='abc', revision='live';
  const {state}=run({operation:'register',input:{token}});
  const call=(operation,args)=>run({state,operation,input:JSON.stringify(args),runId:'id'}).output;
  const valid={play_range:{start:0,end:2},set_speed:{speed:1.5},capture_frame:{},load_subtitles:{},read_subtitles:{offset:0},add_marker:{seconds:0,label:'start'},list_markers:{},remove_marker:{id:'x'}};
  for(const [op,args] of Object.entries(valid)) {
    assert.equal(call(op,{token,revision,...args}).awaitEditor,'id',op);
    assert.ok(call(op,{token,...args}).error);
    assert.ok(call(op,{token:'wrong',revision,...args}).error);
    assert.ok(call(op,{token,revision,...args,path:'/tmp'}).error);
  }
  for(const [op,args] of Object.entries({play_range:{start:2,end:1},set_speed:{speed:10},read_subtitles:{offset:-1},add_marker:{seconds:1,label:''}})) assert.ok(call(op,{token,revision,...args}).error);
});
test('12 locale rows map host Chinese scripts, OS region fallback and translated labels',async()=>{
  const {labels,localeFor}=await import('../src/labels.ts');
  assert.equal(localeFor('zh-HK'),'zh-Hant');assert.equal(localeFor('zh-CN'),'zh-Hans');
  assert.equal(localeFor('pt-BR'),'pt');assert.equal(localeFor('ar'),'en');
  assert.equal(Object.keys(labels).length,12);
  for (const row of Object.values(labels)) {assert.equal(row.length,labels.en.length);assert.ok(row.every(Boolean));}
});
