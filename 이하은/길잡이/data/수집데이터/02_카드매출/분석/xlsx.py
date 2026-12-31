"""pandas 없이 xlsx 첫 시트를 읽음"""
import zipfile, re, xml.etree.ElementTree as ET
N = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'

def rows(path):
    z = zipfile.ZipFile(path)
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        ss = [''.join(t.text or '' for t in si.iter(N + 't')) for si in ET.parse(z.open('xl/sharedStrings.xml')).getroot()]
    sheet = sorted(n for n in z.namelist() if n.startswith('xl/worksheets/sheet'))[0]
    head = None
    for _, el in ET.iterparse(z.open(sheet)):
        if el.tag != N + 'row':
            continue
        vals = {}
        for i, c in enumerate(el.findall(N + 'c')):
            ref = c.get('r')
            if ref:
                col = 0
                for ch in re.match('[A-Z]+', ref)[0]:
                    col = col * 26 + ord(ch) - 64
                i = col - 1
            v = c.find(N + 'v')
            if c.get('t') == 's':
                vals[i] = ss[int(v.text)]
            elif c.get('t') == 'inlineStr':
                vals[i] = ''.join(t.text or '' for t in c.iter(N + 't'))
            else:
                vals[i] = v.text if v is not None else ''
        r = [vals.get(i, '') for i in range(max(vals) + 1)] if vals else []
        el.clear()
        if head is None:
            head = r
        elif r:
            yield dict(zip(head, r))
