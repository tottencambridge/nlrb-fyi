
(function () {
  var box = document.getElementById('q'),
      panel = document.getElementById('hitpanel'),
      hits = document.getElementById('hits'),
      note = document.getElementById('hitnote'),
      adv = document.getElementById('hitadv'),
      cache = {}, pending = null, total = 0, groups = [], activeIdx = -1;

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

  var UNION_FULL = {
    'UFCW': 'United Food and Commercial Workers',
    'RWDSU (UFCW)': 'Retail, Wholesale and Department Store Union',
    'SEIU': 'Service Employees International Union',
    'UAW': 'United Auto Workers',
    'IBEW': 'International Brotherhood of Electrical Workers',
    'Teamsters': 'International Brotherhood of Teamsters',
    'Teamsters (IBT)': 'International Brotherhood of Teamsters',
    'IBT': 'International Brotherhood of Teamsters',
    'CWA': 'Communications Workers of America',
    'AFSCME': 'American Federation of State, County and Municipal Employees',
    'USW': 'United Steelworkers',
    'LIUNA': "Laborers' International Union of North America",
    'IATSE': 'International Alliance of Theatrical Stage Employees',
    'IAM': 'International Association of Machinists and Aerospace Workers',
    'IAMAW': 'International Association of Machinists and Aerospace Workers',
    'BCTGM': 'Bakery, Confectionery, Tobacco Workers and Grain Millers',
    'OPEIU': 'Office and Professional Employees International Union',
    'AFT': 'American Federation of Teachers',
    'APWU': 'American Postal Workers Union',
    'NALC': 'National Association of Letter Carriers',
    'ATU': 'Amalgamated Transit Union',
    'IUOE': 'International Union of Operating Engineers',
    'IUPAT': 'International Union of Painters and Allied Trades',
    'NNU': 'National Nurses United',
    'ILWU': 'International Longshore and Warehouse Union',
    'ILA': "International Longshoremen's Association",
    'AFGE': 'American Federation of Government Employees',
    'NEA': 'National Education Association',
    'UNITE HERE': 'Hospitality, gaming, and food service workers'
  };

  try { total = Number(box.getAttribute('data-total')) || 0; } catch (e) {}
  try { groups = JSON.parse(box.getAttribute('data-groups') || '[]'); }
  catch (e) { groups = []; }
  idle();

  function idle() {
    note.textContent = '';
    hits.innerHTML = '';
    activeIdx = -1;
    if (panel) { panel.hidden = true; }
    if (adv) { adv.href = 'employers/index.html'; }
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString();
  }

  function fmtStates(stStr) {
    var arr = stStr ? String(stStr).split(',').filter(Boolean) : [];
    if (!arr.length) { return ''; }
    if (arr.length >= 45) { return 'Nationwide'; }
    if (arr.length >= 13) { return arr.length + ' states'; }
    if (arr.length > 5) { return arr.slice(0, 5).join(', ') + ' +' + (arr.length - 5) + ' more'; }
    return arr.join(', ');
  }

  function appendHighlighted(parent, text, parts) {
    var s = String(text || '');
    if (!parts || !parts.length || !s) {
      parent.appendChild(document.createTextNode(s));
      return;
    }
    var low = s.toLowerCase(), ranges = [], i, tok, idx, from;
    for (i = 0; i < parts.length; i++) {
      tok = parts[i].replace(/&/g, '');
      if (!tok || tok.length < 1) { continue; }
      from = 0;
      while ((idx = low.indexOf(tok, from)) !== -1) {
        ranges.push([idx, idx + tok.length]);
        from = idx + tok.length;
      }
    }
    if (!ranges.length) {
      parent.appendChild(document.createTextNode(s));
      return;
    }
    ranges.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    var merged = [ranges[0]];
    for (i = 1; i < ranges.length; i++) {
      var prev = merged[merged.length - 1];
      if (ranges[i][0] <= prev[1]) {
        if (ranges[i][1] > prev[1]) { prev[1] = ranges[i][1]; }
      } else {
        merged.push(ranges[i]);
      }
    }
    var pos = 0;
    for (i = 0; i < merged.length; i++) {
      if (merged[i][0] > pos) {
        parent.appendChild(document.createTextNode(s.slice(pos, merged[i][0])));
      }
      var mk = document.createElement('mark');
      mk.className = 'hit-hl';
      mk.textContent = s.slice(merged[i][0], merged[i][1]);
      parent.appendChild(mk);
      pos = merged[i][1];
    }
    if (pos < s.length) {
      parent.appendChild(document.createTextNode(s.slice(pos)));
    }
  }

  function activeLinks() {
    var all = hits.querySelectorAll('a.hit-row'), out = [], i, node, skip;
    for (i = 0; i < all.length; i++) {
      node = all[i];
      skip = false;
      while (node && node !== hits) {
        if (node.hidden) { skip = true; break; }
        node = node.parentNode;
      }
      if (!skip) {
        out.push(all[i]);
      }
    }
    return out;
  }

  function setActive(idx) {
    var links = activeLinks(), i;
    for (i = 0; i < links.length; i++) {
      links[i].classList.remove('is-active');
    }
    if (!links.length) { activeIdx = -1; return; }
    if (idx < 0) { activeIdx = -1; return; }
    if (idx >= links.length) { idx = links.length - 1; }
    activeIdx = idx;
    links[idx].classList.add('is-active');
    if (links[idx].scrollIntoView) {
      links[idx].scrollIntoView({ block: 'nearest' });
    }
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
    var raw = box.value.trim(),
        q = norm(raw);
    hits.innerHTML = '';
    activeIdx = -1;
    if (q.replace(/&/g, '').length < 2) { idle(); return; }
    if (panel) { panel.hidden = false; }
    if (adv) { adv.href = 'employers/index.html?tab=top&q=' + encodeURIComponent(raw); }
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

  function makeRow(opts, parts) {
    var li = document.createElement('li'),
        a = document.createElement('a'),
        main = document.createElement('div'),
        titleLine = document.createElement('div'),
        nm = document.createElement('span'),
        stat = document.createElement('div'),
        num = document.createElement('span'),
        unit = document.createElement('span');
    a.href = opts.href;
    a.className = 'hit-row' + (opts.featured ? ' is-featured' : '') + (opts.local ? ' is-local' : '');
    main.className = 'hit-main';
    titleLine.className = 'hit-title-line';
    nm.className = 'hit-n';
    appendHighlighted(nm, opts.name, parts);
    titleLine.appendChild(nm);
    if (opts.fullName) {
      var fn = document.createElement('span');
      fn.className = 'hit-full';
      fn.textContent = opts.fullName;
      titleLine.appendChild(fn);
    }
    if (opts.badge) {
      var bd = document.createElement('span');
      bd.className = 'hit-badge' + (opts.badgeCls ? ' ' + opts.badgeCls : '');
      bd.textContent = opts.badge;
      titleLine.appendChild(bd);
    }
    main.appendChild(titleLine);
    if (opts.sub) {
      var sub = document.createElement('div');
      sub.className = 'hit-sub';
      sub.textContent = opts.sub;
      main.appendChild(sub);
    }
    stat.className = 'hit-stat';
    num.textContent = fmtNum(opts.count);
    unit.className = 'hit-unit';
    unit.textContent = ' ' + opts.unit;
    stat.appendChild(num);
    stat.appendChild(unit);
    if (!opts.local) {
      var arr = document.createElement('span');
      arr.className = 'hit-arrow';
      arr.setAttribute('aria-hidden', 'true');
      arr.textContent = ' →';
      stat.appendChild(arr);
    }
    a.appendChild(main);
    a.appendChild(stat);
    li.appendChild(a);
    return li;
  }

  function makeSection(title, descText, metaText, listCls) {
    var sec = document.createElement('section'),
        hd = document.createElement('div'),
        left = document.createElement('span'),
        tl = document.createElement('span'),
        ul = document.createElement('ul');
    sec.className = 'hit-sec';
    hd.className = 'hit-sec-hd';
    left.className = 'hit-sec-left';
    tl.className = 'hit-sec-tl';
    tl.textContent = title;
    left.appendChild(tl);
    if (descText) {
      var ds = document.createElement('span');
      ds.className = 'hit-sec-desc';
      ds.textContent = descText;
      left.appendChild(ds);
    }
    hd.appendChild(left);
    var mt = document.createElement('span');
    mt.className = 'hit-sec-meta';
    mt.textContent = metaText || '';
    hd.appendChild(mt);
    ul.className = listCls;
    sec.appendChild(hd);
    sec.appendChild(ul);
    return { sec: sec, ul: ul, meta: mt };
  }

  function render(shard, q) {
    var rows = shard.rows || [], fams = [], locs = [], chains = [], emps = [],
        i, r, n, isU, isC, isLocal, starts, rk,
        qClean = q.replace(/&/g, ''),
        parts = q.split(' ').filter(Boolean),
        gHits = groupHits(parts);
    for (i = 0; i < rows.length; i++) {
      r = rows[i];
      n = norm(r[0]);
      if (!matchesAll(n, parts)) { continue; }
      isU = r.length > 4 && r[4] === 'u';
      isC = r.length > 4 && r[4] === 'c';
      isLocal = isU && (r[1].indexOf('?local=') !== -1 || /\b(local|lodge|chapter|branch|division|unit)\b|#\d+/i.test(r[0]));
      starts = (n.indexOf(q) === 0 || n.replace(/&/g, '').indexOf(qClean) === 0);
      if (starts) { rk = 0; }
      else if ((' ' + n).indexOf(' ' + parts[0]) !== -1) { rk = 1; }
      else { rk = 2; }
      if (isLocal) { locs.push([rk, r]); }
      else if (isU) { fams.push([rk, r]); }
      else if (isC) { chains.push([rk, r]); }
      else { emps.push([rk, r]); }
    }
    var byRank = function (a, b) { return a[0] - b[0] || b[1][2] - a[1][2]; };
    fams.sort(byRank);
    locs.sort(byRank);
    chains.sort(byRank);
    emps.sort(byRank);

    hits.innerHTML = '';
    activeIdx = -1;
    if (panel) { panel.hidden = false; }

    var gShown = gHits.slice(0, 4),
        fShown = fams.slice(0, 5),
        cShown = chains.slice(0, 5),
        lAll = locs.slice(0, 24),
        hasFeat = fShown.length > 0 || cShown.length > 0 || lAll.length > 0,
        eShown = emps.slice(0, hasFeat ? 8 : 15),
        lInit = Math.min(6, lAll.length),
        hasLocalHint = /\d|\b(local|lodge|chapter|branch|division|unit)\b/i.test(q),
        collapseExtra = fShown.length > 0 && !hasLocalHint,
        toggleBar = null,
        toggleBtns = [];

    function addToggle(label, sec) {
      if (!toggleBar) {
        toggleBar = document.createElement('div');
        toggleBar.className = 'hit-toggles';
      }
      var tb = document.createElement('button');
      tb.type = 'button';
      tb.className = 'hit-toggle';
      tb.textContent = label;
      tb.addEventListener('click', function () {
        sec.hidden = false;
        tb.hidden = true;
        var anyLeft = false, t;
        for (t = 0; t < toggleBtns.length; t++) {
          if (!toggleBtns[t].hidden) { anyLeft = true; break; }
        }
        if (!anyLeft && toggleBar) { toggleBar.hidden = true; }
        setActive(-1);
      });
      toggleBtns.push(tb);
      toggleBar.appendChild(tb);
    }

    if (!gShown.length && !fShown.length && !cShown.length && !lAll.length && !eShown.length) {
      if (shard.n > rows.length) {
        note.textContent = 'No match in the top ' + fmtNum(rows.length) +
          ' of ' + fmtNum(shard.n) + ' names in this search shard. ' +
          'Try a more distinctive word from the name, or browse Employers A to Z.';
      } else {
        note.textContent = 'Nothing here matches. That does not mean the ' +
          'Board has nothing: it means this site has not loaded it. Try the ' +
          'Board’s own case search at nlrb.gov.';
      }
      return;
    }

    if (gShown.length) {
      var gs = makeSection('Big names', 'All Board filings grouped by company', gHits.length > gShown.length ? (gShown.length + ' of ' + fmtNum(gHits.length)) : '', 'hit-list');
      gShown.forEach(function (g) {
        gs.ul.appendChild(makeRow({
          href: 'groups/' + g[1] + '.html',
          name: g[0],
          sub: 'Gathered filings across Board spellings',
          count: g[2],
          unit: g[2] === 1 ? 'case gathered' : 'cases gathered',
          featured: true
        }, parts));
      });
      hits.appendChild(gs.sec);
    }

    if (fShown.length) {
      var fs = makeSection('Unions', 'Election history by national union', fams.length > fShown.length ? (fShown.length + ' of ' + fmtNum(fams.length)) : '', 'hit-list');
      fShown.forEach(function (row) {
        var e = row[1],
            stTxt = fmtStates(e[3]),
            subParts = [];
        if (e.length > 5 && e[5]) { subParts.push(e[5]); }
        if (stTxt) { subParts.push(stTxt); }
        fs.ul.appendChild(makeRow({
          href: e[1],
          name: e[0],
          fullName: UNION_FULL[e[0]] || '',
          sub: subParts.join(' · '),
          count: e[2],
          unit: e[2] === 1 ? 'election' : 'elections',
          featured: true
        }, parts));
      });
      hits.appendChild(fs.sec);
    }

    if (cShown.length) {
      var cs = makeSection('Store maps', 'Mapped unionized locations', chains.length > cShown.length ? (cShown.length + ' of ' + fmtNum(chains.length)) : '', 'hit-list');
      cShown.forEach(function (row) {
        var e = row[1],
            stTxt = fmtStates(e[3]),
            subParts = [];
        if (e.length > 5 && e[5]) { subParts.push(e[5]); }
        if (stTxt) { subParts.push(stTxt); }
        cs.ul.appendChild(makeRow({
          href: e[1],
          name: e[0],
          badge: 'Store map',
          badgeCls: 'is-big',
          sub: subParts.join(' · '),
          count: e[2],
          unit: e[2] === 1 ? 'active site' : 'active sites',
          featured: true
        }, parts));
      });
      hits.appendChild(cs.sec);
    }

    var ls = null, es = null;

    if (lAll.length) {
      var lsMeta = locs.length > lInit ? ('1-' + lInit + ' of ' + fmtNum(locs.length)) : (fmtNum(lAll.length) + ' shown');
      ls = makeSection('Local chapters', 'Election history by local', lsMeta, 'hit-locals-grid');
      lAll.forEach(function (row, idx) {
        var e = row[1],
            li = makeRow({
              href: e[1],
              name: e[0],
              sub: fmtStates(e[3]),
              count: e[2],
              unit: e[2] === 1 ? 'election' : 'elections',
              local: true
            }, parts);
        if (idx >= lInit) { li.hidden = true; }
        ls.ul.appendChild(li);
      });
      if (lAll.length > lInit) {
        var moreN = lAll.length - lInit,
            btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hit-more';
        btn.textContent = 'Show ' + moreN + ' more ' + (moreN === 1 ? 'local' : 'locals');
        btn.addEventListener('click', function () {
          var items = ls.ul.children, k;
          for (k = 0; k < items.length; k++) { items[k].hidden = false; }
          ls.meta.textContent = locs.length > lAll.length
            ? (lAll.length + ' of ' + fmtNum(locs.length))
            : (fmtNum(lAll.length) + ' shown');
          btn.hidden = true;
          setActive(-1);
        });
        ls.sec.appendChild(btn);
      }
      if (collapseExtra) {
        ls.sec.hidden = true;
        addToggle('Show ' + fmtNum(locs.length) + ' local ' + (locs.length === 1 ? 'chapter' : 'chapters'), ls.sec);
      }
    }

    if (eShown.length) {
      var esMeta = emps.length > eShown.length ? (eShown.length + ' of ' + fmtNum(emps.length)) : '';
      es = makeSection('NLRB case pages', 'Charges & petitions filed under each name', esMeta, 'hit-list');
      eShown.forEach(function (row) {
        var e = row[1],
            isM = e.length > 4 && e[4] === 'm',
            stTxt = fmtStates(e[3]),
            sub = stTxt;
        if (isM) {
          var nR = e[5] || 0, nC = e[6] || 0, partsM = [];
          if (nR > 0) { partsM.push(fmtNum(nR) + (nR === 1 ? ' election petition' : ' election petitions')); }
          if (nC > 0) { partsM.push(fmtNum(nC) + (nC === 1 ? ' labor charge' : ' labor charges')); }
          if (stTxt) { partsM.push(stTxt); }
          sub = partsM.join(' · ');
        }
        es.ul.appendChild(makeRow({
          href: isM ? e[1] : ('employers/' + e[1] + '.html'),
          name: e[0],
          sub: sub,
          count: e[2],
          unit: e[2] === 1 ? 'case' : 'cases'
        }, parts));
      });
      if (collapseExtra) {
        es.sec.hidden = true;
        addToggle('Show ' + fmtNum(emps.length) + ' NLRB case ' + (emps.length === 1 ? 'page' : 'pages'), es.sec);
      }
    }

    if (toggleBar) {
      hits.appendChild(toggleBar);
    }
    if (ls) { hits.appendChild(ls.sec); }
    if (es) { hits.appendChild(es.sec); }

    var shownTotal = gShown.length + fShown.length + cShown.length + (collapseExtra ? 0 : (lInit + eShown.length)),
        matchTotal = gHits.length + fams.length + chains.length + locs.length + emps.length;
    if (collapseExtra) {
      note.textContent = (!gShown.length && !cShown.length
        ? fmtNum(fShown.length) + (fShown.length === 1 ? ' union shown. ' : ' unions shown. ')
        : fmtNum(shownTotal) + (shownTotal === 1 ? ' result shown. ' : ' results shown. ')) +
        'Type a local number (like "ufcw 1445") to narrow.';
    } else {
      note.textContent = fmtNum(shownTotal) + ' shown of ' + fmtNum(matchTotal) +
        (matchTotal === 1 ? ' match.' : ' matches.') +
        (shard.n > rows.length
          ? ' Top ' + fmtNum(rows.length) + ' of ' + fmtNum(shard.n) +
            ' names in this shard searched; add a local number or city to narrow.'
          : '');
    }
  }

  box.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      box.value = '';
      pending = null;
      idle();
      return;
    }
    if (panel && panel.hidden) { return; }
    var links = activeLinks();
    if (ev.key === 'ArrowDown') {
      if (!links.length) { return; }
      ev.preventDefault();
      setActive(activeIdx + 1 >= links.length ? 0 : activeIdx + 1);
    } else if (ev.key === 'ArrowUp') {
      if (!links.length) { return; }
      ev.preventDefault();
      setActive(activeIdx <= 0 ? links.length - 1 : activeIdx - 1);
    } else if (ev.key === 'Enter' && activeIdx >= 0 && links[activeIdx]) {
      ev.preventDefault();
      links[activeIdx].click();
    }
  });

  box.addEventListener('input', run);
  run();
}());
