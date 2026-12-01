"""Prepare the monthly FORM using the institutional workbook's December layout."""

import json
from string import ascii_uppercase
from lxml import etree as E

MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/package/2006/relationships"
OFF = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
DRAWING = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"
DRAWING_MAIN = "http://schemas.openxmlformats.org/drawingml/2006/main"

M = "{" + MAIN + "}"
R = "{" + OFF + "}"
D = "{" + DRAWING + "}"
A = "{" + DRAWING_MAIN + "}"
COLS = [*ascii_uppercase, "AA", "AB", "AC"]
OPTIONAL_COLUMN = "AA"
LOGOS = (
    ("Brasão do Estado de São Paulo", "image1.png", "form-brasao-sp.png", 0, 12, 65, 58, 7),
    ("Instituto Dante Pazzanese de Cardiologia", "image2.png", "form-logo-dante.png", 28, 23, 43, 46, 13),
)


def form_layout(sheet):
    values = {cell.get("r"): "".join(cell.itertext()).strip() for cell in sheet.iter(M + "c")}
    merges = [cell.get("ref").split(":") for cell in sheet.find(M + "mergeCells")]
    period_ends = {start[:-2]: end[:-2] for start, end in merges if start.endswith("11") and end.endswith("11")}
    header = sheet.findtext(f"{M}headerFooter/{M}oddHeader").split("&C", 1)[1].split("&R", 1)[0]
    contact, revision = sheet.findtext(f"{M}headerFooter/{M}oddFooter").removeprefix("&C").split("&R", 1)

    widths = dict.fromkeys(COLS, float(sheet.find(M + "sheetFormatPr").get("defaultColWidth")))
    for col in sheet.find(M + "cols"):
        for name in COLS[int(col.get("min")) - 1:int(col.get("max"))]:
            widths[name] = round(float(col.get("width")), 2)

    categories = []
    for first, last in (("D", "P"), ("Q", "AC")):
        periods = []
        index = COLS.index(first)
        while index <= COLS.index(last):
            col = COLS[index]
            end = COLS.index(period_ends.get(col, col))
            periods.append({
                "label": values[f"{col}11"],
                "hours": [[name, values[f"{name}12"]] for name in COLS[index:end + 1]],
            })
            index = end + 1
        categories.append({"label": values[f"{first}10"], "periods": periods})
    return {
        "header": header.splitlines(),
        "contact": contact.strip(),
        "revision": revision.rsplit("&9", 1)[-1].strip(),
        "title": values["A8"],
        "sector": values["C4"],
        "month": values["N4"],
        "category": values["A10"],
        "period": values["A11"],
        "people": values["A13"],
        "planned": values["A14"],
        "unplanned": values["A15"],
        "rows": {row: values[f"C{row}"] for row in range(14, 21)},
        "optionalColumn": OPTIONAL_COLUMN,
        "widths": widths,
        "categories": categories,
    }


def header_style(styles):
    fonts = styles.find(M + "fonts")
    font_id = len(fonts)
    font = E.SubElement(fonts, M + "font")
    for tag, attrs in [
        ("b", {}), ("sz", {"val": "9"}), ("color", {"rgb": "FF000000"}), ("name", {"val": "Arial"}),
    ]:
        E.SubElement(font, M + tag, attrs)
    fonts.set("count", str(len(fonts)))

    formats = styles.find(M + "cellXfs")
    index = len(formats)
    style = E.SubElement(formats, M + "xf", {
        "numFmtId": "0", "fontId": str(font_id), "fillId": "0", "borderId": "0",
        "xfId": "0", "applyFont": "1", "applyAlignment": "1",
    })
    E.SubElement(style, M + "alignment", horizontal="center", vertical="center", wrapText="1")
    formats.set("count", str(len(formats)))
    return str(index)


