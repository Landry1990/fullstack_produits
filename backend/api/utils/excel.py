import re
from datetime import date, datetime
from decimal import Decimal

from openpyxl.cell.cell import MergedCell
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


MAX_COLUMN_WIDTH = 50
COLUMN_PADDING = 2

THIN_SIDE = Side(style='thin', color='BFBFBF')
TABLE_BORDER = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)

TABLE_HEADER_FILL = PatternFill('solid', fgColor='1F4E79')
TABLE_HEADER_FONT = Font(bold=True, color='FFFFFF')
TABLE_HEADER_ALIGN = Alignment(horizontal='center', vertical='center', wrap_text=True)


def apply_table_borders(ws, min_row=1, max_row=None, min_col=1, max_col=None):
    """Applique des bordures fines sur une plage de cellules (tableau Excel).

    Les lignes entièrement vides de la plage sont ignorées (séparateurs visuels).
    """
    for row in ws.iter_rows(
        min_row=min_row,
        max_row=max_row or ws.max_row,
        min_col=min_col,
        max_col=max_col or ws.max_column,
    ):
        if all(cell.value is None for cell in row):
            continue
        for cell in row:
            cell.border = TABLE_BORDER


def style_table_header(ws, row, min_col=1, max_col=None):
    """Ligne d'en-tête de tableau : fond bleu foncé, texte blanc gras centré."""
    for col in range(min_col, (max_col or ws.max_column) + 1):
        cell = ws.cell(row=row, column=col)
        cell.font = TABLE_HEADER_FONT
        cell.fill = TABLE_HEADER_FILL
        cell.border = TABLE_BORDER
        cell.alignment = TABLE_HEADER_ALIGN


def _display_value(cell):
    value = cell.value
    if value is None:
        return ''
    if isinstance(value, bool):
        return 'TRUE' if value else 'FALSE'
    if isinstance(value, (datetime, date)):
        return value.strftime('%d/%m/%Y %H:%M:%S' if isinstance(value, datetime) else '%d/%m/%Y')
    if isinstance(value, (int, float, Decimal)):
        number_format = cell.number_format.split(';')[0]
        if number_format == 'General':
            return str(value)
        pattern = re.search(r'[0#][0#,]*(?:\.([0#]+))?', number_format)
        if pattern:
            decimals = len(pattern.group(1) or '')
            grouping = ',' if ',' in pattern.group(0).split('.')[0] else ''
            percent = '%' in number_format
            text = format(value * 100 if percent else value, f'{grouping}.{decimals}f')
            return text + ('%' if percent else '')
    return str(value)


def write_pharma_header(ws, PharmacySettings, title, lang=None):
    """Écrit un en-tête pharmacie (nom, adresse, tél, date d'édition, titre)."""
    from django.utils import timezone as tz

    from api.utils.currency import get_pharmacy_name
    from api.utils_doclang import T, format_doc_date, get_document_language
    if not lang:
        lang = get_document_language()
    try:
        pharmacy = PharmacySettings.objects.get(pk=1)
        pharma_name = get_pharmacy_name()
        pharma_address = (
            f"{pharmacy.address} - {pharmacy.city}".strip(" -")
            if (pharmacy.address or pharmacy.city) else ""
        )
        pharma_phone = T(lang, 'doc_tel', v=pharmacy.phone) if pharmacy.phone else ""
    except Exception:
        pharma_name = get_pharmacy_name()
        pharma_address, pharma_phone = "", ""

    now_time = tz.now()
    if tz.is_aware(now_time):
        now_time = tz.localtime(now_time)
    now_str = format_doc_date(now_time, lang, with_time=True)
    for line in [pharma_name, pharma_address, pharma_phone, T(lang, 'doc_edited', d=now_str), "", title]:
        ws.append([line])
    ws.append([])


def fit_excel_columns(ws, min_row=1, max_row=None, max_width=MAX_COLUMN_WIDTH):
    merged = tuple(ws.merged_cells.ranges)
    widths = {}
    for row in ws.iter_rows(min_row=min_row, max_row=max_row or ws.max_row):
        for cell in row:
            if isinstance(cell, MergedCell):
                continue
            if any(r.min_row <= cell.row <= r.max_row and r.min_col <= cell.column <= r.max_col for r in merged):
                continue
            text = _display_value(cell)
            if cell.alignment and cell.alignment.wrap_text:
                # Texte renvoyé à la ligne : la colonne n'a besoin que du mot le plus long.
                length = max((len(word) for word in text.split()), default=0)
            else:
                length = max((len(line) for line in text.splitlines()), default=0)
            widths[cell.column] = max(widths.get(cell.column, 0), length)
    for column, length in widths.items():
        dimension = ws.column_dimensions[get_column_letter(column)]
        dimension.width = min(length + COLUMN_PADDING, max_width)
        dimension.bestFit = False
