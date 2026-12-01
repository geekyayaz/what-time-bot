import {parseInput,describe,nativeText} from './time.mjs';
export const HELP="What Time? 🕒\nOne moment. Everyone’s local time.\n\nShare a time in any chat:\n1. Type @WhatTimeChatBot followed by a time.\n2. Wait for the suggestions.\n3. Tap Date & time, Time only, or Countdown.\n\nTry:\n@WhatTimeChatBot tomorrow 6:30 PM IST\n@WhatTimeChatBot 9 PM ET\n@WhatTimeChatBot now\n\nNo need to add the bot to the chat.\n\nTimezone tips:\n• Include IST, ET, TRT, UTC, or a name like Europe/London.\n• No timezone? It uses your saved device timezone. Set it once with /timezone.\n• Changed your device timezone? Use /timezone to sync it again.\n• No date? It means today in your input timezone. Use tomorrow or YYYY-MM-DD for another day.\n• Eastern daylight saving is automatic.\n\nIn this private chat:\n/time tomorrow 6:30 PM IST\n/timezone — detect or change your timezone\n/now — share the current moment\n/help — show these instructions\n\nCreated by @geekyayaz";
const article=(id,title,description,content)=>({type:'article',id,title,description,input_message_content:content});
const nativeContent=(date,format)=>{const n=nativeText(date,format);return {message_text:n.text,entities:n.entities};};
export function inlineResults(query,options) {
  if(!query.trim()) return [article('help','Enter a time to share','Type: tomorrow 6:30 PM IST, then choose a result',{message_text:HELP})];
  let parsed;
  try {parsed=parseInput(query,options);} catch(error) {
    return [article('invalid','Check your time',error.message,{message_text:error.message+'\n\n'+HELP})];
  }
  return parsed.dates.flatMap((date,index)=>{
    const suffix=parsed.dates.length>1?` · ${index===0?'first':'second'} occurrence`:'';
    const description=describe(date,parsed.zone)+suffix;
    return [
      article(`full-${index}`,'Date & time · each reader’s timezone'+suffix,description,nativeContent(date,'wDt')),
      article(`time-${index}`,'Time only · each reader’s timezone'+suffix,description,nativeContent(date,'t')),
      article(`relative-${index}`,'Countdown / time ago'+suffix,description,nativeContent(date,'r'))
    ];
  });
}
function privateReply(parsed) {
  let text='';const entities=[];
  parsed.dates.forEach((date,index)=>{
    if(index) text+='\n\n';
    if(parsed.dates.length>1) text+=(index?'Second':'First')+' occurrence ('+describe(date,parsed.zone)+'):\n';
    const full=nativeText(date,'wDt','Your local time: ');
    entities.push(...full.entities.map(e=>({...e,offset:e.offset+text.length})));
    text+=full.text+'\n';
    const relative=nativeText(date,'r');
    entities.push(...relative.entities.map(e=>({...e,offset:e.offset+text.length})));
    text+=relative.text;
  });
  return {text,entities};
}
export function handleUpdate(update,{now=new Date(),defaultZone='UTC',username=''}={}) {
  const options={now,defaultZone};
  if(update.inline_query) return {method:'answerInlineQuery',inline_query_id:update.inline_query.id,
    cache_time:0,is_personal:true,results:inlineResults(String(update.inline_query.query||''),options)};
  const message=update.message;
  if(!message||message.from?.is_bot||typeof message.text!=='string')return null;
  const text=message.text.trim(),command=text.match(/^\/(\w+)(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/);
  // Group traffic is limited to explicit commands; plain text is parsed only in private chats.
  if(!command&&message.chat.type!=='private')return null;
  if(command?.[2]&&username&&command[2].toLowerCase()!==username.toLowerCase())return null;
  let content;
  if(command&&['start','help'].includes(command[1].toLowerCase()))content={text:HELP,reply_markup:{inline_keyboard:[[{text:'Try in a chat',switch_inline_query:'tomorrow 6:30 PM IST'}],[{text:'Created by @geekyayaz',url:'https://t.me/geekyayaz'}]]}};
  else if(command&&!['time','now'].includes(command[1].toLowerCase()))content={text:'Try /time tomorrow 6:30 PM IST, /now, or /help.'};
  else {
    const input=command?(command[1].toLowerCase()==='now'?'now':command[3]||''):text;
    try {content=privateReply(parseInput(input,options));}catch(error){content={text:error.message+'\nUse /help for examples.'};}
  }
  return {method:'sendMessage',chat_id:message.chat.id,...content,
    ...(message.message_thread_id?{message_thread_id:message.message_thread_id}:{})};
}
