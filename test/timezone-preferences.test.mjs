import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {processUpdate} from '../lib/timezone-preferences.mjs';
const now=new Date('2026-12-01T14:00:00Z');
const message=(text,id=1,type='private')=>({update_id:1,message:{from:{id},chat:{id:100+id,type},text}});
const inline=(query,id=1)=>({update_id:1,inline_query:{id:'q',from:{id},query}});
function prefs(seed=[]){const map=new Map(seed);return {map,getZone:async id=>map.get(id)||null,saveZone:async(id,z)=>map.set(id,z)};}
const opts=store=>({now,...store});
test('unknown inline sender gets a device-setup button, not an India fallback',async()=>{
 const result=await processUpdate(inline('9 PM'),opts(prefs()));
 assert.deepEqual(result.results,[]);assert.equal(result.button.start_parameter,'timezone');assert.equal(result.is_personal,true);
});
test('unknown private sender gets a keyboard-launched device timezone page',async()=>{
 const result=await processUpdate(message('/time 9 PM'),opts(prefs()));
 assert.equal(result.reply_markup.keyboard[0][0].web_app.url,'https://what-time-bot.netlify.app/timezone.html');
 assert.match(result.text,/device timezone/);
});
test('each sender gets their own saved timezone for the same bare time',async()=>{
 const store=prefs([['1','Europe/London'],['2','America/New_York']]);
 const one=await processUpdate(inline('2027-07-01 06:30',1),opts(store));
 const two=await processUpdate(inline('2027-07-01 06:30',2),opts(store));
 assert.equal(one.results[0].input_message_content.entities[0].unix_time,Date.parse('2027-07-01T05:30:00Z')/1000);
 assert.equal(two.results[0].input_message_content.entities[0].unix_time,Date.parse('2027-07-01T10:30:00Z')/1000);
});
test('an explicitly supplied timezone overrides the saved device setting',async()=>{
 const result=await processUpdate(inline('2027-07-01 06:30 IST'),opts(prefs([['1','Europe/London']])));
 assert.equal(result.results[0].input_message_content.entities[0].unix_time,Date.parse('2027-07-01T01:00:00Z')/1000);
});
test('explicit zones and now work before device setup',async()=>{
 const store=prefs();
 assert.equal((await processUpdate(inline('2027-07-01 06:30 UTC'),opts(store))).results.length,3);
 assert.equal((await processUpdate(inline('now'),opts(store))).results[0].input_message_content.entities[0].unix_time,now.getTime()/1000);
});
test('validated Web App data is saved under the authenticated Telegram sender',async()=>{
 const store=prefs(),update=message('');delete update.message.text;
 update.message.web_app_data={data:JSON.stringify({action:'device_timezone',timezone:'Europe/Istanbul',user_id:999})};
 const result=await processUpdate(update,opts(store));
 assert.ok(store.map.get('1'));assert.equal(store.map.has('999'),false);assert.match(result.text,/Saved your device timezone/);
 const future=await processUpdate(inline('2027-07-01 06:30'),opts(store));
 assert.equal(future.results[0].input_message_content.entities[0].unix_time,Date.parse('2027-07-01T03:30:00Z')/1000);
});
test('invalid, oversized or group Web App data cannot change saved settings',async()=>{
 for(const raw of ['broken',JSON.stringify({action:'device_timezone',timezone:'Mars/Space'}),'x'.repeat(1025)]){
  const store=prefs(),u=message('');u.message.web_app_data={data:raw};
  const result=await processUpdate(u,opts(store));assert.match(result.text,/could not be verified/);assert.equal(store.map.size,0);
 }
 const store=prefs(),u=message('',1,'group');u.message.web_app_data={data:JSON.stringify({action:'device_timezone',timezone:'UTC'})};
 assert.equal(await processUpdate(u,opts(store)),null);assert.equal(store.map.size,0);
});
test('timezone command supports manual configuration and refresh after travel',async()=>{
 const store=prefs();let result=await processUpdate(message('/timezone America/New_York'),opts(store));
 assert.equal(store.map.get('1'),'America/New_York');assert.match(result.text,/Timezone saved/);
 result=await processUpdate(message('/timezone'),opts(store));assert.match(result.text,/America\/New_York/);assert.ok(result.reply_markup.keyboard);
 await processUpdate(message('/timezone Europe/London'),opts(store));assert.equal(store.map.get('1'),'Europe/London');
});
test('first start launches setup; a configured help message shows the actual saved setting',async()=>{
 const store=prefs();assert.ok((await processUpdate(message('/start'),opts(store))).reply_markup.keyboard);
 store.map.set('1','Europe/London');const result=await processUpdate(message('/help'),opts(store));
 assert.match(result.text,/Your saved timezone: Europe\/London/);assert.doesNotMatch(result.text,/defaults to India/);
});
test('storage failures never silently reinterpret a bare time',async()=>{
 const store={getZone:async()=>{throw new Error('offline')},saveZone:async()=>{throw new Error('offline')}};
 const missing=await processUpdate(inline('9 PM'),opts(store));assert.deepEqual(missing.results,[]);
 const explicit=await processUpdate(inline('9 PM UTC'),opts(store));assert.equal(explicit.results.length,3);
 const save=await processUpdate(message('/timezone UTC'),opts(store));assert.match(save.text,/could not save/);
});
test('settings in groups redirect to private setup without writing anything',async()=>{
 const store=prefs();const result=await processUpdate(message('/timezone UTC',1,'group'),opts(store));
 assert.match(result.text,/private chat/);assert.equal(store.map.size,0);
});
test('the actual Mini App client detects the device zone and sends only a preference',()=>{
 const html=fs.readFileSync(new URL('../public/timezone.html',import.meta.url),'utf8');
 const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
 const elements=new Map(),sent=[];const el=id=>{if(!elements.has(id))elements.set(id,{textContent:'',disabled:true,addEventListener(type,fn){this[type]=fn;}});return elements.get(id);};
 const context={document:{getElementById:el},window:{Telegram:{WebApp:{initData:'',platform:'android',ready(){},expand(){},sendData(value){sent.push(JSON.parse(value));}}},location:{hash:''}},Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:'Europe/Berlin'})})}};
 vm.runInNewContext(script,context);assert.equal(el('zone').textContent,'Europe/Berlin');assert.equal(el('save').disabled,false);
 el('save').click();assert.equal(sent[0].action,'device_timezone');assert.equal(sent[0].timezone,'Europe/Berlin');assert.equal('user_id' in sent[0],false);
});
