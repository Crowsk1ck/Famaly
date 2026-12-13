import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tacticsApi} from '../worker/tactics.js';
import {botTacticsApi} from '../worker/bot-tactics.js';
import {createHmac} from 'node:crypto';

const source=readFileSync(new URL('../worker/index.js',import.meta.url),'utf8');
const sql=readFileSync(new URL('../migrations/0011_capt_strategies.sql',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/tactics/index.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');
const createDb=()=>({prepare(query){return {bind(){return this},async all(){return {results:[]}},async first(){return null},async run(){return {success:true}}}}});
test('tactics route uses authenticated API or isolated guest API after session lookup',()=>{
 const auth=source.indexOf('const user=await auth(req,db)');
 const mount=source.indexOf('return tacticsUser?tacticsApi(req,db,tacticsUser):guestTacticsApi(req,db)');
 assert.ok(mount>=0&&mount<auth,'Guest route should precede mandatory login');
 assert.match(source,/try\{tacticsUser=await auth\(req,db\);\}/);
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
test('signed-in member can view library and create strategy',async()=>{
 const db=createDb(),member={role:'member',id:'user-1'};
 const list=await tacticsApi(new Request('https://grizzly-family.online/api/tactics'),db,member);
 assert.equal(list.status,200);
 const post=await tacticsApi(new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Test',location:'church',layers:[]})}),db,member);
 assert.equal(post.status,201);
});
test('invalid coordinates are rejected before D1 insert',async()=>{
 const user={role:'leader',id:'leader-1'};
 const payload={title:'Test',location:'church',layers:[{type:'marker',x:-2,y:0.2}]};
 const response=await tacticsApi(new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),createDb(),user);
 assert.equal(response.status,400);
});

test('shared map migration adds map_url field',()=>{
 const migration=readFileSync(new URL('../migrations/0012_capt_shared_maps.sql',import.meta.url),'utf8');
 assert.match(migration,/ALTER TABLE capt_strategies ADD COLUMN map_url/);
});
test('tactical objects retain their separate phase and map link',async()=>{
 let insert,values;
 const db={prepare(sql){insert=sql;return {bind(...args){values=args;return this},async run(){return {success:true}}}}};
 const user={role:'leader',id:'leader-1'};
 const payload={title:'Захист',location:'church',map_url:'https://i.ibb.co/example/map.png',layers:[{type:'arrow',x:0.1,y:0.2,x2:0.3,y2:0.4,phase:'defense',width:5}]};
 const response=await tacticsApi(new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),db,user);
 assert.equal(response.status,201);
 assert.match(insert,/map_url/);
 assert.equal(values[4],payload.map_url);
 const layers=JSON.parse(values[7]);assert.equal(layers[0].phase,'defense');assert.equal(layers[0].width,5);
});
test('unapproved map hosts are not persisted',async()=>{
 const user={role:'leader',id:'leader-1'},db=createDb();
 const payload={title:'Test',location:'church',map_url:'https://example.com/image.png',layers:[]};
 const response=await tacticsApi(new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),db,user);
 assert.equal(response.status,400);
});
test('bot tactics endpoint refuses requests without signature',async()=>{
 const env={BOT_TACTICS_SECRET:'a'.repeat(48),DB:createDb()};
 const response=await botTacticsApi(new Request('https://grizzly-family.online/api/bot/tactics'),env);
 assert.equal(response.status,401);
});
test('bot tactics endpoint supports signed GET and rejects writes',async()=>{
 const secret='A'.repeat(48),path='/api/bot/tactics',time=String(Date.now()),signature=createHmac('sha256',secret).update(time+'\nGET\n'+path).digest('hex');
 const env={BOT_TACTICS_SECRET:secret,DB:createDb()};
 const headers={'x-grizzly-timestamp':time,'x-grizzly-signature':signature};
 const good=await botTacticsApi(new Request('https://grizzly-family.online'+path,{headers}),env);
 assert.equal(good.status,200);
 const bad=await botTacticsApi(new Request('https://grizzly-family.online'+path,{method:'POST',headers}),env);
 assert.equal(bad.status,405);
});
test('editor and Discord commands expose plan sharing and role restriction',()=>{
 const html=readFileSync(new URL('../public/tactics/index.html',import.meta.url),'utf8');
 const client=readFileSync(new URL('../public/tactics/tactics.js',import.meta.url),'utf8');
 const bot=readFileSync(new URL('../integrations/discord/tactics-commands.mjs',import.meta.url),'utf8');
 for(const id of ['copyLink','applyMap','mapUrl','resetCamera'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(client,/new URLSearchParams\(location.search\)/);
 assert.match(bot,/CAPT_DISCORD_ROLE_IDS/);
});

test('member can edit any shared CAPT strategy but cannot delete another author’s strategy',async()=>{
 const existing={id:'12345678-1234-1234-1234-123456789abc',title:'Тактика',location:'church',description:'',phase:'preparation',map_id:'default',map_url:'',layers_json:'[]',created_by:'other-member'};
 const calls=[];
 const db={prepare(sql){calls.push(sql);return {bind(){return this},async first(){return existing},async run(){return {success:true}}}}};
 const member={id:'member-22',role:'member'},url='https://grizzly-family.online/api/tactics/'+existing.id;
 const read=await tacticsApi(new Request(url),db,member);
 assert.equal(read.status,200);
 assert.equal((await read.json()).canEdit,true);
 const update=await tacticsApi(new Request(url,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Оновлена тактика',location:'church',layers:[{type:'marker',x:.4,y:.5}]})}),db,member);
 assert.equal(update.status,200);
 assert.ok(calls.some(sql=>sql.includes('UPDATE capt_strategies')));
 const remove=await tacticsApi(new Request(url,{method:'DELETE'}),db,member);
 assert.equal(remove.status,403);
 assert.ok(!calls.some(sql=>sql.includes('DELETE FROM capt_strategies')));
});
test('anonymous users still cannot draw or create strategies',async()=>{
 const db=createDb(),request=new Request('https://grizzly-family.online/api/tactics',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
 assert.equal((await tacticsApi(request,db,null)).status,401);
});
