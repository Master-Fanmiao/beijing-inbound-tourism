"""采集北京市文旅局 2015 年至 2026 年 10 月的入境游月报。

默认使用存档。加 --refresh 可重新请求所有页面，建议在课程作品副本执行。
通过年度目录和表头确认报告期，不把网址中的创建时间误作统计期。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import tempfile
import time
import zipfile
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urljoin

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'data' / 'raw'
HOME = 'https://whlyj.beijing.gov.cn/zwgk/zxgs/tjxx/'
CST = timezone(timedelta(hours=8))


def request(path: Path, url: str):
    time.sleep(0.35)
    data = subprocess.check_output([
        'curl', '--fail', '--silent', '--show-error', '--location',
        '--max-time', '30', '--retry', '2', url])
    if '入境'.encode() not in data or b'<table' not in data.lower():
        raise ValueError(f'{url} 未识别为统计页面，未覆盖原文件')
    path.write_bytes(data)
    soup = BeautifulSoup(data.decode('utf8'), 'html.parser')
    meta = dict(url=url, file=path.name,
                captured=datetime.fromtimestamp(path.stat().st_mtime, CST).isoformat(timespec='seconds'),
                sha256=hashlib.sha256(data).hexdigest())
    return soup, meta


def main(refresh=False):
    RAW.mkdir(exist_ok=True, parents=True)
    package = RAW / 'pages.zip'
    if not refresh and package.is_file() and (RAW / 'manifest.json').is_file():
        print('已存在网页存档。用 python scripts/clean.py 直接离线处理。')
        return
    with tempfile.TemporaryDirectory(dir=RAW) as tmp:
        collect(Path(tmp), package)


def collect(cache: Path, package: Path):
    index, info = request(cache / 'index-2026.html', HOME)
    pages = {int(o.text.strip()[:4]): urljoin(HOME, o['value'])
             for o in index.select('option[value]') if re.match(r'^20\d\d年', o.text.strip())}
    catalogs, reports = {}, {}
    for year in range(2015, 2027):
        if year == 2026 and year not in pages:
            page, catalogs[year] = index, info
        else:
            page, catalogs[year] = request(cache / f'index-{year}.html', pages[year])
        row = next(tr for tr in page.select('tr') if '入境旅游者情况' in tr.get_text(strip=True))
        for a in row.select('a[href]'):
            month = a.get_text(strip=True).removesuffix('月')
            if not month or (year == 2026 and int(month) > 10):
                continue
            period = f'{year}-01/02' if month == '1-2' else f'{year}-{int(month):02d}'
            target = urljoin(catalogs[year]['url'], a['href'])
            if period in reports:
                raise ValueError(f'{period} 重复')
            _, reports[period] = request(cache / (period.replace('/', '-') + '.html'), target)
            print(len(reports), period, flush=True)
    assert len(reports) == 132 and len({p['url'] for p in reports.values()}) == 132
    files = [*catalogs.values(), *reports.values()]
    temporary = cache / 'pages.tmp'
    with zipfile.ZipFile(temporary, 'w', zipfile.ZIP_DEFLATED) as zipped:
        for item in files:
            zipped.write(cache / item['file'], item['file'])
    with zipfile.ZipFile(temporary) as zipped:
        for item in files:
            original = (cache / item['file']).read_bytes()
            assert original == zipped.read(item['file'])
    temporary.replace(package)
    (RAW / 'manifest.json').write_text(json.dumps(
        dict(catalogs=catalogs, reports=reports), ensure_ascii=False, indent=2), encoding='utf8')
    print('已核验存档', package.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true')
    main(parser.parse_args().refresh)
