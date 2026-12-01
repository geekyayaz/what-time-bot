const aliases = {
  IST:'Asia/Kolkata', INDIA:'Asia/Kolkata', ET:'America/New_York', EST:'America/New_York', EDT:'America/New_York',
  NY:'America/New_York', TRT:'Europe/Istanbul', TURKEY:'Europe/Istanbul', TURKIYE:'Europe/Istanbul', UTC:'UTC', GMT:'UTC'
};
const formatters = new Map();
export function timezone(value='UTC') {
  const zone=aliases[value.toUpperCase()]||value;
  try { return new Intl.DateTimeFormat('en',{timeZone:zone}).resolvedOptions().timeZone; }
  catch { throw new Error('Unknown timezone. Use IST, ET, TRT, UTC, or an IANA name such as Europe/London.'); }
}
function formatter(zone) {
  if (!formatters.has(zone)) formatters.set(zone,new Intl.DateTimeFormat('en-GB',{
    timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
  }));
  return formatters.get(zone);
}
export function parts(date,zone) {
  return Object.fromEntries(formatter(zone).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
}
const wallNumber=p=>Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second||0);
const offsetMs=(date,zone)=>wallNumber(parts(date,zone))-Math.floor(date.getTime()/1000)*1000;
export function candidates(dateString,hour,minute,zone) {
  const [year,month,day]=dateString.split('-').map(Number),wall=Date.UTC(year,month-1,day,hour,minute),check=new Date(wall);
  if (year<1970||year>2100||check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)
    throw new Error('Invalid calendar date. Use YYYY-MM-DD.');
  const offsets=new Set();
  for(let h=-48;h<=48;h+=6) offsets.add(offsetMs(new Date(wall+h*3600000),zone));
  return [...offsets].map(o=>new Date(wall-o)).filter(d=>{
    const p=parts(d,zone);return p.year===year&&p.month===month&&p.day===day&&p.hour===hour&&p.minute===minute;
  }).sort((a,b)=>a-b);
}
function dateInZone(now,zone,addDays=0) {
  const p=parts(now,zone),d=new Date(Date.UTC(p.year,p.month-1,p.day+addDays));
  return d.toISOString().slice(0,10);
}
export function describe(date,zone) {
  return new Intl.DateTimeFormat('en-US',{
    timeZone:zone,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'
  }).format(date);
}
export function needsDefaultZone(input) {
  const text=String(input||'').trim();
  if(/^now$/i.test(text))return false;
  const m=text.match(/^(?:(today|tomorrow|\d{4}-\d{2}-\d{2})\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s+([A-Za-z][A-Za-z_+\-/0-9]*))?$/i);
  return Boolean(m&&(m[3]||m[4])&&!m[5]);
}
export function parseInput(input,{now=new Date(),defaultZone='UTC'}={}) {
  const text=input.trim();
  if(text.length>200) throw new Error('Keep the query under 200 characters.');
  if(/^now$/i.test(text)) return {dates:[new Date(Math.floor(now.getTime()/1000)*1000)],zone:timezone(defaultZone),source:'now'};
  const m=text.match(/^(?:(today|tomorrow|\d{4}-\d{2}-\d{2})\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s+([A-Za-z][A-Za-z_+\-/0-9]*))?$/i);
  if(!m||(!m[3]&&!m[4])) throw new Error('Try: tomorrow 6:30 PM IST, 2027-07-01 18:30 ET, or now.');
  let hour=Number(m[2]);const minute=Number(m[3]||0);
  if(minute>59||(m[4]?(hour<1||hour>12):hour>23)) throw new Error('Use a valid time: 6:30 PM or 18:30.');
  if(m[4]) hour=hour%12+(m[4].toLowerCase()==='pm'?12:0);
  const zone=timezone(m[5]||defaultZone);
  const dateString=m[1]&&/^\d/.test(m[1])?m[1]:dateInZone(now,zone,m[1]?.toLowerCase()==='tomorrow'?1:0);
  const dates=candidates(dateString,hour,minute,zone);
  if(!dates.length) throw new Error('That local time is skipped when daylight saving starts. Choose another time.');
  const max=Math.floor(now.getTime()/1000)+1098*86400;
  if(dates.some(d=>d.getTime()/1000<0||d.getTime()/1000>max))
    throw new Error('Telegram timestamps support dates from 1970 up to roughly three years ahead.');
  return {dates,zone,source:text};
}
// Telegram renders the covered text in each reader's timezone. JS string lengths
// count UTF-16 code units, as Telegram entity offsets require.
export function nativeText(date,format='wDt',prefix='') {
  const fallback=date.toISOString().slice(0,16).replace('T',' ')+' UTC';
  return {text:prefix+fallback,entities:[{
    type:'date_time',offset:prefix.length,length:fallback.length,
    unix_time:Math.floor(date.getTime()/1000),date_time_format:format
  }]};
}
