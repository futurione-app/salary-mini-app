import { recordsForDate, newRecordKey, durationHours, cleanRecord } from '../domain/payroll.js';
function parseSchedule(text, defaultYear, defaultMonth) {
 const months=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
 const monthForms=[['январь','января','январе'],['февраль','февраля','феврале'],['март','марта','марте'],['апрель','апреля','апреле'],['май','мая','мае'],['июнь','июня','июне'],['июль','июля','июле'],['август','августа','августе'],['сентябрь','сентября','сентябре'],['октябрь','октября','октябре'],['ноябрь','ноября','ноябре'],['декабрь','декабря','декабре']];
 const rows=[], errors=[], seen=new Set(); let headerMonth=null, headerYear=null, name='', started=false;
 if(String(text).length>30000)throw Error('График слишком большой: не более 30 000 символов.');
 const lines=String(text).split(/\r\n|\n|\r/); if(lines.length>100)throw Error('Не более 100 строк.');
 const time=(h,m)=>Number(h)*60+Number(m||0);
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();if(!line)continue;
  const nightMatch=line.match(/^(\d{1,2})(?:\.(\d{1,2})(?:\.(\d{4}))?)?\s+(?:ночь|ночная(?:\s+смена)?)$/iu);
  const match=nightMatch||line.match(/^(\d{1,2})(?:\.(\d{1,2})(?:\.(\d{4}))?)?\s+(\d{1,2})(?::(\d{2}))?\s*[-–—−]\s*(\d{1,2})(?::(\d{2}))?$/u);
  if(!match){
   if(!started&&!/^\d/.test(line)){
    const lower=line.toLowerCase();const words=lower.match(/[а-яё]+/gu)||[];const mi=words.findIndex(w=>monthForms.some(forms=>forms.includes(w)));
    const isHeader=/^(?:график|расписание)(?:$|[\s:])/iu.test(line)||mi>=0;
    if(isHeader){if(mi>=0){const hm=monthForms.findIndex(forms=>forms.includes(words[mi]))+1;if(headerMonth&&headerMonth!==hm){errors.push('Противоречивые месяцы в заголовке');continue;}headerMonth=hm;}const y=line.match(/\b((?:19|20|21)\d{2})\b/);if(y){if(headerYear&&headerYear!==Number(y[1])){errors.push('Противоречивые годы в заголовке');continue;}headerYear=Number(y[1]);}const rest=line.replace(/^(график|расписание)[\s:]*/iu,'').replace(/\b(?:19|20|21)\d{2}\b/g,'').replace(/[:]/g,'').trim();if(mi>=0){const n=rest.split(/\s+/).filter(w=>w.toLowerCase()!==words[mi]).join(' ');if(n)name=n;}continue;}
    if(!name&&/^[\p{L}][\p{L}\s.'’-]{1,100}$/u.test(line)){name=line;continue;}
   }
   errors.push(`Строка ${i+1}: не распознана «${line}»`);continue;
  }
  started=true;
  const [,dd,mm,yyyy,sh,sm,eh,em]=match;const m=Number(mm||headerMonth||defaultMonth),y=Number(yyyy||headerYear||defaultYear),d=Number(dd);
  if((headerMonth&&m!==headerMonth)||(headerYear&&y!==headerYear)){errors.push(`Строка ${i+1}: дата не соответствует заголовку (${headerMonth?months[headerMonth-1]:'месяц не указан'}${headerYear?' '+headerYear:''}). Проверьте месяц и год в тексте.`);continue;}
  if(y<1900||y>2199||m<1||m>12||d<1||d>new Date(y,m,0).getDate()||!Number.isInteger(y)||!Number.isInteger(m)){errors.push(`Строка ${i+1}: неверная дата`);continue;}
  const start=time(sh,sm),end=time(eh,em);if(!nightMatch&&(Number(sh)>23||Number(eh)>24||Number(sm||0)>59||Number(em||0)>59||(Number(eh)===24&&Number(em||0)!==0)||end<=start)){errors.push(`Строка ${i+1}: неверное время. Ночную смену укажите как «${dd}${mm?'.'+mm:''} ночь»`);continue;}
  const date=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const signature=date+'|'+(nightMatch?'night':start+'-'+end);if(seen.has(signature)){errors.push(`Строка ${i+1}: повтор одной и той же смены`);continue;}seen.add(signature);
  rows.push(nightMatch?{date,hours:0,type:'night'}:{date,hours:Math.round((end-start)/60*100)/100,minutes:end-start,start,end});
 }
 if(!rows.length&&!errors.length)errors.push('Не найдено ни одной смены.');
 if(new Set(rows.map(r=>r.date.slice(0,7))).size>1)errors.push('Отправьте график одного месяца за раз.');
 for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++)if(overlapping(rows[i],rows[j]))errors.push('Смены пересекаются на '+rows[i].date.split('-').reverse().join('.'));
 if(errors.length)throw Error(errors.join('\n'));
 rows.sort((a,b)=>a.date.localeCompare(b.date));return {name,month:rows[0].date.slice(0,7),rows};
}
function overlapping(a,b){return a.date===b.date&&a.type!=='night'&&b.type!=='night'&&Number.isInteger(a.start)&&Number.isInteger(b.start)&&a.start<b.end&&b.start<a.end;}
function mergeSchedule(records, rows){
 for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++)if(overlapping(rows[i],rows[j])||(rows[i].date===rows[j].date&&rows[i].type==='night'&&rows[j].type==='night'))throw Error('Повтор или пересечение смен на '+rows[i].date.split('-').reverse().join('.')+'. Исправьте график. Импорт ничего не изменил.');
 // Work on a copy: an ambiguous match must not partially change existing data.
 const work={...records},ids=new Array(rows.length),used=new Set();let added=0,updated=0,unchanged=0;
 const groups=new Map();rows.forEach((r,i)=>{const k=r.date+'|'+(r.type==='night'?'night':'day');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)});
 for(const indexes of groups.values()){
  const first=rows[indexes[0]],night=first.type==='night';const old=recordsForDate(records,first.date).filter(([,r])=>(r.type==='night')===night);
  const ambiguous=()=>{throw Error('На '+first.date.split('-').reverse().join('.')+' есть смены, которые нельзя однозначно сопоставить с новым графиком. Укажите все смены за эту дату с прежними интервалами либо измените существующие записи вручную. Импорт ничего не изменил.')};
  const assign=(i,id)=>{ids[i]=id;used.add(id)};
  // Match exact time intervals before using any fallback.
  for(const i of indexes){const r=rows[i];const matches=old.filter(([id,v])=>!used.has(id)&&(night||r.start!==undefined&&v.start===r.start&&v.end===r.end));if(matches.length>1)ambiguous();if(matches.length===1)assign(i,matches[0][0]);}
  const pending=()=>indexes.filter(i=>!ids[i]);const available=()=>old.filter(([id])=>!used.has(id));
  if(!night){
   // Legacy/manual records have no time interval. Match unique durations only.
   for(const i of pending()){const r=rows[i];const matches=available().filter(([,v])=>v.start===undefined&&Math.abs(durationHours(v)-durationHours(r))<0.000001);const competitors=pending().filter(j=>Math.abs(durationHours(rows[j])-durationHours(r))<0.000001);if(matches.length===1&&competitors.length===1)assign(i,matches[0][0]);}
   if(pending().length&&available().length)ambiguous();
  }
  for(const i of indexes){const r=rows[i],id=ids[i]||newRecordKey(work,r.date),prev=work[id];const next={...(prev||{reviews:0,shoppers:0,tea:0,mochi:0,foreigners:0}),date:r.date,type:prev?.type||(night?'night':'auto'),hours:night?0:r.hours};delete next.minutes;delete next.start;delete next.end;if(r.minutes!==undefined)next.minutes=r.minutes;if(r.start!==undefined){next.start=r.start;next.end=r.end;}const clean=cleanRecord(next);if(!prev)added++;else if(JSON.stringify(prev)===JSON.stringify(clean))unchanged++;else updated++;work[id]=clean;ids[i]=id;}
 }
 // Check only changed/new interval records against retained shifts.
 for(const id of ids){const r=work[id],old=records[id];if(old&&old.start===r.start&&old.end===r.end)continue;for(const [other,v] of recordsForDate(work,r.date))if(other!==id&&overlapping(r,v))throw Error('Смены пересекаются на '+r.date.split('-').reverse().join('.')+'. Импорт ничего не изменил.');}
 Object.assign(records,work);return {added,updated,unchanged,ids};
}

export { parseSchedule, overlapping, mergeSchedule };
