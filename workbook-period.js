const M='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const R='http://schemas.openxmlformats.org/package/2006/relationships';
const O='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const parse=text=>new DOMParser().parseFromString(text,'application/xml');
const serialize=doc=>new XMLSerializer().serializeToString(doc);
const nodes=(root,ns,name)=>[...root.getElementsByTagNameNS(ns,name)];
const colNumber=address=>address.match(/^[A-Z]+/)[0].split('').reduce((sum,c)=>sum*26+c.charCodeAt(0)-64,0);
function resolve(source,target){const path=target.startsWith('/')?target:source.slice(0,source.lastIndexOf('/')+1)+target,out=[];for(const part of path.split('/')){if(part==='..')out.pop();else if(part&&part!=='.')out.push(part);}return out.join('/');}
function relationshipsPath(part){if(!part)return '_rels/.rels';const slash=part.lastIndexOf('/');return part.slice(0,slash+1)+'_rels/'+part.slice(slash+1)+'.rels';}

// Keep only the reporting months, while preserving the original print layouts and drawings.
export async function restrictWorkbook(zip,map,months,selectedMonth){
 const wb=parse(await zip.file('xl/workbook.xml').async('string'));
 const rels=parse(await zip.file('xl/_rels/workbook.xml.rels').async('string'));
 const keepNames=new Set(months.flatMap(m=>[map.official[m-1].name,map.form[m-1].name]));
 const monthlyNames=new Set([...map.official,...map.form].map(s=>s.name)),indexMap=new Map(),kept=[];
 nodes(wb,M,'sheet').forEach((sheet,oldIndex)=>{
  const name=sheet.getAttribute('name');
  if(monthlyNames.has(name)&&!keepNames.has(name)){
   const id=sheet.getAttributeNS(O,'id');sheet.remove();
   for(const rel of nodes(rels,R,'Relationship'))if(rel.getAttribute('Id')===id)rel.remove();
  }else{indexMap.set(oldIndex,kept.length);kept.push(sheet);}
 });
 for(const item of nodes(wb,M,'definedName')){
  if(!item.hasAttribute('localSheetId'))continue;const old=+item.getAttribute('localSheetId');
  if(indexMap.has(old))item.setAttribute('localSheetId',indexMap.get(old));else item.remove();
 }
 for(const view of nodes(wb,M,'workbookView')){view.setAttribute('activeTab',months.indexOf(selectedMonth));view.setAttribute('firstSheet','0');}
 for(const rel of nodes(rels,R,'Relationship'))if(rel.getAttribute('Type').endsWith('/calcChain'))rel.remove();
 zip.file('xl/workbook.xml',serialize(wb));zip.file('xl/_rels/workbook.xml.rels',serialize(rels));
 if(months[0]>1){
  // Earlier columns contain no records and stay outside the visible annual report.
  const firstColumn=months[0]+3;
  for(const name of ['TAXA COM INSS','TAXA SEM INSS']){
   const path=map.analysis[name],doc=parse(await zip.file(path).async('string'));
   for(const cell of nodes(doc,M,'c'))if(colNumber(cell.getAttribute('r'))>=4&&colNumber(cell.getAttribute('r'))<firstColumn){while(cell.firstChild)cell.removeChild(cell.firstChild);cell.removeAttribute('t');}
   for(const col of nodes(doc,M,'col')){
    const a=+col.getAttribute('min'),b=+col.getAttribute('max');if(b<4||a>=firstColumn)continue;
    for(const [start,end,hidden]of [[a,Math.min(b,3),false],[Math.max(a,4),Math.min(b,firstColumn-1),true],[Math.max(a,firstColumn),b,false]]){
     if(start>end)continue;const part=col.cloneNode(true);part.setAttribute('min',start);part.setAttribute('max',end);if(hidden)part.setAttribute('hidden','1');col.parentNode.insertBefore(part,col);
    }col.remove();
   }
   zip.file(path,serialize(doc));
  }
  const path=map.analysis['Parâmetros'],doc=parse(await zip.file(path).async('string'));
  for(const row of nodes(doc,M,'row'))if(+row.getAttribute('r')>=2&&+row.getAttribute('r')<months[0]+1)row.remove();
  zip.file(path,serialize(doc));
 }
 // Remove unused monthly worksheets, their private drawings, and unused package parts.
 const reachable=new Set(['[Content_Types].xml']),queue=[''];
 while(queue.length){const part=queue.pop();if(part&&reachable.has(part))continue;if(part)reachable.add(part);const path=relationshipsPath(part);if(!zip.file(path))continue;reachable.add(path);const doc=parse(await zip.file(path).async('string'));
  for(const rel of nodes(doc,R,'Relationship'))if(rel.getAttribute('TargetMode')!=='External')queue.push(resolve(part,rel.getAttribute('Target').split('#')[0]));
 }
 for(const path of Object.keys(zip.files))if(!zip.files[path].dir&&!reachable.has(path))zip.remove(path);
 const types=parse(await zip.file('[Content_Types].xml').async('string'));
 for(const item of [...types.documentElement.children])if(item.localName==='Override'&&!zip.file(item.getAttribute('PartName').replace(/^\//,'')))item.remove();
 zip.file('[Content_Types].xml',serialize(types));
 if(zip.file('docProps/app.xml')){
  const path='docProps/app.xml',doc=parse(await zip.file(path).async('string'));
  const titles=[...doc.getElementsByTagName('*')].find(n=>n.localName==='TitlesOfParts');
  const vector=titles?.firstElementChild;if(vector){while(vector.firstChild)vector.removeChild(vector.firstChild);vector.setAttribute('size',kept.length);for(const sheet of kept){const n=doc.createElementNS(vector.namespaceURI,'vt:lpstr');n.textContent=sheet.getAttribute('name');vector.appendChild(n);}}
  const headings=[...doc.getElementsByTagName('*')].find(n=>n.localName==='HeadingPairs');
  if(headings)for(const n of headings.getElementsByTagName('*'))if(n.localName==='i4')n.textContent=String(kept.length);
  zip.file(path,serialize(doc));
 }
}
