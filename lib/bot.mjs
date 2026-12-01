import {parseInput,describe,nativeText} from './time.mjs';
export const HELP=`Time for Bozos — timestamps in everyone's own timezone.

In any chat, type your bot's @username followed by:
  tomorrow 6:30 PM IST
  2027-07-01 18:30 ET
  14:00 Europe/London
  now

Tap a result to send it. Each reader sees the same moment in their local timezone.
Choose a full date/time, time only, or relative countdown.

Timezone defaults to India (IST). With no date, today means today in the input timezone.
ET, EST and EDT all use New York's automatic daylight-saving rules.
When the clock goes back, choose the first or second occurrence.

You can also send /time tomorrow 6:30 PM IST directly to this bot.
Enable inline mode through @BotFather using /setinline first.`;
const article=(id,title,description,content)=>({type:'article',id,title,description,input_message_content:content});
const nativeContent=(date,format)=>{const n=nativeText(date,format);return {message_text:n.text,entities:n.entities};};
export function inlineResults(query,options) {
  if(!query.trim()) return [article('help','Enter a time to share','Example: tomorrow 6:30 PM IST',{message_text:HELP})];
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
export function handleUpdate(update,{now=new Date(),defaultZone='Asia/Kolkata',username=''}={}) {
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
  if(command&&['start','help'].includes(command[1].toLowerCase()))content={text:HELP};
  else if(command&&!['time','now'].includes(command[1].toLowerCase()))content={text:'Use /time tomorrow 6:30 PM IST or /help.'};
  else {
    const input=command?(command[1].toLowerCase()==='now'?'now':command[3]||''):text;
    try {content=privateReply(parseInput(input,options));}catch(error){content={text:error.message+'\nUse /help for examples.'};}
  }
  return {method:'sendMessage',chat_id:message.chat.id,...content,
    ...(message.message_thread_id?{message_thread_id:message.message_thread_id}:{})};
}
