'use strict';
const $=s=>document.querySelector(s),ns='http://www.w3.org/2000/svg';
const el=(tag,attrs={})=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
const api=async(path,options={})=>{const r=await fetch(path,{credentials:'same-origin',headers:{'x-grizzly-client':'1',...(options.body?{'content-type':'application/json'}:{})},...options});const d=await r.json();if(!r.ok)throw Error(d.error||'Помилка запиту');return d};
let strategyId=null,editAllowed=true,objects=[],selected=null,tool='select',color='#60a5fa',zoom=1,origin=null,ghost=null,backgroundUrl=null;
const view=$('#map'),layer=$('#objects'),draft=$('#draft');
const message=s=>$('#notice').textContent=s;
const phase=()=>$('#phase').value;
const coords=e=>{const rect=view.getBoundingClientRect();const p=view.createSVGPoint();p.x=e.clientX-rect.left;p.y=e.clientY-rect.top;const matrix=view.getScreenCTM();if(!matrix)return {x:.5,y:.5};const pt=view.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const loc=pt.matrixTransform(matrix.inverse());return {x:Math.min(1,Math.max(0,loc.x/1000)),y:Math.min(1,Math.max(0,loc.y/650))}};
const pct=(v,axis)=>v*(axis==='x'?1000:650);
const labelText=(s)=>String(s||'').slice(0,90);
function paintItem(o,into=layer){
 const x=pct(o.x,'x'),y=pct(o.y,'y'),x2=pct(o.x2??o.x,'x'),y2=pct(o.y2??o.y,'y');
 let g=el('g',{'data-id':o.id}),shape,stroke=o.color||'#60a5fa';
 if(o.type==='marker'){shape=el('circle',{cx:x,cy:y,r:12,fill:stroke,stroke:'#111827','stroke-width':3});g.append(shape);g.append(el('circle',{cx:x,cy:y,r:3,fill:'#fff'}))}
 if(o.type==='line'||o.type==='arrow'){shape=el('line',{x1:x,y1:y,x2,y2,stroke,'stroke-width':o.width||3,'stroke-linecap':'round'});if(o.type==='arrow')shape.setAttribute('marker-end','url(#arrowHead)');g.append(shape)}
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
function redraw(){layer.replaceChildren();for(const o of objects)paintItem(o);$('#count').textContent=objects.length+' об’єктів';}
function pick(id){selected=id;redraw()}
function clearDraft(){draft.replaceChildren();ghost=null}
function applyZoom(){view.setAttribute('viewBox','0 0 '+(1000/zoom)+' '+(650/zoom));$('#zoomLevel').textContent=Math.round(zoom*100)+'%'}
function setTool(t){tool=t;view.dataset.tool=t;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('selected',b.dataset.tool===t));message(t==='select'?'Натисніть позначку для вибору':t==='marker'||t==='text'?'Натисніть місце на карті':'Протягніть мишкою, щоб намалювати об’єкт');}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{color=b.dataset.color;document.querySelectorAll('[data-color]').forEach(x=>x.classList.toggle('current',x===b))});
for(const id of ['width','spread','radius'])$('#'+id).oninput=e=>$('#'+id+'Out').textContent=e.target.value+(id==='spread'?'°':'');
$('#deleteObject').onclick=()=>{if(!editAllowed)return message('Перегляд без прав редагування');if(selected){objects=objects.filter(o=>o.id!==selected);selected=null;redraw()}};
window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;if(e.key==='Delete'||e.key==='Backspace')$('#deleteObject').click();if(e.key==='Escape'){origin=null;clearDraft();pick(null)}});
const draftItem=(start,end)=>{
 const base={id:'preview',type:tool,x:start.x,y:start.y,x2:end.x,y2:end.y,color,label:'',width:+$('#width').value,spread:+$('#spread').value,radius:+$('#radius').value/1000,angle:Math.atan2((end.y-start.y)*650,(end.x-start.x)*1000)*180/Math.PI};
 draft.replaceChildren();paintItem(base,draft);
};
view.addEventListener('pointerdown',e=>{
 if(!editAllowed)return message('Для редагування потрібні права керівника');
 if(e.button!==0)return;
 const target=e.target.closest('[data-id]');
 if(tool==='select'){pick(target?.getAttribute('data-id')||null);return}
 const p=coords(e);
 if(tool==='marker'||tool==='text'){let label='';if(tool==='text'){label=prompt('Підпис на карті','Позиція')||'';if(!label)return}
 objects.push({id:crypto.randomUUID(),type:tool,x:p.x,y:p.y,x2:p.x,y2:p.y,color,label,width:+$('#width').value});redraw();return}
 origin=p;try{view.setPointerCapture(e.pointerId)}catch{}
});
view.addEventListener('pointermove',e=>{if(origin)draftItem(origin,coords(e))});
view.addEventListener('pointerup',e=>{
 if(!origin)return;
 const end=coords(e),start=origin;origin=null;clearDraft();
 const distance=Math.hypot((end.x-start.x)*1000,(end.y-start.y)*650);if(distance<5)return;
 objects.push({id:crypto.randomUUID(),type:tool,x:start.x,y:start.y,x2:end.x,y2:end.y,color,label:'',width:+$('#width').value,spread:+$('#spread').value,radius:+$('#radius').value/1000,angle:Math.atan2((end.y-start.y)*650,(end.x-start.x)*1000)*180/Math.PI});redraw()
});
view.addEventListener('pointercancel',()=>{origin=null;clearDraft()});
document.querySelectorAll('[data-phase]').forEach(b=>b.onclick=()=>{$('#phase').value=b.dataset.phase;syncPhase()});
function syncPhase(){document.querySelectorAll('[data-phase]').forEach(b=>b.classList.toggle('active',b.dataset.phase===phase()))}
$('#phase').onchange=syncPhase;
$('#zoomIn').onclick=()=>{zoom=Math.min(2.5,zoom+.25);applyZoom()};
$('#zoomOut').onclick=()=>{zoom=Math.max(1,zoom-.25);applyZoom()};
$('#mapUpload').onchange=e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>15*1024*1024)return message('Максимальний розмір файлу — 15 МБ');if(!['image/png','image/jpeg','image/webp'].includes(file.type))return message('Підтримуються PNG, JPG, WebP');if(backgroundUrl)URL.revokeObjectURL(backgroundUrl);backgroundUrl=URL.createObjectURL(file);$('#background').setAttribute('href',backgroundUrl);$('#placeholder').setAttribute('display','none');message('Карту завантажено локально; інші учасники її не побачать')};
function data(){return {title:$('#name').value.trim(),location:$('#location').value,description:$('#description').value,phase:phase(),map_id:'default',layers:objects}}
async function save(){if(!editAllowed)return message('Недостатньо прав');const d=data();if(!d.title)return message('Вкажіть назву');try{const r=await api(strategyId?'/api/tactics/'+strategyId:'/api/tactics',{method:strategyId?'PUT':'POST',body:JSON.stringify(d)});if(r.id)strategyId=r.id;$('#current').textContent=d.title;message('Стратегію збережено')}catch(e){message(e.message)}}
$('#saveStrategy').onclick=save;
function reset(){strategyId=null;objects=[];selected=null;editAllowed=true;$('#name').value='Нова CAPT стратегія';$('#description').value='';$('#location').value='church';$('#phase').value='preparation';$('#current').textContent='Нова стратегія';syncPhase();redraw();message('Створюється нова стратегія')}
$('#newStrategy').onclick=reset;
async function load(id){try{const d=await api('/api/tactics/'+id);const s=d.item;strategyId=id;editAllowed=d.canEdit;objects=s.layers||[];selected=null;$('#name').value=s.title;$('#location').value=s.location;$('#description').value=s.description;$('#phase').value=s.phase;$('#current').textContent=s.title;syncPhase();redraw();$('#library').close();message(editAllowed?'Стратегію завантажено':'Режим перегляду')}catch(e){message(e.message)}}
$('#openStrategy').onclick=async()=>{try{const d=await api('/api/tactics');const root=$('#libraryItems');root.replaceChildren();for(const item of d.items){const row=document.createElement('div');row.className='library-row';const info=document.createElement('div');const title=document.createElement('strong');title.textContent=item.title;const sub=document.createElement('p');sub.textContent=item.location+' · '+new Date(item.updated_at).toLocaleString('uk-UA');info.append(title,sub);const btn=document.createElement('button');btn.textContent='Відкрити';btn.onclick=()=>load(item.id);row.append(info,btn);root.append(row)}if(!d.items.length)root.textContent='Поки немає стратегій';$('#library').showModal()}catch(e){message(e.message)}};
$('#closeLibrary').onclick=()=>$('#library').close();
(async()=>{try{const d=await api('/api/tactics');editAllowed=d.canCreate;message(editAllowed?'Оберіть інструмент на панелі зліва':'Відкрийте бібліотеку для перегляду');if(!d.canCreate)$('#saveStrategy').disabled=true}catch(e){editAllowed=false;$('#saveStrategy').disabled=true;message(e.message+' — увійдіть у кабінет GRIZZLY')}})();
