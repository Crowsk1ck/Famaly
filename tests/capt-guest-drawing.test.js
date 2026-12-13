import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {guestTacticsApi} from '../worker/guest-tactics.js';
import worker from '../worker/index.js';

const endpoint='https://grizzly-family.online/api/tactics';
const identifier='11111111-2222-4333-8444-555555555555';
const row=(created_by='guest:abc')=>({id:identifier,created_by,title:'Guest',location:'church',map_id:'default',map_url:'',description:'',phase:'preparation',layers_json:'[]',created_at:'2026-12-13T00:00:00Z',updated_at:'2026-12-13T00:00:00Z'});
function dbFactory(options={}){
 let created=null,quota=0,updates=0;
 const db={prepare(sql){
  return {
   bind(...params){this.args=params;return this},
   async first(){return options.row??created},
   async all(){return {results:[]}},
   async run(){
    if(sql.startsWith('INSERT INTO capt_guest_limits')){quota++;return {meta:{changes:options.blockQuota?0:1}}}
    if(sql.startsWith('INSERT INTO capt_strategies'))created=row(this.args[8]);
    if(sql.startsWith('UPDATE capt_strategies'))updates++;
    return {meta:{changes:1}};
   }
  };
 }};
 return {db,getCreated:()=>created,getQuota:()=>quota,getUpdates:()=>updates};
}
const post=payload=>new Request(endpoint,{method:'POST',headers:{'x-grizzly-client':'1','content-type':'application/json'},body:JSON.stringify(payload)});
test('anonymous guest can list plans and start drawing without an account',async()=>{
 const r=await guestTacticsApi(new Request(endpoint),dbFactory().db);
 assert.equal(r.status,200);assert.equal((await r.json()).canCreate,true);
});
test('guest creation issues unguessable edit capability without revealing token hash',async()=>{
 const ctx=dbFactory(),payload={title:'Гостьова тактика',location:'church',layers:[{type:'marker',x:.4,y:.3}]};
 const response=await guestTacticsApi(post(payload),ctx.db);
 assert.equal(response.status,201);
 const data=await response.json();
 assert.match(data.editToken,/^[a-f0-9]{64}$/);
 assert.match(ctx.getCreated().created_by,/^guest:[a-f0-9]{64}$/);
 assert.ok(!ctx.getCreated().created_by.includes(data.editToken));
 assert.equal(ctx.getQuota(),1);
});
test('guest cannot view or overwrite existing private family strategies',async()=>{
 const ctx=dbFactory({row:row('user-123')});
 assert.equal((await guestTacticsApi(new Request(endpoint+'/'+identifier),ctx.db)).status,404);
 const response=await guestTacticsApi(new Request(endpoint+'/'+identifier,{method:'PUT',body:JSON.stringify({title:'Hack',location:'church',layers:[]})}),ctx.db);
 assert.equal(response.status,404);
 assert.equal(ctx.getUpdates(),0);
});
test('anonymous guest cannot edit other guest plans without their capability',async()=>{
 const ctx=dbFactory({row:row('guest:'+'b'.repeat(64))});
 const response=await guestTacticsApi(new Request(endpoint+'/'+identifier,{method:'PUT',body:JSON.stringify({title:'Test',location:'church',layers:[]})}),ctx.db);
 assert.equal(response.status,403);
 assert.equal(ctx.getUpdates(),0);
});
test('guest plan is editable only with valid capability',async()=>{
 const token='a'.repeat(64);
 const {createHash}=await import('node:crypto');
 const createdBy='guest:'+createHash('sha256').update(token).digest('hex');
 const ctx=dbFactory({row:row(createdBy)});
 const url=endpoint+'/'+identifier,headers={'x-capt-edit-token':token};
 const read=await guestTacticsApi(new Request(url,{headers}),ctx.db);
 assert.equal(read.status,200);assert.equal((await read.json()).canEdit,true);
 const update=await guestTacticsApi(new Request(url,{method:'PUT',headers,body:JSON.stringify({title:'Updated',location:'church',layers:[]})}),ctx.db);
 assert.equal(update.status,200);assert.equal(ctx.getUpdates(),1);
 assert.equal((await guestTacticsApi(new Request(url,{method:'DELETE',headers}),ctx.db)).status,405);
});
test('guest writes are rejected once hourly quota is exhausted',async()=>{
 const ctx=dbFactory({blockQuota:true});
 const response=await guestTacticsApi(post({title:'Guest',location:'church',layers:[]}),ctx.db);
 assert.equal(response.status,429);assert.equal(ctx.getCreated(),null);
});
test('guest access retains server-side same-origin guard and private API isolation',()=>{
 const index=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8');
 assert.match(index,/tacticsUser\?tacticsApi\(req,db,tacticsUser\):guestTacticsApi\(req,db\)/);
 assert.ok(index.indexOf('writeSafety(req);')<index.indexOf('guestTacticsApi(req,db)'));
 const client=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');
 assert.match(client,/editToken/);assert.match(client,/x-capt-edit-token/);
});

test('real Worker routes no-cookie CAPT requests to guest API rather than 401',async()=>{
 const env={DB:{prepare(sql){return {bind(){return this},async all(){return {results:[]}},async first(){return null}}}}};
 const response=await worker.fetch(new Request(endpoint),env,{});
 assert.equal(response.status,200);
 const data=await response.json();assert.equal(data.guest,true);assert.equal(data.canCreate,true);
});
test('real Worker preserves login requirement for unrelated private routes',async()=>{
 const env={DB:{prepare(sql){return {bind(){return this},async all(){return {results:[]}},async first(){return null}}}}};
 const response=await worker.fetch(new Request('https://grizzly-family.online/api/planner'),env,{});
 assert.equal(response.status,401);
});
test('expired CAPT session falls back to guest access instead of locking drawing',async()=>{
 const env={DB:{prepare(sql){return {bind(){return this},async all(){return {results:[]}},async first(){return null}}}}};
 const response=await worker.fetch(new Request(endpoint,{headers:{cookie:'grizzly_session='+('a'.repeat(64))}}),env,{});
 assert.equal(response.status,200);
 assert.equal((await response.json()).guest,true);
});
