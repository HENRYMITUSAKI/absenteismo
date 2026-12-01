import FORM_LAYOUT from './form-layout.js';
import {summarize,monthKey,MOTIVES} from './core.js';

// Render the institutional form as selectable text and vector borders on one A4 page.
export async function exportFormPdf(state,year,month){
 if(!globalThis.PDFLib)await import('./vendor/pdf-lib.min.js');
 const {PDFDocument,StandardFonts,rgb,degrees}=globalThis.PDFLib;
 const summary=summarize(state,monthKey(year,month));
 if(summary.issues.length)throw Error(summary.issues[0]);
 const layout=FORM_LAYOUT,pdf=await PDFDocument.create(),page=pdf.addPage([841.89,595.28]);
 pdf.setTitle('FORM 022ENF.SEC - '+monthKey(year,month));pdf.setAuthor('Seção de Enfermagem');
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold),black=rgb(0,0,0);
 const clean=v=>String(v??'').replace(/[–—−]/g,'-');
 function lines(text,font,size,width){return clean(text).split('\n').flatMap(line=>{const out=[];let current='';for(const word of line.trim().split(/\s+/)){const next=current?current+' '+word:word;if(current&&font.widthOfTextAtSize(next,size)>width){out.push(current);current=word;}else current=next;}out.push(current);return out;});}
 function text(text,x,top,width,height,size=7.1,isBold=false,align='center'){
  const font=isBold?bold:regular;let wrapped=lines(text,font,size,width-5);
  while(size>4.8&&(wrapped.length*size*1.2>height-5||wrapped.some(line=>font.widthOfTextAtSize(line,size)>width-5))){size-=.2;wrapped=lines(text,font,size,width-5);}
  const lineHeight=size*1.2,first=top-(height-wrapped.length*lineHeight)/2-size;
  wrapped.forEach((line,i)=>page.drawText(line,{x:align==='left'?x+3:x+(width-font.widthOfTextAtSize(line,size))/2,y:first-i*lineHeight,size,font,color:black}));
 }
 const assets=await Promise.all(['form-brasao-sp.png','form-logo-dante.png'].map(async name=>{const r=await fetch('./'+name);if(!r.ok)throw Error('Logotipo da FORM indisponível.');return pdf.embedPng(await r.arrayBuffer());}));
 page.drawImage(assets[0],{x:35,y:524,width:45,height:40});page.drawImage(assets[1],{x:772,y:529,width:34,height:36});
 layout.header.forEach((line,i)=>text(line,100,569-i*11,642,12,8.1,true));
 text(layout.sector+' '+state.sectorShort,100,501,320,20,9,true,'left');text(layout.month+' '+String(month).padStart(2,'0')+'/'+year,495,501,230,20,9,true,'left');
 text(layout.title,24,474,794,22,11,true);
 const showOptional=summary.groups[layout.optionalColumn].people>0;
 const categories=layout.categories.map(c=>({...c,periods:c.periods.map(p=>({...p,hours:p.hours.filter(([col])=>col!==layout.optionalColumn||showOptional)}))}));
 const hours=categories.flatMap(c=>c.periods.flatMap(p=>p.hours)),columns=['A','B','C',...hours.map(([c])=>c)],totalWidth=columns.reduce((sum,c)=>sum+layout.widths[c],0),xs=[24];
 columns.forEach(c=>xs.push(xs.at(-1)+794*layout.widths[c]/totalWidth));
 function cell(start,end,top,height,label,size=7.1,isBold=false,align='center',vertical=false){
  const x=xs[start],width=xs[end]-x;page.drawRectangle({x,y:top-height,width,height,borderWidth:.45,borderColor:black});
  if(vertical){const value=clean(label),w=bold.widthOfTextAtSize(value,size);page.drawText(value,{x:x+(width+size)/2,y:top-height+(height-w)/2,size,font:bold,color:black,rotate:degrees(90)});}else text(label,x,top,width,height,size,isBold,align);
 }
 let y=443,index=3;
 cell(0,3,y,20,layout.category,6.9,true);
 for(const c of categories){const n=c.periods.reduce((sum,p)=>sum+p.hours.length,0);cell(index,index+n,y,20,c.label,7.1,true);index+=n;}y-=20;
 cell(0,3,y,68,layout.period,7.5,true);index=3;
 for(const p of categories.flatMap(c=>c.periods)){cell(index,index+p.hours.length,y,36,p.label,6.6,true);index+=p.hours.length;}y-=36;
 hours.forEach(([,label],i)=>cell(i+3,i+4,y,32,label,6.6,true));y-=32;
 const values=(getter,top,height)=>hours.forEach(([c],i)=>{const v=getter(summary.groups[c]);cell(i+3,i+4,top,height,v?new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(v):'',7.5);});
 cell(0,3,y,28,layout.people,6.9,true);values(g=>g.people,y,28);y-=28;
 cell(0,2,y,36,layout.planned,6.9,true);cell(2,3,y,36,layout.rows[14],6.6,false,'left');values(g=>g.plannedDays,y,36);y-=36;
 const motives=Object.entries(MOTIVES).filter(([,m])=>!m.planned);
 cell(0,2,y,31*motives.length,layout.unplanned,8,true,'center',true);
 for(const [key,m]of motives){cell(2,3,y,31,layout.rows[m.row],6.6,false,'left');values(g=>g.motives[key],y,31);y-=31;}
 text(layout.contact,24,56,794,13,6.1);text(layout.revision,590,38,228,12,6.6,true);
 return new Blob([await pdf.save()],{type:'application/pdf'});
}

export function printForm(){
 if(!document.querySelector('.form-sheet'))throw Error('Abra a FORM antes de imprimir.');
 document.body.classList.add('printing-form');
 window.addEventListener('afterprint',()=>document.body.classList.remove('printing-form'),{once:true});
 window.print();
}
