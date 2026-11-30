'use strict';
// GRIZZLY FAMILY: optional list preparation for GTA$ bonuses. No financial writes.
(() => {
 const STATIC_IDS=["535","959","1930","397","4496","116","309","958","3720","1779","522","127","2580","7917","7656","7534","3580","2426","9438","6562","9451","13546","13698","168","14033","11545","14638","10055","5370","5368","5998","11888","15640","5921","10309","8564","5379","7717","14346","14460","9701","4619","11531","2144","2045","1844","611","626","2906","16266","2215","8238","14453","14830","775","9197","6048","7012","15205"];
 const preset=()=>STATIC_IDS.map(id=>id+';0;').join('\n');
 function parse(text){
  const lines=String(text||'').split(/\r?\n/),seen=new Set(),rows=[],errors=[];
  lines.forEach((input,index)=>{
   const line=input.trim();if(!line)return;
   const parts=line.split(';'),id=(parts[0]||'').trim(),amountRaw=(parts[1]||'').trim();
   if(parts.length<2||!/^\d+$/.test(id)||!/^\d+$/.test(amountRaw)||
      !Number.isSafeInteger(Number(amountRaw))||Number(amountRaw)>1_000_000_000_000){
    errors.push('Рядок '+(index+1)+': неправильний Static ID або сума');return;
   }
   if(seen.has(id)){errors.push('Рядок '+(index+1)+': повтор ID '+id);return;}
   seen.add(id);
   rows.push({id,amount:Number(amountRaw),comment:parts.slice(2).join(';').trim()});
  });
  return {rows,errors,total:rows.reduce((sum,row)=>sum+row.amount,0),
   ready:rows.filter(row=>row.amount>0).length,skipped:rows.filter(row=>row.amount===0).length};
 }
 const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let overlay;
 function close(){overlay?.remove();overlay=null;}
 function preview(){
  if(!overlay)return;
  const results=overlay.querySelector('[data-bulk-results]'),p=parse(overlay.querySelector('textarea').value);
  results.innerHTML='<strong>Усього: '+p.rows.length+' · До виплати: '+p.ready+' · Пропущено (0$): '+p.skipped+
   ' · Сума: $'+p.total.toLocaleString('uk-UA')+'</strong>'+
   (p.errors.length?'<p style="color:#ff7788">'+p.errors.map(escapeHtml).join('; ')+'</p>':'')+
   '<p class="muted small">Це попередній розрахунок. Гроші не списуються, премії не нараховуються.</p>';
  overlay.querySelector('[data-bulk-copy]').disabled=!!p.errors.length||!p.rows.length;
 }
 function open(){
  close();
  overlay=document.createElement('div');
  overlay.className='modal-backdrop';
  overlay.style.cssText='position:fixed;inset:0;z-index:1500;background:#050506dd;display:grid;place-items:center;padding:16px';
  overlay.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="bulk-title" style="background:#12141a;color:#e8eaed;border:1px solid #333943;border-radius:14px;padding:24px;width:min(740px,100%);max-height:90vh;overflow:auto">'+
   '<header style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 id="bulk-title">Масові премії GTA$</h2><button type="button" class="btn secondary" data-bulk-close aria-label="Закрити">×</button></header>'+
   '<p class="muted small">Список: Static ID;сума;коментар. Для всіх 59 ID встановлено 0$, доки ви не введете суми. Жодних предметів або алкоголю.</p>'+
   '<div class="toolbar" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn secondary" data-bulk-preset type="button">Завантажити 59 ID</button>'+
   '<button class="btn secondary" data-bulk-clear type="button">Очистити</button></div>'+
   '<textarea aria-label="Список масових премій" spellcheck="false" style="display:block;width:100%;min-height:260px;resize:vertical;background:#0c0e12;color:#e8eaed;border:1px solid #343a44;border-radius:8px;padding:14px;font:14px/1.7 monospace" placeholder="535;0;"></textarea>'+
   '<div data-bulk-results class="notice" aria-live="polite" style="margin:12px 0"></div>'+
   '<div class="toolbar" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn secondary" type="button" data-bulk-preview>Перевірити список</button>'+
   '<button class="btn" type="button" data-bulk-copy disabled>Копіювати для видачі в грі</button></div>'+
   '<p class="muted small" style="margin-top:10px">Зараз інструмент готує та перевіряє список. Безпечне пакетне нарахування у фінансовий журнал потребує окремого серверного маршруту.</p></section>';
  document.body.append(overlay);
  overlay.querySelector('textarea').value=preset();
  overlay.querySelector('[data-bulk-preset]').addEventListener('click',()=>{overlay.querySelector('textarea').value=preset();preview();});
  overlay.querySelector('[data-bulk-clear]').addEventListener('click',()=>{overlay.querySelector('textarea').value='';preview();});
  overlay.querySelector('[data-bulk-preview]').addEventListener('click',preview);
  overlay.querySelector('textarea').addEventListener('input',preview);
  overlay.querySelector('[data-bulk-close]').addEventListener('click',close);
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  overlay.querySelector('[data-bulk-copy]').addEventListener('click',async()=>{
   const p=parse(overlay.querySelector('textarea').value);
   if(p.errors.length||!p.rows.length)return;
   try{await navigator.clipboard.writeText(p.rows.filter(x=>x.amount>0).map(x=>x.id+';'+x.amount+';'+x.comment).join('\n'));
    overlay.querySelector('[data-bulk-results]').insertAdjacentHTML('beforeend','<p>Список сум понад 0$ скопійовано.</p>');
   }catch{overlay.querySelector('[data-bulk-results]').insertAdjacentHTML('beforeend','<p>Не вдалося скопіювати. Виділіть текст вручну.</p>');}
  });
  preview();overlay.querySelector('textarea').focus();
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay){close();}});
 function install(){
  const button=document.querySelector('button[data-action="new-ledger"]');
  if(!button||button.parentElement.querySelector('[data-bulk-bonuses-open]'))return;
  const extra=document.createElement('button');
  extra.type='button';extra.className='btn secondary';extra.dataset.bulkBonusesOpen='1';extra.textContent='Масові премії';
  extra.addEventListener('click',open);button.insertAdjacentElement('afterend',extra);
 }
 const observer=new MutationObserver(install);
 observer.observe(document.getElementById('app')||document.body,{childList:true,subtree:true});
 install();
})();
