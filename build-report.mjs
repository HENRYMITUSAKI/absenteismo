import fs from 'node:fs/promises';
import path from 'node:path';
import {Workbook, SpreadsheetFile} from '@oai/artifact-tool';
const output=process.argv[2];
if(!output) throw Error('Informe o caminho do arquivo de análises .xlsx.');
await fs.mkdir(path.dirname(output),{recursive:true});
const wb=Workbook.create();
const headers={
 'Gráficos':['Mês','Com INSS','Sem INSS','Horas ausentes','Horas previstas da equipe'],
 'Cálculo':['Mês','Coluna FORM','Categoria','Turno','Profissionais','Horas nominais','Previstas (dias corridos)','Previstas (h)','Faltas','Licença médica','Gala/Nojo/Paternidade','Suspensão','INSS','Maternidade','Ausentes com INSS (h)','Ausentes sem INSS (h)','Horas previstas da equipe','Taxa com INSS','Taxa sem INSS'],
 'Equipe':['ID no mês','Mês','Nome','Categoria','Regime','Turno','Horário','Coluna FORM','Carga mensal (h)','Jornada diária (h)','Turno cálculo','Plantão'],
 'Ocorrências':['ID','Mês','ID profissional','Nome','Categoria','Regime','Turno','Coluna FORM','Motivo','Início / primeira data','Fim / última data','Dias/plantões perdidos','Jornada (h)','Horas não previstas','Dias corridos previstos','Horas previstas','Orientação','Descrição','Carga mensal (h)','Dias do mês','Turno cálculo','Datas separadas','Registro de datas','Plantão'],
 'Parâmetros':['Mês','Dias corridos','Dias úteis previstos','Estado 120h','FAJ 180h','Base duplo','Plantões adicionais','Horas por plantão','Duplo total (h)','Estado diário (h)','Jornada diária (h)']
};
for(const [name,h] of Object.entries(headers)) {
 const sh=wb.worksheets.add(name); sh.showGridLines=false;
 const end=String.fromCharCode(64+h.length);
 sh.getRange(`A1:${end}1`).values=[h];
 sh.getRange(`A1:${end}1`).format={fill:'#073B6A',font:{name:'Arial',bold:true,color:'#FFFFFF',size:10},rowHeight:32,wrapText:true};
 sh.getRange(`A:${end}`).format.columnWidth=19;
 sh.getRange(`A1:${end}1`).format.verticalAlignment='center';
 if(name!=='Gráficos') sh.freezePanes.freezeRows(1);
 if(name==='Ocorrências') {sh.getRange('J:K').setNumberFormat('dd/mm/yyyy');sh.getRange('L:P').setNumberFormat('0.00');sh.getRange('S:T').setNumberFormat('0.00');sh.getRange('D:D').format.columnWidth=36;sh.getRange('R:R').format.columnWidth=36;sh.getRange('V:V').format.columnWidth=44;sh.getRange('V:V').format.wrapText=true;}
 if(name==='Equipe'){sh.getRange('C:C').format.columnWidth=36;sh.getRange('I:J').setNumberFormat('0.00');}
 if(name==='Cálculo'){sh.getRange('F:H').setNumberFormat('0.00');sh.getRange('O:Q').setNumberFormat('0.00');sh.getRange('R:S').setNumberFormat('0.00%');}
}
const gr=wb.worksheets.getItem('Gráficos');
gr.getRange('A1:P1').clear({applyTo:'all'});
gr.getRange('A1').values=[['Instituto Dante Pazzanese de Cardiologia']];
gr.getRange('A2').values=[['Absenteísmo da equipe de enfermagem']];
gr.getRange('A2').format.font={name:'Arial',size:16,bold:true,color:'#073B6A'};
gr.getRange('A4:E4').values=[headers['Gráficos']];
gr.getRange('A4:E4').format={fill:'#073B6A',font:{name:'Arial',bold:true,color:'#FFFFFF'},rowHeight:26};
const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
gr.getRange('A5:E16').values=months.map(m=>[m,null,null,0,0]);
gr.getRange('B5:C17').setNumberFormat('0.00%');
gr.getRange('D5:E17').setNumberFormat('#,##0.00');
gr.getRange('A17').values=[['Ano']];
gr.getRange('D17:E17').formulas=[['=SUM(D5:D16)','=SUM(E5:E16)']];
gr.getRange('B17').formulas=[['=IF(E17=0,"",D17/E17)']];
gr.getRange('A17:E17').format.font={bold:true};
gr.getRange('A21:B21').values=[['Motivo','Horas ausentes no mês']];
gr.getRange('A22:B27').values=['Faltas','Licença médica','Gala/Nojo/Paternidade','Suspensão','INSS','Maternidade'].map(m=>[m,0]);
gr.getRange('A31:C31').values=[['Categoria','Com INSS','Sem INSS']];
gr.getRange('A32:C33').values=[['Técnicos e auxiliares',null,null],['Enfermeiros',null,null]];
gr.getRange('B32:C33').setNumberFormat('0.00%');
gr.getRange('A21:B21').format={fill:'#073B6A',font:{bold:true,color:'#FFFFFF'},rowHeight:26};
gr.getRange('A31:C31').format={fill:'#073B6A',font:{bold:true,color:'#FFFFFF'},rowHeight:26};
gr.getRange('A:A').format.columnWidth=27; gr.getRange('B:E').format.columnWidth=19;
for (const [type,range,start,end,title] of [
 ['line','A4:C16','G4','P17','Evolução mensal da taxa de absenteísmo'],
 ['bar','A21:B27','G20','P33','Horas ausentes por motivo'],
 ['bar','A31:C33','G36','P49','Taxa por categoria profissional']
]) {
 const chart=gr.charts.add(type,gr.getRange(range)); chart.setPosition(start,end); chart.title=title;
 chart.titleTextStyle.fontSize=13;chart.titleTextStyle.typeface='Arial';
 chart.yAxis={numberFormatCode:title.startsWith('Horas')?'0':'0.0%',numberFormatSourceLinked:false,textStyle:{fontSize:11,typeface:'Arial'}};
 chart.xAxis={axisType:'textAxis',textStyle:{fontSize:11,typeface:'Arial'}};
 chart.legend={position:'bottom',textStyle:{typeface:'Arial',fontSize:11}};
 chart.series.items.forEach((s,i)=>{s.fill=i?'#76A1BE':'#226A9F';if(type==='line')s.line={fill:i?'#76A1BE':'#226A9F',style:'solid',width:2};});
}
wb.recalculate();
const err=await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?',options:{useRegex:true,maxResults:10},maxChars:1000}); console.log(err.ndjson);
await (await SpreadsheetFile.exportXlsx(wb)).save(output);
