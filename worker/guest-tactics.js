import {validate} from './tactics.js';
// No account required. Guest strategies are distinct from private member strategies.
// A random 256-bit capability in the URL fragment authorizes edits; only its hash is stored.
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const error=(status,message)=>json({error:message},status);
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const hash=async text=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
const isGuest=row=>row?.created_by?.startsWith('guest:');
const hasToken=async(req,row)=>{
 const token=req.headers.get('x-capt-edit-token')||'';
 if(!isGuest(row)||!/^[a-f0-9]{64}$/.test(token))return false;
 return 'guest:'+await hash(token)===row.created_by;
};
async function quota(req,db,operation){
 const ip=req.headers.get('cf-connecting-ip')||'unknown',hour=Math.floor(Date.now()/3600000);
 const key=await hash(operation+':'+ip+':'+hour),limit=operation==='create'?12:240;
 const until=new Date((hour+2)*3600000).toISOString();
 const result=await db.prepare("INSERT INTO capt_guest_limits(quota_key,used,expires_at) VALUES (?,1,?) ON CONFLICT(quota_key) DO UPDATE SET used=used+1 WHERE used<?").bind(key,until,limit).run();
 return (result.meta?.changes??0)>0;
}
export async function guestTacticsApi(req,db){
 const pathname=new URL(req.url).pathname,method=req.method;
 if(pathname==='/api/tactics'&&method==='GET'){
  const r=await db.prepare("SELECT id,title,location,map_id,map_url,description,phase,created_at,updated_at FROM capt_strategies WHERE created_by LIKE 'guest:%' ORDER BY updated_at DESC LIMIT 100").all();
  return json({items:r.results||[],canCreate:true,guest:true});
 }
 const id=pathname.match(/^\/api\/tactics\/([a-f0-9-]{36})$/)?.[1];
 if(id&&method==='GET'){
  const row=await db.prepare('SELECT * FROM capt_strategies WHERE id=?').bind(id).first();
  if(!isGuest(row))return error(404,'Гостьову стратегію не знайдено');
  const {created_by,...publicFields}=row;
  return json({item:{...publicFields,layers:JSON.parse(row.layers_json)},canEdit:await hasToken(req,row),guest:true});
 }
 if(pathname==='/api/tactics'&&method==='POST'){
  let data;try{data=validate(await req.json())}catch(e){return error(400,e.message)}
  if(!await quota(req,db,'create'))return error(429,'Досягнуто ліміту гостьових стратегій. Спробуйте пізніше');
  const id=crypto.randomUUID(),token=hex(crypto.getRandomValues(new Uint8Array(32))),createdBy='guest:'+await hash(token),now=new Date().toISOString();
  await db.prepare('INSERT INTO capt_strategies (id,title,location,map_id,map_url,description,phase,layers_json,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,data.title,data.location,data.mapId,data.mapUrl,data.description,data.phase,data.payload,createdBy,now,now).run();
  return json({id,editToken:token},201);
 }
 if(id&&method==='PUT'){
  const row=await db.prepare('SELECT created_by FROM capt_strategies WHERE id=?').bind(id).first();
  if(!isGuest(row))return error(404,'Гостьову стратегію не знайдено');
  if(!await hasToken(req,row))return error(403,'Для редагування потрібне посилання з правами');
  let data;try{data=validate(await req.json())}catch(e){return error(400,e.message)}
  if(!await quota(req,db,'update'))return error(429,'Забагато змін. Спробуйте пізніше');
  await db.prepare('UPDATE capt_strategies SET title=?,location=?,map_id=?,map_url=?,description=?,phase=?,layers_json=?,updated_at=? WHERE id=?')
   .bind(data.title,data.location,data.mapId,data.mapUrl,data.description,data.phase,data.payload,new Date().toISOString(),id).run();
  return json({ok:true});
 }
 // Guest deletion is intentionally disabled to protect shared work.
 return error(405,'Дія недоступна в гостьовому режимі');
}
