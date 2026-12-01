"""Combine native template parts and Artifact Tool-authored analysis sheets.
Original sheet layout, styles, logos and page settings are kept as native OOXML.
Only blank templates are shipped. No employee names or historical records.
"""
import argparse
import copy
import json
import re
import zipfile
from pathlib import Path
from lxml import etree as E
from form_layout import drawing_parts, format_form, form_layout, write_preview_assets

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path, help="Diretório dos dois anexos Excel originais")
parser.add_argument("analysis", type=Path, help="Arquivo de folhas de análise criado por build-report.mjs")
args = parser.parse_args()
MAIN='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
REL='http://schemas.openxmlformats.org/package/2006/relationships'
OFF='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
CT='http://schemas.openxmlformats.org/package/2006/content-types'
M='{' + MAIN + '}'
N={'m':MAIN}

def xml_bytes(element):
    return E.tostring(element, encoding="UTF-8", xml_declaration=True)


def read_sheet(book, path):
    sheet = E.fromstring(book.read(path))
    strings = list(E.fromstring(book.read("xl/sharedStrings.xml"))) if "xl/sharedStrings.xml" in book.namelist() else []
    for cell in sheet.iter(M + "c"):
        if cell.get("t") == "s":
            value = cell.find(M + "v")
            text = E.Element(M + "is")
            text.extend(copy.deepcopy(list(strings[int(value.text)])))
            cell.replace(value, text)
            cell.set("t", "inlineStr")
    for view in sheet.findall(f"{M}sheetViews/{M}sheetView"):
        view.attrib.pop("tabSelected", None)
    return sheet


def clear_inputs(sheet, is_form=False):
    for row in sheet.find(M + "sheetData"):
        number = int(row.get("r"))
        for cell in row.findall(M + "c"):
            col = cell.get("r").rstrip("0123456789")
            if is_form:
                clear = (13 <= number <= 20 and col not in {"A", "B", "C"}) or number == 22 or (number == 4 and col in {"D", "Q"})
            else:
                clear = number >= 9
            if clear:
                cell.attrib.pop("t", None)
                del cell[:]


def shift_styles(sheet, offset):
    for element in sheet.iter():
        attr = {M + "c": "s", M + "row": "s", M + "col": "style"}.get(element.tag)
        if attr and attr in element.attrib:
            element.set(attr, str(int(element.get(attr)) + offset))


base=zipfile.ZipFile(next(args.source.glob('FORM*.xlsx')))
official=zipfile.ZipFile(next(args.source.glob('Planilha*.xlsx')))
analysis=zipfile.ZipFile(args.analysis)
styles=E.fromstring(base.read('xl/styles.xml'))
def merge_styles(z):
 src=E.fromstring(z.read('xl/styles.xml')); offsets={}; num_map={}
 for kind in ['numFmts','fonts','fills','borders','cellStyleXfs','cellXfs','dxfs']:
  a=styles.find('m:'+kind,N);b=src.find('m:'+kind,N)
  if a is None:a=E.SubElement(styles,'{'+MAIN+'}'+kind,{'count':'0'})
  offsets[kind]=len(a)
  if b is None:continue
  for el in b:
   e=copy.deepcopy(el)
   if kind=='numFmts':
    old=int(e.get('numFmtId'));new=max([163]+[int(x.get('numFmtId')) for x in a])+1;num_map[old]=new;e.set('numFmtId',str(new))
   if kind in ['cellStyleXfs','cellXfs']:
    for attr,ref in [('fontId','fonts'),('fillId','fills'),('borderId','borders')]:
     if e.get(attr)is not None:e.set(attr,str(int(e.get(attr))+offsets[ref]))
    if e.get('numFmtId') and int(e.get('numFmtId')) in num_map:e.set('numFmtId',str(num_map[int(e.get('numFmtId'))]))
    if kind=='cellXfs' and e.get('xfId')is not None:e.set('xfId',str(int(e.get('xfId'))+offsets['cellStyleXfs']))
   a.append(e)
  a.set('count',str(len(a)))
 return offsets['cellXfs']
off_style=merge_styles(official);an_style=merge_styles(analysis)

