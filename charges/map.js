(function () {
  var DATA_URL = '../data/charges_cities.json';
  var META_URL = '../data/charges_meta.json';
  var STATES_URL = '../assets/us_states.json';
  var SHARD_BASE = '../data/charges/';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var STATE = {
    cities: [],
    unmapped: [],
    meta: null,
    shards: {},
    filters: { ca: true, cb: true, oth: true, open_only: false },
    selectedIdx: -1,
    hoverIdx: -1,
    queryText: '',
    searchPt: null,
    cityIndex: {},
    stateLabels: [],
    vx: -70, vy: 0, vw: 1000, vh: 600
  };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function mountLedgerLayout() {
    var wrap = document.querySelector('.wrap');
    var stage = document.querySelector('.stage');
    if (!wrap || !stage || document.querySelector('.ledger-shell')) return;

    var shell = el('div', 'ledger-shell');
    var rail = el('div', 'ledger-rail');
    var atlas = el('div', 'atlas-stage');

    var covBar = el('div', 'chain-bar');
    var cov = el('div', 'cov-strip'); cov.id = 'cov-strip';
    covBar.appendChild(cov);

    var h1 = wrap.querySelector('h1');
    var dl = document.getElementById('dateline');
    var hs = wrap.querySelector('.headline-stat');
    var un = wrap.querySelector('.union-note');
    var lk = wrap.querySelector('.lookup');
    var ctrl = wrap.querySelector('.controls');
    var mbox = stage.querySelector('.mapbox');
    var panel = stage.querySelector('.panel');

    var ratio = el('div', 'ratio-bar');
    var track = el('div', 'ratio-track');
    var fill = el('div', 'ratio-fill'); fill.id = 'ratio-fill'; fill.style.width = '0%';
    var pfill = el('div', 'ratio-pend'); pfill.id = 'ratio-pend'; pfill.style.width = '0%';
    track.appendChild(fill);
    track.appendChild(pfill);
    var ticks = el('div', 'ratio-ticks');
    var tL = el('span', '', 'Loading coverage...'); tL.id = 'ratio-left';
    var tR = el('span', '', ''); tR.id = 'ratio-right';
    ticks.appendChild(tL);
    ticks.appendChild(tR);
    ratio.appendChild(track);
    ratio.appendChild(ticks);

    rail.appendChild(covBar);
    if (h1) rail.appendChild(h1);
    if (dl) rail.appendChild(dl);
    if (hs) rail.appendChild(hs);
    rail.appendChild(ratio);
    if (un) rail.appendChild(un);
    if (lk) rail.appendChild(lk);
    if (panel) rail.appendChild(panel);

    if (ctrl) atlas.appendChild(ctrl);
    if (mbox) atlas.appendChild(mbox);

    shell.appendChild(rail);
    shell.appendChild(atlas);
    wrap.insertBefore(shell, stage);
    stage.remove();
  }
  mountLedgerLayout();

  function fmtDate(iso) {
    if (!iso || iso.length < 10) return iso || '';
    var p = iso.split('-');
    var m = parseInt(p[1], 10) - 1;
    var d = parseInt(p[2], 10);
    return (MONTHS[m] || p[1]) + ' ' + d + ', ' + p[0];
  }

  function albers(lat0, lon0, p1, p2) {
    var rad = Math.PI / 180;
    var r0p = lat0 * rad, r1 = p1 * rad, r2 = p2 * rad, l0 = lon0 * rad;
    var n = (Math.sin(r1) + Math.sin(r2)) / 2;
    var c = Math.cos(r1) * Math.cos(r1) + 2 * n * Math.sin(r1);
    var rho0 = Math.sqrt(c - 2 * n * Math.sin(r0p)) / n;
    return function (lat, lon) {
      var r = Math.sqrt(Math.max(0, c - 2 * n * Math.sin(lat * rad))) / n;
      var t = n * (lon * rad - l0);
      return [r * Math.sin(t), rho0 - r * Math.cos(t)];
    };
  }
  var LOWER48 = albers(37.5, -96, 29.5, 45.5);
  var ALASKA = albers(64, -154, 55, 65);
  var HAWAII = albers(20.5, -157, 8, 18);
  var PUERTO = albers(18.2, -66.4, 8, 18);

  function project(lat, lon, st) {
    var xy;
    if (st === 'AK' || (!st && lat > 50 && lon < -125)) {
      xy = ALASKA(lat, lon);
      return [150 + xy[0] * 300, 535 - xy[1] * 300];
    }
    if (st === 'HI' || (!st && lat < 25 && lon < -150)) {
      xy = HAWAII(lat, lon);
      return [330 + xy[0] * 1300, 545 - xy[1] * 1300];
    }
    if (st === 'PR' || st === 'VI' || (!st && lat < 20 && lon > -70)) {
      xy = PUERTO(lat, lon);
      return [880 + xy[0] * 2200, 560 - xy[1] * 2200];
    }
    xy = LOWER48(lat, lon);
    return [480 + xy[0] * 1180, 300 - xy[1] * 1180];
  }

  function normSearch(s) {
    return String(s || '').toLowerCase()
      .replace(/_/g, ' ')
      .replace(/([a-z0-9])['\u2019]([a-z0-9])/g, '$1$2')
      .replace(/\b([a-z0-9]{1,2})\s*&\s*([a-z0-9]{1,2})\b/g, '$1_$2')
      .replace(/[^a-z0-9_ ]+/g, ' ')
      .replace(/_/g, '&')
      .replace(/\s+/g, ' ').trim();
  }

  function partyMatchesQuery(name, qNorm) {
    if (!qNorm) return true;
    var hay = ' ' + normSearch(name) + ' ';
    var toks = qNorm.split(' ');
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (!t) continue;
      if (t.indexOf('&') !== -1) {
        var pl = t.replace(/&/g, '');
        if (hay.indexOf(' ' + t + ' ') === -1 && hay.indexOf(' ' + pl + ' ') === -1) return false;
      } else if (t === 'att') {
        if (hay.indexOf(' at&t ') === -1 && hay.indexOf(' att ') === -1) return false;
      } else if (t.length <= 3) {
        if (hay.indexOf(' ' + t) === -1) return false;
      } else if (hay.indexOf(t) === -1) {
        return false;
      }
    }
    return true;
  }

  function caseMatchesFilters(ct, cop) {
    if (STATE.filters.open_only && !cop) return false;
    if (ct === 'CA') return Boolean(STATE.filters.ca);
    if (ct === 'CB') return Boolean(STATE.filters.cb);
    return Boolean(STATE.filters.oth);
  }

  function cityCount(c) {
    var n = 0;
    if (STATE.filters.ca) n += c.ca || 0;
    if (STATE.filters.cb) n += c.cb || 0;
    if (STATE.filters.oth) n += c.oth || 0;
    if (!n) return 0;
    if (STATE.filters.open_only) return Math.min(c.op || 0, n);
    return n;
  }

  function partyCount(p) {
    var n = 0;
    if (STATE.filters.ca) n += p.ca || 0;
    if (STATE.filters.cb) n += p.cb || 0;
    if (STATE.filters.oth) n += p.oth || 0;
    if (!n) return 0;
    if (STATE.filters.open_only) return Math.min(p.op || 0, n);
    return n;
  }

  function syncUrl() {
    if (!window.history || !window.history.replaceState) return;
    var u = new URL(window.location.href);
    var sp = u.searchParams;
    if (STATE.queryText) sp.set('q', STATE.queryText); else sp.delete('q');
    if (!STATE.filters.ca) sp.set('ca', '0'); else sp.delete('ca');
    if (!STATE.filters.cb) sp.set('cb', '0'); else sp.delete('cb');
    if (!STATE.filters.oth) sp.set('oth', '0'); else sp.delete('oth');
    if (STATE.filters.open_only) sp.set('open', '1'); else sp.delete('open');
    window.history.replaceState(null, '', u.toString());
  }

  function updateHeadlineStats() {
    var meta = STATE.meta;
    if (!meta) return;
    var allTypes = STATE.filters.ca && STATE.filters.cb && STATE.filters.oth;
    var big = document.getElementById('st-tot');
    var op = document.getElementById('st-open');
    var rr = document.getElementById('ratio-right');
    if (allTypes && !STATE.filters.open_only) {
      if (big) big.textContent = meta.total_c_cases.toLocaleString() + ' charges';
      if (op) op.textContent = '(' + meta.open_c_cases.toLocaleString() + ' open)';
      if (rr) rr.textContent = meta.city_count.toLocaleString() + ' cities';
      return;
    }
    var citySum = 0, cityOpen = 0, activeCities = 0;
    for (var i = 0; i < STATE.cities.length; i++) {
      var c = STATE.cities[i];
      var cnt = cityCount(c);
      if (cnt > 0) {
        activeCities++;
        citySum += cnt;
        cityOpen += Math.min(c.op || 0, cnt);
      }
    }
    var unmMatch = 0, unmOpen = 0;
    for (var j = 0; j < STATE.unmapped.length; j++) {
      var u = STATE.unmapped[j];
      var isOp = /^open/i.test(u.st || '');
      if (caseMatchesFilters(u.t, isOp)) {
        unmMatch++;
        if (isOp) unmOpen++;
      }
    }
    var tot = (allTypes && STATE.filters.open_only) ? meta.open_c_cases : (citySum + unmMatch);
    var openTot = cityOpen + unmOpen;
    if (big) big.textContent = tot.toLocaleString() + (STATE.filters.open_only ? ' open charges' : ' matching charges');
    if (op) {
      op.textContent = STATE.filters.open_only
        ? '(of ' + meta.total_c_cases.toLocaleString() + ' total)'
        : '(' + openTot.toLocaleString() + ' open)';
    }
    if (rr) rr.textContent = activeCities.toLocaleString() + (activeCities === 1 ? ' city' : ' cities');
  }

  function loadShard(st) {
    if (STATE.shards[st]) return Promise.resolve(STATE.shards[st]);
    return fetch(SHARD_BASE + encodeURIComponent(st) + '.json.gz')
      .then(function (r) {
        if (!r.ok) return { state: st, cities: {} };
        return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
      })
      .then(function (d) { STATE.shards[st] = d; return d; });
  }

  function buildCitySummaryCard(c, idx) {
    var card = el('div', 'store-card' + (idx === STATE.selectedIdx ? ' active' : ''));
    var top = el('div', 'store-top');
    top.appendChild(el('div', 'store-addr', c.c + ', ' + c.st));
    top.appendChild(el('div', 'store-dist', cityCount(c).toLocaleString() + ' charges'));
    card.appendChild(top);

    var parts = [];
    if (c.ca) parts.push(c.ca.toLocaleString() + ' CA (employer)');
    if (c.cb) parts.push(c.cb.toLocaleString() + ' CB (union)');
    if (c.oth) parts.push(c.oth.toLocaleString() + ' other');
    if (c.op) parts.push(c.op.toLocaleString() + ' open');
    card.appendChild(el('div', 'store-city', parts.join(' \u00b7 ')));
    if (c.last) {
      var stLine = el('div', 'status-line');
      stLine.appendChild(el('span', 'st-date', 'Latest charge filed ' + fmtDate(c.last)));
      card.appendChild(stLine);
    }

    card.addEventListener('click', function () {
      selectCity(idx);
    });
    return card;
  }

  function buildPartyCard(p) {
    var card = el('div', 'store-card');
    var top = el('div', 'store-top');
    if (p.slug) {
      var a = el('a', 'store-addr', p.n);
      a.href = '../employers/' + encodeURIComponent(p.slug) + '.html';
      a.setAttribute('data-record', '');
      top.appendChild(a);
    } else {
      var sp = el('div', 'store-addr', p.n);
      sp.setAttribute('data-record', '');
      top.appendChild(sp);
    }
    var cnt = partyCount(p);
    top.appendChild(el('div', 'store-dist', cnt.toLocaleString() + (cnt === 1 ? ' charge' : ' charges')));
    card.appendChild(top);

    var parts = [];
    if (p.ca) parts.push(p.ca.toLocaleString() + ' CA');
    if (p.cb) parts.push(p.cb.toLocaleString() + ' CB');
    if (p.oth) parts.push(p.oth.toLocaleString() + ' other');
    if (p.op) parts.push(p.op.toLocaleString() + ' open');
    if (p.last) parts.push('latest ' + fmtDate(p.last));
    card.appendChild(el('div', 'store-city', parts.join(' \u00b7 ')));

    if (p.cases && p.cases.length) {
      var matching = [];
      p.cases.forEach(function (cs) {
        var cn = Array.isArray(cs) ? cs[0] : cs.n;
        var ct = Array.isArray(cs) ? cs[1] : cs.t;
        var cf = Array.isArray(cs) ? cs[2] : cs.f;
        var cop = Array.isArray(cs) ? cs[3] : cs.s;
        if (caseMatchesFilters(ct, cop)) {
          matching.push([cn, ct, cf, cop]);
        }
      });
      var shown = matching.slice(0, 6);
      var cm = el('div', 'case-mini');
      shown.forEach(function (item) {
        var row = el('div');
        var a = el('a', 'mono', item[0]);
        a.href = 'https://www.nlrb.gov/case/' + encodeURIComponent(item[0]);
        a.target = '_blank';
        a.rel = 'noopener';
        row.appendChild(a);
        var txt = ' ' + item[1] + ' \u00b7 filed ' + fmtDate(item[2]);
        if (item[3]) txt += ' \u00b7 Open';
        row.appendChild(document.createTextNode(txt));
        cm.appendChild(row);
      });
      if (shown.length > 0 && cnt > shown.length) {
        var unit = STATE.filters.open_only ? ' open charges.' : (STATE.filters.ca && STATE.filters.cb && STATE.filters.oth ? ' charges.' : ' matching charges.');
        cm.appendChild(el('div', 'meta', 'Showing newest ' + shown.length + ' of ' + cnt.toLocaleString() + unit));
      } else if (shown.length === 0 && cnt > 0) {
        cm.appendChild(el('div', 'meta', cnt.toLocaleString() + (cnt === 1 ? ' earlier matching charge on file (open full docket above).' : ' earlier matching charges on file (open full docket above).')));
      }
      if (cm.childNodes.length) card.appendChild(cm);
    }
    return card;
  }

  function selectCity(idx, skipUrl) {
    var c = STATE.cities[idx];
    if (!c) return;
    STATE.selectedIdx = idx;
    STATE.queryText = c.c + ', ' + c.st;
    var qInput = document.getElementById('q');
    if (qInput && !qInput.value) qInput.value = STATE.queryText;
    if (!skipUrl) syncUrl();
    zoomToPoint(c.px, c.py, Math.min(STATE.vw, 90));
    draw();

    var list = document.getElementById('nearest-list');
    document.getElementById('panel-title').textContent = c.c + ', ' + c.st;
    list.textContent = '';
    list.appendChild(el('p', 'meta', 'Loading ' + c.st + ' filings for ' + c.c + '...'));

    loadShard(c.st).then(function (shard) {
      if (STATE.selectedIdx !== idx) return;
      var parties = (shard.cities && shard.cities[c.nk]) || [];
      var filtered = parties.filter(function (p) { return partyCount(p) > 0; });
      filtered.sort(function (a, b) {
        if (a.n === 'An individual' && b.n !== 'An individual') return 1;
        if (b.n === 'An individual' && a.n !== 'An individual') return -1;
        return partyCount(b) - partyCount(a);
      });

      list.textContent = '';
      var hdr = el('p', 'meta',
        cityCount(c).toLocaleString() + ' charges across ' +
        filtered.length.toLocaleString() + ' employers & unions in ' + c.c + ', ' + c.st + '.'
      );
      hdr.style.marginBottom = '8px';
      list.appendChild(hdr);

      if (filtered.length > 40) {
        var box = el('input');
        box.type = 'search';
        box.placeholder = 'Filter employers & unions in ' + c.c + '...';
        box.style.width = '100%';
        box.style.marginBottom = '8px';
        box.style.padding = '6px 8px';
        box.style.fontFamily = 'inherit';
        box.style.fontSize = '12.5px';
        box.style.border = '1px solid var(--rule)';
        box.style.background = 'var(--paper)';
        var wrap = el('div');
        list.appendChild(box);
        list.appendChild(wrap);
        function drawParties(qStr) {
          wrap.textContent = '';
          var qNorm = normSearch(qStr);
          var sub = qNorm ? filtered.filter(function (p) { return partyMatchesQuery(p.n, qNorm); }) : filtered;
          sub.slice(0, 40).forEach(function (p) { wrap.appendChild(buildPartyCard(p)); });
          if (sub.length > 40) {
            wrap.appendChild(el('p', 'meta', 'Showing top 40 of ' + sub.length.toLocaleString() + ' matching parties. Filter above to narrow.'));
          }
        }
        drawParties('');
        box.addEventListener('input', function (e) { drawParties(e.target.value); });
      } else {
        filtered.forEach(function (p) { list.appendChild(buildPartyCard(p)); });
      }
    });
  }

  var canvas = document.getElementById('map-canvas');
  var ctx = canvas.getContext('2d');
  var mapbox = canvas.parentNode;
  var tip = el('div', 'maptip');
  tip.hidden = true;
  mapbox.appendChild(tip);

  var statePaths = [];
  var dotPattern = null;

  function makeDotPattern(dotColor, bgColor) {
    var pc = document.createElement('canvas');
    pc.width = 12; pc.height = 12;
    var pctx = pc.getContext('2d');
    pctx.fillStyle = bgColor;
    pctx.fillRect(0, 0, 12, 12);
    pctx.fillStyle = dotColor;
    pctx.globalAlpha = 0.28;
    pctx.fillRect(0, 0, 1, 1);
    return ctx.createPattern(pc, 'repeat');
  }

  function computeStateCentroids(statesObj) {
    var skipTiny = { DC: 1, RI: 1, DE: 1 };
    var out = [];
    Object.keys(statesObj).forEach(function (st) {
      if (skipTiny[st]) return;
      var nums = statesObj[st].match(/-?[\d.]+,-?[\d.]+/g);
      if (!nums || !nums.length) return;
      var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (var i = 0; i < nums.length; i++) {
        var p = nums[i].split(',');
        var x = parseFloat(p[0]), y = parseFloat(p[1]);
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      out.push({ st: st, x: (minX + maxX) / 2, y: (minY + maxY) / 2 });
    });
    STATE.stateLabels = out;
  }

  function screenToMap(sx, sy, w, h) {
    var scale = Math.min(w / STATE.vw, h / STATE.vh);
    var ox = (w - STATE.vw * scale) / 2;
    var oy = (h - STATE.vh * scale) / 2;
    return [STATE.vx + (sx - ox) / scale, STATE.vy + (sy - oy) / scale];
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function draw() {
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var w = rect.width, h = rect.height;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var cPaper = cssVar('--paper') || '#f2efe8';
    var cPaper2 = cssVar('--paper-2') || '#e9e4d9';
    var cRule = cssVar('--rule') || '#c5bfb2';
    var cInk = cssVar('--ink') || '#141413';
    var cSoft = cssVar('--ink-soft') || '#4a4741';
    var cFaint = cssVar('--ink-faint') || '#7a746a';
    var cYes = cssVar('--yes') || '#0b6e5c';
    var cPend = cssVar('--pending') || '#b23a22';
    var cNone = cssVar('--none') || '#9a9488';

    if (!dotPattern) dotPattern = makeDotPattern(cFaint, cPaper2);
    ctx.fillStyle = dotPattern || cPaper2;
    ctx.fillRect(0, 0, w, h);

    var scale = Math.min(w / STATE.vw, h / STATE.vh);
    var ox = (w - STATE.vw * scale) / 2;
    var oy = (h - STATE.vh * scale) / 2;
    var zoomFactor = 1000 / STATE.vw;

    ctx.save();
    ctx.translate(ox - STATE.vx * scale, oy - STATE.vy * scale);
    ctx.scale(scale, scale);
    ctx.fillStyle = cPaper;
    ctx.strokeStyle = cRule;
    ctx.lineWidth = 1.0 / scale;
    for (var i = 0; i < statePaths.length; i++) {
      ctx.fill(statePaths[i]);
      ctx.stroke(statePaths[i]);
    }
    ctx.restore();

    if (zoomFactor < 6) {
      ctx.save();
      ctx.font = '600 9.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cFaint;
      ctx.globalAlpha = zoomFactor > 3.5 ? 0.35 : 0.6;
      for (var sl = 0; sl < STATE.stateLabels.length; sl++) {
        var slb = STATE.stateLabels[sl];
        var lx = ox + (slb.x - STATE.vx) * scale;
        var ly = oy + (slb.y - STATE.vy) * scale;
        if (lx > 10 && lx < w - 10 && ly > 10 && ly < h - 10) {
          ctx.fillText(slb.st, lx, ly);
        }
      }
      ctx.restore();
    }

    // Draw smallest cities first so major hubs render on top
    var zoomBoost = 1 + Math.log2(Math.max(1, zoomFactor)) * 0.25;
    for (var j = STATE.cities.length - 1; j >= 0; j--) {
      var c = STATE.cities[j];
      var cnt = cityCount(c);
      if (!cnt) continue;
      var sx = ox + (c.px - STATE.vx) * scale;
      var sy = oy + (c.py - STATE.vy) * scale;
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

      var r = Math.min(18, (1.1 + Math.pow(cnt, 0.26) * 0.85) * zoomBoost);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      if (STATE.filters.open_only) {
        ctx.fillStyle = cPend;
        ctx.globalAlpha = 0.78;
      } else if (c.cb > c.ca) {
        ctx.fillStyle = cPend;
        ctx.globalAlpha = 0.78;
      } else if (c.ca === 0 && c.cb === 0) {
        ctx.fillStyle = cNone;
        ctx.globalAlpha = 0.65;
      } else {
        ctx.fillStyle = cYes;
        ctx.globalAlpha = cnt >= 50 ? 0.76 : 0.45;
      }
      ctx.fill();
      if (cnt >= 100 || zoomFactor >= 3) {
        ctx.strokeStyle = cPaper;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    if (zoomFactor >= 2.8) {
      ctx.save();
      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      var placed = [];
      for (var cl = 0; cl < STATE.cities.length && placed.length < 22; cl++) {
        var city = STATE.cities[cl];
        if (!cityCount(city)) continue;
        var clx = ox + (city.px - STATE.vx) * scale;
        var cly = oy + (city.py - STATE.vy) * scale;
        if (clx < 35 || clx > w - 35 || cly < 20 || cly > h - 20) continue;
        var clash = false;
        for (var p = 0; p < placed.length; p++) {
          if (Math.abs(placed[p][0] - clx) < 84 && Math.abs(placed[p][1] - cly) < 18) {
            clash = true; break;
          }
        }
        if (clash) continue;
        placed.push([clx, cly]);
        ctx.lineWidth = 3;
        ctx.strokeStyle = cPaper;
        ctx.strokeText(city.c.toUpperCase(), clx, cly - 8);
        ctx.fillStyle = cSoft;
        ctx.fillText(city.c.toUpperCase(), clx, cly - 8);
      }
      ctx.restore();
    }

    var hi = STATE.hoverIdx >= 0 ? STATE.hoverIdx : STATE.selectedIdx;
    if (hi >= 0 && STATE.cities[hi]) {
      var sel = STATE.cities[hi];
      var ssx = ox + (sel.px - STATE.vx) * scale;
      var ssy = oy + (sel.py - STATE.vy) * scale;
      ctx.beginPath();
      ctx.arc(ssx, ssy, 11.5, 0, Math.PI * 2);
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  function showTip(idx, sx, sy) {
    var c = STATE.cities[idx];
    if (!c) { tip.hidden = true; return; }
    tip.textContent = '';
    tip.appendChild(el('div', 't-addr', c.c + ', ' + c.st));
    tip.appendChild(el('div', 't-st', cityCount(c).toLocaleString() + ' charges'));
    var sub = [c.ca.toLocaleString() + ' CA', c.cb.toLocaleString() + ' CB'];
    if (c.op) sub.push(c.op.toLocaleString() + ' open');
    tip.appendChild(el('div', 't-sub', sub.join(' \u00b7 ')));
    tip.hidden = false;
    var rect = canvas.getBoundingClientRect();
    var left = Math.max(8, Math.min(rect.width - tip.offsetWidth - 8, sx + 14));
    var top = sy - tip.offsetHeight - 12;
    if (top < 8) top = sy + 14;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function findHit(sx, sy) {
    var rect = canvas.getBoundingClientRect();
    var scale = Math.min(rect.width / STATE.vw, rect.height / STATE.vh);
    var ox = (rect.width - STATE.vw * scale) / 2;
    var oy = (rect.height - STATE.vh * scale) / 2;
    var bestIdx = -1, bestScore = 15 * 15;
    for (var i = 0; i < STATE.cities.length; i++) {
      var c = STATE.cities[i];
      var cnt = cityCount(c);
      if (!cnt) continue;
      var px = ox + (c.px - STATE.vx) * scale;
      var py = oy + (c.py - STATE.vy) * scale;
      var d2 = (px - sx) * (px - sx) + (py - sy) * (py - sy);
      if (d2 >= 225) continue;
      // Prefer higher-volume hubs when dots overlap
      var score = d2 - Math.min(64, Math.log10(cnt + 1) * 14);
      if (score < bestScore) { bestScore = score; bestIdx = i; }
    }
    return bestIdx;
  }

  function zoomToPoint(px, py, targetW) {
    STATE.vw = Math.max(10, Math.min(1000, targetW));
    STATE.vh = STATE.vw * 0.6;
    STATE.vx = px - STATE.vw / 2;
    STATE.vy = py - STATE.vh / 2;
  }

  function zoomBy(factor, cx, cy) {
    var rect = canvas.getBoundingClientRect();
    var mpt = screenToMap(cx == null ? rect.width / 2 : cx, cy == null ? rect.height / 2 : cy, rect.width, rect.height);
    var newW = Math.max(8, Math.min(1000, STATE.vw * factor));
    var newH = newW * 0.6;
    var rx = (mpt[0] - STATE.vx) / STATE.vw;
    var ry = (mpt[1] - STATE.vy) / STATE.vh;
    STATE.vw = newW; STATE.vh = newH;
    STATE.vx = mpt[0] - rx * newW;
    STATE.vy = mpt[1] - ry * newH;
    draw();
  }

  function renderDefaultPanel() {
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    document.getElementById('panel-title').textContent = 'Top cities by charge volume';
    var sorted = STATE.cities.map(function (c, i) { return [cityCount(c), i, c]; })
      .filter(function (x) { return x[0] > 0; })
      .sort(function (a, b) { return b[0] - a[0]; })
      .slice(0, 15);
    sorted.forEach(function (x) {
      list.appendChild(buildCitySummaryCard(x[2], x[1]));
    });
  }

  function lookupQuery(raw, skipUrl) {
    var q = (raw || '').trim();
    if (!q) return;
    STATE.queryText = q;
    if (!skipUrl) syncUrl();
    var low = q.toLowerCase().replace(/\s+/g, ' ');
    var idx = -1;
    for (var i = 0; i < STATE.cities.length; i++) {
      var c = STATE.cities[i];
      var key = (c.c + ', ' + c.st).toLowerCase();
      if (key === low || key.indexOf(low) === 0) {
        idx = i; break;
      }
    }
    if (idx >= 0) {
      selectCity(idx, skipUrl);
      return;
    }
    // Check if query is a 2-letter state code
    var stUp = q.toUpperCase();
    if (/^[A-Z]{2}$/.test(stUp)) {
      STATE.selectedIdx = -1;
      var stCities = [];
      for (var j = 0; j < STATE.cities.length; j++) {
        if (STATE.cities[j].st === stUp && cityCount(STATE.cities[j]) > 0) {
          stCities.push([j, STATE.cities[j]]);
        }
      }
      if (stCities.length) {
        var list = document.getElementById('nearest-list');
        list.textContent = '';
        document.getElementById('panel-title').textContent = 'Top cities in ' + stUp;
        stCities.slice(0, 20).forEach(function (x) { list.appendChild(buildCitySummaryCard(x[1], x[0])); });
        zoomToPoint(stCities[0][1].px, stCities[0][1].py, 220);
        draw();
        return;
      }
    }
    // Search across any already-loaded state shards
    var qNorm = normSearch(q);
    var partyHits = [];
    Object.keys(STATE.shards).forEach(function (st) {
      var citiesObj = STATE.shards[st].cities || {};
      Object.keys(citiesObj).forEach(function (nk) {
        citiesObj[nk].forEach(function (p) {
          if (partyMatchesQuery(p.n, qNorm) && partyCount(p) > 0) {
            partyHits.push(p);
          }
        });
      });
    });
    var list2 = document.getElementById('nearest-list');
    list2.textContent = '';
    if (partyHits.length) {
      partyHits.sort(function (a, b) { return partyCount(b) - partyCount(a); });
      document.getElementById('panel-title').textContent = 'Matching parties (' + partyHits.length + ')';
      partyHits.slice(0, 25).forEach(function (p) { list2.appendChild(buildPartyCard(p)); });
    } else {
      document.getElementById('panel-title').textContent = 'No city match';
      list2.appendChild(el('p', 'meta', 'No city matched "' + q + '". Try "City, ST" (e.g. "Chicago, IL") or click a city on the map first to search parties inside that state.'));
    }
  }

  function renderUnmapped(filterText) {
    var q = (filterText || '').trim().toLowerCase();
    var body = document.getElementById('unmapped-body');
    if (!body) return;
    body.textContent = '';
    var rows = STATE.unmapped.filter(function (u) {
      if (!q) return true;
      return (u.c + ' ' + u.nm + ' ' + u.city + ' ' + u.state + ' ' + u.t).toLowerCase().indexOf(q) !== -1;
    });
    rows.slice(0, 60).forEach(function (u) {
      var tr = document.createElement('tr');
      var td1 = document.createElement('td');
      var a = el('a', 'mono', u.c);
      a.href = 'https://www.nlrb.gov/case/' + encodeURIComponent(u.c);
      a.target = '_blank'; a.rel = 'noopener';
      td1.appendChild(a);
      tr.appendChild(td1);
      var tdNm = el('td', '', u.nm || '');
      tdNm.setAttribute('data-record', '');
      tr.appendChild(tdNm);
      tr.appendChild(el('td', '', u.t));
      tr.appendChild(el('td', '', [u.city, u.state].filter(Boolean).join(', ')));
      tr.appendChild(el('td', 'n', fmtDate(u.filed)));
      tr.appendChild(el('td', '', u.st || ''));
      body.appendChild(tr);
    });
    if (rows.length > 60) {
      var trMore = document.createElement('tr');
      var tdMore = el('td', 'meta', 'Showing newest 60 of ' + rows.length + ' matching charges.');
      tdMore.colSpan = 6;
      trMore.appendChild(tdMore);
      body.appendChild(trMore);
    }
  }

  var drag = null;
  canvas.addEventListener('pointerdown', function (ev) {
    drag = { x: ev.clientX, y: ev.clientY, vx: STATE.vx, vy: STATE.vy, moved: false };
    canvas.classList.add('dragging');
    tip.hidden = true;
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', function (ev) {
    var rect = canvas.getBoundingClientRect();
    var sx = ev.clientX - rect.left, sy = ev.clientY - rect.top;
    if (drag) {
      var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
      var scale = Math.min(rect.width / STATE.vw, rect.height / STATE.vh);
      STATE.vx = drag.vx - dx / scale;
      STATE.vy = drag.vy - dy / scale;
      draw();
      return;
    }
    var hit = findHit(sx, sy);
    if (hit !== STATE.hoverIdx) {
      STATE.hoverIdx = hit;
      canvas.style.cursor = hit >= 0 ? 'pointer' : 'grab';
      draw();
    }
    if (hit >= 0) showTip(hit, sx, sy);
    else tip.hidden = true;
  });
  canvas.addEventListener('pointerleave', function () {
    if (STATE.hoverIdx >= 0) { STATE.hoverIdx = -1; draw(); }
    tip.hidden = true;
  });
  canvas.addEventListener('pointerup', function (ev) {
    var wasMoved = drag && drag.moved;
    drag = null;
    canvas.classList.remove('dragging');
    if (wasMoved) return;
    var rect = canvas.getBoundingClientRect();
    var hit = findHit(ev.clientX - rect.left, ev.clientY - rect.top);
    if (hit >= 0) selectCity(hit);
  });
  canvas.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    tip.hidden = true;
    var rect = canvas.getBoundingClientRect();
    zoomBy(ev.deltaY > 0 ? 1.25 : 0.78, ev.clientX - rect.left, ev.clientY - rect.top);
  }, { passive: false });

  window.addEventListener('resize', draw);
  document.getElementById('z-in').addEventListener('click', function () { zoomBy(0.65); });
  document.getElementById('z-out').addEventListener('click', function () { zoomBy(1.5); });
  document.getElementById('z-reset').addEventListener('click', function () {
    STATE.vx = -70; STATE.vy = 0; STATE.vw = 1000; STATE.vh = 600;
    STATE.selectedIdx = -1; tip.hidden = true;
    draw();
  });

  document.getElementById('go').addEventListener('click', function () { lookupQuery(document.getElementById('q').value); });
  document.getElementById('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') lookupQuery(e.target.value); });
  document.querySelectorAll('.examples button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var q = btn.getAttribute('data-q');
      document.getElementById('q').value = q;
      lookupQuery(q);
    });
  });
  document.getElementById('reset').addEventListener('click', function () {
    document.getElementById('q').value = '';
    STATE.queryText = '';
    STATE.filters = { ca: true, cb: true, oth: true, open_only: false };
    document.querySelectorAll('.fbtn').forEach(function (btn) {
      var k = btn.getAttribute('data-type');
      btn.setAttribute('aria-pressed', String(Boolean(STATE.filters[k])));
    });
    STATE.vx = -70; STATE.vy = 0; STATE.vw = 1000; STATE.vh = 600;
    STATE.selectedIdx = -1; tip.hidden = true;
    updateHeadlineStats();
    renderDefaultPanel();
    draw();
    syncUrl();
  });
  document.querySelectorAll('.fbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kind = btn.getAttribute('data-type');
      var on = btn.getAttribute('aria-pressed') === 'true';
      btn.setAttribute('aria-pressed', String(!on));
      STATE.filters[kind] = !on;
      updateHeadlineStats();
      var uqEl = document.getElementById('unmapped-q');
      renderUnmapped(uqEl ? uqEl.value : '');
      if (STATE.selectedIdx >= 0) selectCity(STATE.selectedIdx, true);
      else if (STATE.queryText) lookupQuery(STATE.queryText, true);
      else renderDefaultPanel();
      draw();
      syncUrl();
    });
  });
  var uq = document.getElementById('unmapped-q');
  if (uq) uq.addEventListener('input', function (e) { renderUnmapped(e.target.value); });

  Promise.all([
    fetch(STATES_URL).then(function (r) { return r.json(); }),
    fetch(DATA_URL).then(function (r) { return r.json(); }),
    fetch(META_URL).then(function (r) { return r.json(); })
  ]).then(function (res) {
    var statesObj = res[0], data = res[1], meta = res[2];
    statePaths = Object.keys(statesObj).map(function (st) { return new Path2D(statesObj[st]); });
    computeStateCentroids(statesObj);
    STATE.cities = data.cities || [];
    STATE.unmapped = data.unmapped_cases || [];
    STATE.meta = meta;

    STATE.cities.forEach(function (c) {
      var pt = project(c.lat, c.lon, c.st);
      c.px = pt[0]; c.py = pt[1];
    });

    var dl = document.getElementById('dateline');
    if (dl) {
      dl.textContent = 'Updated ' + fmtDate(meta.built_at) + ' \u00b7 ' +
        meta.city_count.toLocaleString() + ' cities across ' + meta.state_count +
        ' states & territories (' + meta.mapped_pct + '% of C-cases)';
    }
    var cov = document.getElementById('cov-strip');
    if (cov) {
      cov.textContent = '';
      cov.appendChild(document.createTextNode('National C-case coverage: '));
      cov.appendChild(el('strong', '', meta.mapped_c_cases.toLocaleString() + ' / ' + meta.total_c_cases.toLocaleString()));
      cov.appendChild(document.createTextNode(' charges mapped (' + meta.mapped_pct + '%)'));
    }
    var params = new URLSearchParams(window.location.search);
    if (params.get('ca') === '0') STATE.filters.ca = false;
    if (params.get('cb') === '0') STATE.filters.cb = false;
    if (params.get('oth') === '0') STATE.filters.oth = false;
    if (params.get('open') === '1') STATE.filters.open_only = true;
    document.querySelectorAll('.fbtn').forEach(function (btn) {
      var k = btn.getAttribute('data-type');
      btn.setAttribute('aria-pressed', String(Boolean(STATE.filters[k])));
    });

    var caCount = (meta.case_type_counts && meta.case_type_counts.CA) || 0;
    var cbCount = (meta.case_type_counts && meta.case_type_counts.CB) || 0;
    var caPct = (100 * caCount / Math.max(1, meta.total_c_cases)).toFixed(1);
    var cbPct = (100 * cbCount / Math.max(1, meta.total_c_cases)).toFixed(1);
    var rf = document.getElementById('ratio-fill');
    var rp = document.getElementById('ratio-pend');
    var rl = document.getElementById('ratio-left');
    if (rf) rf.style.width = caPct + '%';
    if (rp) {
      rp.style.left = caPct + '%';
      rp.style.width = cbPct + '%';
    }
    if (rl) rl.textContent = caPct + '% CA (employer) \u00b7 ' + cbPct + '% CB (union)';

    updateHeadlineStats();

    var unSum = document.getElementById('unmapped-summary');
    if (unSum) unSum.textContent = 'Charges without a matched city or state (' + STATE.unmapped.length.toLocaleString() + ')';

    var initQ = (params.get('q') || '').trim();
    if (initQ) {
      var qBox = document.getElementById('q');
      if (qBox) qBox.value = initQ;
      lookupQuery(initQ, true);
    } else {
      renderDefaultPanel();
    }
    renderUnmapped('');
    draw();
  });
}());
