
(function () {
  var box = document.getElementById('q'),
      hits = document.getElementById('hits'),
      note = document.getElementById('hitnote'),
      cache = {}, pending = null, total = 0, groups = [];

  var SKIP_SHARD = {
    the:1, of:1, and:1, 'for':1, at:1, to:1, by:1, or:1,
    'in':1, on:1, its:1, it:1, dba:1, aka:1
  };

  var ABBR = {
    ufcw: ['united', 'food', 'commercial'],
    seiu: ['service', 'employees'],
    uaw: ['automobile', 'aerospace'],
    ibew: ['electrical', 'workers'],
    ibt: ['teamsters'],
    cwa: ['communications', 'workers'],
    afscme: ['state', 'county', 'municipal'],
    usw: ['steel'],
    liuna: ['laborers'],
    iatse: ['theatrical', 'stage'],
    iam: ['machinists'],
    iamaw: ['machinists'],
    bctgm: ['bakery', 'confectionery'],
    opeiu: ['office', 'professional'],
    aft: ['teachers'],
    apwu: ['postal', 'workers'],
    nalc: ['letter', 'carriers'],
    atu: ['transit', 'union'],
    iuoe: ['operating', 'engineers'],
    iupat: ['painters'],
    rwdsu: ['retail', 'wholesale'],
    nnu: ['national', 'nurses'],
    ilwu: ['longshore'],
    ila: ['longshoremen'],
    ups: ['united', 'parcel', 'service']
  };

  try { total = Number(box.getAttribute('data-total')) || 0; } catch (e) {}
  try { groups = JSON.parse(box.getAttribute('data-groups') || '[]'); }
  catch (e) { groups = []; }
  idle();

  function idle() {
    note.textContent = '';
  }

  function norm(s) {
    return String(s || '').toLowerCase()
            .replace(/_/g, ' ')
            .replace(/([a-z0-9])['\u2019]([a-z0-9])/g, '$1$2')
            .replace(/\b([a-z0-9]{1,2})\s*&\s*([a-z0-9]{1,2})\b/g, '$1_$2')
            .replace(/[^a-z0-9_ ]+/g, ' ')
            .replace(/_/g, '&')
            .replace(/\s+/g, ' ').trim();
  }

  function shardFor(q) {
    var parts = q.split(' '), i, p;
    for (i = 0; i < parts.length; i++) {
      p = parts[i].replace(/&/g, '');
      if (parts[i].indexOf('&') !== -1 || /\d/.test(p)) {
        if (p.length >= 2) { return p.slice(0, 2); }
      }
    }
    for (i = 0; i < parts.length; i++) {
      p = parts[i].replace(/&/g, '');
      if (p.length >= 2 && !SKIP_SHARD[p]) { return p.slice(0, 2); }
    }
    return q.replace(/&/g, '').slice(0, 2);
  }

  function tokenHit(hay, tok) {
    var pad = ' ' + hay + ' ';
    if (tok.indexOf('&') !== -1) {
      var pl = tok.replace(/&/g, '');
      return pad.indexOf(' ' + tok + ' ') !== -1 || pad.indexOf(' ' + pl + ' ') !== -1;
    }
    if (tok === 'att') {
      return pad.indexOf(' at&t ') !== -1 || pad.indexOf(' att ') !== -1;
    }
    if (tok.length <= 3) {
      if ((' ' + hay).indexOf(' ' + tok) !== -1) { return true; }
    } else {
      if (hay.indexOf(tok) !== -1) { return true; }
    }
    var exp = ABBR[tok], i;
    if (!exp) { return false; }
    for (i = 0; i < exp.length; i++) {
      if (hay.indexOf(exp[i]) === -1) { return false; }
    }
    return true;
  }

  function matchesAll(hay, parts) {
    for (var i = 0; i < parts.length; i++) {
      if (!tokenHit(hay, parts[i])) { return false; }
    }
    return true;
  }

  function load(name, then) {
    if (cache[name]) { then(cache[name]); return; }
    fetch('search/' + name + '.json')
      .then(function (r) { return r.ok ? r.json() : {n: 0, rows: []}; })
      .then(function (j) { cache[name] = j; then(j); })
      .catch(function () {
        note.textContent = 'That part of the search list could not be ' +
          'loaded. The employers page lists every name.';
      });
  }

  function run() {
    var q = norm(box.value);
    hits.innerHTML = '';
    if (q.replace(/&/g, '').length < 2) { idle(); return; }
    var name = shardFor(q);
    note.textContent = 'Looking…';
    pending = q;
    load(name, function (shard) {
      if (pending !== q) { return; }
      render(shard, q);
    });
  }

  function groupHits(parts) {
    var out = [], i, g;
    for (i = 0; i < groups.length; i++) {
      g = groups[i];
      if (matchesAll(norm(g[0]), parts)) { out.push(g); }
    }
    return out;
  }

  function render(shard, q) {
    var rows = shard.rows || [], out = [], i, n, isUnion, starts,
        qClean = q.replace(/&/g, ''),
        parts = q.split(' ').filter(Boolean),
        gHits = groupHits(parts);
    for (i = 0; i < rows.length; i++) {
      n = norm(rows[i][0]);
      if (!matchesAll(n, parts)) { continue; }
      isUnion = rows[i].length > 4 && rows[i][4] === 'u';
      starts = (n.indexOf(q) === 0 || n.replace(/&/g, '').indexOf(qClean) === 0);
      if (isUnion && starts) { out.push([0, rows[i]]); }
      else if (starts) { out.push([1, rows[i]]); }
      else if (isUnion) { out.push([2, rows[i]]); }
      else if (n.indexOf(' ' + parts[0]) !== -1) { out.push([3, rows[i]]); }
      else { out.push([4, rows[i]]); }
      if (out.length > 600) { break; }
    }
    out.sort(function (a, b) { return a[0] - b[0] || b[1][2] - a[1][2]; });
    out = out.slice(0, 25);
    hits.innerHTML = '';
    if (!out.length && !gHits.length) {
      if (shard.n > rows.length) {
        note.textContent = 'No match in the top ' + rows.length.toLocaleString() +
          ' of ' + shard.n.toLocaleString() + ' names in this search shard. ' +
          'Try a more distinctive word from the name, or browse Employers A to Z.';
      } else {
        note.textContent = 'Nothing here matches. That does not mean the ' +
          'Board has nothing: it means this site has not loaded it. Try the ' +
          'Board’s own case search at nlrb.gov.';
      }
      return;
    }
    note.textContent = (gHits.length + out.length) + ' shown.' +
      (shard.n > rows.length
        ? ' This shard has ' + shard.n.toLocaleString() + ' names, so only '
          + 'the ' + rows.length.toLocaleString() + ' with the most records are '
          + 'searched here. Adding a local number or city helps narrow it.'
        : '');
    gHits.forEach(function (g) {
      var li = document.createElement('li'),
          a = document.createElement('a');
      a.href = 'groups/' + g[1] + '.html';
      a.className = 'grouphit';
      a.innerHTML = '<div class="n"></div><div class="s"></div>';
      a.firstChild.textContent = g[0];
      a.lastChild.textContent = 'Big name · ' + g[2] +
        (g[2] === 1 ? ' case' : ' cases') + ' gathered';
      li.appendChild(a);
      hits.appendChild(li);
    });
    out.forEach(function (row) {
      var e = row[1],
          li = document.createElement('li'),
          a = document.createElement('a'),
          isU = e.length > 4 && e[4] === 'u',
          stArr = e[3] ? e[3].split(',') : [],
          stTxt = stArr.length > 10 ? (stArr.slice(0, 10).join(', ') + ', +' + (stArr.length - 10) + ' more') : stArr.join(', ');
      a.href = isU ? e[1] : ('employers/' + e[1] + '.html');
      a.innerHTML = '<div class="n"></div><div class="s"></div>';
      a.firstChild.textContent = e[0];
      a.lastChild.textContent = isU
        ? ('Union election tallies · ' + e[2] + (e[2] === 1 ? ' election' : ' elections')
           + (stTxt ? ' · ' + stTxt : ''))
        : (e[2] + (e[2] === 1 ? ' case' : ' cases') + (stTxt ? ' · ' + stTxt : ''));
      li.appendChild(a);
      hits.appendChild(li);
    });
  }

  box.addEventListener('input', run);
  run();
}());
