import {handleUpdate,HELP} from './bot.mjs';
import {timezone,needsDefaultZone} from './time.mjs';

const queryOf=message=>{
 const m=String(message?.text||'').trim().match(/^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/);
 if(m)return m[1].toLowerCase()==='time'?(m[2]||''):m[1].toLowerCase()==='now'?'now':'';
 return String(message?.text||'').trim();
};
const commandOf=message=>String(message?.text||'').trim().match(/^\/(\w+)(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/);
const safeId=id=>Number.isSafeInteger(id)&&id>0?String(id):null;
function setupReply(message,zone,siteURL,reason=''){
 const text=(reason?reason+'\n\n':'')+(zone?`Your saved timezone: ${zone}.\n\n`:'')+
  'Tap “Use my device timezone” below. The small page detects your device timezone; tap Save to use it for times without a timezone.\n\nYou can also set it with /timezone Europe/London. If you travel or change your device timezone, sync it here again.';
 return {method:'sendMessage',chat_id:message.chat.id,text,reply_markup:{keyboard:[[{text:'Use my device timezone',web_app:{url:new URL('/timezone.html',siteURL).href}}]],resize_keyboard:true,one_time_keyboard:true}};
}
function tryButtons(username){return {inline_keyboard:[[{text:'Try in a chat',switch_inline_query:'tomorrow 9 PM'}],[{text:'Timezone settings',url:`https://t.me/${username||'WhatTimeChatBot'}?start=timezone`}]]};}
export async function processUpdate(update,{now=new Date(),username='WhatTimeChatBot',siteURL='https://what-time-bot.netlify.app',getZone=async()=>null,saveZone=async()=>{throw new Error('Storage unavailable');}}={}){
 const message=update.message,inline=update.inline_query;
 if(message?.from?.is_bot)return null;
 const command=commandOf(message);
 if(command?.[2]&&username&&command[2].toLowerCase()!==username.toLowerCase())return null;
 if(message&&!command&&!message.web_app_data&&message.chat?.type!=='private')return null;
 const id=safeId(inline?.from?.id??message?.from?.id);
 const privateChat=message?.chat?.type==='private';
 // Web App data is user-controlled: only accept a validated timezone, and bind
 // the record to Telegram's authenticated message.from.id, never a browser ID.
 if(message?.web_app_data){
  if(!privateChat||!id)return null;
  let zone;
  try{
   const raw=message.web_app_data.data;
   if(typeof raw!=='string'||raw.length>1024)throw new Error();
   const data=JSON.parse(raw);
   if(data.action!=='device_timezone'||typeof data.timezone!=='string'||data.timezone.length>100)throw new Error();
   zone=timezone(data.timezone);
  }catch{return {method:'sendMessage',chat_id:message.chat.id,text:'That timezone could not be verified. Use /timezone and try again.'};}
  try{await saveZone(id,zone);}catch{return {method:'sendMessage',chat_id:message.chat.id,text:'I could not save your timezone right now. Please try /timezone again shortly.'};}
  return {method:'sendMessage',chat_id:message.chat.id,text:`Saved your device timezone: ${zone}.\n\nNow “9 PM” means 9 PM in ${zone}. You can still include a different timezone explicitly. Use /timezone again after a device timezone change.`,reply_markup:tryButtons(username)};
 }
 let zone=null,storageError=false;
 if(id){try{const stored=await getZone(id);if(stored)zone=timezone(stored);}catch{storageError=true;}}
 if(command?.[1].toLowerCase()==='timezone'){
  if(!privateChat)return {method:'sendMessage',chat_id:message.chat.id,text:`Set your timezone in a private chat: https://t.me/${username}?start=timezone`};
  const value=command[3]?.trim();
  if(value){
   let next;
   try{next=timezone(value);}catch(error){return {method:'sendMessage',chat_id:message.chat.id,text:error.message+'\nTry /timezone Europe/London.'};}
   if(!id)return {method:'sendMessage',chat_id:message.chat.id,text:'Please set your timezone in a private chat with the bot.'};
   try{await saveZone(id,next);}catch{return {method:'sendMessage',chat_id:message.chat.id,text:'I could not save your timezone right now. Please try again shortly.'};}
   return {method:'sendMessage',chat_id:message.chat.id,text:`Timezone saved: ${next}. Times without a timezone now use this setting.`,reply_markup:tryButtons(username)};
  }
  return setupReply(message,zone,siteURL);
 }
 if(privateChat&&command?.[1].toLowerCase()==='start'&&(command[3]?.trim()==='timezone'||!zone))
  return setupReply(message,zone,siteURL,'Welcome to What Time? Set your device timezone once to get started.');
 const input=inline?String(inline.query||''):queryOf(message);
 if(needsDefaultZone(input)&&!zone){
  const reason=storageError?'Your saved timezone is temporarily unavailable. Please try again, or include a timezone such as ET or UTC.':'Set your device timezone once before sending a time without a timezone. You can also include one explicitly, such as 9 PM ET.';
  if(inline)return {method:'answerInlineQuery',inline_query_id:inline.id,results:[],cache_time:0,is_personal:true,button:{text:storageError?'Check timezone settings':'Use my device timezone',start_parameter:'timezone'}};
  if(privateChat)return setupReply(message,null,siteURL,reason);
  return {method:'sendMessage',chat_id:message.chat.id,text:reason+`\nhttps://t.me/${username}?start=timezone`};
 }
 const result=handleUpdate(update,{now,username,defaultZone:zone||'UTC'});
 if(result&&inline&&!zone)result.button={text:'Use my device timezone',start_parameter:'timezone'};
 if(result&&privateChat&&command&&['start','help'].includes(command[1].toLowerCase())){
  result.text=HELP+`\n\nYour saved timezone: ${zone||'not set — use /timezone'}`;
  result.reply_markup={inline_keyboard:[[{text:'Try in a chat',switch_inline_query:'tomorrow 9 PM'}],[{text:'Use my device timezone',url:`https://t.me/${username}?start=timezone`}],[{text:'Created by @geekyayaz',url:'https://t.me/geekyayaz'}]]};
 }
 return result;
}
