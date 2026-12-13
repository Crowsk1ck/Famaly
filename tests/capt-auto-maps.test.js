import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const directory=new URL('../public/tactics/maps/',import.meta.url);
const script=readFileSync(new URL('../public/tactics/auto-maps.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/tactics/index.html',import.meta.url),'utf8');
for(const location of ['church','factory','mirror','paleto','windmills','sandy','muraveynik','rockford']){
  test('bundled CAPT map '+location+' is a valid, nonempty WEBP',()=>{
    const file=new URL(location+'.webp',directory);
    const bytes=readFileSync(file);
    assert.ok(statSync(file).size>5000);
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.ok(script.includes("'/tactics/maps/"+location+".webp'"));
  });
}
test('auto map loader is deferred after tactics editor',()=>{
 assert.ok(html.indexOf('src="/tactics/tactics.js"')<html.indexOf('src="/tactics/auto-maps.js"'));
 assert.match(script,/addEventListener\('change'/);
 assert.match(script,/newStrategy/);
});

test('Rockford map is selectable and automatically resolved',()=>{
 assert.match(html,/<option value="rockford">Рокфорд<\/option>/);
 assert.match(script,/rockford:'rockford'/);
});
