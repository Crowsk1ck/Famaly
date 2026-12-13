import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate} from '../worker/tactics.js';

const capt=readFileSync(new URL('../public/tactics/index.html',import.meta.url),'utf8');
const vzh=readFileSync(new URL('../public/tactics/vzh/index.html',import.meta.url),'utf8');
const auto=readFileSync(new URL('../public/tactics/auto-maps.js',import.meta.url),'utf8');
const editor=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');

test('VZH map is bundled WEBP and fits shared tactical drawing viewport',()=>{
 const bytes=readFileSync(new URL('../public/tactics/maps/vzh.webp',import.meta.url));
 assert.ok(bytes.length>20000);
 assert.equal(bytes.toString('ascii',0,4),'RIFF');
 assert.equal(bytes.toString('ascii',8,12),'WEBP');
});
test('VZH is a dedicated page accessible from CAPT',()=>{
 assert.match(capt,/href="\/tactics\/vzh\/"/);
 assert.match(vzh,/ВЗХ PLANNER/);
 assert.match(vzh,/href="\/tactics\/"/);
 assert.match(vzh,/<option value="vzh" selected>/);
 assert.doesNotMatch(capt,/<option value="vzh"/);
});
test('VZH defaults to bundled map with no manual image upload',()=>{
 assert.match(auto,/vzh:'vzh'/);
 assert.match(auto,/vzh:'\/tactics\/maps\/vzh\.webp'/);
 assert.match(vzh,/src="\/tactics\/auto-maps\.js"/);
 assert.match(vzh,/src="\/tactics\/tactics\.js"/);
});
test('VZH strategy drawing uses distinct library and shareable URLs',()=>{
 assert.match(editor,/const VZH_MODE=location\.pathname\.startsWith\('\/tactics\/vzh\/'\)/);
 assert.match(editor,/const PLANNER_PATH=VZH_MODE\?'\/tactics\/vzh\/'\:'\/tactics\/'/);
 assert.match(editor,/item\.location==='vzh':item\.location!=='vzh'/);
 assert.match(editor,/\$\('#location'\)\.value=VZH_MODE\?'vzh':'church'/);
 assert.match(editor,/PLANNER_PATH\+'\?id='/);
});
test('server accepts VZH strategy with existing tactical annotations',()=>{
 const payload=validate({title:'План ВЗХ',location:'vzh',layers:[{id:'p',type:'marker',x:.4,y:.3,color:'#ef4444'}]});
 assert.equal(payload.location,'vzh');
 assert.equal(JSON.parse(payload.payload)[0].type,'marker');
});
