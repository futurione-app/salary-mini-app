import { reportData } from '../domain/report.js';
import { rub } from '../shared/format.js';
// Self-contained PDF with a high-resolution canvas image. No external fonts or network.
function imagePdf(jpeg,width,height){
 const encoder=new TextEncoder(),chunks=[],offsets=[0];let length=0;
 function append(data){const bytes=typeof data==='string'?encoder.encode(data):data;chunks.push(bytes);length+=bytes.length;}
 function obj(n,body){offsets[n]=length;append(`${n} 0 obj\n`);append(body);append('\nendobj\n');}
 append('%PDF-1.4\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
 offsets[4]=length;append(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);append(jpeg);append('\nendstream\nendobj\n');
 const commands='q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';obj(5,`<< /Length ${encoder.encode(commands).length} >>\nstream\n${commands}endstream`);
 const xref=length;append('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)append(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);append(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
 const pdf=new Uint8Array(length);let pos=0;for(const c of chunks){pdf.set(c,pos);pos+=c.length;}return pdf;
}
function createReportPdf(records,percent,manual,year,month){
 const d=reportData(records,percent,manual,year,month),s=d.s,canvas=document.createElement('canvas'),scale=3;
 canvas.width=595*scale;canvas.height=842*scale;const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,595,842);
 const left=34,right=561;let y=34;
 function text(value,x,baseline,size=12,weight=400,color='#17181d',align='left',maxWidth=right-left){ctx.font=`${weight} ${size}px Arial, sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(String(value),x,baseline,maxWidth);}
 function line(at,color='#dddddf',width=.65){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(left,at);ctx.lineTo(right,at);ctx.stroke();}
 function heading(label){y+=15;text(label,left,y,15,700);y+=9;}
 function row(r){text(r.label,left,y+12,12,500,'#17181d','left',310);text(r.formula,left,y+24,10.5,400,'#606168','left',330);text(rub(r.amount),right,y+17,12,700,'#17181d','right',185);line(y+29);y+=32;}
 function total(label,amount){text(label,left,y+13,12.5,700);text(rub(amount),right,y+13,12.5,700,'#17181d','right',200);y+=21;}
 text('FUTURIONE',left,y,11,700,'#77777c');y+=27;text('Расчет зарплаты',left,y,25,700);y+=19;text(`${d.title} · ${d.subtitle}`,left,y,12,400,'#606168');y+=8;
 heading('Оклад');for(const r of d.baseRows)row(r);total('Всего оклад',s.base);
 heading('Процентная премия');row(d.percentRow);text('Праздники: одинарная ставка в базе премии. Ночные смены не входят в базу.',left,y+9,9.3,400,'#606168');y+=14;
 heading('Дополнительные премии');for(const r of d.bonusRows)row(r);total('Всего доп. премий',s.extra);total('Все премии',s.extra+s.percentBonus);
 heading('Выплаты');for(const r of d.payouts)row(r);text('Оклад округляется до копеек по каждой смене, затем суммируется.',left,y+9,9.3,400,'#606168');y+=17;
 line(y+5,'#17181d',1.6);y+=30;text('ИТОГО ЗАРПЛАТА',left,y,16,700);text(rub(s.total),right,y+2,24,700,'#17181d','right',310);
 if(y>818)throw Error('Report layout overflow');
 const encoded=canvas.toDataURL('image/jpeg',.95).split(',')[1];if(!encoded)throw Error('PDF image unavailable');const jpeg=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));return imagePdf(jpeg,canvas.width,canvas.height);
}
export { createReportPdf, imagePdf };