form = read_sheet(base, "xl/worksheets/sheet12.xml")
layout = form_layout(form)
clear_inputs(form, is_form=True)
form.remove(form.find(M + "legacyDrawing"))
format_form(form, layout, styles)
form_xml = xml_bytes(form)
form_drawing, logo_relationships = map(xml_bytes, drawing_parts())
write_preview_assets(base, layout, ROOT)

parts={}
for p in base.namelist():
 if p in ['xl/sharedStrings.xml','xl/calcChain.xml','xl/workbook.xml','xl/_rels/workbook.xml.rels','[Content_Types].xml','xl/styles.xml','docProps/core.xml','docProps/app.xml'] or p.startswith('xl/comments'):continue
 data=base.read(p)
 if p.startswith('xl/worksheets/sheet') and p.endswith('.xml'):
  idx=int(re.search(r'sheet(\d+)',p)[1])
  if idx<=12:parts[p]=form_xml
  else:
   # Formula values are populated anew by the app.
   sheet=read_sheet(base,p)
   for cell in sheet.iter(M + "c"):
    if cell.find(M + "f") is not None:
     value=cell.find(M + "v")
     if value is None:value=E.SubElement(cell,M + "v")
     value.text="0"
    for value in cell.iter(M + "t"):
     if value.text == "Serviço de Educação Continuada":value.text=""
   legacy=sheet.find(M + "legacyDrawing")
   if legacy is not None:sheet.remove(legacy)
   parts[p]=xml_bytes(sheet)
 elif p.endswith('.rels'):
  xml=data.decode('utf-8-sig');xml=re.sub(r'<Relationship\b[^>]*Type="[^"]*/comments"[^>]*/>','',xml);parts[p]=xml.encode()
 elif p.startswith('xl/charts/'):
  xml=data.decode('utf-8-sig');xml=re.sub(r'(<c:pt\b[^>]*><c:v>)[^<]*(</c:v></c:pt>)',r'\g<1>0\2',xml);parts[p]=xml.encode()
 else:parts[p]=data

orig=read_sheet(official,'xl/worksheets/sheet10.xml')
clear_inputs(orig)
shift_styles(orig,off_style)
orig.find(M + "pageSetup").attrib.pop("{" + OFF + "}id", None)
orig_xml=xml_bytes(orig)
for m in range(1,13):
 parts[f'xl/worksheets/official{m}.xml']=orig_xml
 drawing_name=f"form-header-{m}.xml"
 rels=E.Element("{" + REL + "}Relationships", nsmap={None: REL})
 E.SubElement(rels, "{" + REL + "}Relationship", Id="rId1", Type=OFF + "/drawing", Target=f"../drawings/{drawing_name}")
 parts[f"xl/worksheets/_rels/sheet{m}.xml.rels"]=xml_bytes(rels)
 parts[f"xl/drawings/{drawing_name}"]=form_drawing
 parts[f"xl/drawings/_rels/{drawing_name}.rels"]=logo_relationships

for p in analysis.namelist():
 if not p.startswith('xl/') or p in ['xl/styles.xml','xl/workbook.xml','xl/sharedStrings.xml'] or p.startswith('xl/_rels/workbook') or p.startswith('xl/theme/'):continue
 data=analysis.read(p)
 if p.startswith('xl/worksheets/sheet')and p.endswith('.xml'):
  sheet=read_sheet(analysis,p)
  shift_styles(sheet,an_style)
  data=xml_bytes(sheet)
 if p.endswith('.rels'):
  data=re.sub(r'Target="/xl/', 'Target="/xl/addon/',data.decode('utf-8-sig')).encode()
 parts['xl/addon/'+p[3:]]=data
parts['xl/styles.xml']=xml_bytes(styles)
wb=E.fromstring(base.read('xl/workbook.xml'));sheets=wb.find('m:sheets',N);sheets.clear()
rels=E.fromstring(base.read('xl/_rels/workbook.xml.rels'))
for r in list(rels):
 if r.get('Type').endswith(('/worksheet','/sharedStrings','/calcChain')):rels.remove(r)
