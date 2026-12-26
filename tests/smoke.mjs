/** @module workmedia/smoke — real Chrome media and SDK, in-memory host transport. */
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const wav = Buffer.alloc(160044);
wav.write('RIFF'); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
wav.writeUInt32LE(8000,24); wav.writeUInt32LE(16000,28); wav.writeUInt16LE(2,32);
wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(wav.length-44,40);
const server = await createServer({server:{host:'127.0.0.1',port:5298}});
await server.listen();
let browser;
try {
  browser = await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']});
  const page = await browser.newPage();
  page.on('pageerror',console.error);
  page.setDefaultTimeout(6000);
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator('input[accept*=".wav"]').setInputFiles({name:'silent.wav',mimeType:'audio/wav',buffer:wav});
  await page.waitForFunction(()=>document.querySelector('audio')?.readyState >= 2);
  const webm = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    const recorder = new MediaRecorder(canvas.captureStream(10), {mimeType:'video/webm'});
    const data = new Promise(resolve=>recorder.ondataavailable=e=>resolve(e.data));
    recorder.start();
    for (let i=0;i<6;i++) {
      canvas.getContext('2d').fillRect(i,0,10,10);
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    recorder.stop();
    return [...new Uint8Array(await (await data).arrayBuffer())];
  });
  await page.locator('input[accept*=".wav"]').setInputFiles({name:'test.webm',mimeType:'video/webm',buffer:Buffer.from(webm)});
  await page.waitForFunction(()=>document.querySelector('video')?.readyState >= 2);
  console.log('Standalone WAV and WebM ready');
  const run = vm.runInNewContext(readFileSync('public/automation.js','utf8')+';run');
  let state, id = 0;
  function invoke(operation,input) {
    const response = run({operation,input,state,runId:String(++id)});
    state = response.state ?? state;
    return response.output;
  }
  let readonlyAttempts = 0, committed=false, cancel=false;
  const frames=[];
  const srt=Buffer.from('1\n00:00:00,000 --> 00:00:08,000\nTest caption\n');
  async function mount(view,readonly) {
    await view.exposeFunction('invoke',(op,args)=>{
      if(op==='files.pickOpen') return {handle:'srt',name:'sample.srt'};
      if(op==='files.pickSave') return cancel?null:{handle:'save',name:args.name};
      if(op==='files.beginWrite') return 'transfer';
      if(op==='files.writeChunk') {frames.push(Buffer.from(args.data,'base64'));return;}
      if(op==='files.commitWrite') {committed=true;return;}
      if(op==='files.close') return;
      if(op==='files.readChunk') return {data:(args.handle==='srt'?srt:args.handle==='movie'?Buffer.from(webm):wav).toString('base64'),done:true};
      if(op==='workflow.state') throw Error('shared state must not authorize');
      if(op==='workflow.run') {
        if (readonly) { readonlyAttempts++; return {readonly:true}; }
        return invoke(args.operation,args.input);
      }
      throw Error(op);
    });
    await view.addInitScript(()=>{
      window.mentalokWeb={getInfo:async()=>({}),invoke:window.invoke,onOpen(fn){window.openMedia=fn},onLifecycle(fn){window.lifecycle=fn}};
    });
    await view.goto(server.resolvedUrls.local[0]);
    await view.waitForFunction(()=>!!window.openMedia);
    await view.evaluate(()=>window.openMedia({name:'sample.wav',handle:'test'}));
    await view.waitForFunction(()=>document.querySelector('audio')?.readyState >= 2);
  }
  await mount(page,false);
  const other = await browser.newPage();
  await mount(other,true);
  async function command(op,args) {
    const output = invoke(op,args ? JSON.stringify(args) : '');
    if (!output.awaitEditor) return output;
    for (let i=0;i<50;i++) {
      if (state.response?.id === output.awaitEditor) return state.response.output;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    throw Error('no ack');
  }
  const status = await command('status');
  assert.equal(status.duration,10);
  const {token,revision} = status;
  assert.ok(token);
  const seek = await command('seek',{token,revision,seconds:2});
  assert.equal(seek.seconds,2);
  assert.equal((await command('play',{token,revision})).error,'stale');
  const play = await command('play',{token,revision:seek.revision});
  assert.equal(play.paused,false);
  assert.ok(readonlyAttempts > 0);
  assert.equal(await other.locator('audio').evaluate(el=>el.currentTime),0);
  assert.equal((await command('pause',{token,revision:(await command('status')).revision})).paused,true);
  async function live(op,args={}) {
    const {token,revision}=await command('status');
    return command(op,{token,revision,...args});
  }
  assert.equal((await live('set_speed',{speed:1.5})).speed,1.5);
  const segment=await live('play_range',{start:1,end:1.4});
  assert.equal(segment.rangeEnd,1.4,JSON.stringify(segment));
  await page.waitForFunction(()=>{const m=document.querySelector('audio');return m.paused && m.currentTime>=1.4 && m.currentTime<1.8;});
  const marker=await live('add_marker',{label:'intro',seconds:1});
  assert.equal(marker.markers[0].label,'intro');
  assert.equal((await live('list_markers')).markers[0].id,marker.markers[0].id);
  assert.equal((await live('remove_marker',{id:marker.markers[0].id})).markers.length,0);
  assert.equal((await live('load_subtitles')).subtitleCount,1);
  assert.equal((await live('read_subtitles',{offset:0})).cues[0].text,'Test caption');
  await page.waitForFunction(()=>document.querySelector('[data-media-player]')?.textContent.includes('Test caption'));
  await page.evaluate(()=>window.openMedia({name:'movie.webm',handle:'movie'}));
  await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
  const videoStatus=await command('status');
  assert.equal(videoStatus.name,'movie.webm');
  assert.equal(videoStatus.subtitleCount,0,JSON.stringify(videoStatus));
  cancel=true;
  assert.equal((await live('capture_frame')).error,'cancelled');
  assert.equal(committed,false);
  cancel=false;
  const frame=await live('capture_frame');
  assert.equal(frame.saved,true,JSON.stringify(frame));
  assert.ok(committed);
  assert.equal(Buffer.concat(frames).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  console.log('Range, speed, markers, subtitles, cancelled save and PNG bytes passed');
  await page.evaluate(()=>window.openMedia({name:'next.wav',handle:'next'}));
  await page.waitForFunction(()=>document.querySelector('audio')?.readyState >= 2);
  assert.notEqual(state.views[0].token,token);
  assert.ok((await command('play',{token,revision})).error);
  await page.evaluate(()=>window.lifecycle('hidden'));
  for (let i=0;i<20 && state.views.length;i++) await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(state.views.length,0);
  assert.ok((await command('status')).error);
  console.log('SDK open, live transport, stale rejection, document rotation, hidden and readonly views passed');
} finally { await browser?.close(); await server.close(); }
