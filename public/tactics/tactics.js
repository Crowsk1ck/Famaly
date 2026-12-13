'use strict';
const $=s=>document.querySelector(s),ns='http://www.w3.org/2000/svg';
const el=(tag,attrs={})=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
const tokenFor=id=>{
 if(!id)return '';
 const fromLink=new URLSearchParams(location.hash.slice(1)).get('edit')||'';
 if(new URLSearchParams(location.search).get('id')===id&&/^[a-f0-9]{64}$/.test(fromLink)){try{localStorage.setItem('capt-edit-'+id,fromLink)}catch{}return fromLink}
 try{return localStorage.getItem('capt-edit-'+id)||''}catch{return ''}
};
const api=async(path,options={})=>{
 const strategy=path.match(/^\/api\/tactics\/([a-f0-9-]{36})$/)?.[1];
 const token=strategy?tokenFor(strategy):'';
 const r=await fetch(path,{...options,credentials:'same-origin',headers:{'x-grizzly-client':'1',...(options.body?{'content-type':'application/json'}:{}),...(token?{'x-capt-edit-token':token}:{})}});
 const d=await r.json();if(!r.ok)throw Error(d.error||'Помилка запиту');return d;
};
let strategyId=null,editAllowed=true,objects=[],selected=null,tool='select',color='#60a5fa',zoom=1,origin=null,ghost=null,backgroundUrl=null,panOrigin=null,cameraX=0,cameraY=0,canCreate=false,drawingStroke=null;
const VZH_MODE=location.pathname.startsWith('/tactics/vzh/');
const PLANNER_PATH=VZH_MODE?'/tactics/vzh/':'/tactics/';
const view=$('#map'),layer=$('#objects'),draft=$('#draft');
const message=s=>$('#notice').textContent=s;
const phase=()=>$('#phase').value;
const coords=e=>{const rect=view.getBoundingClientRect();const p=view.createSVGPoint();p.x=e.clientX-rect.left;p.y=e.clientY-rect.top;const matrix=view.getScreenCTM();if(!matrix)return {x:.5,y:.5};const pt=view.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const loc=pt.matrixTransform(matrix.inverse());return {x:Math.min(1,Math.max(0,loc.x/1000)),y:Math.min(1,Math.max(0,loc.y/650))}};
const pct=(v,axis)=>v*(axis==='x'?1000:650);
const labelText=(s)=>String(s||'').slice(0,90);
function paintItem(o,into=layer){
 const x=pct(o.x,'x'),y=pct(o.y,'y'),x2=pct(o.x2??o.x,'x'),y2=pct(o.y2??o.y,'y');
 let g=el('g',{'data-id':o.id}),shape,stroke=o.color||'#60a5fa';
 if(o.type==='pen'){
  const points=Array.isArray(o.points)?o.points:[];
  if(points.length){const pathData=points.map((p,i)=>(i?'L':'M')+pct(p.x,'x')+' '+pct(p.y,'y')).join(' ');
   g.append(el('path',{d:pathData,fill:'none',stroke,'stroke-width':o.width||3,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'stroke'}));
   if(into===layer)g.append(el('path',{d:pathData,fill:'none',stroke:'transparent','stroke-width':Math.max(14,(o.width||3)*2),'stroke-linecap':'round','pointer-events':'stroke'}));
  }
 }
 if(o.type==='marker'){shape=el('circle',{cx:x,cy:y,r:12,fill:stroke,stroke:'#111827','stroke-width':3});g.append(shape);g.append(el('circle',{cx:x,cy:y,r:3,fill:'#fff'}))}
 if(o.type==='line'||o.type==='arrow'){shape=el('line',{x1:x,y1:y,x2,y2,stroke,'stroke-width':o.width||3,'stroke-linecap':'round'});if(o.type==='arrow')shape.setAttribute('marker-end','url(#arrowHead)');shape.setAttribute('pointer-events','stroke');g.append(shape);g.append(el('line',{x1:x,y1:y,x2,y2,stroke:'transparent','stroke-width':Math.max(14,(o.width||3)*2),'pointer-events':'stroke'}))}
 if(o.type==='circle'){const radius=Math.hypot(x2-x,y2-y);shape=el('circle',{cx:x,cy:y,r:Math.max(2,radius),stroke,'stroke-width':o.width||3,fill:stroke,'fill-opacity':'.10'});g.append(shape)}
 if(o.type==='sector'){const r=Math.max(15,Math.min(300,(o.radius||.15)*1000)),a=(o.angle||0)*Math.PI/180,half=(o.spread||35)*Math.PI/360;
 const ax=x+r*Math.cos(a-half),ay=y+r*Math.sin(a-half),bx=x+r*Math.cos(a+half),by=y+r*Math.sin(a+half);
 const d='M '+x+' '+y+' L '+ax+' '+ay+' A '+r+' '+r+' 0 '+((o.spread||35)>180?1:0)+' 1 '+bx+' '+by+' Z';
 shape=el('path',{d,stroke,'stroke-width':o.width||2,fill:stroke,'fill-opacity':'.22'});g.append(shape);g.append(el('circle',{cx:x,cy:y,r:6,fill:stroke}))}
 if(o.type==='text'){const t=el('text',{x,y,fill:stroke,'font-size':22,'font-weight':700,'paint-order':'stroke',stroke:'#0b1118','stroke-width':4});t.textContent=o.label||'Текст';g.append(t)}
 if(o.label&&o.type!=='text'){const t=el('text',{x:x+16,y:y-12,fill:'#fff','font-size':18,'font-weight':600,'paint-order':'stroke',stroke:'#101820','stroke-width':4});t.textContent=o.label;g.append(t)}
 if(o.id===selected){g.setAttribute('opacity','.9');g.append(el('circle',{cx:x,cy:y,r:18,stroke:'#fff','stroke-width':1,'stroke-dasharray':'4 4',fill:'none'}))}
 into.append(g);
}
function redraw(){layer.replaceChildren();for(const o of objects.filter(o=>(o.phase||'preparation')===phase()))paintItem(o);if(drawingStroke) {draft.replaceChildren();paintItem(drawingStroke,draft)}$('#count').textContent=objects.length+' об’єктів';}
function pick(id){selected=id;redraw()}
function removeObject(id){
 if(!editAllowed)return message('Немає прав змінювати цю стратегію');
 if(!id||!objects.some(o=>o.id===id))return message('Вибери мітку, лінію або сектор для видалення');
 objects=objects.filter(o=>o.id!==id);
 selected=null;
 redraw();
 message('Позначку видалено. Натисни «Зберегти», щоб зміни побачили інші.');
}
function clearDraft(){draft.replaceChildren();ghost=null}
const MIN_ZOOM=.1,MAX_ZOOM=2.5;
function applyZoom(){
 const w=1000/zoom,h=650/zoom;
 // Zooming below 100% must reveal the entire map centered rather than
 // clamping the viewBox to invalid negative bounds.
 cameraX=w>=1000?(1000-w)/2:Math.min(1000-w,Math.max(0,cameraX));
 cameraY=h>=650?(650-h)/2:Math.min(650-h,Math.max(0,cameraY));
 view.setAttribute('viewBox',cameraX+' '+cameraY+' '+w+' '+h);
 $('#zoomLevel').textContent=Math.round(zoom*100)+'%';
}
function setTool(t){tool=t;view.dataset.tool=t;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('selected',b.dataset.tool===t));message(t==='erase'?'Гумка: натисни на об’єкт, щоб видалити. Потім натисни «Зберегти».':t==='select'?'Натисни на об’єкт, потім «Видалити» або клавішу Delete.':t==='pen'?'Маркер: затисни ліву кнопку та малюй по карті. Після завершення натисни «Зберегти».':t==='marker'||t==='text'?'Натисніть місце на карті':'Протягніть мишкою, щоб намалювати об’єкт');}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{color=b.dataset.color;document.querySelectorAll('[data-color]').forEach(x=>x.classList.toggle('current',x===b))});
for(const id of ['width','spread','radius'])$('#'+id).oninput=e=>$('#'+id+'Out').textContent=e.target.value+(id==='spread'?'°':'');
$('#deleteObject').onclick=()=>{if(selected)return removeObject(selected);setTool('erase')};
window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;if(e.key==='Delete'||e.key==='Backspace')$('#deleteObject').click();if(e.key==='Escape'){origin=null;drawingStroke=null;clearDraft();pick(null)}});
const draftItem=(start,end)=>{
 const base={id:'preview',type:tool,x:start.x,y:start.y,x2:end.x,y2:end.y,color,label:'',phase:phase(),width:+$('#width').value,spread:+$('#spread').value,radius:+$('#radius').value/1000,angle:Math.atan2((end.y-start.y)*650,(end.x-start.x)*1000)*180/Math.PI};
 draft.replaceChildren();paintItem(base,draft);
};
view.addEventListener('pointerdown',e=>{
 if(!editAllowed)return message('Для редагування потрібні права керівника');
 if(e.button===1||e.shiftKey){e.preventDefault();panOrigin={x:e.clientX,y:e.clientY,oldX:cameraX,oldY:cameraY};try{view.setPointerCapture(e.pointerId)}catch{}return}
 if(e.button!==0)return;
 const target=e.target.closest('[data-id]');
 if(tool==='erase'){if(target?.getAttribute('data-id'))removeObject(target.getAttribute('data-id'));else message('Гумка: натисни прямо на мітку, стрілку чи сектор');return}
 if(tool==='select'){pick(target?.getAttribute('data-id')||null);return}
 const p=coords(e);
 if(tool==='pen'){
  if(objects.length>=300)return message('Досягнуто ліміту 300 позначок');
  drawingStroke={id:crypto.randomUUID(),type:'pen',x:p.x,y:p.y,x2:p.x,y2:p.y,phase:phase(),color,width:Number($('#width').value),label:'',points:[p]};
  selected=null;
  try{view.setPointerCapture(e.pointerId)}catch{}
  redraw();return;
 }
 if(tool==='marker'||tool==='text'){let label='';if(tool==='text'){label=prompt('Підпис на карті','Позиція')||'';if(!label)return}
 objects.push({id:crypto.randomUUID(),type:tool,x:p.x,y:p.y,x2:p.x,y2:p.y,color,label,phase:phase(),width:+$('#width').value});redraw();return}
 origin=p;try{view.setPointerCapture(e.pointerId)}catch{}
});
view.addEventListener('pointermove',e=>{
 if(panOrigin){const bounds=view.getBoundingClientRect();const scaleX=(1000/zoom)/(bounds.width||1),scaleY=(650/zoom)/(bounds.height||1);cameraX=panOrigin.oldX-(e.clientX-panOrigin.x)*scaleX;cameraY=panOrigin.oldY-(e.clientY-panOrigin.y)*scaleY;applyZoom();return}
 if(drawingStroke){
  const p=coords(e),points=drawingStroke.points,last=points[points.length-1];
  if(points.length<300&&Math.hypot((p.x-last.x)*1000,(p.y-last.y)*650)>=3){points.push(p);drawingStroke.x2=p.x;drawingStroke.y2=p.y;redraw()}
  return;
 }
 if(origin)draftItem(origin,coords(e))
});
view.addEventListener('pointerup',e=>{
 if(panOrigin){panOrigin=null;return}
 if(drawingStroke){
  const stroke=drawingStroke;drawingStroke=null;
  const end=coords(e),last=stroke.points[stroke.points.length-1];
  if(stroke.points.length<300&&Math.hypot((end.x-last.x)*1000,(end.y-last.y)*650)>=3)stroke.points.push(end);
  if(stroke.points.length===1){const p=stroke.points[0];stroke.points.push({x:Math.min(1,p.x+.002),y:p.y})}
  stroke.x2=stroke.points[stroke.points.length-1].x;stroke.y2=stroke.points[stroke.points.length-1].y;
  // Round coordinates to bound payload size and keep SVG accurate across screen sizes.
  stroke.points=stroke.points.map(p=>({x:Math.round(p.x*10000)/10000,y:Math.round(p.y*10000)/10000}));
  objects.push(stroke);clearDraft();redraw();message('Маркер намальовано. Натисни «Зберегти».');return;
 }
 if(!origin)return;
 const end=coords(e),start=origin;origin=null;clearDraft();
 const distance=Math.hypot((end.x-start.x)*1000,(end.y-start.y)*650);if(distance<5)return;
 objects.push({id:crypto.randomUUID(),type:tool,x:start.x,y:start.y,x2:end.x,y2:end.y,color,label:'',phase:phase(),width:+$('#width').value,spread:+$('#spread').value,radius:+$('#radius').value/1000,angle:Math.atan2((end.y-start.y)*650,(end.x-start.x)*1000)*180/Math.PI});redraw()
});
view.addEventListener('pointercancel',()=>{origin=null;panOrigin=null;drawingStroke=null;clearDraft()});
document.querySelectorAll('[data-phase]').forEach(b=>b.onclick=()=>{$('#phase').value=b.dataset.phase;syncPhase()});
function syncPhase(){selected=null;document.querySelectorAll('[data-phase]').forEach(b=>b.classList.toggle('active',b.dataset.phase===phase()));redraw()}
$('#phase').onchange=syncPhase;
function changeZoom(delta){
 const previous=zoom;
 zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,Math.round((zoom+delta)*100)/100));
 if(previous<=1&&zoom>1){cameraX=(1000-1000/zoom)/2;cameraY=(650-650/zoom)/2}
 applyZoom();
}
$('#zoomIn').onclick=()=>changeZoom(.1);
$('#zoomOut').onclick=()=>changeZoom(-.1);
$('#resetCamera').onclick=()=>{zoom=1;cameraX=0;cameraY=0;applyZoom()};
view.addEventListener('wheel',e=>{e.preventDefault();changeZoom(e.deltaY<0?.1:-.1)},{passive:false});
view.addEventListener('contextmenu',e=>e.preventDefault());
$('#mapUpload').onchange=e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>15*1024*1024)return message('Максимальний розмір файлу — 15 МБ');if(!['image/png','image/jpeg','image/webp'].includes(file.type))return message('Підтримуються PNG, JPG, WebP');if(backgroundUrl)URL.revokeObjectURL(backgroundUrl);backgroundUrl=URL.createObjectURL(file);$('#background').setAttribute('href',backgroundUrl);$('#placeholder').setAttribute('display','none');message('Карту завантажено локально; інші учасники її не побачать')};
function mapUrlValid(url){return !url||/^https:\/\/i\.ibb\.co\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp)$/i.test(url)}
function setMap(url){
 if(!mapUrlValid(url))return message('Використай пряме зображення ImgBB: https://i.ibb.co/.../map.png');
 if(backgroundUrl){URL.revokeObjectURL(backgroundUrl);backgroundUrl=null}
 $('#background').setAttribute('href',url||'');
 $('#placeholder').setAttribute('display',url?'none':'inline');
 message(url?'Спільну карту застосовано':'Увімкнено умовну схему');
}
$('#applyMap').onclick=()=>setMap($('#mapUrl').value.trim());
function data(){return {title:$('#name').value.trim(),location:$('#location').value,description:$('#description').value,phase:phase(),map_id:'default',map_url:$('#mapUrl').value.trim(),layers:objects}}
async function save(){if(!editAllowed)return message('Недостатньо прав');const d=data();if(!d.title)return message('Вкажіть назву');if(!mapUrlValid(d.map_url))return message('Неприпустиме посилання на карту');try{const r=await api(strategyId?'/api/tactics/'+strategyId:'/api/tactics',{method:strategyId?'PUT':'POST',body:JSON.stringify(d)});if(r.id)strategyId=r.id;
if(r.editToken){try{localStorage.setItem('capt-edit-'+strategyId,r.editToken)}catch{}}
history.replaceState(null,'',PLANNER_PATH+'?id='+encodeURIComponent(strategyId)+(r.editToken?'#edit='+r.editToken:(tokenFor(strategyId)?'#edit='+tokenFor(strategyId):'')));$('#current').textContent=d.title;message('Стратегію збережено')}catch(e){message(e.message)}}
$('#saveStrategy').onclick=save;
function reset(){strategyId=null;objects=[];selected=null;drawingStroke=null;clearDraft();editAllowed=canCreate;history.replaceState(null,'',PLANNER_PATH);$('#mapUrl').value='';setMap('');$('#name').value=VZH_MODE?'Нова стратегія ВЗХ':'Нова CAPT стратегія';$('#description').value='';$('#location').value=VZH_MODE?'vzh':'church';$('#phase').value='preparation';$('#current').textContent='Нова стратегія';$('#saveStrategy').disabled=!editAllowed;syncPhase();redraw();message('Створюється нова стратегія')}
$('#newStrategy').onclick=reset;
async function load(id){try{drawingStroke=null;clearDraft();const d=await api('/api/tactics/'+id);const s=d.item;if((s.location==='vzh')!==VZH_MODE){message('Цю стратегію потрібно відкрити у відповідному розділі CAPT або ВЗХ');return;}strategyId=id;const editToken=tokenFor(id);history.replaceState(null,'',PLANNER_PATH+'?id='+encodeURIComponent(id)+(editToken?'#edit='+editToken:''));editAllowed=d.canEdit;objects=s.layers||[];$('#mapUrl').value=s.map_url||'';setMap(s.map_url||'');selected=null;$('#name').value=s.title;$('#location').value=s.location;$('#description').value=s.description;$('#phase').value=s.phase;$('#current').textContent=s.title;syncPhase();redraw();$('#saveStrategy').disabled=!editAllowed;$('#library').close();message(editAllowed?'Стратегію завантажено':'Режим перегляду')}catch(e){message(e.message)}}
$('#openStrategy').onclick=async()=>{try{const d=await api('/api/tactics');const root=$('#libraryItems');root.replaceChildren();for(const item of d.items.filter(item=>VZH_MODE?item.location==='vzh':item.location!=='vzh')){const row=document.createElement('div');row.className='library-row';const info=document.createElement('div');const title=document.createElement('strong');title.textContent=item.title;const sub=document.createElement('p');sub.textContent=item.location+' · '+new Date(item.updated_at).toLocaleString('uk-UA');info.append(title,sub);const btn=document.createElement('button');btn.textContent='Відкрити';btn.onclick=()=>load(item.id);row.append(info,btn);root.append(row)}if(!d.items.length)root.textContent='Поки немає стратегій';$('#library').showModal()}catch(e){message(e.message)}};
$('#closeLibrary').onclick=()=>$('#library').close();
$('#copyLink').onclick=async()=>{if(!strategyId)return message('Спочатку збережіть стратегію');const editToken=tokenFor(strategyId);const link=location.origin+PLANNER_PATH+'?id='+encodeURIComponent(strategyId)+(editToken?'#edit='+editToken:'');try{await navigator.clipboard.writeText(link);message('Посилання на стратегію скопійовано')}catch{prompt('Скопіюйте посилання:',link)}};
(async()=>{try{const d=await api('/api/tactics');canCreate=d.canCreate;editAllowed=canCreate;const requested=new URLSearchParams(location.search).get('id');if(requested&&/^[a-f0-9-]{36}$/.test(requested))await load(requested);if(!requested)message(editAllowed?'Оберіть інструмент на панелі зліва':'Відкрийте бібліотеку для перегляду');$('#saveStrategy').disabled=!editAllowed}catch(e){editAllowed=false;$('#saveStrategy').disabled=true;message(e.message+' — оновіть сторінку або перевірте з’єднання')}})();