def format_form(sheet, layout, styles):
    # The template uses a print header. Cells and sheet drawings are visible in the
    # worksheet as well as in print, including in viewers without VML header support.
    header = sheet.find(f"{M}sheetData/{M}row/{M}c[@r='A1']")
    header.set("s", header_style(styles))
    header.set("t", "inlineStr")
    E.SubElement(E.SubElement(header, M + "is"), M + "t").text = "\n".join(layout["header"])
    rows = sheet.find(M + "sheetData")
    for i, height in enumerate((28, 40, 30), 1):
        row = rows.find(f"{M}row[@r='{i}']")
        row.set("ht", str(height))
        row.set("customHeight", "1")
    merges = sheet.find(M + "mergeCells")
    E.SubElement(merges, M + "mergeCell", ref="A1:AC2")
    merges.set("count", str(len(merges)))
    view = sheet.find(f"{M}sheetViews/{M}sheetView")
    view.set("showZeros", "0")
    view.set("showGridLines", "0")
    view.attrib.pop("topLeftCell", None)

    properties = sheet.find(M + "sheetPr")
    if properties is None:
        properties = E.Element(M + "sheetPr")
        sheet.insert(0, properties)
    E.SubElement(properties, M + "pageSetUpPr", fitToPage="1")
    margins = sheet.find(M + "pageMargins")
    margins.set("top", "0.27")
    print_options = E.Element(M + "printOptions", horizontalCentered="1")
    sheet.insert(sheet.index(margins), print_options)
    setup = sheet.find(M + "pageSetup")
    setup.attrib.pop("scale", None)
    setup.attrib.pop(R + "id", None)
    setup.set("fitToWidth", "1")
    setup.set("fitToHeight", "1")

    header_footer = sheet.find(M + "headerFooter")
    header_footer.remove(header_footer.find(M + "oddHeader"))
    drawing = E.Element(M + "drawing", {R + "id": "rId1"})
    sheet.replace(sheet.find(M + "legacyDrawingHF"), drawing)


def drawing_parts():
    """Return the header drawing and its relationships to the original logos."""
    drawing = E.Element(D + "wsDr", nsmap={"xdr": DRAWING, "a": DRAWING_MAIN, "r": OFF})
    relationships = E.Element("{" + REL + "}Relationships", nsmap={None: REL})
    for index, (title, image, _, col, offset, width, height, top) in enumerate(LOGOS, 1):
        rid = f"rId{index}"
        extent = {"cx": str(width * 12700), "cy": str(height * 12700)}
        anchor = E.SubElement(drawing, D + "oneCellAnchor")
        start = E.SubElement(anchor, D + "from")
        for key, value in (("col", col), ("colOff", offset * 12700), ("row", 0), ("rowOff", top * 12700)):
            E.SubElement(start, D + key).text = str(value)
        E.SubElement(anchor, D + "ext", extent)
        picture = E.SubElement(anchor, D + "pic")
        metadata = E.SubElement(picture, D + "nvPicPr")
        E.SubElement(metadata, D + "cNvPr", id=str(index), name=title)
        E.SubElement(E.SubElement(metadata, D + "cNvPicPr"), A + "picLocks", noChangeAspect="1")
        fill = E.SubElement(picture, D + "blipFill")
        E.SubElement(fill, A + "blip", {R + "embed": rid})
        E.SubElement(E.SubElement(fill, A + "stretch"), A + "fillRect")
        shape = E.SubElement(picture, D + "spPr")
        transform = E.SubElement(shape, A + "xfrm")
        E.SubElement(transform, A + "off", x="0", y="0")
        E.SubElement(transform, A + "ext", extent)
        E.SubElement(E.SubElement(shape, A + "prstGeom", prst="rect"), A + "avLst")
        E.SubElement(anchor, D + "clientData", fPrintsWithSheet="1")
        E.SubElement(relationships, "{" + REL + "}Relationship", Id=rid, Type=OFF + "/image", Target=f"../media/{image}")
    return drawing, relationships


def write_preview_assets(base, layout, output):
    (output / "form-layout.js").write_text("export default " + json.dumps(layout, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    for _, image, filename, *_ in LOGOS:
        (output / filename).write_bytes(base.read("xl/media/" + image))
