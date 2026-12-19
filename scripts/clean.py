"""离线整理北京入境旅游月报。输入为 data/raw，输出为网站 JSON 和核对用 JSON。"""
from __future__ import annotations

import hashlib
import json
import re
import zipfile
from pathlib import Path

from bs4 import BeautifulSoup

DATA = Path(__file__).resolve().parents[1] / 'data'
RAW = DATA / 'raw'
GROUPS = {
    'total': ['合计'],
    'regions': ['中国香港', '中国澳门', '中国台湾'],
    'foreign': ['外国人'],
    'continents': ['亚洲小计', '欧洲小计', '美洲小计', '大洋洲小计', '非洲小计', '其他小计'],
    'countries': ['日本', '韩国', '蒙古', '印度尼西亚', '马来西亚', '菲律宾', '新加坡',
                  '泰国', '印度', '越南', '缅甸', '朝鲜', '巴基斯坦', '英国', '法国',
                  '德国', '意大利', '瑞士', '瑞典', '俄罗斯', '西班牙', '美国', '加拿大',
                  '澳大利亚', '新西兰'],
    'other': ['亚洲其他', '欧洲其他', '美洲其他', '大洋洲其他'],
}
LABELS = {name: group for group, names in GROUPS.items() for name in names}


def normalize(label):
    label = re.sub(r'\s+', '', label)
    return ('中国' if label in ('香港', '澳门', '台湾') else '') + label


def normalized_columns(row):
    # [当期、同期、同比、累计、同期累计、累计同比]。1—2月合报中有些原表只列第一组。
    cells = row[1:]
    if len(cells) == 2:
        return [cells[0], None, cells[1], None, None, None]
    if len(cells) == 3:
        return cells + [None] * 3
    if len(cells) == 4:
        return [cells[0], None, cells[1], cells[2], None, cells[3]]
    if len(cells) == 6:
        return cells
    raise ValueError(f'未知表格列数：{row!r}')


def parse(period, item, archive):
    source = archive.read(item['file'])
    assert hashlib.sha256(source).hexdigest() == item['sha256'], item['file']
    page = BeautifulSoup(source.decode('utf-8'), 'html.parser')
    title = page.select_one('#title').get_text(strip=True)
    date = re.search(r'发布日期[：:]\s*([0-9-]+)', page.get_text(' ', strip=True))[1]
    body = page.select_one('.gp-article')
    rows, headers = [], []
    used = set()
    for line in body.select('tr'):
        cells = [' '.join(c.stripped_strings) for c in line.find_all(['th', 'td'])]
        if not any(cells):
            continue
        label = normalize(cells[0])
        if label in LABELS:
            assert label not in used, (period, label)
            used.add(label)
            rows.append(cells)
            line.decompose()
        elif not used:
            headers.append(' | '.join(cells))
            line.decompose()
    assert set(LABELS) == used, (period, set(LABELS) ^ used)
    # 正文保留报表文字、采集渠道及指标解释，不重复黏贴已提取的统计行。
    notes = ' '.join(body.stripped_strings)
    return dict(period=period, title=title, published=date, headers=headers,
                notes=notes, rows=rows, **item)


def build(reports):
    sources, monthly, cumulative, tidy, audit = {}, {}, {}, [], []
    versions = []
    last = {}
    for period, report in reports.items():
        if '2024-01' <= period <= '2024-05':
            continue  # 原报是过夜游口径，留在原始表。分析改用次年的上年同期。
        versions.append((period, report, False))
        if '2025-01' <= period <= '2025-05':
            versions.append(('2024' + period[4:], report, True))
    for period, report, backfilled in sorted(versions):
        sources[period] = report['url']
        m = monthly[period] = {}
        c = cumulative[period] = {}
        if period.endswith(('-01/02', '-01')):
            last = {}
        for row in report['rows']:
            label = normalize(row[0])
            fields = normalized_columns(row)
            i = int(backfilled)
            m[label] = int(fields[i])
            c[label] = int(fields[3+i]) if fields[3+i] is not None else m[label]
            assert m[label] >= 0 and c[label] >= m[label]
            tidy.append([period, label, LABELS[label], m[label], c[label], report['period'], backfilled])
        for grain, values in [('当期', m), ('累计', c)]:
            diff = sum(values[label] for label in GROUPS['regions']) + values['外国人'] - values['合计']
            assert diff == 0, (period, grain, diff)
            subtotal = sum(values[label] for label in GROUPS['continents'])
            if subtotal != values['外国人']:
                audit.append([period, grain + '各洲与其他之和', '外国人', subtotal, values['外国人']])
        for name, value in m.items():
            proposed = last.get(name, 0) + value
            if proposed != c[name]:
                audit.append([period, '上期累计加当期', name, proposed, c[name]])
            if period >= '2024-01':
                assert proposed == c[name], (period, name)
        last = c
    assert len(tidy) == 5320
    annual = {p[:4]: x for p, x in cumulative.items() if p.endswith('-12')}
    ytd = {p[:4]: x for p, x in cumulative.items() if p.endswith('-10')}
    assert (len(annual), len(ytd), len(monthly)) == (11, 12, 133)
    assert ytd['2026']['合计'] == 5979211 and annual['2025']['合计'] == 5480432
    assert sum(monthly[f'2024-{n:02d}']['合计'] for n in range(1, 6)) == 1278861
    return dict(annual=annual, ytd=ytd, monthly=monthly, sources=sources, groups=GROUPS), tidy, audit


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + '\n',
                    encoding='utf-8')


def main():
    manifest = json.loads((RAW / 'manifest.json').read_text(encoding='utf-8'))
    with zipfile.ZipFile(RAW / 'pages.zip') as archive:
        reports = {k: parse(k, v, archive) for k, v in manifest['reports'].items()}
    assert len(reports) == 132
    web, tidy, audit = build(reports)
    save(DATA / 'tourism.json', web)
    save(DATA / 'tables.json', {
        'reports': list(reports.values()), 'monthly': tidy, 'audit': audit,
        'fields': {'monthly': ['period', 'label', 'group', 'visits', 'cumulative',
                               'source_period', 'previous_year_column'],
                   'audit': ['period', 'rule', 'label', 'computed', 'reported']},
    })
    print(len(reports), '份原表，', sum(len(x['rows']) for x in reports.values()), '条统计记录。')
    print('同口径补录后', len(tidy), '条。各年原报累计总量如下（人次）。')
    print({k: v['合计'] for k, v in web['annual'].items()})
    print('核对中有', len(audit), '项差额，保留原报数据。')


if __name__ == '__main__':
    main()
