(function () {
  var DATA_URL = '../data/workplaces.json';
  var META_URL = '../data/workplaces_meta.json';
  var STATES_URL = '../assets/us_states.json';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var STATE = {
    stores: [],
    unmapped: [],
    meta: null,
    activeStates: { voted_yes: true, pending: true, voted_no_or_decert: true, no_tally: true },
    selectedIdx: -1,
    hoverIdx: -1,
    searchPt: null,
    zipIndex: {},
    cityIndex: {},
    cityLabels: [],
    stateLabels: [],
    vx: -70, vy: 0, vw: 1000, vh: 600
  };

  var LABELS = {
    voted_yes: ['Voted yes', 'yes'],
    pending: ['Election pending', 'pending'],
    voted_no_or_decert: ['Voted no / decertified', 'no'],
    no_tally: ['Petition without ballot count', 'none']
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

  function haversineMi(lat1, lon1, lat2, lon2) {
    var R = 3958.8;
    var p1 = lat1 * Math.PI / 180, p2 = lat2 * Math.PI / 180;
    var dp = (lat2 - lat1) * Math.PI / 180, dl = (lon2 - lon1) * Math.PI / 180;
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) +
            Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function latestCaseDate(s) {
    if (!s.cases || !s.cases.length) return '';
    var last = s.cases[s.cases.length - 1];
    return last.td ? 'Voted ' + fmtDate(last.td) : (last.f ? 'Filed ' + fmtDate(last.f) : '');
  }

  function buildWorkplaceCard(s, idx, distMi) {
    var card = el('div', 'store-card' + (idx === STATE.selectedIdx ? ' active' : ''));
    var top = el('div', 'store-top');
    if (s.slug) {
      var a = el('a', 'store-addr', s.n);
      a.href = '../employers/' + encodeURIComponent(s.slug) + '.html';
      a.setAttribute('data-record', '');
      top.appendChild(a);
    } else {
      var sp = el('div', 'store-addr', s.n);
      sp.setAttribute('data-record', '');
      top.appendChild(sp);
    }
    if (distMi != null) {
      top.appendChild(el('div', 'store-dist', (distMi < 10 ? distMi.toFixed(1) : Math.round(distMi)) + ' mi'));
    }
    card.appendChild(top);
    card.appendChild(el('div', 'store-city', [s.a, s.c, s.st, s.z].filter(Boolean).join(', ')));

    var stLine = el('div', 'status-line');
    var lab = LABELS[s.s] || [s.s, 'none'];
    stLine.appendChild(el('span', 'dot ' + lab[1]));
    stLine.appendChild(el('span', 'st-' + lab[1], lab[0]));
    var dt = latestCaseDate(s);
    if (dt) stLine.appendChild(el('span', 'st-date', '\u00b7 ' + dt));
    if (s.prd) stLine.appendChild(el('span', 'st-note', '\u00b7 RD decertification pending'));
    card.appendChild(stLine);

    if (s.cases && s.cases.length) {
      var cm = el('div', 'case-mini');
      s.cases.forEach(function (c) {
        var row = el('div');
        var a = el('a', 'mono', c.n);
        a.href = 'https://www.nlrb.gov/case/' + encodeURIComponent(c.n);
        a.target = '_blank';
        a.rel = 'noopener';
        row.appendChild(a);
        var txt = ' ' + c.t + ' ';
        if (c.td) {
          var y = c.y == null ? 0 : c.y, no = c.no == null ? 0 : c.no;
          txt += y + '-' + no;
          if (c.e != null) txt += ' (' + c.e + ' elig)';
          txt += ' \u00b7 ' + fmtDate(c.td);
        } else {
          txt += 'filed ' + fmtDate(c.f);
        }
        if (c.u) txt += ' \u00b7 ' + c.u;
        row.appendChild(document.createTextNode(txt));
        cm.appendChild(row);
      });
      card.appendChild(cm);
    }

    card.addEventListener('click', function (ev) {
      if (ev.target.tagName === 'A') return;
      STATE.selectedIdx = idx;
      zoomToPoint(s.px, s.py, 55);
      draw();
      card.parentNode.querySelectorAll('.store-card').forEach(function (n) { n.classList.remove('active'); });
      card.classList.add('active');
    });
    return card;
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

    if (STATE.searchPt) {
      var sp = STATE.searchPt;
      var cx = ox + (sp.px - STATE.vx) * scale;
      var cy = oy + (sp.py - STATE.vy) * scale;
      var northPt = project(sp.lat + (5 / 69.0), sp.lon, sp.st);
      var radPx = Math.hypot(northPt[0] - sp.px, northPt[1] - sp.py) * scale;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.arc(cx, cy, Math.max(8, radPx), 0, Math.PI * 2);
      ctx.strokeStyle = cInk;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy);
      ctx.moveTo(cx, cy - 7); ctx.lineTo(cx, cy + 7);
      ctx.strokeStyle = cInk;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    var order = ['no_tally', 'voted_no_or_decert', 'voted_yes', 'pending'];
    for (var o = 0; o < order.length; o++) {
      var kind = order[o];
      if (!STATE.activeStates[kind]) continue;
      for (var j = 0; j < STATE.stores.length; j++) {
        var s = STATE.stores[j];
        if (s.s !== kind) continue;
        var sx = ox + (s.px - STATE.vx) * scale;
        var sy = oy + (s.py - STATE.vy) * scale;
        if (sx < -12 || sx > w + 12 || sy < -12 || sy > h + 12) continue;

        ctx.beginPath();
        if (kind === 'no_tally') {
          var rNone = Math.min(4.2, 1.0 + Math.log2(Math.max(1, zoomFactor)) * 0.62);
          ctx.arc(sx, sy, rNone, 0, Math.PI * 2);
          ctx.fillStyle = cNone;
          ctx.globalAlpha = zoomFactor > 4 ? 0.55 : 0.24;
          ctx.fill();
        } else if (kind === 'voted_no_or_decert') {
          var rNo = Math.min(6.5, 2.2 + Math.log2(Math.max(1, zoomFactor)) * 0.72);
          ctx.arc(sx, sy, rNo, 0, Math.PI * 2);
          ctx.globalAlpha = 0.88;
          ctx.fillStyle = cPaper;
          ctx.fill();
          ctx.strokeStyle = cYes;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (kind === 'voted_yes') {
          var rYes = Math.min(7.5, 2.6 + Math.log2(Math.max(1, zoomFactor)) * 0.78);
          ctx.arc(sx, sy, rYes, 0, Math.PI * 2);
          ctx.globalAlpha = 0.88;
          ctx.fillStyle = cYes;
          ctx.fill();
          ctx.strokeStyle = cPaper;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else if (kind === 'pending') {
          var rP = Math.min(8.5, 3.6 + Math.log2(Math.max(1, zoomFactor)) * 0.82);
          ctx.arc(sx, sy, rP, 0, Math.PI * 2);
          ctx.globalAlpha = 0.94;
          ctx.fillStyle = cPend;
          ctx.fill();
          ctx.strokeStyle = cPaper;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    if (zoomFactor >= 3.2) {
      ctx.save();
      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      var placed = [];
      for (var cl = 0; cl < STATE.cityLabels.length && placed.length < 18; cl++) {
        var city = STATE.cityLabels[cl];
        var clx = ox + (city.px - STATE.vx) * scale;
        var cly = oy + (city.py - STATE.vy) * scale;
        if (clx < 30 || clx > w - 30 || cly < 20 || cly > h - 20) continue;
        var clash = false;
        for (var p = 0; p < placed.length; p++) {
          if (Math.abs(placed[p][0] - clx) < 82 && Math.abs(placed[p][1] - cly) < 18) {
            clash = true; break;
          }
        }
        if (clash) continue;
        placed.push([clx, cly]);
        ctx.lineWidth = 3;
        ctx.strokeStyle = cPaper;
        ctx.strokeText(city.name.toUpperCase(), clx, cly - 8);
        ctx.fillStyle = cSoft;
        ctx.fillText(city.name.toUpperCase(), clx, cly - 8);
      }
      ctx.restore();
    }

    var hi = STATE.hoverIdx >= 0 ? STATE.hoverIdx : STATE.selectedIdx;
    if (hi >= 0 && STATE.stores[hi]) {
      var sel = STATE.stores[hi];
      var ssx = ox + (sel.px - STATE.vx) * scale;
      var ssy = oy + (sel.py - STATE.vy) * scale;
      ctx.beginPath();
      ctx.arc(ssx, ssy, 10.5, 0, Math.PI * 2);
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  function showTip(idx, sx, sy) {
    var s = STATE.stores[idx];
    if (!s) { tip.hidden = true; return; }
    tip.textContent = '';
    tip.appendChild(el('div', 't-addr', s.n));
    var lab = LABELS[s.s] || [s.s, 'none'];
    var dt = latestCaseDate(s);
    tip.appendChild(el('div', 't-st', lab[0] + (dt ? ' \u00b7 ' + dt : '')));
    var sub = [s.c, s.st].filter(Boolean).join(', ');
    if (s.cases && s.cases.length) {
      var last = s.cases[s.cases.length - 1];
      if (last.td) sub += ' \u00b7 ' + (last.y || 0) + '-' + (last.no || 0);
      if (last.u) sub += ' \u00b7 ' + last.u;
    }
    tip.appendChild(el('div', 't-sub', sub));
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
    var bestIdx = -1, bestScore = 14 * 14;
    for (var i = 0; i < STATE.stores.length; i++) {
      var s = STATE.stores[i];
      if (!STATE.activeStates[s.s]) continue;
      var px = ox + (s.px - STATE.vx) * scale;
      var py = oy + (s.py - STATE.vy) * scale;
      var d2 = (px - sx) * (px - sx) + (py - sy) * (py - sy);
      if (d2 >= 196) continue;
      var score = s.s === 'no_tally' ? d2 + 25 : d2;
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

  function buildIndexes() {
    var zSum = {}, cSum = {};
    STATE.stores.forEach(function (s) {
      var pt = project(s.lat, s.lon, s.st);
      s.px = pt[0]; s.py = pt[1];
      if (s.z && /^\d{5}$/.test(s.z)) {
        if (!zSum[s.z]) zSum[s.z] = [0, 0, 0, s.st];
        zSum[s.z][0] += s.lat; zSum[s.z][1] += s.lon; zSum[s.z][2] += 1;
      }
      if (s.c && s.st) {
        var ck = (s.c + ', ' + s.st).toLowerCase();
        if (!cSum[ck]) cSum[ck] = [0, 0, 0, s.st, s.c];
        cSum[ck][0] += s.lat; cSum[ck][1] += s.lon; cSum[ck][2] += 1;
      }
    });
    Object.keys(zSum).forEach(function (k) {
      STATE.zipIndex[k] = [zSum[k][0] / zSum[k][2], zSum[k][1] / zSum[k][2], zSum[k][3]];
    });
    var cl = [];
    Object.keys(cSum).forEach(function (k) {
      var lat = cSum[k][0] / cSum[k][2], lon = cSum[k][1] / cSum[k][2], st = cSum[k][3];
      STATE.cityIndex[k] = [lat, lon, st];
      var pt = project(lat, lon, st);
      cl.push({ name: cSum[k][4], count: cSum[k][2], px: pt[0], py: pt[1] });
    });
    cl.sort(function (a, b) { return b.count - a.count; });
    STATE.cityLabels = cl;
  }

  function renderNearest(lat, lon, st, heading) {
    var cands = [];
    for (var i = 0; i < STATE.stores.length; i++) {
      var s = STATE.stores[i];
      if (!STATE.activeStates[s.s]) continue;
      var d = haversineMi(lat, lon, s.lat, s.lon);
      if (d <= 25) cands.push([d, i, s]);
    }
    cands.sort(function (a, b) { return a[0] - b[0]; });
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    document.getElementById('panel-title').textContent = heading;
    if (!cands.length) {
      list.appendChild(el('p', 'meta', 'No mapped workplaces found within 25 miles.'));
      return;
    }
    var yesCount = cands.filter(function (x) { return x[2].s === 'voted_yes'; }).length;
    var p = el('p', 'meta', 'Within 25 miles: ' + yesCount.toLocaleString() + ' voted yes across ' + cands.length.toLocaleString() + ' workplaces.');
    p.style.marginBottom = '8px';
    list.appendChild(p);
    cands.slice(0, 15).forEach(function (x) {
      list.appendChild(buildWorkplaceCard(x[2], x[1], x[0]));
    });
    var pt = project(lat, lon, st || cands[0][2].st);
    STATE.searchPt = { lat: lat, lon: lon, st: st || cands[0][2].st, px: pt[0], py: pt[1] };
    zoomToPoint(pt[0], pt[1], 65);
    draw();
  }

  function renderDefaultPanel() {
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    document.getElementById('panel-title').textContent = 'Most recent union votes';
    var wins = [];
    for (var i = 0; i < STATE.stores.length; i++) {
      var s = STATE.stores[i];
      if (s.s === 'voted_yes' && s.cases && s.cases.length) {
        var last = s.cases[s.cases.length - 1];
        wins.push([last.td || last.f || '', i, s]);
      }
    }
    wins.sort(function (a, b) { return b[0].localeCompare(a[0]); });
    wins.slice(0, 15).forEach(function (x) {
      list.appendChild(buildWorkplaceCard(x[2], x[1], null));
    });
  }

  function lookupQuery(raw) {
    var q = (raw || '').trim();
    if (!q) return;
    var zm = q.match(/^(\d{5})/);
    if (zm) {
      var z = zm[1];
      if (STATE.zipIndex[z]) {
        var p = STATE.zipIndex[z];
        renderNearest(p[0], p[1], p[2], 'Workplaces near ZIP ' + z);
        return;
      }
    }
    var low = q.toLowerCase().replace(/\s+/g, ' ');
    var ck = Object.keys(STATE.cityIndex).find(function (k) { return k === low || k.indexOf(low) === 0; });
    if (ck) {
      var cp = STATE.cityIndex[ck];
      renderNearest(cp[0], cp[1], cp[2], 'Workplaces near ' + q);
      return;
    }
    // Fall back to employer name substring match
    var matches = [];
    for (var i = 0; i < STATE.stores.length && matches.length < 25; i++) {
      var s = STATE.stores[i];
      if ((s.n || '').toLowerCase().indexOf(low) !== -1) matches.push([i, s]);
    }
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    document.getElementById('panel-title').textContent = 'Matching employers (' + matches.length + ')';
    if (!matches.length) {
      list.appendChild(el('p', 'meta', 'No city or workplace matched "' + q + '". Try "City, ST" or an employer name.'));
      return;
    }
    matches.forEach(function (m) { list.appendChild(buildWorkplaceCard(m[1], m[0], null)); });
    var first = matches[0][1];
    STATE.selectedIdx = matches[0][0];
    zoomToPoint(first.px, first.py, 70);
    draw();
  }

  function renderUnmapped(filterText) {
    var q = (filterText || '').trim().toLowerCase();
    var body = document.getElementById('unmapped-body');
    if (!body) return;
    body.textContent = '';
    var rows = STATE.unmapped.slice().sort(function (a, b) {
      return (b.filed || '').localeCompare(a.filed || '');
    }).filter(function (u) {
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
      var tally = u.tdate
        ? (u.v1 == null && u.vag == null ? fmtDate(u.tdate) : (u.v1 || 0) + ' yes, ' + (u.vag || 0) + ' against (' + fmtDate(u.tdate) + ')')
        : 'No vote held';
      tr.appendChild(el('td', '', tally));
      body.appendChild(tr);
    });
    if (rows.length > 60) {
      var trMore = document.createElement('tr');
      var tdMore = el('td', 'meta', 'Showing newest 60 of ' + rows.length + ' matching petitions. Use the filter above to narrow.');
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
    if (hit >= 0) {
      STATE.selectedIdx = hit;
      var picked = STATE.stores[hit];
      var list = document.getElementById('nearest-list');
      list.textContent = '';
      document.getElementById('panel-title').textContent = 'Selected workplace';
      list.appendChild(buildWorkplaceCard(picked, hit, null));
      draw();
    }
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
    STATE.selectedIdx = -1; STATE.searchPt = null; tip.hidden = true;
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
    STATE.vx = -70; STATE.vy = 0; STATE.vw = 1000; STATE.vh = 600;
    STATE.selectedIdx = -1; STATE.searchPt = null; tip.hidden = true;
    renderDefaultPanel();
    draw();
  });
  document.querySelectorAll('.fbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var st = btn.getAttribute('data-state');
      var on = btn.getAttribute('aria-pressed') === 'true';
      btn.setAttribute('aria-pressed', String(!on));
      STATE.activeStates[st] = !on;
      draw();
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
    STATE.stores = data.stores || [];
    STATE.unmapped = data.unmapped_cases || [];
    STATE.meta = meta;
    buildIndexes();

    var p = meta.pin_states || {};
    var yesN = p.voted_yes || 0;
    var pendN = p.pending || 0;
    var dl = document.getElementById('dateline');
    if (dl) {
      dl.textContent = 'Updated ' + fmtDate(meta.built_at) + ' \u00b7 ' +
        meta.workplace_count.toLocaleString() + ' non-chain workplaces (' +
        meta.non_chain_mapped_pct + '% of non-chain petitions)';
    }
    var cov = document.getElementById('cov-strip');
    if (cov) {
      cov.textContent = '';
      cov.appendChild(document.createTextNode('Combined NLRB coverage (175 chains + non-chain workplaces): '));
      cov.appendChild(el('strong', '', meta.combined_mapped_r_cases.toLocaleString() + ' / ' + meta.total_r_cases.toLocaleString()));
      cov.appendChild(document.createTextNode(' R-cases mapped (' + meta.combined_mapped_pct + '%)'));
    }
    var big = document.getElementById('st-yes');
    if (big) big.textContent = yesN.toLocaleString() + ' voted yes';
    var pend = document.getElementById('st-pend');
    if (pend) pend.textContent = '+ ' + pendN.toLocaleString() + ' pending';

    var pct = (100 * yesN / Math.max(1, meta.workplace_count)).toFixed(1);
    var pendPct = (100 * pendN / Math.max(1, meta.workplace_count)).toFixed(2);
    var rf = document.getElementById('ratio-fill');
    var rp = document.getElementById('ratio-pend');
    var rl = document.getElementById('ratio-left');
    var rr = document.getElementById('ratio-right');
    if (rf) rf.style.width = Math.min(100, parseFloat(pct)) + '%';
    if (rp) {
      rp.style.left = Math.min(100, parseFloat(pct)) + '%';
      rp.style.width = (pendN > 0 ? Math.max(0.4, parseFloat(pendPct)) : 0) + '%';
    }
    if (rl) rl.textContent = pct + '% voted yes';
    if (rr) rr.textContent = meta.workplace_count.toLocaleString() + ' mapped workplaces';

    var un = document.getElementById('union-note');
    if (un && meta.union_breakdown && meta.union_breakdown.length) {
      un.textContent = 'Top unions across non-chain tallies: ' +
        meta.union_breakdown.slice(0, 4).map(function (r) { return r[0] + ' (' + r[1].toLocaleString() + ')'; }).join(', ') + '.';
    }

    var unSum = document.getElementById('unmapped-summary');
    if (unSum) unSum.textContent = 'Petitions without a matched city or state (' + STATE.unmapped.length.toLocaleString() + ')';

    renderDefaultPanel();
    renderUnmapped('');
    draw();
  });
}());
