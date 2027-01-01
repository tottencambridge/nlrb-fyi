(function () {
  var params = new URLSearchParams(window.location.search);
  var IS_STARBUCKS_PATH = window.location.pathname.indexOf('/companies/starbucks') !== -1;
  var DATA_BASE = IS_STARBUCKS_PATH ? '../../data/' : '../data/';
  var DEFAULT_CHAIN = (IS_STARBUCKS_PATH && !params.has('chain')) ? 'starbucks' : 'all';
  var INIT_CHAIN = (params.get('chain') || DEFAULT_CHAIN).toLowerCase().replace(/[^a-z0-9_-]/g, '') || DEFAULT_CHAIN;
  var INIT_Q = (params.get('q') || '').trim();
  var TRACKER_URL = DATA_BASE + 'chains_tracker.json';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var BRAND_DOMAINS = {
    'starbucks': 'starbucks.com', 'albertsons': 'albertsons.com', 'kaiser-permanente': 'kp.org',
    'kroger': 'kroger.com', 'marriott': 'marriott.com', 'hilton': 'hilton.com', 'cvs': 'cvs.com',
    'wells-fargo': 'wellsfargo.com', 'ups': 'ups.com', 'hyatt': 'hyatt.com', 'rei': 'rei.com',
    'barnes-and-noble': 'barnesandnoble.com', 'ikea': 'ikea.com', 'blue-bottle': 'bluebottlecoffee.com',
    'walgreens': 'walgreens.com', 'trader-joes': 'traderjoes.com', 'alamo-drafthouse': 'drafthouse.com',
    'costco': 'costco.com', 'apple': 'apple.com', 'whole-foods': 'wholefoodsmarket.com',
    'first-student': 'firststudentinc.com', 'transdev': 'transdevna.com', 'mv-transportation': 'mvtransit.com',
    'durham-school-services': 'durhamschoolservices.com', 'waste-management': 'wm.com',
    'republic-services': 'republicservices.com', 'pepsico': 'pepsico.com', 'ryder': 'ryder.com',
    'penske': 'gopenske.com', 'sysco': 'sysco.com', 'us-foods': 'usfoods.com', 'unfi': 'unfi.com',
    'amerigas': 'amerigas.com', 'airgas': 'airgas.com', 'hertz': 'hertz.com', 'avis': 'avis.com',
    'aramark': 'aramark.com', 'vestis': 'vestis.com', 'sodexo': 'sodexo.com', 'cintas': 'cintas.com',
    'allied-universal': 'aus.com', 'securitas': 'securitasinc.com', 'loomis': 'loomis.us',
    'gardaworld-cash': 'garda.com', 'amr': 'amr.net', 'davita': 'davita.com',
    'fresenius': 'freseniuskidneycare.com', 'labcorp': 'labcorp.com', 'quest-diagnostics': 'questdiagnostics.com',
    'planned-parenthood': 'plannedparenthood.org', 'tenet-healthcare': 'tenethealth.com',
    'hca-healthcare': 'hcahealthcare.com', 'commonspirit': 'commonspirit.org', 'providence': 'providence.org',
    'trinity-health': 'trinity-health.org', 'ascension': 'ascension.org', 'sutter-health': 'sutterhealth.org',
    'allina-health': 'allinahealth.org', 'multicare': 'multicare.org', 'peacehealth': 'peacehealth.org',
    'legacy-health': 'legacyhealth.org', 'mount-sinai': 'mountsinai.org', 'advocate-health': 'advocatehealth.org',
    'target': 'target.com', 'walmart': 'walmart.com', 'home-depot': 'homedepot.com', 'lowes': 'lowes.com',
    'verizon': 'verizon.com', 'att': 'att.com', 't-mobile': 't-mobile.com', 'chipotle': 'chipotle.com',
    'panera': 'panerabread.com', 'dunkin': 'dunkindonuts.com', 'dominos': 'dominos.com', 'meijer': 'meijer.com',
    'stop-and-shop': 'stopandshop.com', 'giant-eagle': 'gianteagle.com', 'hannaford': 'hannaford.com',
    'aldi': 'aldi.us', 'petco': 'petco.com', 'petsmart': 'petsmart.com', 'best-buy': 'bestbuy.com',
    'staples': 'staples.com', 'office-depot': 'officedepot.com', 'macys': 'macys.com',
    'nordstrom': 'nordstrom.com', 'burlington': 'burlington.com', 'michaels': 'michaels.com',
    'sherwin-williams': 'sherwin-williams.com', 'advance-auto': 'advanceautoparts.com',
    'oreilly': 'oreillyauto.com', 'half-price-books': 'hpb.com', 'books-a-million': 'booksamillion.com',
    'peets': 'peets.com', 'bobs-discount-furniture': 'mybobs.com', 'lockheed-martin': 'lockheedmartin.com',
    'dhl': 'dhl.com', 'xpo': 'xpo.com', 'abf-freight': 'arcb.com', 'cemex': 'cemexusa.com',
    'stericycle': 'stericycle.com', 'jll': 'jll.com', 'cbre': 'cbre.com', 'amentum': 'amentum.com',
    'coca-cola-consolidated': 'cokeconsolidated.com', 'keurig-dr-pepper': 'keurigdrpepper.com'
  };

  function monogram(name) {
    var m = String(name || '').replace(/^[^A-Za-z0-9]+/, '').slice(0, 1).toUpperCase();
    return m || '?';
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var STATE = {
    chain: INIT_CHAIN,
    chains: [],
    chainMap: {},
    allStores: [],
    nonUnionCache: {},
    stores: [],
    months: [],
    cutoffYm: '',
    playing: false,
    playTimer: null,
    activeStates: { voted_yes: true, pending: true },
    userLocation: null,
    selectedIdx: -1,
    markerCache: {},
    visibleLogoIdxs: {}
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function logoUrl(domain) {
    return 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(domain) + '&sz=64';
  }

  function chainMeta(slug) {
    return STATE.chainMap[slug] || { slug: slug, name: slug, domain: '' };
  }

  function fmtYm(ym) {
    if (!ym || ym.length < 7) return 'All dates';
    var p = ym.split('-');
    return (MONTHS[parseInt(p[1], 10) - 1] || p[1]) + ' ' + p[0];
  }

  function storeDateYm(s) {
    if (s._ym !== undefined) return s._ym;
    if (!s.cases || !s.cases.length) { s._ym = ''; return ''; }
    var d = '';
    for (var i = 0; i < s.cases.length; i++) {
      var c = s.cases[i];
      var cd = c.td || c.f || '';
      if (cd && (!d || cd < d)) d = cd;
    }
    s._ym = d ? d.slice(0, 7) : '';
    return s._ym;
  }

  function haversineMi(lat1, lon1, lat2, lon2) {
    var R = 3958.8;
    var p1 = lat1 * Math.PI / 180, p2 = lat2 * Math.PI / 180;
    var dp = (lat2 - lat1) * Math.PI / 180, dl = (lon2 - lon1) * Math.PI / 180;
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function isMobileLayout() {
    return window.innerWidth <= 780;
  }

  function isTouchDevice() {
    return (window.matchMedia && window.matchMedia('(hover: none)').matches) ||
      ('ontouchstart' in window) ||
      (navigator.maxTouchPoints > 0);
  }

  var map = null, logoLayer = null, dotLayer = null, userLayer = null, canvasRenderer = null, lastMarkerTapAt = 0;

  function initMap() {
    if (map || typeof L === 'undefined') return;
    map = L.map(document.getElementById('map'), {
      center: [39.5, -98.35],
      zoom: 4,
      preferCanvas: true,
      zoomControl: true
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    canvasRenderer = L.canvas({ padding: 0.5, tolerance: (isMobileLayout() || isTouchDevice()) ? 14 : 8 });
    dotLayer = L.layerGroup().addTo(map);
    logoLayer = L.layerGroup().addTo(map);
    userLayer = L.layerGroup().addTo(map);
    map.fitBounds([[24.5, -125.0], [49.5, -66.5]], { padding: [12, 12] });
    map.on('click', function () {
      if (!isMobileLayout() || Date.now() - lastMarkerTapAt < 250) return;
      var panel = document.getElementById('results-panel');
      if (panel && !panel.hidden && panel.classList.contains('is-single')) {
        STATE.selectedIdx = -1;
        setPanelOpen(false, false);
        updateSelectionHighlight();
      }
    });
  }

  function sheetOverlapPx() {
    if (!isMobileLayout() || !map) return 0;
    var panel = document.getElementById('results-panel');
    if (!panel || panel.hidden) return 0;
    var mr = map.getContainer().getBoundingClientRect();
    var pr = panel.getBoundingClientRect();
    var cap = panel.classList.contains('is-expanded') ? 0.82 : (panel.classList.contains('is-single') ? 0.38 : 0.42);
    var estTop = Math.max(pr.top, window.innerHeight - Math.round(window.innerHeight * cap));
    return estTop < mr.bottom ? Math.max(0, mr.bottom - estTop) : 0;
  }

  function panAboveSheet(lat, lon, zoom) {
    if (!map) return;
    var targetZoom = zoom != null ? zoom : Math.max(map.getZoom(), 14);
    if (!isMobileLayout()) {
      map.setView([lat, lon], targetZoom);
      return;
    }
    var overlap = sheetOverlapPx();
    var pt = map.project([lat, lon], targetZoom);
    pt.y += overlap / 2;
    map.flyTo(map.unproject(pt, targetZoom), targetZoom, { duration: 0.35 });
  }

  function fitMapBounds(bounds, maxZoom) {
    if (!map) return;
    if (isMobileLayout()) {
      var overlap = sheetOverlapPx();
      map.fitBounds(bounds, {
        paddingTopLeft: [24, 24],
        paddingBottomRight: [24, Math.max(24, overlap + 20)],
        maxZoom: maxZoom || 13
      });
    } else {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: maxZoom || 13 });
    }
  }

  function updateSelectionHighlight() {
    Object.keys(STATE.visibleLogoIdxs).forEach(function (idxStr) {
      var idx = parseInt(idxStr, 10);
      var m = STATE.markerCache[idx];
      if (!m) return;
      var iconEl = m.getElement();
      if (!iconEl) return;
      var pin = iconEl.querySelector('.logo-pin');
      if (pin) pin.classList.toggle('is-selected', idx === STATE.selectedIdx);
      m.setZIndexOffset(idx === STATE.selectedIdx ? 900 : (STATE.allStores[idx].s === 'pending' ? 200 : 100));
    });
  }

  function setPanelOpen(open, isSingle) {
    var p = document.getElementById('results-panel');
    var st = document.getElementById('stage');
    if (p) {
      p.hidden = !open;
      p.classList.toggle('is-single', Boolean(open && isSingle));
      if (!open || isSingle) p.classList.remove('is-expanded');
    }
    if (st) st.classList.toggle('has-panel', !!open);
    if (map) {
      map.invalidateSize();
      setTimeout(function () { map.invalidateSize(); }, 80);
    }
  }

  function pickDisplayCase(s) {
    if (!s || !s.cases || !s.cases.length) return null;
    var cases = s.cases;
    function cmpCase(a, b) {
      var ka = (a.td || a.f || '') + '|' + (a.f || '') + '|' + (a.n || '');
      var kb = (b.td || b.f || '') + '|' + (b.f || '') + '|' + (b.n || '');
      return ka < kb ? -1 : (ka > kb ? 1 : 0);
    }
    var best = null;
    if (s.s === 'voted_yes') {
      for (var i = 0; i < cases.length; i++) {
        var c = cases[i];
        if (c.td && (c.y != null || c.no != null) && (c.y || 0) > (c.no || 0)) {
          if (!best || cmpCase(c, best) > 0) best = c;
        }
      }
      if (best) return best;
    }
    if (s.s === 'voted_yes' || s.s === 'voted_no_or_decert') {
      for (var j = 0; j < cases.length; j++) {
        var cj = cases[j];
        if (cj.y != null || cj.no != null) {
          if (!best || cmpCase(cj, best) > 0) best = cj;
        }
      }
      if (best) return best;
    }
    if (s.s === 'pending') {
      for (var k = cases.length - 1; k >= 0; k--) {
        if (cases[k].y == null && cases[k].no == null) return cases[k];
      }
    }
    return cases[cases.length - 1];
  }

  function fmtCaseOutcome(c, isYes, compact) {
    if (!c) return '';
    if (c.y != null && c.no != null) return 'Voted ' + c.y + '-' + c.no;
    if (c.y != null) return 'Voted ' + c.y + ' yes';
    if (c.no != null) return 'Voted ' + c.no + ' no';
    if (isYes) return 'Voted yes';
    return compact ? 'Filed' : (c.f ? 'Filed ' + c.f : 'Filed');
  }

  function makeBadgeEl(cm, imgCls, monoCls) {
    var ltr = monogram(cm.name);
    if (cm.domain) {
      var img = el('img', imgCls);
      img.src = logoUrl(cm.domain);
      img.alt = '';
      img.onerror = function () {
        var sp = el('span', monoCls, ltr);
        if (img.parentNode) img.parentNode.replaceChild(sp, img);
      };
      return img;
    }
    return el('span', monoCls, ltr);
  }

  function cleanStoreAddr(raw) {
    if (!raw) return '';
    var s = String(raw).trim();
    // Strip unclosed trailing parenthetical e.g. "505 5th Ave S (505"
    s = s.replace(/\s*\([^)]*$/, '').trim();
    // Strip redundant parenthetical repeating the leading house number
    var mNum = /^(\d+)\b/.exec(s);
    if (mNum) {
      var dupRe = new RegExp('\\s*\\(' + mNum[1] + '\\b[^)]*\\)\\s*$');
      s = s.replace(dupRe, '').trim();
    }
    // Strip fixed-width mangled Overture store-tag parentheticals e.g. "(Edgewater - Chic, Ago)"
    if (/^\d+\s+\S/.test(s)) {
      s = s.replace(/\s*\([^)]*(?:[a-z],\s*[A-Z]|,\s*\)|#[0-9]+,\s*[0-9]|-\s*,)[^)]*\)\s*$/, '').trim();
    }
    // Heal fixed-width column split trailing letters e.g. "Cente R", "Universit, Y"
    var healMap = {
      cente:'Center', avenu:'Avenue', stree:'Street', boulevar:'Boulevard',
      driv:'Drive', plaz:'Plaza', hospita:'Hospital', universit:'University'
    };
    s = s.replace(/\b(Cente|Avenu|Stree|Boulevar|Driv|Plaz|Hospita|Universit),?\s+([RTDELAY])\b/gi, function (full, stem) {
      return healMap[stem.toLowerCase()] || full;
    });
    // Normalize compass directionals, US Hwy, and Roman numerals
    s = s.replace(/\b(Ne|Nw|Se|Sw|Nwc|Nec|Swc|Sec)\b/g, function (d) { return d.toUpperCase(); });
    s = s.replace(/\bUs\s+(Hwy|Highway|Rte|Route)\b/g, 'US $1');
    s = s.replace(/\b(Ii|Iii|Iv)\b/g, function (r) { return r.toUpperCase(); });
    return s.replace(/\s+/g, ' ').replace(/[,\s]+$/, '');
  }

  function cleanCityName(raw) {
    var c = String(raw || '').trim();
    if (c.length > 2 && c === c.toUpperCase() && /[A-Z]/.test(c)) {
      c = c.toLowerCase().replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); });
    }
    return c;
  }

  function cleanStoreZip(addr, city, zip) {
    var z = String(zip || '').trim();
    if (!z) return '';
    // Omit Starbucks SoDo HQ corporate ZIP (98134) when attached to a non-street landmark like Westlake Park
    if (z === '98134' && cleanCityName(city).toLowerCase() === 'seattle' && addr && !/^\d/.test(addr.trim())) {
      return '';
    }
    return z;
  }

  function buildCard(s, idx, distMi) {
    var cm = chainMeta(s.ch);
    var card = el('div', 'store-card' + (idx === STATE.selectedIdx ? ' active' : ''));
    card.setAttribute('data-idx', String(idx));
    var addrClean = cleanStoreAddr(s.a);
    var cityClean = cleanCityName(s.c);
    var zipClean = cleanStoreZip(addrClean, cityClean, s.z);

    var top = el('div', 'store-top');
    var brand = el('div', 'store-brand');
    brand.appendChild(makeBadgeEl(cm, 'sc-logo', 'sc-logo is-mono'));
    var titleWrap = el('div', '');
    if (STATE.chain === 'all') {
      titleWrap.appendChild(el('div', 'store-chain-tag', cm.name));
    }
    titleWrap.appendChild(el('div', 'store-addr', addrClean || [cityClean, s.st].filter(Boolean).join(', ')));
    brand.appendChild(titleWrap);
    top.appendChild(brand);
    if (distMi != null) top.appendChild(el('div', 'store-dist', (distMi < 10 ? distMi.toFixed(1) : Math.round(distMi)) + ' mi'));
    card.appendChild(top);

    var isPend = s.s === 'pending', isYes = s.s === 'voted_yes';
    var mid = el('div', 'sc-mid');
    mid.appendChild(el('span', 'sc-pill ' + (isYes ? 'yes' : (isPend ? 'pending' : 'muted')),
      isYes ? 'Unionized' : (isPend ? 'Vote pending' : (s.s === 'voted_no_or_decert' ? 'Voted no' : 'Non-union'))));
    var lc = pickDisplayCase(s);
    if (lc) {
      var parts = [];
      if (lc.u) parts.push(lc.u);
      var outTxt = fmtCaseOutcome(lc, isYes, false);
      if (outTxt) parts.push(outTxt);
      if (lc.td) parts.push(fmtYm(lc.td.slice(0, 7)));
      if (parts.length) mid.appendChild(el('span', 'sc-sub', parts.join(' · ')));
    }
    card.appendChild(mid);

    var foot = el('div', 'sc-foot');
    foot.appendChild(el('span', '', [cityClean, s.st, zipClean].filter(Boolean).join(', ')));
    card.appendChild(foot);

    var actions = el('div', 'sc-actions');
    if (s.lat != null && s.lon != null) {
      var dir = el('a', 'sc-action-btn primary', 'Directions');
      dir.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(s.lat + ',' + s.lon);
      dir.target = '_blank'; dir.rel = 'noopener';
      actions.appendChild(dir);
    }
    if (lc && lc.n) {
      var docket = el('a', 'sc-action-btn', 'NLRB docket');
      docket.href = 'https://www.nlrb.gov/case/' + encodeURIComponent(lc.n);
      docket.target = '_blank'; docket.rel = 'noopener';
      actions.appendChild(docket);
    }
    if (actions.childNodes.length) card.appendChild(actions);

    card.addEventListener('click', function (ev) {
      if (ev.target.closest && ev.target.closest('a')) return;
      STATE.selectedIdx = idx;
      if (card.parentNode) {
        card.parentNode.querySelectorAll('.store-card').forEach(function (n) { n.classList.remove('active'); });
      }
      card.classList.add('active');
      var panel = document.getElementById('results-panel');
      if (isMobileLayout() && panel) panel.classList.remove('is-expanded');
      updateSelectionHighlight();
      if (map) panAboveSheet(s.lat, s.lon, Math.max(map.getZoom(), 14));
    });
    return card;
  }

  function getOrCreateLogoMarker(idx, s) {
    if (STATE.markerCache[idx]) return STATE.markerCache[idx];
    var cm = chainMeta(s.ch);
    var kindCls = s.s === 'voted_yes' ? 'is-yes' : (s.s === 'pending' ? 'is-pending' : 'is-no');
    var ltr = escHtml(monogram(cm.name));
    var innerHtml = cm.domain
      ? '<img src="' + logoUrl(cm.domain) + '" alt="" loading="lazy" onerror="this.outerHTML=\'<span class=lp-mono>' + ltr + '</span>\'">'
      : '<span class="lp-mono">' + ltr + '</span>';
    var iconHtml = '<div class="logo-pin ' + kindCls + '">' + innerHtml + '</div>';
    var icon = L.divIcon({
      className: 'logo-pin-wrap',
      html: iconHtml,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
    var statusWord = s.s === 'voted_yes' ? 'Unionized' : (s.s === 'pending' ? 'Vote pending' : 'Voted no');
    var addrClean = cleanStoreAddr(s.a);
    var cityClean = cleanCityName(s.c);
    var pinLabel = [cm.name, addrClean, cityClean, s.st].filter(Boolean).join(', ') + ' (' + statusWord + ')';
    var m = L.marker([s.lat, s.lon], {
      icon: icon,
      alt: pinLabel,
      title: pinLabel,
      zIndexOffset: s.s === 'pending' ? 200 : (s.s === 'voted_yes' ? 100 : 10)
    });
    m._pinLabel = pinLabel;
    m.on('add', function () {
      var elNode = m.getElement();
      if (elNode) {
        elNode.setAttribute('role', 'button');
        elNode.setAttribute('aria-label', pinLabel);
      }
    });

    if (!isTouchDevice() && !isMobileLayout()) {
      var lc = pickDisplayCase(s);
      var tip = el('div', 'pin-tip');
      var top = el('div', 'pt-top');
      var brand = el('div', 'pt-brand');
      brand.appendChild(makeBadgeEl(cm, 'pt-logo', 'pt-logo is-mono'));
      brand.appendChild(el('span', 'pt-name', cm.name));
      top.appendChild(brand);
      var bTxt = s.s === 'voted_yes' ? 'Unionized' : (s.s === 'pending' ? 'Vote pending' : 'Voted no');
      top.appendChild(el('span', 'pt-badge ' + (s.s === 'voted_yes' ? 'yes' : (s.s === 'pending' ? 'pending' : 'muted')), bTxt));
      tip.appendChild(top);
      if (lc) {
        var txt = fmtCaseOutcome(lc, s.s === 'voted_yes', true);
        if (lc.td || lc.f) txt += ' (' + fmtYm((lc.td || lc.f).slice(0, 7)) + ')';
        if (lc.u) txt = lc.u + ' · ' + txt;
        tip.appendChild(el('div', 'pt-info', txt));
      }
      tip.appendChild(el('div', 'pt-addr', [addrClean, cityClean, s.st].filter(Boolean).join(', ')));
      m.bindTooltip(tip, { direction: 'top', offset: [0, -14], opacity: 0.99 });
    }

    m.on('click', function () {
      lastMarkerTapAt = Date.now();
      STATE.selectedIdx = idx;
      var existing = document.querySelector('.store-card[data-idx="' + idx + '"]');
      var panel = document.getElementById('results-panel');
      document.querySelectorAll('.store-card.active').forEach(function (n) { n.classList.remove('active'); });
      if (existing) {
        setPanelOpen(true, false);
        if (panel) panel.classList.remove('is-expanded');
        existing.classList.add('active');
        existing.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else {
        var list = document.getElementById('nearest-list');
        list.textContent = '';
        document.getElementById('panel-title').textContent = cm.name;
        var card = buildCard(s, idx, null);
        card.classList.add('active');
        list.appendChild(card);
        setPanelOpen(true, true);
      }
      updateSelectionHighlight();
      if (isMobileLayout() && map && s.lat != null && s.lon != null) {
        requestAnimationFrame(function () {
          panAboveSheet(s.lat, s.lon, Math.max(map.getZoom(), 14));
        });
      }
    });

    STATE.markerCache[idx] = m;
    return m;
  }

  function renderNonUnionDots() {
    if (!dotLayer) return;
    dotLayer.clearLayers();
    if (STATE.chain === 'all' || !STATE.activeStates.no_election) return;
    var cached = STATE.nonUnionCache[STATE.chain];
    if (!cached) {
      fetch(DATA_BASE + 'companies/' + STATE.chain + '.json')
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var arr = (d.stores || []).filter(function (x) { return x.s === 'no_election' && x.lat != null && x.lon != null; });
          STATE.nonUnionCache[STATE.chain] = arr;
          renderNonUnionDots();
        }).catch(function () {});
      return;
    }
    for (var i = 0; i < cached.length; i++) {
      var s = cached[i];
      L.circleMarker([s.lat, s.lon], {
        renderer: canvasRenderer,
        radius: 2.6,
        weight: 0.5,
        color: '#ffffff',
        fillColor: '#b5bcc4',
        fillOpacity: 0.45
      }).addTo(dotLayer);
    }
  }

  function renderMarkers() {
    initMap();
    if (!map || !logoLayer) return;

    var yesCount = 0, pendCount = 0, noCount = 0;
    var nextVisible = {};
    var activeMeta = STATE.chain !== 'all' ? STATE.chainMap[STATE.chain] : null;
    var allowOnlyNo = Boolean(activeMeta && activeMeta.onlyNo);

    for (var i = 0; i < STATE.allStores.length; i++) {
      var s = STATE.allStores[i];
      if (STATE.chain !== 'all' && s.ch !== STATE.chain) continue;
      if (s.s === 'voted_no_or_decert') {
        if (!allowOnlyNo) continue;
      } else if (!STATE.activeStates[s.s]) {
        continue;
      }
      if (STATE.cutoffYm) {
        var ym = storeDateYm(s);
        if (ym && ym > STATE.cutoffYm) continue;
      }
      if (s.s === 'voted_yes') yesCount++;
      else if (s.s === 'pending') pendCount++;
      else if (s.s === 'voted_no_or_decert') noCount++;
      nextVisible[i] = true;
    }

    // Remove markers no longer visible
    Object.keys(STATE.visibleLogoIdxs).forEach(function (idxStr) {
      if (!nextVisible[idxStr]) {
        var m = STATE.markerCache[idxStr];
        if (m) logoLayer.removeLayer(m);
      }
    });

    // Add newly visible markers
    Object.keys(nextVisible).forEach(function (idxStr) {
      if (!STATE.visibleLogoIdxs[idxStr]) {
        var idx = parseInt(idxStr, 10);
        var m = getOrCreateLogoMarker(idx, STATE.allStores[idx]);
        logoLayer.addLayer(m);
        var elNode = m.getElement && m.getElement();
        if (elNode && m._pinLabel) {
          elNode.setAttribute('role', 'button');
          elNode.setAttribute('aria-label', m._pinLabel);
        }
      }
    });

    STATE.visibleLogoIdxs = nextVisible;
    updateSelectionHighlight();

    var ro = document.getElementById('tl-readout');
    if (ro) {
      if (allowOnlyNo && !yesCount && !pendCount) {
        ro.textContent = fmtYm(STATE.cutoffYm) + ' · ' + noCount.toLocaleString() + ' voted no or decertified';
      } else {
        ro.textContent = fmtYm(STATE.cutoffYm) + ' · ' + yesCount.toLocaleString() + ' unionized' + (pendCount ? ' · ' + pendCount + ' pending' : '');
      }
    }

    userLayer.clearLayers();
    if (STATE.userLocation) {
      L.circleMarker([STATE.userLocation.lat, STATE.userLocation.lon], {
        renderer: canvasRenderer, radius: 7, color: '#fff', weight: 2.5, fillColor: '#171918', fillOpacity: 1
      }).bindTooltip('Your location').addTo(userLayer);
    }
  }

  function applyChainSelection(slug, updateUrl) {
    stopPlay();
    STATE.chain = slug;
    STATE.selectedIdx = -1;
    setPanelOpen(false, false);

    // Update chain rail active state
    document.querySelectorAll('.cbtn').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-chain') === slug));
    });

    // Update heading & URL
    var titleEl = document.getElementById('chain-title');
    if (slug === 'all') {
      titleEl.textContent = 'Chain Tracker';
      document.title = 'Chain Tracker | The Labor Board FYI';
    } else {
      var cm = chainMeta(slug);
      titleEl.textContent = cm.name + ' · Chain Tracker';
      document.title = cm.name + ' | Chain Tracker | The Labor Board FYI';
    }
    if (updateUrl && window.history && window.history.replaceState) {
      var u = new URL(window.location.href);
      if (slug === 'all') u.searchParams.delete('chain');
      else u.searchParams.set('chain', slug);
      window.history.replaceState(null, '', u.toString());
    }

    // Recompute timeline months & headline stats for active chain(s)
    var ymSet = {};
    var yesAll = 0, pendAll = 0, noAll = 0;
    var cmActive = slug !== 'all' ? STATE.chainMap[slug] : null;
    var allowOnlyNo = Boolean(cmActive && cmActive.onlyNo);
    STATE.stores = [];
    for (var i = 0; i < STATE.allStores.length; i++) {
      var s = STATE.allStores[i];
      if (slug !== 'all' && s.ch !== slug) continue;
      if (s.s === 'voted_no_or_decert' && !allowOnlyNo) continue;
      STATE.stores.push({ idx: i, s: s });
      if (s.s === 'voted_yes') yesAll++;
      else if (s.s === 'pending') pendAll++;
      else if (s.s === 'voted_no_or_decert') noAll++;
      var ym = storeDateYm(s);
      if (ym) ymSet[ym] = true;
    }
    STATE.months = Object.keys(ymSet).sort();
    var tlBar = document.getElementById('tl-bar');
    if (STATE.months.length) {
      tlBar.hidden = false;
      slider.min = '0';
      slider.max = String(STATE.months.length - 1);
      slider.value = String(STATE.months.length - 1);
      STATE.cutoffYm = STATE.months[STATE.months.length - 1];
    } else {
      tlBar.hidden = true;
      STATE.cutoffYm = '';
    }

    var baseChainCount = STATE.chains.filter(function (c) { return !c.extra; }).length;
    var hs = document.getElementById('headline-stat');
    if (allowOnlyNo && !yesAll && !pendAll) {
      hs.innerHTML = '<b>0</b> unionized · <b>' + noAll.toLocaleString() + '</b> voted no or decertified';
    } else {
      hs.innerHTML = '<b>' + yesAll.toLocaleString() + '</b> unionized' + (pendAll ? ' · <b>' + pendAll + '</b> pending' : '') +
        (slug === 'all' ? ' · <b>' + baseChainCount + '</b> chains' : '');
    }

    renderMarkers();
    if (slug !== 'all' && STATE.stores.length && map) {
      var pts = STATE.stores
        .filter(function (x) { return x.s.lat != null && x.s.lon != null && x.s.lat >= 17 && x.s.lat <= 72 && x.s.lon >= -170 && x.s.lon <= -64; })
        .map(function (x) { return [x.s.lat, x.s.lon]; });
      if (pts.length) fitMapBounds(L.latLngBounds(pts), 11);
    } else if (slug === 'all' && map) {
      map.fitBounds([[24.5, -125.0], [49.5, -66.5]], { padding: [12, 12] });
    }
  }

  function renderChainStrip() {
    var strip = document.getElementById('chain-strip');
    if (!strip) return;
    strip.textContent = '';

    var totalActive = STATE.chains.reduce(function (acc, c) {
      return c.extra ? acc : (acc + (c.yes || 0) + (c.pending || 0));
    }, 0);
    var allBtn = el('button', 'cbtn');
    allBtn.type = 'button';
    allBtn.setAttribute('data-chain', 'all');
    allBtn.setAttribute('aria-pressed', String(STATE.chain === 'all'));
    allBtn.appendChild(el('span', 'c-name', 'All chains'));
    allBtn.appendChild(el('span', 'c-cnt', totalActive.toLocaleString()));
    allBtn.addEventListener('click', function () { applyChainSelection('all', true); });
    strip.appendChild(allBtn);

    STATE.chains.forEach(function (c) {
      var b = el('button', 'cbtn');
      b.type = 'button';
      b.setAttribute('data-chain', c.slug);
      b.setAttribute('aria-pressed', String(STATE.chain === c.slug));
      b.appendChild(makeBadgeEl(c, '', 'c-mono'));
      b.appendChild(el('span', 'c-name', c.name));
      var shownCnt = (c.yes || 0) + (c.pending || 0);
      if (!shownCnt && c.onlyNo) shownCnt = c.no || 0;
      b.appendChild(el('span', 'c-cnt', shownCnt.toLocaleString()));
      b.addEventListener('click', function () { applyChainSelection(c.slug, true); });
      strip.appendChild(b);
    });
  }

  function showNearby(lat, lon, title) {
    var cands = [];
    for (var i = 0; i < STATE.stores.length; i++) {
      var item = STATE.stores[i], s = item.s;
      if (!STATE.activeStates[s.s] || s.lat == null) continue;
      var d = haversineMi(lat, lon, s.lat, s.lon);
      if (d <= 35) cands.push([d, item.idx, s]);
    }
    cands.sort(function (a, b) { return a[0] - b[0]; });
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    document.getElementById('panel-title').textContent = title;
    setPanelOpen(true, false);
    if (!cands.length) {
      list.appendChild(el('p', 'sc-sub', 'No matching chain stores within 35 miles.'));
      if (map) panAboveSheet(lat, lon, 10);
      return;
    }
    cands.slice(0, 20).forEach(function (x) { list.appendChild(buildCard(x[2], x[1], x[0])); });
    var bounds = L.latLngBounds([[lat, lon]].concat(cands.slice(0, 10).map(function (x) { return [x[2].lat, x[2].lon]; })));
    fitMapBounds(bounds, 13);
  }

  function syncChainUrl() {
    if (!window.history || !window.history.replaceState) return;
    var u = new URL(window.location.href);
    var sp = u.searchParams;
    if (STATE.chain === 'all' && !IS_STARBUCKS_PATH) sp.delete('chain');
    else if (IS_STARBUCKS_PATH && STATE.chain === 'starbucks') sp.delete('chain');
    else sp.set('chain', STATE.chain);
    var qVal = (document.getElementById('q') && document.getElementById('q').value || '').trim();
    if (qVal) sp.set('q', qVal); else sp.delete('q');
    window.history.replaceState(null, '', u.toString());
  }

  function lookup() {
    var raw = (document.getElementById('q').value || '').trim();
    var q = raw.toLowerCase();
    var geoNote = document.getElementById('geo-note');
    if (geoNote) { geoNote.hidden = true; geoNote.textContent = ''; }
    syncChainUrl();
    if (!q) return;

    // If user typed an exact/partial chain name, offer instant switch
    for (var k = 0; k < STATE.chains.length; k++) {
      var cm = STATE.chains[k];
      if (cm.name.toLowerCase() === q || cm.slug === q) {
        applyChainSelection(cm.slug, true);
        return;
      }
    }

    var hits = [];
    for (var i = 0; i < STATE.stores.length; i++) {
      var item = STATE.stores[i], s = item.s;
      var cname = chainMeta(s.ch).name;
      var hay = (cname + ' ' + cleanCityName(s.c) + ', ' + (s.st || '') + ' ' + cleanStoreZip(s.a, s.c, s.z) + ' ' + cleanStoreAddr(s.a)).toLowerCase();
      if (hay.indexOf(q) !== -1 && s.lat != null) hits.push([item.idx, s]);
    }
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    if (!hits.length) {
      var candSlug = q.replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (candSlug && !STATE.chainMap[candSlug]) {
        loadExtraChain(candSlug, function (ok) {
          if (ok) {
            renderChainStrip();
            applyChainSelection(candSlug, true);
          } else {
            document.getElementById('panel-title').textContent = 'Matches (0)';
            setPanelOpen(true, true);
            list.appendChild(el('p', 'sc-sub', 'No locations matched "' + raw + '". Try a city, ZIP, or chain name.'));
          }
        });
        return;
      }
      document.getElementById('panel-title').textContent = 'Matches (0)';
      setPanelOpen(true, true);
      list.appendChild(el('p', 'sc-sub', 'No locations matched "' + raw + '". Try a city, ZIP, or chain name.'));
      return;
    }
    document.getElementById('panel-title').textContent = 'Matches (' + hits.length + ')';
    setPanelOpen(true, false);
    var shown = hits.filter(function (x) { return STATE.activeStates[x[1].s]; });
    if (!shown.length) shown = hits;
    shown.slice(0, 25).forEach(function (x) { list.appendChild(buildCard(x[1], x[0], null)); });
    var bounds = L.latLngBounds(shown.slice(0, 30).map(function (x) { return [x[1].lat, x[1].lon]; }));
    fitMapBounds(bounds, 13);
  }

  function stopPlay() {
    STATE.playing = false;
    if (STATE.playTimer) { clearInterval(STATE.playTimer); STATE.playTimer = null; }
    var btn = document.getElementById('tl-play');
    if (btn) btn.textContent = '▶ Play growth';
  }

  document.getElementById('go').addEventListener('click', lookup);
  document.getElementById('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') lookup(); });
  document.getElementById('panel-close').addEventListener('click', function () {
    STATE.selectedIdx = -1;
    setPanelOpen(false, false);
    updateSelectionHighlight();
  });

  var sHandle = document.getElementById('sheet-handle');
  var panelEl = document.getElementById('results-panel');
  var panelHead = panelEl ? panelEl.querySelector('.panel-head') : null;
  if (sHandle && panelEl) {
    sHandle.addEventListener('click', function () {
      if (panelEl.classList.contains('is-single')) {
        STATE.selectedIdx = -1;
        setPanelOpen(false, false);
        updateSelectionHighlight();
        return;
      }
      panelEl.classList.toggle('is-expanded');
    });
    sHandle.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        sHandle.click();
      }
    });
  }
  [sHandle, panelHead].forEach(function (dragTarget) {
    if (!dragTarget || !panelEl) return;
    var sy = 0;
    dragTarget.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length) sy = e.touches[0].clientY;
    }, { passive: true });
    dragTarget.addEventListener('touchend', function (e) {
      if (!sy || !e.changedTouches || !e.changedTouches.length) return;
      var dy = e.changedTouches[0].clientY - sy;
      sy = 0;
      if (dy < -36 && !panelEl.classList.contains('is-single')) {
        panelEl.classList.add('is-expanded');
      } else if (dy > 44) {
        if (panelEl.classList.contains('is-expanded')) {
          panelEl.classList.remove('is-expanded');
        } else {
          STATE.selectedIdx = -1;
          setPanelOpen(false, false);
          updateSelectionHighlight();
        }
      }
    }, { passive: true });
  });

  var nearBtn = document.getElementById('near-me');
  var geoNote = document.getElementById('geo-note');
  if (nearBtn) {
    nearBtn.addEventListener('click', function () {
      if (geoNote) { geoNote.hidden = true; geoNote.textContent = ''; }
      if (!navigator.geolocation) {
        if (geoNote) {
          geoNote.textContent = 'Geolocation is not supported by this browser. Enter a city, state, or 5-digit ZIP above.';
          geoNote.hidden = false;
        }
        return;
      }
      nearBtn.disabled = true;
      nearBtn.textContent = 'Locating...';
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          nearBtn.disabled = false;
          nearBtn.textContent = 'Near me';
          STATE.userLocation = { lat: pos.coords.latitude, lon: pos.coords.longitude };
          renderMarkers();
          showNearby(pos.coords.latitude, pos.coords.longitude, 'Near you');
        },
        function (err) {
          nearBtn.disabled = false;
          nearBtn.textContent = 'Near me';
          var msg = 'Could not read your location';
          if (err && err.code === 1) msg = 'Location permission was declined';
          else if (err && err.code === 3) msg = 'Location lookup timed out';
          if (geoNote) {
            geoNote.textContent = msg + '. Enter a city, state, or 5-digit ZIP above.';
            geoNote.hidden = false;
          }
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    });
  }

  document.querySelectorAll('.fbtn').forEach(function (b) {
    b.addEventListener('click', function () {
      var st = b.getAttribute('data-state');
      STATE.activeStates[st] = !STATE.activeStates[st];
      b.setAttribute('aria-pressed', String(STATE.activeStates[st]));
      renderMarkers();
    });
  });

  var slider = document.getElementById('tl-slider');
  var playBtn = document.getElementById('tl-play');
  slider.addEventListener('input', function () {
    stopPlay();
    STATE.cutoffYm = STATE.months[parseInt(slider.value, 10)] || '';
    renderMarkers();
  });
  playBtn.addEventListener('click', function () {
    if (STATE.playing) { stopPlay(); return; }
    if (!STATE.months.length) return;
    STATE.playing = true;
    playBtn.textContent = '❚❚ Pause';
    var idx = parseInt(slider.value, 10);
    if (idx >= STATE.months.length - 1) idx = 0;
    STATE.playTimer = setInterval(function () {
      slider.value = String(idx);
      STATE.cutoffYm = STATE.months[idx];
      renderMarkers();
      idx++;
      if (idx >= STATE.months.length) stopPlay();
    }, 180);
  });

  function loadExtraChain(slug, cb) {
    if (!slug || slug === 'all') { cb(false); return; }
    if (STATE.chainMap[slug]) { cb(true); return; }
    var metaUrl = DATA_BASE + 'companies/' + encodeURIComponent(slug) + '_meta.json';
    var storesUrl = DATA_BASE + 'companies/' + encodeURIComponent(slug) + '.json';
    Promise.all([
      fetch(metaUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(storesUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (pair) {
      var meta = pair[0], sdata = pair[1];
      if (!sdata || !Array.isArray(sdata.stores)) { cb(false); return; }
      var raw = sdata.stores;
      var yes = 0, pending = 0, no = 0;
      var nonUnion = [];
      for (var i = 0; i < raw.length; i++) {
        var st = raw[i];
        if (st.s === 'voted_yes') yes++;
        else if (st.s === 'pending') pending++;
        else if (st.s === 'voted_no_or_decert') no++;
        else if (st.s === 'no_election' && st.lat != null && st.lon != null) nonUnion.push(st);
      }
      var onlyNo = (yes + pending === 0) && no > 0;
      for (var j = 0; j < raw.length; j++) {
        var item = raw[j];
        if (item.lat == null || item.lon == null) continue;
        if (item.s === 'voted_yes' || item.s === 'pending' || (onlyNo && item.s === 'voted_no_or_decert')) {
          item.ch = slug;
          STATE.allStores.push(item);
        }
      }
      STATE.nonUnionCache[slug] = nonUnion;
      var cname = (meta && meta.company) || slug.replace(/-/g, ' ').replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); });
      var cm = {
        slug: slug,
        name: cname,
        domain: (meta && meta.domain) || BRAND_DOMAINS[slug] || '',
        total: raw.length,
        yes: yes,
        pending: pending,
        no: no,
        extra: true,
        onlyNo: onlyNo
      };
      STATE.chainMap[slug] = cm;
      STATE.chains.unshift(cm);
      cb(true);
    });
  }

  fetch(TRACKER_URL).then(function (r) { return r.json(); }).then(function (data) {
    STATE.chains = (data.chains || []).slice().sort(function (a, b) {
      var da = (a.yes || 0) + (a.pending || 0);
      var db = (b.yes || 0) + (b.pending || 0);
      if (db !== da) return db - da;
      if ((b.yes || 0) !== (a.yes || 0)) return (b.yes || 0) - (a.yes || 0);
      return (a.name || '').localeCompare(b.name || '');
    });
    STATE.chains.forEach(function (c) { STATE.chainMap[c.slug] = c; });
    STATE.allStores = (data.stores || []).filter(function (s) {
      return s.s === 'voted_yes' || s.s === 'pending';
    });
    if (INIT_CHAIN !== 'all' && !STATE.chainMap[INIT_CHAIN]) {
      loadExtraChain(INIT_CHAIN, function (ok) {
        renderChainStrip();
        applyChainSelection(ok ? INIT_CHAIN : 'all', !ok);
      });
      return;
    }
    var initial = (INIT_CHAIN === 'all' || STATE.chainMap[INIT_CHAIN]) ? INIT_CHAIN : 'all';
    renderChainStrip();
    applyChainSelection(initial, false);
    if (INIT_Q) {
      var qBox = document.getElementById('q');
      if (qBox) { qBox.value = INIT_Q; lookup(); }
    }
  });
}());
