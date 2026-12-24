import json
from pathlib import Path
import sys
import unittest
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from collect import parse, render


class RecordTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = json.loads((ROOT / 'source.json').read_text())
        cls.raw = (ROOT / cls.source['file']).read_bytes()
        cls.lines = cls.raw.splitlines()

    def test_reviewed_file_matches_public_data(self):
        self.assertEqual(render(self.raw, self.source), (ROOT / 'web/crossings.json').read_text())
        rows = parse(self.raw)
        self.assertEqual(len(rows), 181)
        self.assertEqual(len({r['name'] for r in rows}), 60)
        self.assertEqual({r['year'] for r in rows}, {2014, 2015, 2016, 2017})
        self.assertEqual(rows[8]['counts'], [11, None, None, 2, 34, 13, 1, 6, 44])
        self.assertEqual(rows[8]['first'], '2015-01-09')
        self.assertEqual(rows[8]['last'], '2015-11-26')
        counts = [n for r in rows for n in r['counts']]
        self.assertEqual(counts.count(None), 949)
        self.assertEqual(counts.count(0), 36)
        self.assertEqual(rows[21]['counts'][4], 2166)

    def test_reordered_rows_stay_together_but_fail_the_edition_check(self):
        raw = b'\n'.join(self.lines[:2] + self.lines[2:][::-1])
        self.assertEqual(parse(raw)[0], {**parse(self.raw)[-1], 'id': 3})
        with self.assertRaises(ValueError):
            render(raw, self.source)
        with self.assertRaises(ValueError):
            render(b'\n'.join(self.lines[:-1]), self.source)

    def test_reject_incomplete_bad_dates_negative_and_duplicate_records(self):
        first = self.lines[2]
        for bad in [first[:-4], first.replace(b',12,', b',-2,'),
                    first.replace(b'07/01/2015', b'07/01/2016'),
                    first.replace(b'07/01/2015', b'31/12/2015'),
                    first.replace(b'TCH ', b'93S '), first + b'\n' + first]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                parse(b'\n'.join(self.lines[:2] + [bad]))
        with self.assertRaises(ValueError):
            parse(self.raw.replace(b'hikers', b'walkers'))
