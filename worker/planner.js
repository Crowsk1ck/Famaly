// Shared planner API. Only invoked after the main worker has authenticated a session.
const CATEGORIES=new Set(['event','capt','training','meeting','task','other']);
const STATUSES=new Set(['planned','active','done','cancelled']);
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const error=(status,message)=>json({error:message},status);
const iso=value=>typeof value==='string'&&/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(?::\\d{2})?Z$/.test(value)&&Number.isFinite(Date.parse(value))?value:null;
const clean=(v,n)=>String(v??'').trim().slice(0,n);
const manage=user=>user?.role==='leader'||user?.role==='deputy'||user?.role==='head';
export async function plannerApi(req,db,user){
 const path=new URL(req.url).pathname,method=req.method;
 if(!path.startsWith('/api/planner'))return null;
 if(!user)return error(401,'Увійдіть у систему');
 if(path==='/api/planner'&&method==='GET'){
  const rows=await db.prepare("SELECT * FROM planner_items ORDER BY starts_at ASC LIMIT 500").all();
  return json({items:rows.results||[],canManage:manage(user)});
 }
 if(!manage(user))return error(403,'Недостатньо прав для редагування планувальника');
 if(path==='/api/planner'&&method==='POST'){
  const b=await req.json().catch(()=>null);
  if(!b||typeof b!=='object')return error(400,'Некоректний JSON');
  const title=clean(b.title,120),description=clean(b.description,2000),starts=iso(b.starts_at),ends=b.ends_at?iso(b.ends_at):null;
  if(!title||!starts||(b.ends_at&&!ends)||(ends&&ends<=starts))return error(400,'Перевірте назву та дати');
  const category=CATEGORIES.has(b.category)?b.category:'event';
  const id=crypto.randomUUID(),now=new Date().toISOString();
  await db.prepare('INSERT INTO planner_items (id,title,description,category,starts_at,ends_at,status,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
   .bind(id,title,description,category,starts,ends,'planned',user.id,now,now).run();
  return json({id},201);
 }
 const match=path.match(/^\/api\/planner\/([a-f0-9-]{36})$/);
 if(!match)return error(404,'Невідомий маршрут планувальника');
 const row=await db.prepare('SELECT * FROM planner_items WHERE id=?').bind(match[1]).first();
 if(!row)return error(404,'Запис не знайдено');
 if(user.role==='head'&&row.created_by!==user.id)return error(403,'Керівник може змінювати лише власні записи');
 if(method==='DELETE'){
  await db.prepare('DELETE FROM planner_items WHERE id=?').bind(row.id).run();
  return json({ok:true});
 }
 if(method==='PATCH'){
  const b=await req.json().catch(()=>null);
  if(!b||typeof b!=='object')return error(400,'Некоректний JSON');
  const title=b.title===undefined?row.title:clean(b.title,120);
  const description=b.description===undefined?row.description:clean(b.description,2000);
  const category=b.category===undefined?row.category:b.category;
  const status=b.status===undefined?row.status:b.status;
  const starts=b.starts_at===undefined?row.starts_at:iso(b.starts_at);
  const ends=b.ends_at===undefined?row.ends_at:(b.ends_at?iso(b.ends_at):null);
  if(!title||!CATEGORIES.has(category)||!STATUSES.has(status)||!starts||(b.ends_at&&!ends)||(ends&&ends<=starts))return error(400,'Некоректні дані');
  await db.prepare('UPDATE planner_items SET title=?,description=?,category=?,status=?,starts_at=?,ends_at=?,updated_at=? WHERE id=?')
   .bind(title,description,category,status,starts,ends,new Date().toISOString(),row.id).run();
  return json({ok:true});
 }
 return error(405,'Метод не підтримується');
}
