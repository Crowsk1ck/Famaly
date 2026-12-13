import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tacticsApi} from '../worker/tactics.js';

const source=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8');
const sql=readFileSync(new URL('../migrations/0011_capt_strategies.sql',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/tactics/index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');
const createDb=()=>({prepare(query){return {bind(){return this},async all(){return {results:[]}},async first(){return null},async run(){return {success:true}}}}});
test('tactics are mounted only after session authentication',()=>{
 const auth=source.indexOf('const user=await auth(req,db)');
 const mount=source.indexOf('return tacticsApi(req,db,user)');
 assert.ok(auth>=0&&mount>auth);
});
test('tactics migration stores shared strategies with layers',()=>{
 assert.match(sql,/CREATE TABLE IF NOT EXISTS capt_strategies/);
 assert.match(sql,/layers_json TEXT NOT NULL/);
 assert.match(sql,/created_by TEXT NOT NULL/);
});
test('tactics UI includes core screenshot-inspired tools',()=>{
 for(const tool of ['marker','arrow','line','circle','sector','text','select'])assert.ok(html.includes('data-tool="'+tool+'"'));
 for(const phase of ['preparation','attack','defense','rotation'])assert.ok(html.includes('data-phase="'+phase+'"'));
 assert.match(js,/\/api\/tactics/);
});
test('anonymous tactical API request is denied',async()=>{
 const response=await tacticsApi(new Request('https://grizzly-family.online/api/tactics'),createDb(),null);
 assert.equal(response.status,401);
});
test('member can view library but cannot create strategy',async()=>{
 const db=createDb(),member={role:'member',id:'user-1'};
 const list=await tacticsApi(new Request('https://grizzly-family.online/api/tactics'),db,member);
 assert.equal(list.status,200);
 const post=await tacticsApi(new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Test',location:'church',layers:[]})}),db,member);
 assert.equal(post.status,403);
});
test('invalid coordinates are rejected before D1 insert',async()=>{
 const user={role:'leader',id:'leader-1'};
 const payload={title:'Test',location:'church',layers:[{type:'marker',x:-2,y:0.2}]};
 const response=await tacticsApi(new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),createDb(),user);
 assert.equal(response.status,400);
});
