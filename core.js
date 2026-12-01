export const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
export const MONTH_KEYS=['JANEIRO','FEVEREIRO','MARÇO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];
export const SHORT=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
export const REGIMES={estado:{label:'Estado · 120h/mês',code:'E'},faj:{label:'FAJ · 180h/mês',code:'F'},duplo:{label:'Duplo vínculo · 120h + 3 plantões',code:'E+F'},diario:{label:'Estado diário · 8h/dia',code:'E'}};
export const SHIFTS={manha:'Manhã',tarde:'Tarde',dia:'Diurno · 12h',impar:'Noite ímpar',par:'Noite par'};
export const CATEGORIES={TE:'Técnicos de enfermagem',AE:'Auxiliares de enfermagem',ENF:'Enfermeiros',ADM:'Administrativos'};
export const PLATOONS={diurnoA:'Plantão Diurno A',diurnoB:'Plantão Diurno B',noturnoA:'Plantão Noturno A',noturnoB:'Plantão Noturno B'};
export const FIRST_MONTH='2026-11';
export function reportMonths(year){return Array.from({length:12},(_,i)=>i+1).filter(m=>monthKey(year,m)>=FIRST_MONTH);}
export function platoonKey(p){return Object.hasOwn(PLATOONS,p.platoon??'')?p.platoon:'unassigned';}
export function platoonLabel(p){return PLATOONS[platoonKey(p)]??'Plantão não informado';}
export function validatePlatoon(p){if(p.platoon!=null&&p.platoon!==''&&!Object.hasOwn(PLATOONS,p.platoon))throw Error('Plantão inválido. Escolha Diurno A/B ou Noturno A/B.');if(platoonKey(p)==='unassigned')return;const night=['impar','par'].includes(p.shift)&&p.regime!=='diario';if(p.platoon.startsWith('noturno')!==night)throw Error('O plantão deve corresponder ao turno diurno ou noturno da jornada.');}
export const MOTIVES={ferias:{label:'Férias / Licença-prêmio',row:14,planned:true},falta:{label:'Falta injustificada',row:15},medica:{label:'Licença médica até 15 dias',row:16},gala:{label:'Gala / Nojo / Paternidade',row:17},suspensao:{label:'Suspensão',row:18},inss:{label:'INSS acima de 15 dias',row:19},maternidade:{label:'Licença-maternidade',row:20}};
export const COLS=['D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','AA','AB','AC'];
export const COLUMN_GROUPS={D:['TE','M'],E:['TE','M'],F:['TE','M'],G:['TE','T'],H:['TE','T'],I:['TE','MT'],J:['TE','MT'],K:['TE','N'],L:['TE','N'],M:['TE','N'],N:['TE','N'],O:['TE','N'],P:['TE','N'],Q:['ENF','M'],R:['ENF','M'],S:['ENF','M'],T:['ENF','T'],U:['ENF','T'],V:['ENF','MT'],W:['ENF','MT'],X:['ENF','N'],Y:['ENF','N'],Z:['ENF','N'],AA:['ENF','N'],AB:['ENF','N'],AC:['ENF','N']};
export const BUCKETS=[...COLS.map(c=>({id:c,column:c,category:COLUMN_GROUPS[c][0],shift:COLUMN_GROUPS[c][1]})),...['F','S'].flatMap(column=>['T','MT'].map(shift=>({id:column+'_'+shift,column,category:column==='F'?'TE':'ENF',shift})))];
export function summaryShift(staff){return staff.regime==='diario'?'M':({manha:'M',tarde:'T',dia:'MT',impar:'N',par:'N'})[staff.shift];}
export const id=()=>globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2)+Date.now();
export const num=(v)=>Number(v)||0;
export function daysInMonth(year,month){return new Date(Date.UTC(year,month,0)).getUTCDate();}
export function weekdays(year,month){let n=0;for(let d=1;d<=daysInMonth(year,month);d++){const w=new Date(Date.UTC(year,month-1,d)).getUTCDay();if(w!==0&&w!==6)n++;}return n;}
export function monthKey(year,month){return `${year}-${String(month).padStart(2,'0')}`;}
export function config(state,key){const [y,m]=key.split('-').map(Number);return {days:daysInMonth(y,m),workdays:state.settings?.[key]?.workdays??weekdays(y,m),plantao:12,base:120,faj:180};}
export function workload(staff,cfg){if(staff.regime==='estado')return 120;if(staff.regime==='faj')return 180;if(staff.regime==='duplo')return 120+3*cfg.plantao;return cfg.workdays*8;}
export function shiftHours(staff){return staff.regime==='diario'?8:staff.shift==='manha'||staff.shift==='tarde'?6:12;}
export function formColumn(staff){if(staff.category==='ADM')return null;const e=staff.category==='ENF';
 if(staff.regime==='diario'||(staff.regime==='duplo'&&!['impar','par'].includes(staff.shift)))return e?'S':'F';
 const index=staff.regime==='faj'?1:staff.regime==='duplo'?2:0;
 const maps=e?{manha:['Q','R','S'],tarde:['T','U','S'],dia:['V','W','S'],impar:['X','Y','Z'],par:['AA','AB','AC']}:{manha:['D','E','F'],tarde:['G','H','F'],dia:['I','J','F'],impar:['K','L','M'],par:['N','O','P']};return maps[staff.shift]?.[index]??null;
}
export function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s??''))return false;const d=new Date(s+'T12:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===s;}
export function calendarDays(start,end){return Math.round((new Date(end+'T12:00:00Z')-new Date(start+'T12:00:00Z'))/86400000)+1;}
export function supportsSeparateDates(motive){return ['medica','falta'].includes(motive);}
export function separateDates(o){return Array.isArray(o.dates)&&o.dates.length?o.dates.slice().sort():null;}
export function formatOccurrenceDates(o){const date=s=>s.split('-').reverse().join('/'),dates=separateDates(o);return dates?dates.map(date).join('; '):o.start===o.end?date(o.start):`${date(o.start)} a ${date(o.end)}`;}
export function occurrencesOverlap(a,b){const ad=separateDates(a),bd=separateDates(b);if(ad&&bd)return ad.some(d=>bd.includes(d));if(ad)return ad.some(d=>d>=b.start&&d<=b.end);if(bd)return bd.some(d=>d>=a.start&&d<=a.end);return a.start<=b.end&&a.end>=b.start;}
export function validateOccurrenceDates(o){
 if(!validDate(o.start)||!validDate(o.end)||o.end<o.start||o.start.slice(0,7)!==o.month||o.end.slice(0,7)!==o.month)throw Error('Informe datas válidas dentro do mês selecionado. Divida afastamentos que atravessam meses.');
 if(o.dates!==undefined){if(!supportsSeparateDates(o.motive)||!Array.isArray(o.dates)||!o.dates.length||o.dates.length>31||new Set(o.dates).size!==o.dates.length||o.dates.some(d=>!validDate(d)||d.slice(0,7)!==o.month))throw Error('Selecione datas diferentes e válidas dentro do mês para a falta ou licença médica.');const dates=separateDates(o);if(o.start!==dates[0]||o.end!==dates.at(-1))throw Error('A primeira e a última data devem corresponder às datas selecionadas.');}
 return o;
}
export function occurrencesFor(state,key){return state.occurrences.filter(o=>o.month===key);}
export function occurrenceHours(o,staff){return MOTIVES[o.motive]?.planned?0:num(o.quantity)*shiftHours(staff);}
export function summarize(state,key){const cfg=config(state,key),team=state.teams[key]??[],events=occurrencesFor(state,key),issues=[];
 const detail=()=>({people:0,nominal:0,plannedHours:0,com:0,sem:0});
 const categoryGroups=Object.fromEntries(['TE','AE','ENF'].map(c=>[c,detail()])),platoonGroups=Object.fromEntries([...Object.keys(PLATOONS),'unassigned'].map(p=>[p,detail()])),categoryPlatoons=Object.fromEntries(['TE','AE','ENF'].map(c=>[c,Object.fromEntries(Object.keys(platoonGroups).map(p=>[p,detail()]))]));
 const groups=Object.fromEntries(COLS.map(c=>[c,{column:c,category:COLUMN_GROUPS[c][0],shift:COLUMN_GROUPS[c][1],people:0,nominal:0,plannedDays:0,plannedHours:0,com:0,sem:0,motives:Object.fromEntries(Object.keys(MOTIVES).map(k=>[k,0])),motiveHours:Object.fromEntries(Object.keys(MOTIVES).map(k=>[k,0]))}]));
 const buckets=Object.fromEntries(BUCKETS.map(b=>[b.id,{...b,people:0,nominal:0,plannedDays:0,plannedHours:0,com:0,sem:0,motives:Object.fromEntries(Object.keys(MOTIVES).map(k=>[k,0]))}]));
 const totals={people:0,nominal:0,planned:0,com:0,sem:0,motiveHours:Object.fromEntries(Object.keys(MOTIVES).map(k=>[k,0]))};
 for(const p of team){const col=formColumn(p);if(!col)continue;totals.people++;const g=groups[col],b=Object.values(buckets).find(b=>b.column===col&&b.shift===summaryShift(p)),nominal=workload(p,cfg);g.people++;g.nominal+=nominal;b.people++;b.nominal+=nominal;totals.nominal+=nominal;
  const pe=events.filter(o=>o.staffId===p.id);let plannedDays=0,absent=0,absentSem=0;
  for(const o of pe){if(!MOTIVES[o.motive])continue;if(MOTIVES[o.motive].planned){const days=calendarDays(o.start,o.end),hours=nominal*days/cfg.days;g.plannedDays+=days;g.plannedHours+=hours;b.plannedDays+=days;b.plannedHours+=hours;totals.planned+=hours;plannedDays+=days;}else{const hours=occurrenceHours(o,p);g.motives[o.motive]+=num(o.quantity);b.motives[o.motive]+=num(o.quantity);g.motiveHours[o.motive]+=hours;g.com+=hours;b.com+=hours;totals.com+=hours;totals.motiveHours[o.motive]+=hours;absent+=hours;if(!['inss','maternidade'].includes(o.motive)){g.sem+=hours;b.sem+=hours;totals.sem+=hours;absentSem+=hours;}}}
  for(const d of [categoryGroups[p.category],platoonGroups[platoonKey(p)],categoryPlatoons[p.category][platoonKey(p)]]){d.people++;d.nominal+=nominal;d.plannedHours+=nominal*plannedDays/cfg.days;d.com+=absent;d.sem+=absentSem;}
  if(plannedDays>cfg.days)issues.push(`${p.name}: os afastamentos previstos ultrapassam os dias do mês.`);
  if(absent>nominal-nominal*plannedDays/cfg.days+0.00001)issues.push(`${p.name}: as horas ausentes ultrapassam a carga disponível.`);
 }
 for(const o of events)if(!team.some(p=>p.id===o.staffId))issues.push('Há uma ocorrência sem profissional cadastrado neste mês.');
 totals.available=totals.nominal-totals.planned;totals.rateCom=totals.available>0?totals.com/totals.available:null;totals.rateSem=totals.available>0?totals.sem/totals.available:null;
 for(const g of Object.values(groups)){g.available=g.nominal-g.plannedHours;g.rateCom=g.available>0?g.com/g.available:null;g.rateSem=g.available>0?g.sem/g.available:null;}
 for(const b of Object.values(buckets)){b.available=b.nominal-b.plannedHours;b.rateCom=b.available>0?b.com/b.available:null;b.rateSem=b.available>0?b.sem/b.available:null;}
 for(const d of [...Object.values(categoryGroups),...Object.values(platoonGroups),...Object.values(categoryPlatoons).flatMap(Object.values)]){d.available=d.nominal-d.plannedHours;d.rateCom=d.available>0?d.com/d.available:null;d.rateSem=d.available>0?d.sem/d.available:null;}
 return {cfg,team,events,groups,buckets,totals,issues,categoryGroups,platoonGroups,categoryPlatoons};
}
export function annual(state,year){return MONTHS.map((_,i)=>summarize(state,monthKey(year,i+1)));}
export function initialState(){return {version:1,sector:'Unidade Cardiológica Geral',sectorShort:'UCG',teams:{},occurrences:[],settings:{},updatedAt:null};}
export function validateState(s){if(s?.version!==1||!s.teams||typeof s.teams!=='object'||Array.isArray(s.teams)||!Array.isArray(s.occurrences)||s.occurrences.length>50000)throw Error('Este arquivo não é um backup válido do app.');
 const ids=new Set();for(const [key,team]of Object.entries(s.teams)){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)||!Array.isArray(team)||team.length>3000)throw Error('Equipe ou período inválido no backup.');for(const p of team){if(!p.id||ids.has(p.id)||!p.name?.trim()||!['ENF','TE','AE','ADM'].includes(p.category)||!REGIMES[p.regime]||!SHIFTS[p.shift])throw Error('Cadastro de profissional inválido no backup.');validatePlatoon(p);ids.add(p.id);}}
 for(const o of s.occurrences){const p=(s.teams[o.month]??[]).find(p=>p.id===o.staffId);if(!p||!MOTIVES[o.motive]||(!MOTIVES[o.motive].planned&&(!(Number(o.quantity)>0)||!Number.isFinite(Number(o.quantity)))))throw Error('Ocorrência inválida no backup.');validateOccurrenceDates(o);}
 for(const [key,c]of Object.entries(s.settings??{})){if(c.workdays!==undefined&&(!Number.isInteger(c.workdays)||c.workdays<0||c.workdays>31))throw Error('Dias úteis inválidos no backup.');}
 return {...initialState(),...s};
}
export function demoState(year){const s=initialState();s.sector='Unidade de demonstração';s.sectorShort='DEMO';
 for(const m of reportMonths(year)){const key=monthKey(year,m),people=[];for(let i=0;i<18;i++){const shift=i%4===3?'manha':i%3===0?'dia':i%3===1?'impar':'par';people.push({id:`demo-${m}-${i}`,name:`Profissional exemplo ${String(i+1).padStart(2,'0')}`,category:i<5?'ENF':i%3===0?'AE':'TE',regime:i%4===0?'estado':i%4===1?'faj':i%4===2?'duplo':'diario',shift,platoon:(['impar','par'].includes(shift)?'noturno':'diurno')+(i%2?'B':'A'),time:i%4===3?'07:00 às 15:00':i%3===0?'07:00 às 19:00':'19:00 às 07:00'});}s.teams[key]=people;
 for(let i=0;i<(m%3)+3;i++){let d=4+i*3;s.occurrences.push({id:`demo-ev-${m}-${i}`,month:key,staffId:people[i].id,motive:i===0?'inss':i%3===0?'falta':'medica',start:`${key}-${String(d).padStart(2,'0')}`,end:`${key}-${String(d+1).padStart(2,'0')}`,quantity:i===0?2:1,orientation:'',description:''});}
 }return s;
}
