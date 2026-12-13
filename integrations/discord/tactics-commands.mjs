/**
 * Optional discord.js v14 command module for an existing GRIZZLY bot.
 * Requires: BOT_TACTICS_SECRET (same secret configured in Cloudflare Worker).
 * Import and register these commands in the existing bot; this module never starts a second client.
 */
import {createHmac} from 'node:crypto';

const BASE='https://grizzly-family.online';
export const tacticsCommands=[
 {name:'capt-plans',description:'Показати збережені CAPT стратегії'},
 {name:'capt-plan',description:'Відкрити CAPT стратегію за ID',options:[{type:3,name:'id',description:'UUID стратегії',required:true}]}
];
export async function fetchTactics(path,{base=BASE,secret=process.env.BOT_TACTICS_SECRET}={}){
 if(typeof secret!=='string'||secret.length<32)throw Error('Missing BOT_TACTICS_SECRET (min 32 chars)');
 if(!/^\/api\/bot\/tactics(?:\/[a-f0-9-]{36})?$/.test(path))throw Error('Unexpected bot tactics path');
 const time=String(Date.now());
 const sig=createHmac('sha256',secret).update(time+'\nGET\n'+path).digest('hex');
 const response=await fetch(new URL(path,base),{headers:{'x-grizzly-timestamp':time,'x-grizzly-signature':sig},signal:AbortSignal.timeout(10000)});
 const data=await response.json();
 if(!response.ok)throw Error('CAPT API: '+(data.error||response.status));
 return data;
}
/** Call from client.on('interactionCreate', interaction => handleTacticsCommand(interaction)) */
export async function handleTacticsCommand(interaction){
 if(!interaction.isChatInputCommand()||!['capt-plans','capt-plan'].includes(interaction.commandName))return false;
 // Fail closed until the intended guild and CAPT role IDs are configured.
 const guild=process.env.CAPT_DISCORD_GUILD_ID;
 const allowed=(process.env.CAPT_DISCORD_ROLE_IDS||'').split(',').map(s=>s.trim()).filter(Boolean);
 const roles=interaction.member?.roles;
 const memberRoles=Array.isArray(roles)?roles:(roles?.cache?Array.from(roles.cache.keys()):[]);
 if(!guild||!allowed.length||interaction.guildId!==guild||!memberRoles.some(role=>allowed.includes(role))){
  await interaction.reply({content:'Немає доступу до CAPT планувальника.',ephemeral:true});
  return true;
 }
 // Ephemeral by default. Keep strategy metadata out of public Discord channels.
 await interaction.deferReply({ephemeral:true});
 try{
  if(interaction.commandName==='capt-plans'){
   const data=await fetchTactics('/api/bot/tactics');
   const lines=(data.items||[]).slice(0,20).map(p=>'- **'+String(p.title).replace(/[\r\n*_`~>|@]/g,'').slice(0,90)+'** ('+p.location+') — '+BASE+'/tactics/?id='+encodeURIComponent(p.id));
   await interaction.editReply(lines.join('\n').slice(0,1900)||'Поки що немає CAPT стратегій.');
  }else{
   const id=interaction.options.getString('id',true);
   if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Некоректний ID стратегії');
   const data=await fetchTactics('/api/bot/tactics/'+id);
   await interaction.editReply('**'+data.item.title.replace(/[\r\n*_`~>|@]/g,'').slice(0,100)+'**\n'+data.url);
  }
 }catch(e){await interaction.editReply('Не вдалося отримати стратегії: '+e.message.slice(0,180))}
 return true;
}
