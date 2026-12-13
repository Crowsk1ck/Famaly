/* GRIZZLY CAPT: bundled screenshot maps, no manual ImgBB URL required.
 * Maps are stored as /public/tactics/maps/{slug}.webp in the same deployment.
 * This module loads after tactics.js and preserves the existing strategy API.
 */
'use strict';
const CAPT_DEFAULT_MAPS=Object.freeze({
  vzh:'/tactics/maps/vzh.webp',
  church:'/tactics/maps/church.webp',
  rockford:'/tactics/maps/rockford.webp',
  factory:'/tactics/maps/factory.webp',
  mirror:'/tactics/maps/mirror.webp',
  paleto:'/tactics/maps/paleto.webp',
  windmills:'/tactics/maps/windmills.webp',
  sandy:'/tactics/maps/sandy.webp',
  muraveynik:'/tactics/maps/muraveynik.webp'
});
const CAPT_MAPS_BY_LOCATION=Object.freeze({
  vzh:'vzh',
  church:'church',
  rockford:'rockford',
  factory:'factory',
  mirror:'mirror',
  paleto:'paleto',
  windmills:'windmills',
  sandy:'sandy',
  muraveynik:'muraveynik'
});
const originalSetMap=setMap;
setMap=function(url){
  if(url)return originalSetMap(url);
  const location=$('#location').value;
  const path=CAPT_DEFAULT_MAPS[CAPT_MAPS_BY_LOCATION[location]];
  if(!path)return originalSetMap('');
  if(backgroundUrl){URL.revokeObjectURL(backgroundUrl);backgroundUrl=null}
  $('#background').setAttribute('href',path);
  $('#placeholder').setAttribute('display','none');
  message('Вбудована карта: '+$('#location').selectedOptions[0].textContent);
};
$('#location').addEventListener('change',()=>{
  // The selected location always opens its built-in map.
  // Optional external ImgBB maps can still be applied intentionally afterwards.
  $('#mapUrl').value='';
  setMap('');
});
$('#newStrategy').addEventListener('click',()=>setMap(''));
$('#background').addEventListener('error',()=>{
  $('#placeholder').setAttribute('display','inline');
  message('Файл карти не знайдено. Додайте /public/tactics/maps/ із ZIP у репозиторій.');
});
setMap('');
