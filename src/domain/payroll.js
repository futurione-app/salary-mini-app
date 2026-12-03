import { parts, validDate, pad, num } from '../shared/format.js';
const ITEMS=[{key:'reviews',label:'Отзывы',rate:100},{key:'shoppers',label:'Шоперы',rate:18},{key:'tea',label:'Продажи чайных',rate:99},{key:'mochi',label:'Моти',rate:27},{key:'foreigners',label:'Иностранцы',rate:65}];
const TYPES=['auto','weekday','weekend','holiday','holidayWeekday','holidayWeekend','night'];
const NIGHT_PAY=250000; // kopecks per shift
function dayInfo(key,type='auto'){
 if(type==='night')return {category:'night',rate:0,premiumRate:0,label:'Ночная смена'};
 const[y,m,d]=parts(key);const weekday=new Date(y,m-1,d).getDay();const weekend=weekday===0||weekday===6;
 const holiday=(m===1&&d<=8)||(m===2&&d===23)||(m===3&&d===8)||(m===5&&(d===1||d===9))||(m===6&&d===12)||(m===11&&d===4);
 const t=type==='auto'?(holiday?'holiday':weekend?'weekend':'weekday'):type;
 if(t.startsWith('holiday')){const base=t==='holidayWeekday'?290:t==='holidayWeekend'?310:weekend?310:290;return {category:'holiday',rate:base*2,premiumRate:base,label:'Праздник'}}
 return t==='weekend'?{category:'weekend',rate:310,premiumRate:310,label:'Выходной'}:{category:'weekday',rate:290,premiumRate:290,label:'Будний день'};
}
function durationHours(r){return Number.isInteger(r.minutes)?r.minutes/60:r.hours}
function durationText(r){return Number.isInteger(r.minutes)?`${Math.floor(r.minutes/60)}:${pad(r.minutes%60)}`:num(r.hours)}
function pricedHours(r,rate){return Number.isInteger(r.minutes)?Math.round(r.minutes*rate*100/60):Math.round(Math.round(r.hours*100)*rate)}
function shiftPay(r){return r.type==='night'?NIGHT_PAY:pricedHours(r,dayInfo(r.date,r.type).rate)}
function shiftPremiumBase(r){return r.type==='night'?0:pricedHours(r,dayInfo(r.date,r.type).premiumRate)}
function cleanRecord(r){if(!r||!validDate(r.date)||!TYPES.includes(r.type)||typeof r.hours!=='number'||!Number.isFinite(r.hours)||r.hours<0||r.hours>24||Math.abs(r.hours*100-Math.round(r.hours*100))>1e-6)throw Error('Некорректная запись');const x={date:r.date,type:r.type,hours:r.hours};for(const item of ITEMS){const v=item.key==='foreigners'&&!Object.prototype.hasOwnProperty.call(r,item.key)?0:r[item.key];if(!Number.isInteger(v)||v<0||v>9999)throw Error('Некорректное количество');x[item.key]=r.type==='night'?0:v}if(r.type==='night')x.hours=0;else if(r.minutes!==undefined){if(!Number.isInteger(r.minutes)||r.minutes<0||r.minutes>1440||Math.round(r.minutes/60*100)/100!==r.hours)throw Error('Некорректная длительность');x.minutes=r.minutes;}if(r.type!=='night'&&r.start!==undefined){if(!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end>1440||r.end<=r.start||x.minutes!==r.end-r.start)throw Error('Некорректный интервал');x.start=r.start;x.end=r.end;}else if(r.type!=='night'&&r.end!==undefined)throw Error('Некорректный интервал');return x}
function recordsForDate(records,date){return Object.entries(records).filter(([,r])=>r.date===date);}
function newRecordKey(records,date){const has=k=>Object.prototype.hasOwnProperty.call(records,k);if(!has(date))return date;let n=2;while(has(`${date}#${n}`))n++;return `${date}#${n}`;}
function calculate(records,percent,manual={}){
 const s={first:0,second:0,base:0,percentBase:0,percentBonus:0,extra:0,total:0,pay2:0,counts:{},hours:{weekday:0,weekend:0,holiday:0},days:0,nights:0,nightPay:0};
 const workedDates=new Set();for(const item of ITEMS)s.counts[item.key]=0;
 for(const r of records){
  const base=shiftPay(r);s[Number(r.date.slice(-2))<=15?'first':'second']+=base;
  if(r.type==='night'){s.nights++;s.nightPay+=base;workedDates.add(r.date);continue;}
  const info=dayInfo(r.date,r.type);s.percentBase+=shiftPremiumBase(r);s.hours[info.category]+=durationHours(r);if(r.hours>0)workedDates.add(r.date);
  for(const item of ITEMS)s.counts[item.key]+=r[item.key]??0;
 }
 s.days=workedDates.size;s.shiftCounts={...s.counts};for(const item of ITEMS){if(Object.prototype.hasOwnProperty.call(manual,item.key))s.counts[item.key]=manual[item.key];s.extra+=s.counts[item.key]*item.rate*100;}
 s.base=s.first+s.second;s.percentBonus=Math.round(s.percentBase*percent/100);s.pay2=s.second+s.percentBonus+s.extra;s.total=s.first+s.pay2;return s;
}

export { ITEMS, TYPES, NIGHT_PAY, dayInfo, durationHours, durationText, pricedHours, shiftPay, shiftPremiumBase, cleanRecord, recordsForDate, newRecordKey, calculate };
