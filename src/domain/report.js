import { calculate, dayInfo, shiftPay, ITEMS } from './payroll.js';
import { rub, num, monthNames } from '../shared/format.js';
const monthsGen=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
// One unit = 1/300 hour, exactly represents both minutes and hundredths of an hour.
function hourUnits(r){return Number.isInteger(r.minutes)?r.minutes*5:Math.round(r.hours*100)*3;}
function hoursText(units){if(units%3===0)return num(units/300)+' ч';if(units%5===0)return Math.floor(units/300)+' ч '+(units%300)/5+' мин';return num(Math.floor(units/300))+' ч '+String(Number(((units%300)/5).toFixed(1))).replace('.',',')+' мин';}
function reportData(records,percent,manual,year,month){
 const s=calculate(records,percent,manual),groups=new Map();let totalUnits=0;
 for(const r of records){if(r.type==='night')continue;const i=dayInfo(r.date,r.type),units=hourUnits(r);totalUnits+=units;if(!units)continue;const key=i.category+':'+i.rate;const g=groups.get(key)||{category:i.category,rate:i.rate,units:0,amount:0};g.units+=units;g.amount+=shiftPay(r);groups.set(key,g);}
 const names={weekday:'Будние смены',weekend:'Выходные смены',holiday:'Праздничные смены'};
 const baseRows=[...groups.values()].sort((a,b)=>a.rate-b.rate).map(g=>({label:names[g.category],formula:`${hoursText(g.units)} × ${g.rate} ₽/ч`,amount:g.amount}));
 if(!baseRows.length&&!s.nights)baseRows.push({label:'Дневные смены',formula:'0 ч',amount:0});
 if(s.nights)baseRows.push({label:'Ночные смены',formula:`${s.nights} × 2 500 ₽`,amount:s.nightPay});
 const bonusRows=ITEMS.map(i=>({label:i.label,formula:`${num(s.counts[i.key])} шт. × ${i.rate} ₽ · ${Object.prototype.hasOwnProperty.call(manual,i.key)?'за месяц':'по сменам'}`,amount:s.counts[i.key]*i.rate*100}));
 const next=(month+1)%12,nextYear=year+(month===11?1:0);
 return {title:`${monthNames[month][0].toUpperCase()+monthNames[month].slice(1)} ${year}`,subtitle:`${hoursText(totalUnits)} · Ночных смен: ${s.nights}`,baseRows,bonusRows,percentRow:{label:`Премия ${percent}%`,formula:`${rub(s.percentBase)} × ${percent}%`,amount:s.percentBonus},payouts:[{label:`20 ${monthsGen[month]} ${year}`,formula:'Первая половина месяца · оклад',amount:s.first},{label:`5 ${monthsGen[next]} ${nextYear}`,formula:'Вторая половина + все премии',amount:s.pay2}],s};
}
export { reportData, hoursText };
