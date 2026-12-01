import {timingSafeEqual} from 'node:crypto';
import {processUpdate} from '../../lib/timezone-preferences.mjs';
import {getZone,saveZone} from '../../lib/preference-store.mjs';
function matches(a,b) {
  const x=Buffer.from(a||''),y=Buffer.from(b||'');
  return x.length===y.length&&timingSafeEqual(x,y);
}
export default async function handler(request) {
  if(request.method!=='POST')return new Response('Telegram webhook',{status:405,headers:{Allow:'POST'}});
  const secret=process.env.TELEGRAM_WEBHOOK_SECRET;
  if(!secret||!matches(request.headers.get('x-telegram-bot-api-secret-token'),secret))
    return new Response('Unauthorized',{status:401});
  let update;
  try {update=await request.json();}catch{return new Response('Invalid JSON',{status:400});}
  if(!update||typeof update!=='object'||!Number.isSafeInteger(update.update_id))
    return new Response('Invalid update',{status:400});
  try {
    const result=await processUpdate(update,{username:process.env.BOT_USERNAME||'WhatTimeChatBot',siteURL:process.env.URL||new URL(request.url).origin,getZone,saveZone});
    // Telegram supports a Bot API method in the webhook's JSON response.
    // The bot token is only needed locally during setup, never in this function.
    return Response.json(result||{ok:true},{headers:{'Cache-Control':'no-store'}});
  } catch {return new Response('Update processing failed',{status:500});}
}
