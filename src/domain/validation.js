import { cleanRecord, ITEMS } from './payroll.js';
const MAX_BACKUP_BYTES=5000000;
const MAX_ENCRYPTED_BYTES=7000000;
const MAX_RECORDS=30000;
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const monthKey=k=>/^(?:19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(k);
function assertNoOverlap(records){
 const intervals=Object.values(records).filter(r=>r.type!=='night'&&Number.isInteger(r.start)).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start||a.end-b.end);
 let prev=null;
 for(const r of intervals){if(prev&&r.date===prev.date&&r.start<prev.end)throw Error('Пересечение смен: '+r.date+'. Исправьте резервную копию.');prev=r;}
}
function validate(raw){
 if(!isObject(raw)||![1,2].includes(raw.version)||!isObject(raw.records)||!isObject(raw.bonuses))throw Error('Неверный формат копии');
 const entries=Object.entries(raw.records);if(entries.length>MAX_RECORDS)throw Error('Слишком много записей');
 const records={},bonuses={};
 for(const [k,v] of entries){if(!isObject(v))throw Error('Некорректная запись');const r=cleanRecord(v);if(k!==r.date&&(raw.version!==2||!k.startsWith(r.date+'#')||!/^#(?:[2-9]|[1-9]\d{1,8})$/.test(k.slice(r.date.length))))throw Error('Неверный идентификатор смены');records[k]=r;}
 assertNoOverlap(records);
 for(const[k,v]of Object.entries(raw.bonuses)){if(!monthKey(k)||!Number.isInteger(v)||v<10||v>30)throw Error('Неверный процент');bonuses[k]=v;}
 const monthlyExtras={};if(raw.monthlyExtras!==undefined){if(!isObject(raw.monthlyExtras))throw Error('Неверные месячные премии');for(const[k,v]of Object.entries(raw.monthlyExtras)){if(!monthKey(k)||!isObject(v))throw Error('Неверные месячные премии');const clean={};for(const item of ITEMS){if(Object.prototype.hasOwnProperty.call(v,item.key)){const count=v[item.key];if(!Number.isInteger(count)||count<0||count>999999)throw Error('Неверное количество за месяц');clean[item.key]=count;}}if(Object.keys(clean).length)monthlyExtras[k]=clean;}}
 const sums={};for(const r of Object.values(records)){if(r.type==='night')continue;const k=r.date.slice(0,7);if(!sums[k])sums[k]={};for(const i of ITEMS)sums[k][i.key]=(sums[k][i.key]||0)+r[i.key];}
 const confirmations={};if(isObject(raw.confirmations)){for(const[k,v]of Object.entries(raw.confirmations)){if(!monthKey(k)||!isObject(v))continue;const c={};for(const item of ITEMS){const x=v[item.key];if(isObject(x)&&Number.isInteger(x.shift)&&Number.isInteger(x.count)&&x.count>=0&&x.count<x.shift&&monthlyExtras[k]?.[item.key]===x.count&&sums[k]?.[item.key]===x.shift)c[item.key]={shift:x.shift,count:x.count};}if(Object.keys(c).length)confirmations[k]=c;}}
 return {version:2,records,bonuses,monthlyExtras,confirmations,importCursor:Number.isSafeInteger(raw.importCursor)&&raw.importCursor>=0?raw.importCursor:0};
}
function parseBackup(text){if(typeof text!=='string'||text.length>MAX_BACKUP_BYTES||new TextEncoder().encode(text).length>MAX_BACKUP_BYTES)throw Error('Копия слишком большая (до 5 МБ)');return validate(JSON.parse(text));}
export {validate,assertNoOverlap,parseBackup,MAX_BACKUP_BYTES,MAX_ENCRYPTED_BYTES,MAX_RECORDS};
