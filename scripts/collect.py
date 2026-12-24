"""Normalize the reviewed Parks Canada CSV. A refresh never changes data silently."""
import argparse
import csv
from datetime import date, datetime
import hashlib
from io import StringIO
import json
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
HEADER = ('Region,Location,Year images were taken,Date of first image,Date of last image,'
          'number of hikers and runners,number of horse riders,number of bicyclists,'
          'number of cougars,number of elk,number of grizzly bears,number of lynx,'
          'number of wolves,number of deer').split(',')


def parse(payload):
    reader = csv.reader(StringIO(payload.decode('cp1252')), strict=True)
    if next(reader, []) != HEADER or next(reader, [])[:2] != ['Région', 'Lieu']:
        raise ValueError('Unexpected bilingual header')
    seen, rows = set(), []
    for i, row in enumerate(reader, 3):
        if len(row) != len(HEADER):
            raise ValueError(f'Bad field count on record {i}')
        region, label, year, start, end = (v.strip() for v in row[:5])
        key = (region, label, year)
        if key in seen or not region or not label or not label.startswith('TCH '):
            raise ValueError(f'Unexpected or repeated location/year on record {i}')
        seen.add(key)
        first, last = [datetime.strptime(d, '%d/%m/%Y').date() for d in (start,end)]
        if first > last or first.year != int(year) or last.year != int(year):
            raise ValueError(f'Check image dates on record {i}')
        if not all(not v or (v.isascii() and v.isdecimal()) for v in row[5:]):
            raise ValueError(f'Unexpected count on record {i}')
        rows.append(dict(id=i, region=region, name=label, year=int(year), first=first.isoformat(),
                         last=last.isoformat(), counts=[int(v) if v else None for v in row[5:]]))
    if not rows:
        raise ValueError('Empty dataset')
    return rows


def render(payload, source):
    if hashlib.sha256(payload).hexdigest() != source['sha256']:
        raise ValueError('The CSV has changed. Review the new edition before replacing this one.')
    date.fromisoformat(source['checked'])
    data = dict(source=source, header=HEADER, rows=parse(payload))
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--check', action='store_true', help='verify committed JSON without writing')
    p.add_argument('--download', type=Path, help='save a new candidate separately for review')
    args = p.parse_args()
    source = json.loads((ROOT / 'source.json').read_text())
    if args.download:
        with urlopen(source['csv'], timeout=60) as response:
            candidate = response.read(2_000_000)
        print('SHA-256', hashlib.sha256(candidate).hexdigest(), 'records', len(parse(candidate)))
        with args.download.open('xb') as f:
            f.write(candidate)
        return
    result = render((ROOT / source['file']).read_bytes(), source)
    target = ROOT / 'web/crossings.json'
    if args.check:
        if target.read_text(encoding='utf-8') != result:
            raise ValueError('Regenerate the checked CSV extract with scripts/collect.py')
    else:
        target.write_text(result, encoding='utf-8')


if __name__ == '__main__':
    main()
