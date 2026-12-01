import {MONTHS,MONTH_KEYS,SHORT,COLS,COLUMN_GROUPS,BUCKETS,summaryShift,reportMonths,platoonLabel,MOTIVES,REGIMES,SHIFTS,monthKey,annual,config,workload,shiftHours,formColumn,calendarDays,separateDates,formatOccurrenceDates} from './core.js';
import FORM_LAYOUT from './form-layout.js';
import {restrictWorkbook} from './workbook-period.js';
const M='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const C='http://schemas.openxmlformats.org/drawingml/2006/chart';
const parse=s=>{const d=new DOMParser().parseFromString(s,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('Não foi possível ler um dos modelos de Excel.');return d;};
const xml=d=>new XMLSerializer().serializeToString(d);
const find=(root,name)=>root.getElementsByTagNameNS(M,name);
const colIndex=address=>address.match(/^[A-Z]+/)[0].split('').reduce((a,c)=>a*26+c.charCodeAt(0)-64,0);
const el=(d,name,attrs={})=>{const n=d.createElementNS(M,name);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
const quote=name=>`'${name.replaceAll("'","''")}'`;
const excelDate=s=>Math.round((new Date(s+'T00:00:00Z')-new Date('1899-12-30T00:00:00Z'))/86400000);
const fmtDate=s=>s.split('-').reverse().join('/');
const f=(formula,value)=>({formula,value});
function patch(xmlText,updates,{rowHeight=false,clearBody=false,wrapColumn=null,visibleColumn=null}={}){
 const d=parse(xmlText),data=find(d,'sheetData')[0],rows=new Map([...find(data,'row')].map(r=>[+r.getAttribute('r'),r]));
 if(visibleColumn){
  const index=String(colIndex(visibleColumn));
  const column=[...find(d,'col')].find(c=>c.getAttribute('min')===index&&c.getAttribute('max')===index);
  column?.removeAttribute('hidden');
 }
 if(clearBody){for(const [n,r]of rows)if(n>=2){r.remove();rows.delete(n);}}
 for(const [a,val]of Object.entries(updates)){
  const rn=+a.match(/\d+$/)[0];let row=rows.get(rn);
  if(!row){if(rowHeight&&rn>48&&rows.has(48)){row=rows.get(48).cloneNode(true);row.setAttribute('r',rn);for(const cell of row.children){cell.setAttribute('r',cell.getAttribute('r').replace(/\d+$/,String(rn)));while(cell.firstChild)cell.removeChild(cell.firstChild);cell.removeAttribute('t');}}else row=el(d,'row',{r:rn});const after=[...data.children].find(n=>+n.getAttribute('r')>rn);data.insertBefore(row,after??null);rows.set(rn,row);}
  if(rowHeight&&rn>=9&&val!==null){row.setAttribute('ht',String(Math.max(30,Number(row.getAttribute('ht'))||0,/^G\d+$/.test(a)&&typeof val==='string'?Math.ceil(val.length/22)*15:0)));row.setAttribute('customHeight','1');}
  if(wrapColumn&&rn>1&&a.match(/^[A-Z]+/)[0]===wrapColumn&&typeof val==='string'){row.setAttribute('ht',String(Math.max(15,Math.ceil(val.length/45)*15)));row.setAttribute('customHeight','1');}
  let c=[...row.children].find(n=>n.getAttribute('r')===a);
  if(!c){c=el(d,'c',{r:a});const source=find(d,'c');if(rn===1){const first=row.firstElementChild;if(first?.hasAttribute('s'))c.setAttribute('s',first.getAttribute('s'));}if(clearBody&&rn>1){const first=[...source].find(n=>n.getAttribute('r')===a.replace(/\d+$/,'2'));if(first?.hasAttribute('s'))c.setAttribute('s',first.getAttribute('s'));}
   const after=[...row.children].find(n=>colIndex(n.getAttribute('r'))>colIndex(a));row.insertBefore(c,after??null);}
  while(c.firstChild)c.removeChild(c.firstChild);c.removeAttribute('t');
  if(val===null)continue;
  if(val&&typeof val==='object'&&'formula'in val){const form=el(d,'f');form.textContent=val.formula.replace(/^=/,'');c.appendChild(form);const v=el(d,'v');if(val.value===null||val.value===undefined){c.setAttribute('t','str');v.textContent='';}else if(typeof val.value==='string'){c.setAttribute('t','str');v.textContent=val.value;}else v.textContent=String(val.value);c.appendChild(v);}
  else if(typeof val==='number'){const v=el(d,'v');v.textContent=String(val);c.appendChild(v);}
  else{c.setAttribute('t','inlineStr');const is=el(d,'is'),t=el(d,'t');t.setAttribute('xml:space','preserve');t.textContent=String(val);is.appendChild(t);c.appendChild(is);}
 }
 const cols=find(d,'cols')[0];if(cols){const existing=Math.max(0,...[...cols.children].map(c=>+c.getAttribute('max'))),last=Math.max(0,...Object.keys(updates).map(colIndex));for(let i=existing+1;i<=last;i++)cols.appendChild(el(d,'col',{min:i,max:i,width:28,customWidth:1}));}
 const max=Math.max(1,...rows.keys());let dim=find(d,'dimension')[0];if(dim){const old=dim.getAttribute('ref').split(':').pop().match(/^[A-Z]+/)[0],newColumn=Object.keys(updates).sort((a,b)=>colIndex(b)-colIndex(a))[0]?.match(/^[A-Z]+/)[0]??old;dim.setAttribute('ref',`A1:${colIndex(newColumn)>colIndex(old)?newColumn:old}${max}`);}
 return xml(d);
}
export async function exportWorkbook(state,year,selectedMonth,onProgress=()=>{}){
 const months=reportMonths(year);if(!months.length||!months.includes(selectedMonth))throw Error('Escolha um mês a partir de novembro de 2026.');const summaries=annual(state,year);const issues=months.flatMap(m=>summaries[m-1].issues.map(v=>`${SHORT[m-1]}: ${v}`));if(issues.length)throw Error(issues[0]);
 onProgress('Preparando os modelos…');
 const [bytes,map]=await Promise.all([fetch('./report-template.xlsx').then(r=>{if(!r.ok)throw Error('Modelo Excel indisponível.');return r.arrayBuffer();}),fetch('./report-map.json').then(r=>r.json())]);
 const zip=await globalThis.JSZip.loadAsync(bytes);const cache={};
 async function update(path,values,options){zip.file(path,patch(await zip.file(path).async('string'),values,options));return values;}
 const params={},teamCells={L1:'Plantão'},eventCells={X1:'Plantão'},calcCells={Q1:'Horas previstas da equipe'};const regLabel={estado:'Estado',faj:'FAJ',duplo:'Duplo vínculo',diario:'Estado diário'};
 const teamRows=new Map();let tr=2,er=2;const calcMax=1+months.length*BUCKETS.length;
 for(const m of months){
  const key=monthKey(year,m),cfg=config(state,key),pr=m+1;
  Object.assign(params,{[`A${pr}`]:m,[`B${pr}`]:cfg.days,[`C${pr}`]:cfg.workdays,[`D${pr}`]:120,[`E${pr}`]:180,[`F${pr}`]:120,[`G${pr}`]:3,[`H${pr}`]:12,[`I${pr}`]:f(`F${pr}+G${pr}*H${pr}`,156),[`J${pr}`]:f(`C${pr}*K${pr}`,cfg.workdays*8),[`K${pr}`]:8});
  for(const p of summaries[m-1].team){const row=tr++,col=formColumn(p),nominal=workload(p,cfg);teamRows.set(p.id,row);const vals=[p.id,m,p.name,p.category,regLabel[p.regime],SHIFTS[p.shift],p.time,col??'ADM (fora da FORM)',f(`IF(E${row}="Estado",'Parâmetros'!D${pr},IF(E${row}="FAJ",'Parâmetros'!E${pr},IF(E${row}="Duplo vínculo",'Parâmetros'!I${pr},'Parâmetros'!J${pr})))`,nominal),shiftHours(p),summaryShift(p),platoonLabel(p)];vals.forEach((v,i)=>teamCells[`${String.fromCharCode(65+i)}${row}`]=v);}
 }
 params.A16='Critérios de cálculo';params.A17='Taxa = horas não previstas / horas previstas da equipe';params.A18='Horas previstas = carga nominal - férias/licença-prêmio proporcionais';params.A19='Férias: dias corridos × carga mensal / dias do mês';params.A20='Sem INSS: exclui INSS e maternidade do numerador, conforme FORM';params.A21='Estado diário: dias úteis previstos × 8h. Ajuste feriados em C.';
 params.A22='Duplo vínculo: 120h + 3 plantões de 12h = 156h';params.A23='ADM consta na relação nominal e fica fora da FORM assistencial.';
 params.A24='F/S: coluna compartilhada de 8h/dia ou duplo vínculo da FORM.';params.A25='Colunas históricas 36h são preenchidas por FAJ, com base de 180h.';
 const teamMax=Math.max(2,tr-1);
 for(const o of state.occurrences.filter(o=>o.month.startsWith(`${year}-`)&&months.includes(+o.month.slice(5))).sort((a,b)=>a.start.localeCompare(b.start))){
  const p=state.teams[o.month].find(p=>p.id===o.staffId),row=er++,trow=teamRows.get(p.id),m=+o.month.slice(5),cfg=summaries[m-1].cfg,planned=MOTIVES[o.motive].planned,nominal=workload(p,cfg),quantity=planned?0:Number(o.quantity);
  const vals=[o.id,m,p.id,p.name,p.category,regLabel[p.regime],SHIFTS[p.shift],formColumn(p)??'ADM',o.motive,excelDate(o.start),excelDate(o.end),quantity,f(`INDEX('Equipe'!$J$2:$J$${teamMax},MATCH(C${row},'Equipe'!$A$2:$A$${teamMax},0))`,shiftHours(p)),f(`IF(I${row}="ferias",0,L${row}*M${row})`,planned?0:quantity*shiftHours(p)),f(`IF(I${row}="ferias",K${row}-J${row}+1,0)`,planned?calendarDays(o.start,o.end):0),f(`IF(I${row}="ferias",O${row}*S${row}/T${row},0)`,planned?calendarDays(o.start,o.end)*nominal/cfg.days:0),o.orientation??'',o.description??'',f(`INDEX('Equipe'!$I$2:$I$${teamMax},MATCH(C${row},'Equipe'!$A$2:$A$${teamMax},0))`,nominal),f(`'Parâmetros'!B${m+1}`,cfg.days)];
  vals.push(summaryShift(p),separateDates(o)?formatOccurrenceDates(o):'',separateDates(o)?'Datas separadas':'Período contínuo',platoonLabel(p));vals.forEach((v,i)=>eventCells[`${String.fromCharCode(65+i)}${row}`]=v);
 }
 const eMax=Math.max(2,er-1);
 const sumE=(col,row,extra='')=>`SUMIFS('Ocorrências'!$${col}$2:$${col}$${eMax},'Ocorrências'!$B$2:$B$${eMax},A${row},'Ocorrências'!$H$2:$H$${eMax},B${row},'Ocorrências'!$U$2:$U$${eMax},D${row}${extra})`;
 for(const m of months)for(let i=0;i<BUCKETS.length;i++){
  const b=BUCKETS[i],col=b.column,g=summaries[m-1].buckets[b.id],r=2+months.indexOf(m)*BUCKETS.length+i;
  const vals=[m,col,g.category,g.shift,f(`COUNTIFS('Equipe'!$B$2:$B$${teamMax},A${r},'Equipe'!$H$2:$H$${teamMax},B${r},'Equipe'!$K$2:$K$${teamMax},D${r})`,g.people),f(`SUMIFS('Equipe'!$I$2:$I$${teamMax},'Equipe'!$B$2:$B$${teamMax},A${r},'Equipe'!$H$2:$H$${teamMax},B${r},'Equipe'!$K$2:$K$${teamMax},D${r})`,g.nominal),f(sumE('O',r),g.plannedDays),f(sumE('P',r),g.plannedHours)];
  for(const motive of ['falta','medica','gala','suspensao','inss','maternidade'])vals.push(f(sumE('L',r,`,'Ocorrências'!$I$2:$I$${eMax},"${motive}"`),g.motives[motive]));
  vals.push(f(sumE('N',r),g.com),f(sumE('N',r,`,'Ocorrências'!$I$2:$I$${eMax},"<>inss",'Ocorrências'!$I$2:$I$${eMax},"<>maternidade"`),g.sem),f(`F${r}-H${r}`,g.available),f(`IF(Q${r}=0,"",O${r}/Q${r})`,g.rateCom),f(`IF(Q${r}=0,"",P${r}/Q${r})`,g.rateSem));
  vals.forEach((v,i)=>calcCells[`${String.fromCharCode(65+i)}${r}`]=v);
 }
 await update(map.analysis['Parâmetros'],params);await update(map.analysis['Equipe'],teamCells);await update(map.analysis['Ocorrências'],eventCells,{wrapColumn:'V'});await update(map.analysis['Cálculo'],calcCells);
 onProgress('Preenchendo a relação nominal e a FORM…');
 const officialCounts=[];
 for(const m of months){
  const key=monthKey(year,m),s=summaries[m-1],official={A3:`Seção de Enfermagem: ${state.sector}`,B3:state.sectorShort,A5:`Mês/Ano: ${MONTHS[m-1]}/${year}`},form={D4:state.sectorShort,Q4:`${String(m).padStart(2,'0')}/${year}`};
  const events=s.events.filter(o=>!MOTIVES[o.motive].planned).sort((a,b)=>{const pa=s.team.find(p=>p.id===a.staffId),pb=s.team.find(p=>p.id===b.staffId);return pa.name.localeCompare(pb.name,'pt-BR')||a.start.localeCompare(b.start);});
  officialCounts[m-1]=events.length;
  events.forEach((o,i)=>{const p=s.team.find(p=>p.id===o.staffId),r=i+9;const date=formatOccurrenceDates(o);const other=!['falta','medica'].includes(o.motive)?`\n${MOTIVES[o.motive].label}`:'';const values=[p.name,p.category,p.time,REGIMES[p.regime].code,o.motive==='falta'?'X':'',['medica','inss'].includes(o.motive)?'X':'',date+other,o.orientation==='Registro de presença'?'X':'',o.orientation==='Advertência escrita'?'X':'',o.orientation==='Suspensão'?'X':''];values.forEach((v,j)=>official[`${String.fromCharCode(65+j)}${r}`]=v);});
  for(const col of COLS){const g=s.groups[col],cs=c=>`SUMIFS('Cálculo'!$${c}$2:$${c}$${calcMax},'Cálculo'!$A$2:$A$${calcMax},${m},'Cálculo'!$B$2:$B$${calcMax},"${col}")`;form[col+'13']=f(cs('E'),g.people);form[col+'14']=f(cs('G'),g.plannedDays);['falta','medica','gala','suspensao','inss','maternidade'].forEach((motive,j)=>form[col+(j+15)]=f(cs(String.fromCharCode(73+j)),g.motives[motive]));}
  await update(map.official[m-1].path,official,{rowHeight:true});
  const optionalColumn=FORM_LAYOUT.optionalColumn;
  await update(map.form[m-1].path,form,{visibleColumn:s.groups[optionalColumn].people>0?optionalColumn:null});
 }
 const totalVals={};
 for(const [name,com]of [['TAXA COM INSS',true],['TAXA SEM INSS',false]]){
  const up={D2:state.sectorShort,K2:year},values={};
  function put(a,formula,val){up[a]=f(formula,val);values[a]=val;}
  const components=[];
  const getGroup=(m,category,shift)=>Object.values(summaries[m-1].buckets).filter(g=>g.category===category&&g.shift===shift);
  const cs=(m,category,shift,col)=>`SUMIFS('Cálculo'!$${col}$2:$${col}$${calcMax},'Cálculo'!$A$2:$A$${calcMax},${m},'Cálculo'!$C$2:$C$${calcMax},"${category}",'Cálculo'!$D$2:$D$${calcMax},"${shift}")`;
  const rowsTech=[9,11,13,15],rowsEnf=com?[21,23,25,27]:[20,22,24,26];components.push(...rowsTech,...rowsEnf);
  for(const m of months){const c=String.fromCharCode(67+m);
   for(const [category,rows]of [['TE',rowsTech],['ENF',rowsEnf]])['M','T','MT','N'].forEach((shift,i)=>{const r=rows[i],g=getGroup(m,category,shift);put(c+r,cs(m,category,shift,com?'O':'P'),g.reduce((a,g)=>a+(com?g.com:g.sem),0));put(c+(r+1),cs(m,category,shift,'Q'),g.reduce((a,g)=>a+g.available,0));});
  }
  for(const r of components)for(const rr of [r,r+1])put('P'+rr,`SUM(D${rr}:O${rr})`,months.reduce((a,m)=>a+values[String.fromCharCode(67+m)+rr],0));
  for(const c of months.map(m=>String.fromCharCode(67+m)).join('')+'P'){
   const sum=(dest,rows)=>put(c+dest,`SUM(${rows.map(r=>c+r).join(',')})`,rows.reduce((a,r)=>a+values[c+r],0));
   const rate=(dest,n,d)=>put(c+dest,`IF(${c}${d}=0,"",${c}${n}/${c}${d})`,values[c+d]>0?values[c+n]/values[c+d]:null);
   const diff=(dest,a,b)=>put(c+dest,`${c}${a}-${c}${b}`,values[c+a]-values[c+b]);
   sum(17,rowsTech);sum(18,rowsTech.map(r=>r+1));
   if(com){diff(19,18,17);rate(20,17,18);sum(29,rowsEnf);sum(30,rowsEnf.map(r=>r+1));diff(31,30,29);rate(32,29,30);sum(33,[19,31]);put(c+'34',`IF(${c}18+${c}30=0,"",(${c}17+${c}29)/(${c}18+${c}30))`,(values[c+'18']+values[c+'30'])>0?(values[c+'17']+values[c+'29'])/(values[c+'18']+values[c+'30']):null);}
   else{rate(19,17,18);sum(28,rowsEnf);sum(29,rowsEnf.map(r=>r+1));rate(30,28,29);put(c+'31',`IF(${c}18+${c}29=0,"",(${c}17+${c}28)/(${c}18+${c}29))`,(values[c+'18']+values[c+'29'])>0?(values[c+'17']+values[c+'28'])/(values[c+'18']+values[c+'29']):null);}
   [...rowsTech,...rowsEnf].forEach((r,i)=>rate((com?49:46)+i,r,r+1));
  }
  // Replace every existing formula in the populated report ranges, including shared children.
  await update(map.analysis[name],up);cache[name]=values;totalVals[name]=values;
 }
 const gr=Object.fromEntries(Array.from({length:13},(_,i)=>i+5).flatMap(r=>'ABCDE'.split('').map(c=>[c+r,null])));Object.assign(gr,{E4:'Horas previstas da equipe',A2:`Absenteísmo · ${state.sectorShort} · ${year}`,A19:`Detalhamento de ${MONTHS[selectedMonth-1]}/${year}`});
 for(const m of months){const r=months.indexOf(m)+5,c=String.fromCharCode(67+m),t=summaries[m-1].totals;gr[`A${r}`]=SHORT[m-1];gr[`B${r}`]=f(`${quote('TAXA COM INSS')}!${c}34`,t.rateCom);gr[`C${r}`]=f(`${quote('TAXA SEM INSS')}!${c}31`,t.rateSem);gr[`D${r}`]=f(`${quote('TAXA COM INSS')}!${c}17+${quote('TAXA COM INSS')}!${c}29`,t.com);gr[`E${r}`]=f(`${quote('TAXA COM INSS')}!${c}18+${quote('TAXA COM INSS')}!${c}30`,t.available);}
 const activeSummaries=months.map(m=>summaries[m-1]);const annualAvailable=activeSummaries.reduce((a,s)=>a+s.totals.available,0),annualCom=activeSummaries.reduce((a,s)=>a+s.totals.com,0),annualSem=activeSummaries.reduce((a,s)=>a+s.totals.sem,0);const totalRow=months.length+5,lastMonthRow=totalRow-1;gr['A'+totalRow]='Total do período';gr['D'+totalRow]=f(`SUM(D5:D${lastMonthRow})`,annualCom);gr['E'+totalRow]=f(`SUM(E5:E${lastMonthRow})`,annualAvailable);gr['B'+totalRow]=f(`IF(E${totalRow}=0,"",D${totalRow}/E${totalRow})`,annualAvailable>0?annualCom/annualAvailable:null);gr['C'+totalRow]=f(`${quote('TAXA SEM INSS')}!P31`,annualAvailable>0?annualSem/annualAvailable:null);
 const selected=summaries[selectedMonth-1],mc=String.fromCharCode(67+selectedMonth);
 ['falta','medica','gala','suspensao','inss','maternidade'].forEach((motive,i)=>{const r=22+i;gr[`B${r}`]=f(`SUMIFS('Ocorrências'!$N$2:$N$${eMax},'Ocorrências'!$B$2:$B$${eMax},${selectedMonth},'Ocorrências'!$I$2:$I$${eMax},"${motive}",'Ocorrências'!$H$2:$H$${eMax},"<>ADM")`,selected.totals.motiveHours[motive]);});
 gr.B32=f(`${quote('TAXA COM INSS')}!${mc}20`,cache['TAXA COM INSS'][mc+'20']);gr.C32=f(`${quote('TAXA SEM INSS')}!${mc}19`,cache['TAXA SEM INSS'][mc+'19']);gr.B33=f(`${quote('TAXA COM INSS')}!${mc}32`,cache['TAXA COM INSS'][mc+'32']);gr.C33=f(`${quote('TAXA SEM INSS')}!${mc}30`,cache['TAXA SEM INSS'][mc+'30']);
 await update(map.analysis['Gráficos'],gr);cache['Gráficos']=Object.fromEntries(Object.entries(gr).map(([a,v])=>[a,v&&typeof v==='object'?v.value:v]));['Faltas','Licença médica','Gala/Nojo/Paternidade','Suspensão','INSS','Maternidade'].forEach((v,i)=>cache['Gráficos']['A'+(22+i)]=v);Object.assign(cache['Gráficos'],{A32:'Técnicos e auxiliares',A33:'Enfermeiros',B4:'Com INSS',C4:'Sem INSS',B21:'Horas ausentes no mês',B31:'Com INSS',C31:'Sem INSS'});
 onProgress('Atualizando os gráficos editáveis…');
 // Read the completed source cells, including original chart labels and titles.
 for(const name of ['TAXA COM INSS','TAXA SEM INSS','Gráficos']){
  const d=parse(await zip.file(map.analysis[name]).async('string'));cache[name]={};
  for(const c of find(d,'c')){const t=c.getAttribute('t');cache[name][c.getAttribute('r')]=t==='inlineStr'?[...find(c,'t')].map(x=>x.textContent).join(''):(find(c,'v')[0]?.textContent??'');}
 }
 for(const path of Object.keys(zip.files).filter(p=>/\/charts\/chart\d+\.xml$/.test(p))){
  const d=parse(await zip.file(path).async('string'));
  for(const node of d.getElementsByTagNameNS(C,'f'))if(node.textContent.includes("'Gráficos'!"))node.textContent=node.textContent.replace(/(\$[ABC]\$)5:(\$[ABC]\$)16/g,(_,a,b)=>a+'5:'+b+(months.length+4));
  for(const ref of [...d.getElementsByTagNameNS(C,'numRef'),...d.getElementsByTagNameNS(C,'strRef')]){
   const formula=ref.getElementsByTagNameNS(C,'f')[0]?.textContent,match=formula?.match(/^'?([^']+)'?!\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/);if(!match)continue;
   const [,sheet,c1,r1,c2,r2]=match,vals=[];if(c2&&c2!==c1){const begin=colIndex(c1),end=colIndex(c2);for(let i=begin;i<=end;i++)vals.push(cache[sheet]?.[String.fromCharCode(64+i)+r1]??'');}else for(let r=+r1;r<=+(r2??r1);r++)vals.push(cache[sheet]?.[c1+r]??'');
   const numeric=ref.localName==='numRef',tag=numeric?'numCache':'strCache';let old=ref.getElementsByTagNameNS(C,tag)[0];if(old)old.remove();const nc=d.createElementNS(C,'c:'+tag);if(numeric){const format=d.createElementNS(C,'c:formatCode');format.textContent='General';nc.appendChild(format);}const cnt=d.createElementNS(C,'c:ptCount');cnt.setAttribute('val',String(vals.length));nc.appendChild(cnt);vals.forEach((value,i)=>{if(value===''||value===null)return;const pt=d.createElementNS(C,'c:pt');pt.setAttribute('idx',i);const v=d.createElementNS(C,'c:v');v.textContent=String(value);pt.appendChild(v);nc.appendChild(pt);});ref.appendChild(nc);
  }zip.file(path,xml(d));
 }
 const wb=parse(await zip.file('xl/workbook.xml').async('string'));for(const v of find(wb,'workbookView'))v.setAttribute('activeTab',String(selectedMonth-1));
 for(const dn of find(wb,'definedName')){if(dn.getAttribute('name')==='_xlnm.Print_Area'){const n=+dn.getAttribute('localSheetId');if(n<12)dn.textContent=`${quote(map.official[n].name)}!$A$1:$J$${Math.max(48,officialCounts[n]+8)}`;}}
 zip.file('xl/workbook.xml',xml(wb));
 await restrictWorkbook(zip,map,months,selectedMonth);
 return zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6},mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
