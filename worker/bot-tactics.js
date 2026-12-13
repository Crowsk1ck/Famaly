// Read-only CAPT bot access: isolated from user cookies and web CRUD.
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const encode=new TextEncoder();
const equal=(a,b)=>{if(a.length!==b.length)return false;let mismatch=0;for(let i=0;i<a.length;i++)mismatch|=a[i]^b[i];return mismatch===0};
function parseHex(hex){if(!/^[a-f0-9]{64}$/i.test(hex||''))return null;return new Uint8Array(hex.match(/../g).map(s=>parseInt(s,16)))}
export async function botTacticsApi(req,env){
 const secret=env.BOT_TACTICS_SECRET;
 if(typeof secret!=='string'||secret.length<32)return json({error:'Bot API disabled'},503);
 if(req.method!=='GET')return json({error:'Read-only API'},405);
 const url=new URL(req.url);
 const time=req.headers.get('x-grizzly-timestamp'),signature=parseHex(req.headers.get('x-grizzly-signature'));
 if(!time||!/^[0-9]{10,13}$/.test(time)||!signature)return json({error:'Unauthorized'},401);
 const issued=Number(time);if(!Number.isSafeInteger(issued)||Math.abs(Date.now()-issued)>120000)return json({error:'Expired request'},401);
 const key=await crypto.subtle.importKey('raw',encode.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const expected=new Uint8Array(await crypto.subtle.sign('HMAC',key,encode.encode(time+'\nGET\n'+url.pathname)));
 if(!equal(signature,expected))return json({error:'Invalid signature'},401);
 const id=url.pathname.match(/^\/api\/bot\/tactics\/([a-f0-9-]{36})$/)?.[1];
 if(url.pathname==='/api/bot/tactics'){
  const r=await env.DB.prepare('SELECT id,title,location,phase,updated_at FROM capt_strategies ORDER BY updated_at DESC LIMIT 20').all();
  return json({items:r.results||[]});
 }
 if(id){
  const row=await env.DB.prepare('SELECT id,title,location,phase,description,updated_at FROM capt_strategies WHERE id=?').bind(id).first();
  return row?json({item:row,url:'https://grizzly-family.online/tactics/?id='+encodeURIComponent(id)}):json({error:'Not found'},404);
 }
 return json({error:'Not found'},404);
}
