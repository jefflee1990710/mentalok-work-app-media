/** @module workmedia/validate — check packed bytes, not just the source manifest. */
import {readFileSync} from 'node:fs';
import {unzipSync} from 'fflate';
import {PNG} from 'pngjs';
import {parseWebManifest,validateToolWorker} from '@mentalok.io/app-sdk/web-manifest';
import assert from 'node:assert/strict';
const files=unzipSync(readFileSync('dist/app.mentalokapp'));
const json=name=>JSON.parse(Buffer.from(files[name]).toString());
const manifest=parseWebManifest(json('mentalok.json'));
for(const [name,bytes] of Object.entries(files)) assert.ok(readFileSync(name).equals(bytes),`Stale: ${name}`);
validateToolWorker(manifest,files['dist/automation.json'],files['dist/automation.js']);
assert.equal(json('dist/automation.json').toolContext,'active-view');
assert.equal(manifest.tools.length,12);
const {width,height}=PNG.sync.read(Buffer.from(files[manifest.icon]));
assert.deepEqual([width,height],[192,192]);
assert.match(Buffer.from(files['dist/THIRD-PARTY-LICENSES.txt']).toString(),/@vidstack\/react/);
assert.ok(files[manifest.runtime.entry]);
console.log('WorkMedia: verified packed files, active-view tools, icon and license notices');
