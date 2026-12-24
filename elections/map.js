
(function () {
  var MONTHS = ['January','February','March','April','May','June','July',
                'August','September','October','November','December'];
  var SAY = {'for': 'A majority voted for a union.',
             'against': 'A majority voted against representation.',
             'open': 'Not settled by the count.'};
  var calm = window.matchMedia &&
             window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var NS = 'http://www.w3.org/2000/svg';
  var statesPromise = fetch('../assets/us_states.json').then(function (r) { return r.json(); }).catch(function () { return null; });

  [].forEach.call(document.querySelectorAll('.mapfig'), function (fig) {
    var svg = fig.querySelector('.usmap'), tip = fig.querySelector('.maptip'),
        wrap = fig.querySelector('.mapwrap'), hot = null, pinned = false,
        touch = false, full = svg.getAttribute('viewBox');

    statesPromise.then(function (outlines) {
      var sg = svg.querySelector('.states');
      if (!outlines || !sg || sg.childElementCount) { return; }
      var frag = document.createDocumentFragment();
      Object.keys(outlines).forEach(function (k) {
        var p = document.createElementNS(NS, 'path');
        p.setAttribute('d', outlines[k]);
        frag.appendChild(p);
      });
      sg.appendChild(frag);
    });

    function readMarks() {
      return [].map.call(svg.querySelectorAll('.marks a'), function (a) {
        var m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(a.getAttribute('transform'));
        return {a: a, x: +m[1], y: +m[2],
                st: a.getAttribute('data-st') || '',
                kind: a.getAttribute('class').replace('k-', '').split(' ')[0]};
      });
    }

    var marks = readMarks();
    var marksSrc = svg.getAttribute('data-marks');
    var allRows = null;
    var yrSel = fig.querySelector('#el-year');
    var yrCnt = fig.querySelector('#el-yrcnt');
    var params = new URLSearchParams(window.location.search);
    var initYear = params.get('year');
    var initRegion = (params.get('region') || '').toLowerCase();
    var initKinds = params.get('kinds');

    if (yrSel && initYear) {
      var hasOpt = [].some.call(yrSel.options, function (o) { return o.value === initYear; });
      if (hasOpt) yrSel.value = initYear;
    }
    if (initKinds) {
      var kSet = {};
      initKinds.split(',').forEach(function (k) { kSet[k.trim()] = true; });
      if (kSet['for'] || kSet['against'] || kSet['open']) {
        [].forEach.call(fig.querySelectorAll('[data-kind]'), function (b) {
          var k = b.getAttribute('data-kind');
          var on = Boolean(kSet[k]);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          [].forEach.call(document.querySelectorAll('.tallies li[data-kind="' + k + '"]'),
            function (li) { li.hidden = !on; });
        });
      }
    }

    function activeKinds() {
      var on = {};
      [].forEach.call(fig.querySelectorAll('[data-kind]'), function (b) {
        on[b.getAttribute('data-kind')] = b.getAttribute('aria-pressed') === 'true';
      });
      return on;
    }

    function activeRegionInfo() {
      var btn = fig.querySelector('[data-view].on');
      if (!btn) return {key: 'all', label: 'All', states: null};
      var key = btn.getAttribute('data-region') || 'all';
      var stAttr = btn.getAttribute('data-states') || '';
      var map = null;
      if (key !== 'all' && stAttr) {
        map = {};
        stAttr.split(/\s+/).forEach(function (s) { if (s) map[s] = true; });
      }
      return {key: key, label: btn.textContent.trim(), states: map};
    }

    function syncUrl() {
      if (!window.history || !window.history.replaceState) return;
      var u = new URL(window.location.href);
      var sp = u.searchParams;
      if (yrSel) {
        var defYr = yrSel.options[0] ? yrSel.options[0].value : '';
        if (yrSel.value && yrSel.value !== defYr) sp.set('year', yrSel.value);
        else sp.delete('year');
      }
      var reg = activeRegionInfo();
      if (reg.key && reg.key !== 'all') sp.set('region', reg.key);
      else sp.delete('region');
      var ko = activeKinds();
      var onList = ['for', 'against', 'open'].filter(function (k) { return ko[k] !== false; });
      if (onList.length > 0 && onList.length < 3) sp.set('kinds', onList.join(','));
      else sp.delete('kinds');
      window.history.replaceState(null, '', u.toString());
    }

    function updateTallyCount() {
      if (!yrCnt) return;
      var reg = activeRegionInfo();
      var ko = activeKinds();
      var allKindsOn = (ko['for'] !== false && ko['against'] !== false && ko['open'] !== false);
      var totalYr = marks.length;
      var shown = 0;
      marks.forEach(function (m) {
        if (ko[m.kind] === false) return;
        if (reg.states && !reg.states[m.st]) return;
        shown++;
      });
      if (reg.states) {
        yrCnt.textContent = shown.toLocaleString() + ' tallies in ' + reg.label + ' (' + totalYr.toLocaleString() + ' US)';
      } else if (!allKindsOn) {
        yrCnt.textContent = shown.toLocaleString() + ' of ' + totalYr.toLocaleString() + ' tallies';
      } else {
        yrCnt.textContent = totalYr.toLocaleString() + ' tallies';
      }
    }

    function applyMarksFilter() {
      var reg = activeRegionInfo();
      var ko = activeKinds();
      marks.forEach(function (m) {
        var hide = (ko[m.kind] === false) || Boolean(reg.states && m.st && !reg.states[m.st]);
        m.a.classList.toggle('off', hide);
      });
      [].forEach.call(document.querySelectorAll('.tallies li[id]'), function (li) {
        var k = li.getAttribute('data-kind');
        var stMatch = true;
        if (reg.states) {
          var subSpans = li.querySelectorAll('.sub span');
          if (subSpans.length >= 3) {
            var mSt = /,\s*([A-Z]{2})\s*$/.exec(subSpans[2].textContent || '');
            if (mSt) stMatch = Boolean(reg.states[mSt[1]]);
          }
        }
        li.hidden = (ko[k] === false) || !stMatch;
      });
      updateTallyCount();
    }

    function renderYear(yr, skipUrl) {
      if (!allRows) return;
      clear();
      var mg = svg.querySelector('.marks');
      mg.textContent = '';
      marks = [];
      var kindFull = {f: 'for', a: 'against', o: 'open'};
      var frag = document.createDocumentFragment();
      allRows.forEach(function (row) {
        if (yr && yr !== 'all') {
          var vparts = (row[6] || '').split('|');
          if (!vparts[3] || vparts[3].slice(0, 4) !== yr) return;
        }
        var x = row[0], y = row[1], rad = row[2], kind = kindFull[row[3]] || 'open',
            st = row[7] || '',
            a = document.createElementNS(NS, 'a'), sh;
        a.setAttribute('class', 'k-' + kind);
        a.setAttribute('href', row[4]);
        a.setAttribute('aria-label', row[5]);
        a.setAttribute('data-v', row[6]);
        if (st) a.setAttribute('data-st', st);
        a.setAttribute('transform', 'translate(' + x + ',' + y + ')');
        if (kind === 'open') {
          var q = +(rad * 1.25).toFixed(1);
          sh = document.createElementNS(NS, 'path');
          sh.setAttribute('class', 'mk m-open');
          sh.setAttribute('d', 'M0,' + (-q) + 'L' + q + ',0L0,' + q + 'L' + (-q) + ',0Z');
        } else {
          sh = document.createElementNS(NS, 'circle');
          sh.setAttribute('class', 'mk m-' + kind);
          sh.setAttribute('r', rad);
        }
        a.appendChild(sh);
        frag.appendChild(a);
        marks.push({a: a, x: x, y: y, kind: kind, st: st});
      });
      mg.appendChild(frag);
      applyMarksFilter();
      if (!skipUrl) syncUrl();
    }

    if (marksSrc && !marks.length) {
      fetch(marksSrc).then(function (r) { return r.json(); }).then(function (rows) {
        allRows = rows;
        renderYear(yrSel ? yrSel.value : 'all', true);
      });
    } else if (marks.length) {
      applyMarksFilter();
    }
    if (yrSel) {
      yrSel.addEventListener('change', function () { renderYear(yrSel.value, false); });
    }

    function nice(iso) {
      var p = iso.split('-');
      return (+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0];
    }

    function line(cls, text) {
      var d = document.createElement('div');
      d.className = cls; d.textContent = text; tip.appendChild(d);
      return d;
    }

    function fill(m, withLink) {
      var v = m.a.getAttribute('data-v').split('|');
      tip.textContent = '';
      var votes = v[0] ? v[0].split('/') : [], count;
      if (!votes.length && v[1] === '') {
        count = 'No count in the Board’s export';
      } else {
        count = (votes.length > 1 ? votes.join(' and ') + ' for the unions'
                                  : (votes[0] || 0) + ' for') +
                ' · ' + (v[1] === '' ? 0 : v[1]) + ' against';
      }
      if (withLink) {
        var head = document.createElement('div');
        head.className = 'maptip-head';
        var vDiv = document.createElement('div');
        vDiv.className = 'v';
        vDiv.textContent = count;
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'maptip-close';
        closeBtn.setAttribute('aria-label', 'Close');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          clear();
        });
        head.appendChild(vDiv);
        head.appendChild(closeBtn);
        tip.appendChild(head);
      } else {
        line('v', count);
      }
      line('s', SAY[m.kind] + (v[4] ? ' Challenged ballots could change it.' : ''));
      line('n', m.a.getAttribute('aria-label'));
      line('d', (v[2] ? (+v[2]).toLocaleString() + ' eligible · ' : '') +
                'counted ' + nice(v[3]));
      if (withLink) {
        var go = document.createElement('a');
        go.className = 'go'; go.href = m.a.getAttribute('href');
        go.textContent = 'Go to this count'; tip.appendChild(go);
      }
    }

    function show(m, withLink) {
      if (hot && hot !== m) { hot.a.classList.remove('hot'); }
      hot = m; m.a.classList.add('hot');
      fill(m, withLink);
      tip.hidden = false;
      if (window.innerWidth <= 640) {
        tip.style.left = ''; tip.style.top = '';
        return;
      }
      var w = wrap.getBoundingClientRect(),
          r = m.a.getBoundingClientRect(),
          cx = r.left + r.width / 2 - w.left,
          tw = tip.offsetWidth, th = tip.offsetHeight,
          left = Math.max(6, Math.min(w.width - tw - 6, cx - tw / 2)),
          top = r.top - w.top - th - 10;
      if (top < 4) { top = r.bottom - w.top + 10; }
      tip.style.left = left + 'px'; tip.style.top = top + 'px';
    }

    function clear() {
      if (hot) { hot.a.classList.remove('hot'); }
      hot = null; pinned = false; tip.hidden = true;
    }

    // The pointer only has to be closest, never dead centre: a unit of four
    // people is a dot a few pixels wide.
    function nearest(ev) {
      var best = null, bd = 28 * 28;
      marks.forEach(function (m) {
        if (m.a.classList.contains('off')) { return; }
        var r = m.a.getBoundingClientRect();
        if (!r.width) { return; }
        var dx = r.left + r.width / 2 - ev.clientX,
            dy = r.top + r.height / 2 - ev.clientY,
            edge = Math.max(0, Math.sqrt(dx * dx + dy * dy) - r.width / 2);
        if (edge * edge < bd) { bd = edge * edge; best = m; }
      });
      return best;
    }

    svg.addEventListener('pointerdown', function (ev) {
      touch = ev.pointerType === 'touch' || ev.pointerType === 'pen';
    });
    svg.addEventListener('pointermove', function (ev) {
      if (touch || pinned) { return; }
      var m = nearest(ev);
      if (m) { show(m, false); svg.classList.add('aim'); }
      else { clear(); svg.classList.remove('aim'); }
    });
    svg.addEventListener('pointerleave', function () {
      if (!pinned) { clear(); } svg.classList.remove('aim');
    });
    svg.addEventListener('click', function (ev) {
      var m = nearest(ev);
      if (touch || window.innerWidth <= 640) { // first tap reads, the card's link goes
        ev.preventDefault();
        if (m) { show(m, true); pinned = true; } else { clear(); }
        return;
      }
      if (m && !ev.target.closest('a')) { location.href = m.a.getAttribute('href'); }
      else if (m && ev.target.closest('a') !== m.a) {
        ev.preventDefault(); location.href = m.a.getAttribute('href');
      }
    });
    svg.addEventListener('focusin', function (ev) {
      var a = ev.target.closest('a');
      marks.some(function (m) { if (m.a === a) { show(m, false); return true; } });
    });
    svg.addEventListener('focusout', function () { if (!pinned) { clear(); } });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { clear(); }
    });

    // ---- the size key is drawn at the map's true scale
    function key() {
      var vb = svg.getAttribute('viewBox').split(' ').map(Number),
          inv = Math.pow(vb[2] / 1000, 0.62),
          px = svg.getBoundingClientRect().width / vb[2];
      [].forEach.call(fig.querySelectorAll('.sizekey circle'), function (c) {
        c.setAttribute('r', (c.getAttribute('data-r') * inv * px).toFixed(1));
      });
    }
    key();
    window.addEventListener('resize', key);

    // ---- zoom presets. Marks keep a steady size as the map grows.
    function setView(box) {
      var from = svg.getAttribute('viewBox').split(' ').map(Number),
          to = box.split(' ').map(Number), t0 = null;
      function apply(b) {
        svg.setAttribute('viewBox', b.join(' '));
        svg.style.setProperty('--inv', Math.pow(b[2] / 1000, 0.62).toFixed(3));
      }
      clear();
      if (calm) { apply(to); key(); return; }
      function step(ts) {
        if (t0 === null) { t0 = ts; }
        var k = Math.min(1, (ts - t0) / 420), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        apply(from.map(function (f, i) { return f + (to[i] - f) * e; }));
        if (k < 1) { requestAnimationFrame(step); } else { key(); }
      }
      requestAnimationFrame(step);
    }
    [].forEach.call(fig.querySelectorAll('[data-view]'), function (b) {
      b.addEventListener('click', function () {
        [].forEach.call(fig.querySelectorAll('[data-view]'), function (x) {
          x.classList.toggle('on', x === b);
        });
        setView(b.getAttribute('data-view'));
        applyMarksFilter();
        syncUrl();
      });
    });
    if (initRegion && initRegion !== 'all') {
      var rBtn = fig.querySelector('[data-region="' + initRegion.replace(/[^a-z]/g, '') + '"]');
      if (rBtn) {
        [].forEach.call(fig.querySelectorAll('[data-view]'), function (x) {
          x.classList.toggle('on', x === rBtn);
        });
        svg.setAttribute('viewBox', rBtn.getAttribute('data-view'));
        var vbInit = rBtn.getAttribute('data-view').split(' ').map(Number);
        svg.style.setProperty('--inv', Math.pow(vbInit[2] / 1000, 0.62).toFixed(3));
        key();
        applyMarksFilter();
      }
    }

    // ---- show or hide a kind of mark. Scopes the list under the map too.
    [].forEach.call(fig.querySelectorAll('[data-kind]'), function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        clear();
        applyMarksFilter();
        syncUrl();
      });
    });

    // ---- a row in the list lights its mark
    [].forEach.call(document.querySelectorAll('.tallies li[id]'), function (li) {
      var m = null;
      marks.some(function (x) {
        if (x.a.getAttribute('href') === '#' + li.id) { m = x; return true; }
      });
      if (!m) { return; }
      li.addEventListener('mouseenter', function () { m.a.classList.add('hot'); });
      li.addEventListener('mouseleave', function () { if (hot !== m) { m.a.classList.remove('hot'); } });
    });
  });
}());
