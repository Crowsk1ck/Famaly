import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate} from '../worker/tactics.js';
import {guestTacticsApi} from '../worker/guest-tactics.js';

const html=readFileSync(new URL('../public/tactics/index.html',import.meta.url),'utf8');
const client=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');
const stroke={id:'freehand-1',type:'pen',x:.1,y:.2,x2:.3,y2:.4,width:4,color:'#ef4444',phase:'attack',points:[{x:.1,y:.2},{x:.2,y:.3},{x:.3,y:.4}]};
const payload=()=>({title:'Маркер на CAPT',location:'church',layers:[stroke]});

test('freehand toolbar exposes marker and receives pointer events',()=>{
 assert.match(html,/data-tool="pen"/);
 assert.match(client,/if\(tool==='pen'\)/);
 assert.match(client,/view\.setPointerCapture\(e\.pointerId\)/);
 assert.match(client,/drawingStroke\.points/);
});
test('server round trips normalized pen stroke in shared saved strategies',()=>{
 const parsed=validate(payload());
 const layers=JSON.parse(parsed.payload);
 assert.equal(layers[0].type,'pen');
 assert.equal(layers[0].width,4);
 assert.equal(layers[0].phase,'attack');
 assert.deepEqual(layers[0].points,stroke.points);
});
test('server rejects strokes with invalid bounds and excessive points',()=>{
 assert.throws(()=>validate({title:'Bad',location:'church',layers:[{...stroke,points:[{x:1.5,y:0},{x:0,y:.5}]}]}),/за межами/);
 assert.throws(()=>validate({title:'Bad',location:'church',layers:[{...stroke,points:Array(301).fill({x:.5,y:.5})}]}),/300 точок/);
 assert.throws(()=>validate({title:'Bad',location:'church',layers:[{...stroke,points:[{x:.5,y:.5}]}]}),/300 точок/);
});
test('guest creation accepts freehand painting without login',async()=>{
 const statements=[];
 const db={prepare(sql){statements.push(sql);return {bind(){return this},async run(){return {meta:{changes:1}}}}}};
 const response=await guestTacticsApi(new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload())}),db);
 assert.equal(response.status,201);
 assert.ok(statements.some(s=>s.includes('INSERT INTO capt_strategies')));
});
test('painted strokes are individually erasable and rendered using scaled coordinates',()=>{
 assert.match(client,/objects=objects\.filter\(o=>o\.id!==id\)/);
 assert.match(client,/if\(o\.type==='pen'\)/);
 assert.match(client,/pct\(p\.x,'x'\)/);
 assert.match(client,/pct\(p\.y,'y'\)/);
 assert.match(client,/stroke:'transparent'/);
});
