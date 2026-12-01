import {getStore} from '@netlify/blobs';
// Site-wide store survives deploys; strong reads make a newly saved preference
// available immediately to inline queries in a different function invocation.
const store=()=>getStore({name:'telegram-user-timezones',consistency:'strong'});
export async function getZone(id){const record=await store().get(`users/${id}`,{type:'json'});return record?.timezone||null;}
export async function saveZone(id,timezone){await store().setJSON(`users/${id}`,{timezone,updatedAt:new Date().toISOString()});}
