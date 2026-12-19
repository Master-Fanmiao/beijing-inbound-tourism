"""将离线核验数据导出为 UTF-8 BOM 的 CSV，供不使用 Excel 的读者复核。"""
from __future__ import annotations

import csv
import json
from pathlib import Path

from clean import DATA, normalized_columns


def save(folder, name, header, rows):
    with (folder / name).open('w', newline='', encoding='utf-8-sig') as stream:
        out = csv.writer(stream)
        out.writerow(header)
        out.writerows(rows)


def main():
    folder = DATA / 'csv'
    folder.mkdir(exist_ok=True)
    tables = json.loads((DATA / 'tables.json').read_text(encoding='utf-8'))
    entries = tables['reports']
    save(folder, '原始记录.csv',
         ['报告期', '期内序号', '客源项', '当期人次', '上年同期', '当期增长率（%）', '累计人次',
          '上年同期累计', '累计增长率（%）', '发布日期', '来源'],
         ([p['period'], i, row[0], *normalized_columns(row), p['published'], p['url']]
          for p in entries for i, row in enumerate(p['rows'], start=1)))
    save(folder, '原文和表头.csv',
         ['报告期', '标题', '原表头', '附文', '采集时间', '来源'],
         ([p['period'], p['title'], ' / '.join(p['headers']), p['notes'], p['captured'], p['url']]
          for p in entries))
    save(folder, '清洗记录.csv',
         ['报告期', '客源项', '层级', '当期人次', '累计人次', '来源报告期', '是否取上年同期列'],
         tables['monthly'])
    save(folder, '差额复核.csv',
         ['报告期', '核对方式', '对照客源项', '计算值', '官方值'], tables['audit'])
    print(f'已导出至 {folder}')


if __name__ == '__main__':
    main()
