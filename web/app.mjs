import {groups, comparison, deal, chart, imageRange, filter, csv} from './model.mjs';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-CA');
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function link(text, href) {
  const a = el('a', text);
  a.href = href;
  return a;
}
function portrait(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 128 128');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', './crew.svg#' + id);
  svg.append(use);
  return svg;
}
async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error('Unable to load ' + path);
  return response.json();
}
function download(rows, header, filename) {
  const blob = new Blob([csv(rows, header)], {type: 'text/csv;charset=utf-8'});
  const a = link('Download', URL.createObjectURL(blob));
  a.download = filename + '.csv';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function focusAt(node) {
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'nearest'});
}
function start({rows, source, header}, presets) {
  let rounds = presets.rounds.map(r => comparison(rows, r));
  let step = 0, answers = [], current = presets.firstRecord, matches = [];
  const recordHash = id => '#record=' + id;
  const fields = ['phrase','region','year','subject'];
  const years = [...new Set(rows.map(r => r.year))].sort();
  const sites = new Set(rows.map(r => r.name));
  const yearsLabel = years[0] + '–' + years.at(-1);
  $('total').textContent = rows.length + ' records · ' + sites.size + ' location labels · ' + yearsLabel;
  $('coverage').textContent = 'Parks Canada lists ' + rows.length + ' records along the Trans-Canada Highway. We found ' +
    sites.size + ' location labels after trimming spaces at the ends of names. Several labels may describe one structure.';
  $('edition').textContent = yearsLabel + ' image dates · CSV modified ' + source.resourceModified + ' · Checked ' + source.checked;
  $('browse').textContent = 'Explore ' + rows.length + ' records';

  function drawProgress() {
    $('progress').textContent = 'Round ' + (step + 1) + ' of ' + rounds.length;
    $('points').textContent = 'Score ' + answers.filter(Boolean).length + '/' + rounds.length;
    $('trail').replaceChildren(...rounds.map((_, i) => el('span', '',
      i < answers.length ? (answers[i] ? 'hit' : 'miss') : i === step ? 'here' : '')));
  }
  function drawRound() {
    const {row, pair} = rounds[step];
    $('hint').hidden = false;
    $('feedback').hidden = true;
    drawProgress();
    $('where').textContent = row.name + ' · ' + row.region;
    $('dates').textContent = imageRange(row);
    $('picks').replaceChildren(...pair.map((g, index) => {
      const b = el('button');
      b.append(portrait(g.id), el('span', g.label));
      b.onclick = () => answer(index);
      return b;
    }));
  }
  function answer(choice) {
    if (answers.length > step) return;
    const {row, pair, values, winner} = rounds[step];
    answers.push(choice === winner);
    drawProgress();
    const last = step === rounds.length - 1;
    for (const [i,b] of [...$('picks').children].entries()) {
      b.disabled = true;
      b.className = i === winner ? 'winner' : 'other';
      b.append(el('strong', fmt(values[i])), el('small', i === winner ? 'Higher count' : 'Lower count'));
    }
    $('hint').hidden = true;
    $('feedback').hidden = false;
    $('result').textContent = (choice === winner ? 'You got it! ' : 'Good guess. ') +
      (last ? 'Final score ' + answers.filter(Boolean).length + ' of ' + rounds.length + '.' :
       pair[winner].label + ' had the higher count.');
    $('explain').textContent = 'The camera recorded ' + fmt(values[winner]) + ' ' + pair[winner].label.toLowerCase() +
      ' and ' + fmt(values[1-winner]) + ' ' + pair[1-winner].label.toLowerCase() +
      '. Repeat appearances can count more than once.';
    const sourceRow = link('Record ' + row.id, recordHash(row.id));
    $('evidence').replaceChildren(sourceRow, ' in the ', link('Parks Canada CSV ↗', source.csv),
      ' · ' + pair.map(g => header[g.index+5].replace('number of ', '')).join(' / ') +
      '. Include the two header rows when counting.');
    $('next').textContent = last ? 'Play new pairs ↻' : 'Next round →';
    $('open').onclick = () => showRecord(row.id, true);
    $('next').onclick = () => {
      if (last) {
        rounds = deal(rows, presets.rounds.length);
        step = 0;
        answers = [];
      } else step++;
      drawRound();
      focusAt($('question'));
      $('game').scrollIntoView({block:'nearest'});
    };
    focusAt($('result'));
    $('feedback').scrollIntoView({block:'nearest'});
  }
  for (const region of [...new Set(rows.map(r => r.region))].sort()) $('region').add(new Option(region, region));
  for (const year of years) $('year').add(new Option(year, year));
  for (const g of groups) $('subject').add(new Option(g.label, g.id));
  for (const [id, label] of presets.examples) {
    const button = el('button', label);
    button.onclick = () => showRecord(id, false);
    $('examples').append(button);
  }

  function inspect(row, item) {
    $('cell').textContent = 'Column ' + String.fromCharCode(70 + item.index) + ' · “' + header[item.index+5] + '” · ' +
      (item.value == null ? 'blank' : fmt(item.value));
  }
  function renderRecord() {
    const position = matches.findIndex(r => r.id === current);
    const row = matches[position];
    if (!row) return;
    history.replaceState(null, '', recordHash(row.id));
    $('record').value = String(row.id);
    $('prev').disabled = position === 0;
    $('forward').disabled = position === matches.length - 1;
    $('copied').replaceChildren();
    $('permalink').href = source.csv;
    $('permalink').textContent = 'CSV record ' + row.id + ' ↗';
    $('area').textContent = row.region + ' · ' + row.year;
    $('place').textContent = row.name;
    $('range').textContent = 'Image dates · ' + imageRange(row);
    const items = chart(row);
    $('scale').textContent = fmt(items[0].value ?? 0);
    $('bars').replaceChildren(...items.map(item => {
      const b = el('button', null, 'bar' + (item.value == null ? ' absent' : ''));
      const caption = el('span', item.label);
      const value = item.value == null ? 'Blank' : fmt(item.value);
      b.title = 'Check the source column for ' + item.label;
      b.setAttribute('aria-label', item.label + ', ' + value + '. Check source field');
      const track = el('div', '', 'track'), fill = el('div', '', 'fill');
      fill.style.width = item.width + '%';
      track.append(fill);
      b.append(portrait(item.id), caption, track, el('b', value));
      b.onclick = () => {
        inspect(row, item);
        $('proof').open = true;
        $('cell').tabIndex = -1;
        focusAt($('cell'));
      };
      return b;
    }));
    const siblings = rows.filter(r => r.region === row.region && r.name === row.name).sort((a,b) => a.year - b.year);
    $('same').replaceChildren();
    if (siblings.length > 1) {
      $('same').append(el('span', 'Same label · all years'));
      for (const r of siblings) {
        const b = el('button', r.year);
        b.setAttribute('aria-pressed', String(r === row));
        b.title = 'Open this year and clear filters';
        b.onclick = () => showRecord(r.id, false, true);
        $('same').append(b);
      }
    }
    $('original').replaceChildren(link('Parks Canada CSV ↗', source.csv), ' · Record ' + row.id +
      ' counting both header rows · ' + row.region + ' / ' + row.name + ' / ' + row.year +
      '. Source dates use day/month/year. Select a bar to check another field.');
    inspect(row, items[0]);
    $('save').onclick = () => download([row], header, 'crossing-' + row.id);
    $('share').onclick = async () => {
      const url = new URL(recordHash(row.id), location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        if (current === row.id) $('copied').textContent = 'Record link copied.';
      } catch {
        const input = el('input');
        input.type = 'text';
        input.readOnly = true;
        input.value = url;
        input.setAttribute('aria-label', 'Copy this record link');
        $('copied').replaceChildren(input);
        input.select();
      }
    };
    for (const a of $('ledger').children) {
      if (a.hash === recordHash(row.id)) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  }
  function select(id, scroll = false) {
    current = id;
    renderRecord();
    if (scroll) {
      $('place').tabIndex = -1;
      focusAt($('place'));
      $('record').scrollIntoView({block:'start'});
    }
  }
  function applyFilters() {
    const state = Object.fromEntries(fields.map(name => [name, $(name).value]));
    matches = filter(rows, state);
    $('records').hidden = !matches.length;
    $('matches').textContent = !matches.length ? 'No matches. Try a different year or name.' :
      fmt(matches.length) + (matches.length === 1 ? ' match' : ' matches');
    if (!matches.length) {
      history.replaceState(null, '', '#explore');
      return;
    }
    $('record').replaceChildren(...matches.map(r => new Option(r.name + ' · ' + r.year, r.id)));
    $('export').textContent = 'CSV · ' + matches.length + (matches.length === 1 ? ' row' : ' rows');
    $('ledger').replaceChildren(...matches.map(r => {
      const a = link('', recordHash(r.id));
      a.append(el('b', r.name), el('span', r.region), el('span', imageRange(r)));
      a.onclick = event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(r.id, true);
      };
      return a;
    }));
    select(matches.some(r => r.id === current) ? current : matches[0].id);
  }
  function clearFilters() {
    for (const id of fields) $(id).value = '';
  }
  function mode(game) {
    $('game').hidden = !game;
    $('explorer').hidden = game;
    $('play').setAttribute('aria-pressed', String(game));
    $('browse').setAttribute('aria-pressed', String(!game));
  }
  function showRecord(id, scroll, focusRecord = false) {
    clearFilters();
    current = id;
    mode(false);
    applyFilters();
    if (scroll || focusRecord) {
      $('record').focus({preventScroll:true});
      $('record').scrollIntoView({block: 'start'});
    }
  }
  function route(initial = false) {
    const hash = location.hash;
    if (hash.startsWith('#record=')) {
      const row = rows.find(r => hash === recordHash(r.id));
      showRecord(row?.id ?? presets.firstRecord, true);
      if (!row) $('matches').textContent = 'Unknown record. Showing the first example.';
    } else if (hash === '#explore') showRecord(presets.firstRecord, false);
    else if (initial || hash === '#play' || !hash) mode(true);
  }
  for (const id of fields) $(id).addEventListener(id === 'phrase' ? 'input' : 'change', applyFilters);
  $('reset').onclick = () => {clearFilters(); applyFilters();};
  $('prev').onclick = () => select(matches[$('record').selectedIndex - 1].id);
  $('forward').onclick = () => select(matches[$('record').selectedIndex + 1].id);
  $('record').onchange = () => select(Number($('record').value));
  $('export').onclick = () => download(matches, header, 'crossing-cam-' + yearsLabel);
  $('browse').onclick = () => {mode(false); applyFilters();};
  $('play').onclick = () => {mode(true); history.replaceState(null, '', '#play');};
  window.addEventListener('hashchange', () => route());
  drawRound();
  route(true);
  $('wait').hidden = true;
  $('modes').hidden = false;
}
try {
  start(...await Promise.all([load('./crossings.json'), load('./presets.json')]));
} catch (error) {
  console.error(error);
  $('wait').textContent = 'The camera records could not load. Try refreshing or use the original CSV below.';
}
