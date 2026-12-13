// Shared CAPT tactics API. Access is gated by existing GRIZZLY web-session authorization.
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const err=(code,msg)=>json({error:msg},code);
const trim=(v,n)=>String(v??'').trim().slice(0,n);
const locations=new Set(['vzh','rockford','muraveynik','church','factory','farm','motel','mirror','paleto','pier','rebel','sandy','tatushka','windmills','yaki','other']);
const types=new Set(['marker','line','arrow','circle','sector','text','pen']);
const phases=new Set(['preparation','attack','defense','rotation']);
const mapUrlValid=v=>v===''||(/^https:\/\/i\.ibb\.co\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp)$/i.test(v)&&v.length<=500);
// Every signed-in GRIZZLY member can draw on shared plans; only the author or leadership can delete.
const canEdit=(u)=>Boolean(u?.id);
const canDelete=(u,r)=>u?.role==='leader'||u?.role==='deputy'||Boolean(u?.id&&r?.created_by===u.id);
export function validate(data){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Некоректний об’єкт стратегії');
 const title=trim(data.title,110),location=trim(data.location,40),description=trim(data.description,1500),phase=data.phase||'preparation',mapId=trim(data.map_id||'default',80),mapUrl=trim(data.map_url||'',500);
 if(!title||!locations.has(location)||!phases.has(phase)||!/^[a-z0-9_-]+$/i.test(mapId))throw Error('Некоректна назва, локація або етап');
 if(!mapUrlValid(mapUrl))throw Error('Карта повинна бути прямим HTTPS-зображенням ImgBB');
 if(!Array.isArray(data.layers)||data.layers.length>300)throw Error('Перевищено ліміт 300 позначок');
 const layers=data.layers.map((item,index)=>{
  if(!item||!types.has(item.type))throw Error('Невідомий тип об’єкта '+index);
  const x=Number(item.x),y=Number(item.y),x2=Number(item.x2??x),y2=Number(item.y2??y);
  if(![x,y,x2,y2].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error('Координати мають бути в межах карти');
  const radius=Number(item.radius??0.1),angle=Number(item.angle??0),spread=Number(item.spread??35);
  if(!Number.isFinite(radius)||radius<0||radius>1||!Number.isFinite(angle)||!Number.isFinite(spread)||spread<1||spread>180)throw Error('Некоректний сектор');
  const color=/^#[0-9a-f]{6}$/i.test(item.color)?item.color:'#60a5fa';
  const layerPhase=item.phase??'preparation';if(!phases.has(layerPhase))throw Error('Невідомий етап об’єкта '+index);
  const width=Number(item.width??3);if(!Number.isFinite(width)||width<1||width>10)throw Error('Некоректна товщина');
  let points;
  if(item.type==='pen'){
   if(!Array.isArray(item.points)||item.points.length<2||item.points.length>300)throw Error('Маркер має містити від 2 до 300 точок');
   points=item.points.map((p,j)=>{
    if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Некоректна точка маркера '+j);
    const px=Number(p.x),py=Number(p.y);
    if(![px,py].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw Error('Точка маркера за межами карти');
    return {x:Math.round(px*10000)/10000,y:Math.round(py*10000)/10000};
   });
  }
  return {id:trim(item.id||crypto.randomUUID(),60),type:item.type,x,y,x2,y2,radius,angle,spread,color,width,phase:layerPhase,label:trim(item.label,90),...(points?{points}:{})};
 });
 const payload=JSON.stringify(layers);
 if(payload.length>180000)throw Error('Завелика стратегія');
 return {title,location,description,phase,mapId,mapUrl,payload};
}
export async function tacticsApi(req,db,user){
 const path=new URL(req.url).pathname,method=req.method;
 if(!user)return err(401,'Увійдіть у кабінет GRIZZLY');
 if(path==='/api/tactics'&&method==='GET'){
  const r=await db.prepare('SELECT id,title,location,map_id,map_url,description,phase,created_by,created_at,updated_at FROM capt_strategies ORDER BY updated_at DESC LIMIT 100').all();
  return json({items:r.results||[],canCreate:true});
 }
 const id=path.match(/^\/api\/tactics\/([a-f0-9-]{36})$/)?.[1];
 if(id&&method==='GET'){
  const r=await db.prepare('SELECT * FROM capt_strategies WHERE id=?').bind(id).first();
  if(!r)return err(404,'Стратегію не знайдено');
  return json({item:{...r,layers:JSON.parse(r.layers_json)},canEdit:canEdit(user)});
 }
 if(path==='/api/tactics'&&method==='POST'){
  let data;try{data=validate(await req.json())}catch(e){return err(400,e.message)}
  const id=crypto.randomUUID(),now=new Date().toISOString();
  await db.prepare('INSERT INTO capt_strategies (id,title,location,map_id,map_url,description,phase,layers_json,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id,data.title,data.location,data.mapId,data.mapUrl,data.description,data.phase,data.payload,user.id,now,now).run();
  return json({id},201);
 }
 if(!id)return err(404,'Маршрут не знайдено');
 const row=await db.prepare('SELECT * FROM capt_strategies WHERE id=?').bind(id).first();
 if(!row)return err(404,'Стратегію не знайдено');
 if(!canEdit(user))return err(403,'Немає прав змінювати цю стратегію');
 if(method==='DELETE'){
  if(!canDelete(user,row))return err(403,'Видалення доступне лише автору або керівництву');
  await db.prepare('DELETE FROM capt_strategies WHERE id=?').bind(id).run();
  return json({ok:true});
 }
 if(method==='PUT'){
  let data;try{data=validate(await req.json())}catch(e){return err(400,e.message)}
  await db.prepare('UPDATE capt_strategies SET title=?,location=?,map_id=?,map_url=?,description=?,phase=?,layers_json=?,updated_at=? WHERE id=?')
    .bind(data.title,data.location,data.mapId,data.mapUrl,data.description,data.phase,data.payload,new Date().toISOString(),id).run();
  return json({ok:true});
 }
 return err(405,'Метод не підтримується');
}