names=wb.find('m:definedNames',N)
if names is not None:wb.remove(names)
names=E.SubElement(wb,'{'+MAIN+'}definedNames')
for el in list(wb):
 if el.tag.split('}')[-1] in ['calcPr','revisionPtr','AlternateContent']:wb.remove(el)
E.SubElement(wb,'{'+MAIN+'}calcPr',{'calcId':'191029','fullCalcOnLoad':'1','forceFullCalc':'1'})
view=wb.find('m:bookViews/m:workbookView',N)
if view is not None:view.set('activeTab','0')
manifest={'official':[],'form':[],'analysis':{}}
def add(name,path,kind,index=None):
 i=len(sheets)+1;rid=f'rIdSheetNew{i}';E.SubElement(sheets,'{'+MAIN+'}sheet',{'name':name,'sheetId':str(i),'{'+OFF+'}id':rid});E.SubElement(rels,'{'+REL+'}Relationship',{'Id':rid,'Type':OFF+'/worksheet','Target':path[3:]})
 if kind=='analysis':manifest[kind][name]=path
 else:manifest[kind].append({'name':name,'path':path})
 if kind=='official':
  E.SubElement(names,'{'+MAIN+'}definedName',{'name':'_xlnm.Print_Titles','localSheetId':str(i-1)}).text=f"'{name}'!$1:$8"
 if kind in ['form','official']:
  E.SubElement(names,'{'+MAIN+'}definedName',{'name':'_xlnm.Print_Area','localSheetId':str(i-1)}).text=f"'{name}'!$A$1:${'J$48' if kind=='official' else 'AC$20'}"
short=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ']
months=['JANEIRO','FEVEREIRO','MARÇO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO']
for m in range(1,13):add('Diretoria '+short[m-1],f'xl/worksheets/official{m}.xml','official')
for m,name in enumerate(months,1):add(name,f'xl/worksheets/sheet{m}.xml','form')
for i,name in [(13,'TAXA COM INSS'),(14,'TAXA SEM INSS')]:add(name,f'xl/worksheets/sheet{i}.xml','analysis')
for i,name in enumerate(['Gráficos','Cálculo','Equipe','Ocorrências','Parâmetros'],1):add(name,f'xl/addon/worksheets/sheet{i}.xml','analysis')
parts['xl/workbook.xml']=xml_bytes(wb)
parts['xl/_rels/workbook.xml.rels']=xml_bytes(rels)
types=E.fromstring(base.read('[Content_Types].xml'))
for el in list(types):
 if el.get('PartName') in ['/xl/sharedStrings.xml','/xl/calcChain.xml','/docProps/core.xml','/docProps/app.xml'] or (el.get('PartName')or'').startswith('/xl/comments'):types.remove(el)
for m in range(1,13):
 E.SubElement(types,'{'+CT+'}Override',{'PartName':f'/xl/worksheets/official{m}.xml','ContentType':'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'})
 E.SubElement(types,'{'+CT+'}Override',{'PartName':f'/xl/drawings/form-header-{m}.xml','ContentType':'application/vnd.openxmlformats-officedocument.drawing+xml'})
atypes=E.fromstring(analysis.read('[Content_Types].xml'))
for el in atypes:
 p=el.get('PartName')
 if p and 'xl/addon/'+p[4:] in parts:
  e=copy.deepcopy(el);e.set('PartName','/xl/addon/'+p[4:]);types.append(e)
parts['[Content_Types].xml']=xml_bytes(types)
if '_rels/.rels' in parts:
 root=E.fromstring(parts['_rels/.rels'])
 for el in list(root):
  if 'docProps/' in el.get('Target',''):root.remove(el)
 parts['_rels/.rels']=xml_bytes(root)
with zipfile.ZipFile(ROOT/'report-template.xlsx','w',zipfile.ZIP_DEFLATED)as z:
 for p,data in parts.items():z.writestr(p,data)
(ROOT/'report-map.json').write_text(json.dumps(manifest,ensure_ascii=False))
print(json.dumps({'sheets':len(sheets),'parts':len(parts),'template_bytes':(ROOT/'report-template.xlsx').stat().st_size}))
