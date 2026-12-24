import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chart, csv, comparison, deal, filter, imageRange} from '../web/model.mjs';

const load = name => JSON.parse(readFileSync(new URL('../web/'+name+'.json', import.meta.url)));
const {rows, header} = load('crossings');
const {rounds, examples} = load('presets');

test('selected records and opening answers correspond to source cells', () => {
  for (const [id] of examples) assert.ok(rows.some(r => r.id === id));
  assert.deepEqual(rounds.map(r => comparison(rows, r).winner), [0, 1, 1, 0, 0]);
  assert.deepEqual(comparison(rows, rounds[0]).values, [13,11]);
  const extended = [...rounds, [61, 'deer', 'elk']];
  assert.deepEqual(comparison(rows, extended.at(-1)).values, [589,401]);
  for (const bad of [[10, 'elk', 'wolf'], [11,'elk','elk'], [44,'lynx','deer'], [11,'bear','wolf']])
    assert.throws(() => comparison(rows, bad));
});

test('replays use distinct windows and positive counts without ties', () => {
  const replay = deal(rows, 5, () => .2);
  assert.equal(replay.length,5);
  assert.equal(new Set(replay.map(q => q.row.id)).size,5);
  assert.deepEqual(deal([rows[0]], 5).length,1);
  for (const {values} of deal(rows, 500)) {
    assert.ok(values.every(v => v > 0));
    assert.notEqual(values[0], values[1]);
  }
});

test('positive subject counts, name fragments, section and year filters combine', () => {
  const lynx = filter(rows, {subject:'lynx'});
  assert.equal(lynx.length, 8);
  assert.deepEqual(filter(rows,{phrase:'beehive EAST',region:'Lake Louise',year:'2015',subject:'lynx'}).map(r=>r.id),[11]);
  assert.equal(filter(rows, {subject:'lynx', year:'2014', region:'Massive'}).length,0);
  const added = {...rows[0],id:200,region:'New district',name:'TCH Added Site'};
  assert.deepEqual(filter([...rows, added], {phrase:'added'}), [added]);
});

test('chart preserves blanks, scales by maximum and a single image date stays local', () => {
  const lynx = rows.find(r => r.id === 44);
  assert.match(imageRange(lynx), /Jan 4, 2017 only/);
  assert.equal(chart(lynx)[0].width, 100);
  assert.equal(chart(lynx).find(g => g.id === 'deer').value, 0);
  assert.equal(chart(lynx).find(g => g.id === 'elk').value, null);
  assert.equal(chart(rows[21]).find(g => g.id === 'horse').width, 100*425/2166);
});

test('export keeps IDs, even when filtered, and empty cells stay distinct from zeros', () => {
  const text = csv([rows[1]], header);
  assert.match(text, /"4","Panorama","TCH Babel","2014","2014-12-19","2014-12-19","1","","","","","","","","0"/);
  assert.equal(csv(rows,header).trim().split('\r\n').length, rows.length+1);
  assert.ok(csv([{...rows[0],name:'A "B", C'}],header).includes('"A ""B"", C"'));
});
