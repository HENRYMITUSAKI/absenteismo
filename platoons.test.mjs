import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,summarize,validateState,validatePlatoon,reportMonths} from '../core.js';
const month='2026-11';
const person=(id,category,platoon,extra={})=>({id,name:id,category,platoon,regime:'estado',shift:platoon?.startsWith('noturno')?'impar':'dia',time:'07:00 às 19:00',...extra});
const occurrence=(staffId,motive,quantity=1,extra={})=>({id:staffId+'-'+motive,month,staffId,motive,quantity,start:month+'-01',end:month+'-01',...extra});
function fixture(){const s=initialState();s.teams[month]=[person('tech','TE','diurnoA'),person('aux','AE','diurnoA'),person('nurse','ENF','noturnoB'),person('legacy','TE',undefined),person('admin','ADM','diurnoB')];s.occurrences=[occurrence('tech','ferias',0,{end:month+'-15'}),occurrence('tech','medica'),occurrence('aux','inss',2),occurrence('nurse','maternidade'),occurrence('legacy','falta'),occurrence('admin','falta')];return s;}
test('categorias e plantões usam as próprias horas previstas e excluem ADM',()=>{
 const s=summarize(fixture(),month);assert.equal(s.totals.people,4);assert.equal(s.totals.available,420);assert.equal(s.totals.com,60);assert.equal(s.totals.sem,24);
 assert.equal(s.categoryGroups.TE.people,2);assert.equal(s.categoryGroups.AE.people,1);assert.equal(s.categoryGroups.ENF.people,1);
 assert.equal(s.categoryPlatoons.TE.diurnoA.available,60);assert.equal(s.categoryPlatoons.TE.diurnoA.rateCom,.2);assert.equal(s.categoryPlatoons.AE.diurnoA.rateSem,0);
 assert.equal(s.platoonGroups.diurnoA.available,180);assert.equal(s.platoonGroups.diurnoA.rateCom,.2);assert.equal(s.platoonGroups.unassigned.people,1);
 for(const field of ['people','nominal','available','com','sem']){assert.equal(Object.values(s.categoryGroups).reduce((a,g)=>a+g[field],0),s.totals[field]);assert.equal(Object.values(s.platoonGroups).reduce((a,g)=>a+g[field],0),s.totals[field]);}
});
test('alterar A/B move os indicadores sem alterar os valores da FORM',()=>{
 const s=fixture(),before=summarize(s,month);s.teams[month][0].platoon='diurnoB';const after=summarize(s,month);assert.deepEqual(after.groups,before.groups);assert.deepEqual(after.totals,before.totals);assert.equal(after.categoryPlatoons.TE.diurnoB.com,12);assert.equal(after.categoryPlatoons.TE.diurnoA.people,0);
});
test('backup preserva plantões e mantém cadastros antigos sem presumir A/B',()=>{
 const restored=validateState(JSON.parse(JSON.stringify(fixture())));assert.equal(restored.teams[month][0].platoon,'diurnoA');assert.equal(restored.teams[month][3].platoon,undefined);assert.equal(summarize(restored,month).platoonGroups.unassigned.people,1);
});
test('A/B é independente de noite par ou ímpar e rejeita turno incompatível',()=>{
 for(const shift of ['par','impar'])for(const platoon of ['noturnoA','noturnoB'])assert.doesNotThrow(()=>validatePlatoon(person('n','ENF',platoon,{shift})));
 assert.throws(()=>validatePlatoon(person('n','ENF','diurnoA',{shift:'par'})));assert.throws(()=>validatePlatoon(person('n','ENF','noturnoA',{regime:'diario'})));assert.throws(()=>validatePlatoon(person('n','ENF','invalido')));
});
test('grupos vazios ou integralmente em férias ficam sem taxa',()=>{
 const s=initialState();s.teams[month]=[person('t','TE','diurnoA')];s.occurrences=[occurrence('t','ferias',0,{end:month+'-30'})];const out=summarize(s,month);assert.equal(out.platoonGroups.diurnoA.available,0);assert.equal(out.platoonGroups.diurnoA.rateCom,null);assert.equal(out.categoryGroups.AE.rateCom,null);
});
test('relatórios começam em novembro de 2026 e seguem completos nos anos posteriores',()=>{assert.deepEqual(reportMonths(2025),[]);assert.deepEqual(reportMonths(2026),[11,12]);assert.deepEqual(reportMonths(2027),[1,2,3,4,5,6,7,8,9,10,11,12]);});
