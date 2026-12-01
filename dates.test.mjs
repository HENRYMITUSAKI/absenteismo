import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,summarize,validateState,validateOccurrenceDates,occurrencesOverlap,formatOccurrenceDates}from'../core.js';

const month='2026-11';
const event=(extra={})=>({id:'event-1',month,staffId:'staff-1',motive:'medica',start:month+'-03',end:month+'-27',quantity:3,dates:[month+'-03',month+'-16',month+'-27'],...extra});
function stateWith(o){const state=initialState();state.teams[month]=[{id:'staff-1',name:'Profissional de teste',category:'TE',regime:'estado',shift:'dia',time:'07:00 às 19:00'}];state.occurrences=[o];return state;}

test('licenças em três datas distantes somam três plantões, mantendo o motivo médico',()=>{
 const o=event();validateOccurrenceDates(o);const s=summarize(stateWith(o),month);
 assert.equal(s.totals.com,36);assert.equal(s.totals.sem,36);assert.equal(s.groups.I.motives.medica,3);assert.equal(s.groups.I.motives.inss,0);assert.equal(s.totals.rateCom,0.3);
 assert.equal(formatOccurrenceDates(o),'03/11/2026; 16/11/2026; 27/11/2026');
});
test('datas sem plantão podem ter quantidade diferente da lista de atestados',()=>{
 const s=summarize(stateWith(event({quantity:2})),month);assert.equal(s.totals.com,24);
});
test('a verificação de duplicidade libera os dias entre atestados separados',()=>{
 const a=event(),gap={start:month+'-10',end:month+'-12'},collision={start:month+'-16',end:month+'-16'};
 assert.equal(occurrencesOverlap(a,gap),false);assert.equal(occurrencesOverlap(gap,a),false);
 assert.equal(occurrencesOverlap(a,collision),true);assert.equal(occurrencesOverlap(collision,a),true);
 assert.equal(occurrencesOverlap(a,event({dates:[month+'-10',month+'-20']})),false);
 assert.equal(occurrencesOverlap(a,event({dates:[month+'-10',month+'-16']})),true);
});
test('listas rejeitam data repetida, vazia, inválida e de outro mês',()=>{
 for(const dates of [[],[month+'-03',month+'-03'],[month+'-31'],['2026-12-01']])assert.throws(()=>validateOccurrenceDates(event({dates})));
 assert.throws(()=>validateOccurrenceDates(event({start:month+'-02'})));
});
test('backups antigos e novos preservam os registros ao restaurar',()=>{
 const old=event();delete old.dates;const oldState=stateWith(old);assert.deepEqual(validateState(JSON.parse(JSON.stringify(oldState))).occurrences[0],old);
 const latest=stateWith(event());assert.deepEqual(validateState(JSON.parse(JSON.stringify(latest))).occurrences[0].dates,latest.occurrences[0].dates);
});
