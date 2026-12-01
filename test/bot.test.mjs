import test from 'node:test';
import assert from 'node:assert/strict';
import {parseInput,nativeText} from '../lib/time.mjs';
import {inlineResults,handleUpdate} from '../lib/bot.mjs';
import handler from '../netlify/functions/telegram.mjs';
const now=new Date('2026-12-01T14:00:00Z');
const parse=text=>parseInput(text,{now});
test('India input becomes the correct absolute moment',()=>{
 assert.equal(parse('2027-07-01 6:30 PM IST').dates[0].toISOString(),'2027-07-01T13:00:00.000Z');
});
test('New York automatically switches between winter EST and summer EDT',()=>{
 assert.equal(parse('2026-12-01 18:30 ET').dates[0].toISOString(),'2026-12-01T23:30:00.000Z');
 assert.equal(parse('2027-07-01 18:30 ET').dates[0].toISOString(),'2027-07-01T22:30:00.000Z');
});
test('spring-forward gap is rejected',()=>{
 assert.throws(()=>parse('2027-03-14 02:30 ET'),/skipped/);
});
test('fall-back hour offers both occurrences',()=>{
 assert.deepEqual(parse('2027-11-07 01:30 ET').dates.map(d=>d.toISOString()),['2027-11-07T05:30:00.000Z','2027-11-07T06:30:00.000Z']);
 const results=inlineResults('2027-11-07 01:30 ET',{now});
 assert.equal(results.length,6);assert.match(results[0].title,/first/);assert.match(results[3].title,/second/);
});
test('tomorrow follows the input timezone rather than server UTC',()=>{
 const d=parseInput('tomorrow 06:30 IST',{now:new Date('2026-12-01T21:00:00Z')}).dates[0];
 assert.equal(d.toISOString(),'2026-12-03T01:00:00.000Z');
});
test('date-less input uses the caller-provided timezone',()=>{
 assert.equal(parseInput('18:30',{now,defaultZone:'Asia/Kolkata'}).dates[0].toISOString(),'2026-12-01T13:00:00.000Z');
});
test('UTC, Türkiye and arbitrary IANA zones are accepted',()=>{
 assert.equal(parse('2027-07-01 18:30 TRT').dates[0].toISOString(),'2027-07-01T15:30:00.000Z');
 assert.equal(parse('2027-07-01 18:30 UTC').dates[0].toISOString(),'2027-07-01T18:30:00.000Z');
 assert.equal(parse('2027-07-01 18:30 Europe/London').dates[0].toISOString(),'2027-07-01T17:30:00.000Z');
});
test('now uses the actual UTC instant',()=>{
 assert.equal(parse('now').dates[0].getTime(),now.getTime());
});
test('invalid dates, clock values, unknown zones and unsupported date range fail clearly',()=>{
 for(const text of ['2027-02-29 18:30 IST','25:00 IST','00:30 PM IST','18:80 IST','18:30 Mars/Space','18 IST','x'.repeat(201),'2031-01-01 18:30 UTC'])
  assert.throws(()=>parse(text),text);
});
test('native date entity has UTF-16 offsets and a short UTC fallback',()=>{
 const n=nativeText(now,'wDt','🕒 '),e=n.entities[0];
 assert.equal(e.type,'date_time');assert.equal(e.offset,3);assert.ok(e.length<=31);
 assert.equal(n.text.slice(e.offset,e.offset+e.length),'2026-12-01 14:00 UTC');
 assert.equal(e.unix_time,1796133600);assert.equal(e.date_time_format,'wDt');
});
test('inline mode returns native localized formats, not fixed timezone strings',()=>{
 const result=handleUpdate({update_id:1,inline_query:{id:'inline-1',query:'tomorrow 6:30 PM IST'}},{now});
 assert.equal(result.method,'answerInlineQuery');assert.equal(result.inline_query_id,'inline-1');assert.equal(result.cache_time,0);
 assert.deepEqual(result.results.map(r=>r.input_message_content.entities[0].date_time_format),['wDt','t','r']);
});
test('empty and invalid inline queries return actionable guidance',()=>{
 assert.match(inlineResults('',{now})[0].title,/Enter/);
 assert.match(inlineResults('broken',{now})[0].title,/Check/);
});
test('private /time response includes a native full timestamp and relative time',()=>{
 const reply=handleUpdate({message:{chat:{id:42,type:'private'},text:'/time 2027-07-01 18:30 IST'}},{now});
 assert.equal(reply.chat_id,42);assert.equal(reply.entities.length,2);
 for(const e of reply.entities)assert.match(reply.text.slice(e.offset,e.offset+e.length),/ UTC$/);
});
test('bot ignores unrelated group text and commands for another named bot',()=>{
 assert.equal(handleUpdate({message:{chat:{id:42,type:'group'},text:'hello'}}),null);
 assert.equal(handleUpdate({message:{chat:{id:42,type:'group'},text:'/time@OtherBot now'}},{username:'MyBot'}),null);
});
test('webhook fails closed without a matching secret',async()=>{
 const old=process.env.TELEGRAM_WEBHOOK_SECRET;
 try{
  delete process.env.TELEGRAM_WEBHOOK_SECRET;
  assert.equal((await handler(new Request('https://example.test',{method:'POST',body:'{}'}))).status,401);
  process.env.TELEGRAM_WEBHOOK_SECRET='test-secret';
  assert.equal((await handler(new Request('https://example.test',{method:'POST',body:'{}',headers:{'x-telegram-bot-api-secret-token':'wrong'}}))).status,401);
  assert.equal((await handler(new Request('https://example.test'))).status,405);
 }finally{if(old===undefined)delete process.env.TELEGRAM_WEBHOOK_SECRET;else process.env.TELEGRAM_WEBHOOK_SECRET=old;}
});
test('authenticated webhook emits a Telegram method without requiring the bot token',async()=>{
 const old=process.env.TELEGRAM_WEBHOOK_SECRET;process.env.TELEGRAM_WEBHOOK_SECRET='test-secret';
 try{
  const headers={'x-telegram-bot-api-secret-token':'test-secret'};
  const bad=await handler(new Request('https://example.test',{method:'POST',body:'bad',headers}));assert.equal(bad.status,400);
  const result=await handler(new Request('https://example.test',{method:'POST',headers,body:JSON.stringify({update_id:7,message:{chat:{id:42,type:'private'},text:'/now'}})}));
  assert.equal(result.status,200);const payload=await result.json();assert.equal(payload.method,'sendMessage');assert.equal(payload.entities[0].type,'date_time');
 }finally{if(old===undefined)delete process.env.TELEGRAM_WEBHOOK_SECRET;else process.env.TELEGRAM_WEBHOOK_SECRET=old;}
});
