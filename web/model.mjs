// In the exact order of the count fields in the 2014–2017 bilingual CSV.
export const groups = [
  ['hiker', 'Hikers and runners'], ['horse', 'Horse riders'], ['bike', 'Bicyclists'],
  ['cougar', 'Cougars'], ['elk', 'Elk'], ['grizzly', 'Grizzly bears'],
  ['lynx', 'Lynx'], ['wolf', 'Wolves'], ['deer', 'Deer']
].map(([id, label], index) => ({id, label, index}));

export function group(id) {
  return groups.find(g => g.id === id);
}

export function comparison(rows, [id, a, b]) {
  const row = rows.find(r => r.id === id);
  const pair = [group(a), group(b)];
  if (!row || pair.some(g => !g || row.counts[g.index] == null))
    throw Error('Missing camera count in round ' + id);
  const values = pair.map(g => row.counts[g.index]);
  if (Math.min(...values) <= 0) throw Error("Expected two positive counts");
  if (values[0] === values[1]) throw Error('Tied counts in round ' + id);
  return {row, pair, values, winner: values[0] > values[1] ? 0 : 1};
}

// Draw each replay without replacement, choose a new supported comparison per row.
export function deal(rows, n, random = Math.random) {
  const pool = rows.filter(r => new Set(r.counts.filter(v => v > 0)).size > 1);
  const result = [];
  const pick = list => Math.floor(random() * list.length);
  while (pool.length && result.length < n) {
    const [r] = pool.splice(pick(pool), 1);
    const choices = groups.filter(g => r.counts[g.index] > 0);
    const a = choices[pick(choices)];
    const others = choices.filter(g => r.counts[g.index] !== r.counts[a.index]);
    result.push(comparison([r], [r.id, a.id, others[pick(others)].id]));
  }
  return result;
}

export function chart(row) {
  const max = Math.max(0, ...row.counts.filter(v => v != null));
  return groups.map(g => {
    const value = row.counts[g.index];
    return {...g, value, width: max && value != null ? 100 * value / max : 0};
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
}

export function filter(rows, {phrase = '', region, year, subject}) {
  const tokens = phrase.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const column = group(subject)?.index;
  return rows.filter(r => {
    const text = (r.name + ' ' + r.region + ' ' + r.year).toLowerCase();
    return (!region || r.region === region) && (!year || String(r.year) === String(year))
      && (column == null || r.counts[column] > 0)
      && tokens.every(word => text.includes(word));
  }).sort((a,b) => a.name.localeCompare(b.name, 'en-CA') || a.year - b.year);
}

export function imageRange(row) {
  const print = date => new Date(date + 'T00:00:00Z').toLocaleDateString('en-CA',
    {timeZone:'UTC', year:'numeric', month:'short', day:'numeric'});
  return print(row.first) + (row.first !== row.last ? ' – ' + print(row.last) : ' only');
}

export function csv(rows, header) {
  const quote = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  return [
    ['CSV record', ...header.slice(0,3), 'First image (ISO)', 'Last image (ISO)', ...header.slice(5)],
    ...rows.map(r => [r.id, r.region, r.name, r.year, r.first, r.last, ...r.counts])
  ].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
