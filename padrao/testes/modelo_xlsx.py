"""JSON do simulador -> xlsx (para abrir ou enviar ao Google Drive). uso: modelo_xlsx.py entrada.json saida.xlsx"""
import json, sys, datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter as L
abas = json.load(open(sys.argv[1])); wb = Workbook(); wb.remove(wb.active); cache = {}
def memo(k, f):
    if k not in cache: cache[k] = f()
    return cache[k]
pref = lambda a: 0 if a['n'].startswith('Prévia ') and a['n'][7].isdigit() else 1 if a['n'][-4:].isdigit() else 2
for a in sorted(abas, key=pref):
    ws = wb.create_sheet(a['n']); bord = set()
    for r, c, h, w, _ in a['bordas']: bord |= {(i, j) for i in range(r, r + h) for j in range(c, c + w)}
    cor = '000000' if pref(a) == 0 else 'B7B7B7'; lado = Side(style='thin', color=cor); bd = Border(left=lado, right=lado, top=lado, bottom=lado)
    merg = {(i, j) for r, c, h, w in a['merges'] for i in range(r, r + h) for j in range(c, c + w) if (i, j) != (r, c)}
    for r, c, v, bg, fg, n, b, sz, al, nf, wr in a['c']:
        x = ws.cell(r, c)
        if isinstance(v, dict): v = datetime.datetime.fromisoformat(v['d'])
        if isinstance(v, str) and v.startswith('='): v = v.replace(';', ',')
        if v != '' and (r, c) not in merg: x.value = v
        x.font = memo(('f', fg, b, sz), lambda: Font(name='Calibri', size=sz, bold=bool(b), color=fg[1:].upper()))
        if bg != '#ffffff': x.fill = memo(('p', bg), lambda: PatternFill('solid', fgColor=bg[1:].upper()))
        if al or wr: x.alignment = memo(('a', al, wr), lambda: Alignment(horizontal=al or None, vertical='center', wrap_text=bool(wr)))
        if nf: x.number_format = nf
        if n and (r, c) not in merg: x.comment = Comment(n, 'Escala')
        if (r, c) in bord: x.border = bd
    for r, c, h, w in a['merges']: ws.merge_cells(start_row=r, start_column=c, end_row=r + h - 1, end_column=c + w - 1)
    for c, w in a['larg'].items(): ws.column_dimensions[L(int(c))].width = w / 7.2
    for c in a['ocultas']: ws.column_dimensions[L(c)].hidden = True
    if a['fr'] or a['fc']: ws.freeze_panes = ws.cell(a['fr'] + 1, a['fc'] + 1)
    if pref(a) < 2: ws.sheet_view.showGridLines = False
    if a['oculta']: ws.sheet_state = 'hidden'
wb.save(sys.argv[2])
