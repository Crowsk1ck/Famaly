import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../public/tactics/index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');

test('CAPT has a direct eraser button in the editor toolbar',()=>{
 assert.match(html,/data-tool="erase"/);
 assert.match(html,/id="deleteObject"/);
 assert.match(js,/if\(tool==='erase'\)/);
});
test('eraser removes only clicked annotation from local strategy layers',()=>{
 assert.match(js,/function removeObject\(id\)/);
 assert.match(js,/objects=objects\.filter\(o=>o\.id!==id\)/);
 assert.match(js,/target\.getAttribute\('data-id'\)/);
 assert.match(js,/removeObject\(target\.getAttribute\('data-id'\)\)/);
});
test('selection and keyboard delete use same removal logic',()=>{
 assert.match(js,/if\(selected\)return removeObject\(selected\)/);
 assert.match(js,/if\(e\.key==='Delete'\|\|e\.key==='Backspace'\)/);
});
test('thin tactical arrows and lines have enlarged invisible pointer targets',()=>{
 assert.match(js,/stroke:'transparent'/);
 assert.match(js,/'pointer-events':'stroke'/);
});
test('removing a marker prompts saving, preserving explicit shared strategy writes',()=>{
 assert.match(js,/Позначку видалено.*Зберегти/);
 assert.match(js,/async function save\(\)/);
});
