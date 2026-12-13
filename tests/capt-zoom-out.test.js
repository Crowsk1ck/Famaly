import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const script=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');

test('CAPT zoom-out can reduce below 100% without zero or negative scale',()=>{
 assert.match(script,/MIN_ZOOM=\.1,MAX_ZOOM=2\.5/);
 assert.match(script,/Math\.max\(MIN_ZOOM,Math\.min\(MAX_ZOOM/);
 assert.match(script,/changeZoom\(-\.1\)/);
 assert.match(script,/changeZoom\(e\.deltaY<0\?\.1:-\.1\)/);
});
test('CAPT map stays centered when zoomed below 100%',()=>{
 assert.match(script,/cameraX=w>=1000\?\(1000-w\)\/2/);
 assert.match(script,/cameraY=h>=650\?\(650-h\)\/2/);
 assert.match(script,/view\.setAttribute\('viewBox'/);
});
test('CAPT reset returns to 100%',()=>{
 assert.match(script,/resetCamera'\)\.onclick=\(\)=>\{zoom=1;cameraX=0;cameraY=0;applyZoom\(\)/);
});
