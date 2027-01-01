(function () {
  var DATA_URL = '../data/workplaces_shop.json';
  var ALL_DATA_URL = '../data/workplaces_all.json';
  var META_URL = '../data/workplaces_meta.json';
  var UNION_LOGOS_URL = '../data/union_logos.json';
  var INDIE_DOMAINS_URL = '../data/indie_domains.json';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var STATE = {
    stores: [],
    unmapped: [],
    unionLogos: null,
    indieDomains: null,
    allLoaded: false,
    allLoading: null,
    meta: null,
    activeStates: { voted_yes: true, fmcs_contract: true, pending: true, voted_no_or_decert: false, no_tally: false },
    activeCat: 'all',
    includePending: true,
    allFilingsMode: true,
    exactOnly: true,
    lastView: { type: 'default' },
    selectedIdx: -1,
    userLocation: null,
    zipIndex: {},
    cityIndex: {},
    markersByIdx: {}
  };

  var CAT_LABELS = {
    food: 'Food & coffee',
    retail: 'Retail',
    arts: 'Arts & venues',
    lodging: 'Hotels',
    care: 'Health & schools'
  };

  var LABELS = {
    voted_yes: ['Voted yes', 'yes'],
    fmcs_contract: ['FMCS F-7 notice', 'fmcs'],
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

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  var BRAND_DOMAINS = {
    'starbucks': 'starbucks.com', 'kroger': 'kroger.com', 'safeway': 'safeway.com',
    'albertsons': 'albertsons.com', 'stop & shop': 'stopandshop.com', 'stop-and-shop': 'stopandshop.com',
    'shoprite': 'shoprite.com', 'giant eagle': 'gianteagle.com', 'jewel-osco': 'jewelosco.com',
    'giant food': 'giantfood.com', 'acme markets': 'acmemarkets.com', 'meijer': 'meijer.com',
    'cub foods': 'cub.com', 'food bazaar': 'foodbazaar.com', "mariano's": 'marianos.com',
    'marriott': 'marriott.com', 'hilton': 'hilton.com', 'hyatt': 'hyatt.com',
    'sonesta': 'sonesta.com', 'ihg': 'ihg.com', 'choice-hotels': 'choicehotels.com',
    'cvs': 'cvs.com', 'walgreens': 'walgreens.com', 'rite-aid': 'riteaid.com',
    'blank-street': 'blankstreet.com', 'blue-bottle': 'bluebottlecoffee.com', 'peets': 'peets.com',
    'verizon': 'verizon.com', 'att': 'att.com', 'barnes-and-noble': 'barnesandnoble.com',
    'half-price-books': 'hpb.com', 'rei': 'rei.com', 'trader-joes': 'traderjoes.com',
    'whole-foods': 'wholefoodsmarket.com', 'target': 'target.com', 'apple': 'apple.com',
    'chipotle': 'chipotle.com', 'alamo-drafthouse': 'drafthouse.com', 'six-flags': 'sixflags.com',
    'live-nation': 'livenation.com', 'caesars-entertainment': 'caesars.com', 'goodwill': 'goodwill.org',
    'new-seasons-market': 'newseasonsmarket.com', 'heine-brothers': 'heinebroscoffee.com',
    'go-get-em-tiger': 'gget.com', 'bobs-discount-furniture': 'mybobs.com',
    'ralphs': 'ralphs.com', 'vons': 'vons.com', 'fred meyer': 'fredmeyer.com',
    'king soopers': 'kingsoopers.com', "shaw's": 'shaws.com', 'star market': 'starmarket.com',
    'domino': 'dominos.com', 'panera': 'panerabread.com', 'dunkin': 'dunkindonuts.com',
    'general motors': 'gm.com', 'chrysler': 'chrysler.com', 'bimbo': 'bimbobakeriesusa.com'
  };

  var UNION_DOMAINS = [
    ['workers united', 'workersunited.org'],
    ['ufcw', 'ufcw.org'],
    ['rwdsu', 'rwdsu.info'],
    ['iatse', 'iatse.net'],
    ['teamster', 'teamster.org'],
    ['iamaw', 'goiam.org'],
    ['machinist', 'goiam.org'],
    ['uaw', 'uaw.org'],
    ['unite here', 'unitehere.org'],
    ['iuoe', 'iuoe.org'],
    ['operating engineer', 'iuoe.org'],
    ['cwa', 'cwa-union.org'],
    ['seiu', 'seiu.org'],
    ['ibew', 'ibew.org'],
    ['bctgm', 'bctgm.org'],
    ['afscme', 'afscme.org'],
    ['opeiu', 'opeiu.org'],
    ['usw', 'usw.org'],
    ['steelworker', 'usw.org'],
    ['nurses', 'nationalnursesunited.org'],
    ['liuna', 'liuna.org'],
    ['iupat', 'iupat.org']
  ];

  var GENERIC_FAVICON_HOST_RE = /(?:^|\.)(?:youtube\.com|youtu\.be|facebook\.com|instagram\.com|twitter\.com|x\.com|tiktok\.com|linkedin\.com|linktr\.ee|yelp\.com|tripadvisor\.com|google\.com|wordpress\.com|blogspot\.com|wixsite\.com|squarespace\.com|eventbrite\.com|wikipedia\.org)$/i;

  function cleanBrandDomain(dom) {
    if (!dom) return '';
    var d = String(dom).trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    return GENERIC_FAVICON_HOST_RE.test(d) ? '' : d;
  }

  function brandDomainFor(s) {
    if (s.ch && BRAND_DOMAINS[s.ch]) return BRAND_DOMAINS[s.ch];
    if (STATE.indieDomains) {
      var key = (s.n || '') + '|' + (s.a || '') + '|' + (s.c || '') + '|' + (s.st || '');
      if (STATE.indieDomains.k && STATE.indieDomains.k[key]) {
        var dk = cleanBrandDomain(STATE.indieDomains.k[key]);
        if (dk) return dk;
      }
      if (s.slug && STATE.indieDomains.s && STATE.indieDomains.s[s.slug]) {
        var ds = cleanBrandDomain(STATE.indieDomains.s[s.slug]);
        if (ds) return ds;
      }
    }
    var nm = (s.dba || s.n || '').toLowerCase();
    var keys = Object.keys(BRAND_DOMAINS);
    for (var i = 0; i < keys.length; i++) {
      if (nm.indexOf(keys[i]) !== -1) return BRAND_DOMAINS[keys[i]];
    }
    return '';
  }

  function unionLogoSrc(uName) {
    if (!uName || !STATE.unionLogos) return '';
    var bf = STATE.unionLogos.by_family || {};
    var bs = STATE.unionLogos.by_slug || {};
    var slug = bf[uName];
    if (!slug) {
      var slugKey = uName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (bs[slugKey]) slug = slugKey;
    }
    if (!slug) {
      var lo = uName.toLowerCase();
      var famKeys = Object.keys(bf);
      for (var i = 0; i < famKeys.length; i++) {
        var fk = famKeys[i];
        var base = fk.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
        if (base.length >= 3 && lo.indexOf(base) !== -1) {
          slug = bf[fk];
          break;
        }
      }
    }
    var entry = slug && bs[slug];
    return entry && entry.file ? ('../assets/img/unions/' + entry.file) : '';
  }

  function makeUnionLogoBadge(src) {
    var wrap = el('span', 'pt-ulogo');
    var img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.width = 16;
    img.height = 16;
    img.onerror = function () { wrap.remove(); };
    wrap.appendChild(img);
    return wrap;
  }

  function cleanStoreName(raw) {
    if (!raw) return '';
    var s = String(raw).trim();
    // Use everyday d/b/a name when present
    var dbaM = s.match(/\bd\/?b\/?a\.?\s+(.+)$/i);
    if (dbaM && dbaM[1].trim().length >= 3) s = dbaM[1].trim();
    // Drop trailing ", a single employer" or semicolon-chained legal entities
    s = s.replace(/,?\s*a\s+single\s+employer\.?$/i, '').trim();
    if (s.indexOf(';') !== -1 && s.length > 50) s = s.split(';')[0].trim();
    // Strip trailing corporate/legal suffixes (loop in case of "Co., LLC")
    var suffixRe = /[\s,]+(?:l\.?l\.?c\.?|l\.?l\.?p\.?|l\.?p\.?|inc\.?|incorporated|corp\.?|corporation|ltd\.?|limited|co\.?|company|p\.?c\.?|p\.?l\.?l\.?c\.?|n\.?a\.?)\.?$/i;
    for (var k = 0; k < 3; k++) {
      var next = s.replace(suffixRe, '').trim();
      if (next === s || next.length < 3) break;
      s = next;
    }
    s = s.replace(/[,\s]+$/, '');
    // Convert shouting ALL-CAPS legal strings to clean Title Case
    if (s.length > 5 && s === s.toUpperCase() && /[A-Z]/.test(s)) {
      s = s.toLowerCase().replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); });
    }
    return s;
  }

  function cleanStoreAddr(raw) {
    if (!raw) return '';
    var s = String(raw).trim();
    s = s.replace(/\s*\([^)]*$/, '').trim();
    var mNum = /^(\d+)\b/.exec(s);
    if (mNum) {
      var dupRe = new RegExp('\\s*\\(' + mNum[1] + '\\b[^)]*\\)\\s*$');
      s = s.replace(dupRe, '').trim();
    }
    if (/^\d+\s+\S/.test(s)) {
      s = s.replace(/\s*\([^)]*(?:[a-z],\s*[A-Z]|,\s*\)|#[0-9]+,\s*[0-9]|-\s*,)[^)]*\)\s*$/, '').trim();
    }
    var healMap = {
      cente:'Center', avenu:'Avenue', stree:'Street', boulevar:'Boulevard',
      driv:'Drive', plaz:'Plaza', hospita:'Hospital', universit:'University'
    };
    s = s.replace(/\b(Cente|Avenu|Stree|Boulevar|Driv|Plaz|Hospita|Universit),?\s+([RTDELAY])\b/gi, function (full, stem) {
      return healMap[stem.toLowerCase()] || full;
    });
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

  var OFFERING_DEFS = {
    coffee: ['Coffee & bakery', 'M5 8h10v5a5 5 0 0 1-10 0V8z M15 9h2a2.5 2.5 0 0 1 0 5h-2 M4 20h12 M8 4v2 M12 4v2'],
    grocery: ['Grocery & market', 'M2.5 4.5h2.6l2.1 9h9.8l2.2-6.5H6 M8 18.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0 M15.2 18.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0'],
    dining: ['Restaurant & dining', 'M5.5 3.5v5.5a2.5 2.5 0 0 0 5 0V3.5 M8 3.5v17 M17.5 3.5v17 M17.5 3.5c-2.5 0-4 2.8-4 6.5h4'],
    bar: ['Bar & brewery', 'M7 3.5h10l-1 6a4 4 0 0 1-8 0l-1-6z M12 13.5v6.5 M8.5 20h7 M6.5 7.5h11'],
    books: ['Books & media', 'M3 5.5c2.5-1 5.5-1 9 1v13c-3.5-2-6.5-2-9-1v-13z M21 5.5c-2.5-1-5.5-1-9 1v13c3.5-2 6.5-2 9-1v-13z'],
    pharmacy: ['Pharmacy', 'M10.5 4.5l9 9a4.24 4.24 0 0 1-6 6l-9-9a4.24 4.24 0 0 1 6-6z M8.5 15.5l7-7'],
    dispensary: ['Dispensary', 'M12 3c4.5 3.5 6.5 8 4.5 12.5a5 5 0 0 1-9 0C5.5 11 7.5 6.5 12 3z M12 10v11 M12 14l3-2.5 M12 15.5l-3-2.5'],
    retail: ['Retail shop', 'M5.5 8h13l-1.2 12.5H6.7L5.5 8z M9 8V6a3 3 0 0 1 6 0v2'],
    auto: ['Auto & rental', 'M5 11l2-5h10l2 5 M3.5 11h17v6h-17v-6z M5.5 17v2.5 M18.5 17v2.5 M6.5 14h1.5 M16 14h1.5'],
    lodging: ['Hotel & lodging', 'M3 6v13 M3 14h18v5 M21 14v-3a2 2 0 0 0-2-2h-8v5 M6.5 10.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0'],
    venue: ['Live venue & cinema', 'M3 8a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2.5a2 2 0 0 0 0 3V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2.5a2 2 0 0 0 0-3V8z M15 7v10'],
    museum: ['Museum, zoo & garden', 'M3 9l9-5 9 5H3z M4 19.5h16 M6.5 9v10.5 M12 9v10.5 M17.5 9v10.5'],
    fitness: ['Gym & recreation', 'M3.5 9.5v5 M6.5 7.5v9 M17.5 7.5v9 M20.5 9.5v5 M6.5 12h11'],
    health: ['Hospital & clinic', 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5V4z'],
    education: ['School & college', 'M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5z M6.5 11.8v4.5c0 1.5 2.5 2.7 5.5 2.7s5.5-1.2 5.5-2.7v-4.5 M20.5 10v5.5'],
    office: ['Office, media & org', 'M4 8h16v12H4V8z M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8 M4 13h16'],
    industrial: ['Industrial & logistics', 'M3.5 20V10.5l5 3v-3l5 3V6.5h7V20h-17z M16.5 11h1.5 M16.5 15h1.5']
  };

  var OFFERING_PATH2D = {};
  function getOfferingPath2D(key) {
    if (typeof Path2D === 'undefined') return null;
    var def = OFFERING_DEFS[key] || OFFERING_DEFS.retail;
    if (!OFFERING_PATH2D[key]) OFFERING_PATH2D[key] = new Path2D(def[1]);
    return OFFERING_PATH2D[key];
  }

  function makeOfferingSvg(key) {
    var def = OFFERING_DEFS[key] || OFFERING_DEFS.retail;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', def[1]);
    svg.appendChild(path);
    return svg;
  }

  var CHAIN_OFFERING = {
    'starbucks': 'coffee', 'peets': 'coffee', 'blue-bottle': 'coffee',
    'la-colombe': 'coffee', 'blank-street': 'coffee', 'heine-brothers': 'coffee',
    'go-get-em-tiger': 'coffee', 'dunkin': 'coffee', 'fox-in-the-snow': 'coffee',
    'caffe-ladro': 'coffee', 'colectivo-coffee': 'coffee', 'intelligentsia': 'coffee',
    'gregorys-coffee': 'coffee', 'compass-coffee': 'coffee', 'philz-coffee': 'coffee',
    'albertsons': 'grocery', 'kroger': 'grocery', 'trader-joes': 'grocery',
    'whole-foods': 'grocery', 'new-seasons-market': 'grocery', 'natural-grocers': 'grocery',
    'stop-and-shop': 'grocery', 'hannaford': 'grocery', 'meijer': 'grocery',
    'aldi': 'grocery', 'giant-eagle': 'grocery', 'village-super-market': 'grocery',
    'el-super-bodega-latina': 'grocery', 'save-mart': 'grocery', 'raleys': 'grocery',
    'stater-bros': 'grocery', 'schnucks': 'grocery', 'tops-friendly-markets': 'grocery',
    'price-chopper': 'grocery', 'lunds-and-byerlys': 'grocery', 'pcc-community-markets': 'grocery',
    'burgerville': 'dining', 'chipotle': 'dining', 'panera': 'dining',
    'dominos': 'dining', 'ssp-america': 'dining', 'hms-host': 'dining',
    'cvs': 'pharmacy', 'walgreens': 'pharmacy', 'rite-aid': 'pharmacy',
    'cbd-kratom': 'dispensary', 'verano-zen-leaf': 'dispensary',
    'pharmacann-verilife': 'dispensary', 'curaleaf': 'dispensary',
    'green-thumb-rise': 'dispensary', 'cresco-sunnyside': 'dispensary',
    'trulieve': 'dispensary', 'ascend-wellness': 'dispensary', 'ayr-wellness': 'dispensary',
    'barnes-and-noble': 'books', 'barnes-and-noble-education': 'books',
    'half-price-books': 'books', 'books-a-million': 'books', 'card-kingdom': 'books',
    'powells-books': 'books', 'forty-niner-shops': 'books',
    'avis-budget': 'auto', 'hertz': 'auto', 'enterprise-mobility': 'auto',
    'oreilly': 'auto', 'advance-auto': 'auto', 'autozone': 'auto', 'pep-boys': 'auto',
    'hilton': 'lodging', 'marriott': 'lodging', 'hyatt': 'lodging',
    'ihg': 'lodging', 'omni-hotels': 'lodging', 'choice-hotels': 'lodging',
    'sonesta': 'lodging', 'wyndham': 'lodging', 'four-seasons': 'lodging',
    'oxford-hotels-resorts': 'lodging', 'aimbridge-hospitality': 'lodging',
    'alamo-drafthouse': 'venue', 'regal-cinemas': 'venue', 'amc-theatres': 'venue',
    'live-nation': 'venue', 'aeg-worldwide': 'venue', 'mgm-resorts': 'venue',
    'caesars-entertainment': 'venue', 'penn-entertainment': 'venue',
    'wynn-resorts': 'venue', 'rivers-casino': 'venue', 'ballys-corporation': 'venue',
    'palms-casino-resort': 'venue', 'resorts-world': 'venue', 'boyd-gaming': 'venue',
    'six-flags': 'venue', 'walt-disney': 'venue', 'universal-destinations': 'venue',
    'oregon-shakespeare': 'venue',
    'seattle-art-museum': 'museum', 'whitney-museum': 'museum',
    'field-museum': 'museum', 'art-institute-chicago': 'museum',
    'movement-gym': 'fitness', 'touchstone-climbing': 'fitness',
    'aspen-skiing': 'fitness', 'vail-resorts': 'fitness', 'alterra-mountain': 'fitness'
  };

  var B2B_OFFER_RE = /\b(distribut\w*|wholesal\w*|warehous\w*|manufactur\w*|industrial|bottling|packing\s+co|freight|trucking|logistics|construction|contracting|contractors|foundry|steel|chemical|refinery|pipeline|quarry|concrete|asphalt|corrugated|stamping|machining|fabrication|janitorial|sanitation|waste|disposal|recycling|security\s+(?:services?|officers?|guards?)|staffing|broadcasting|television\s+station|publishing)\b/i;

  function storeOffering(s) {
    if (s._off) return s._off;
    var nm = ((s.dba || '') + ' ' + (s.n || '')).trim();
    var lo = nm.toLowerCase();
    var ch = (s.ch || '').toLowerCase();
    var cat = (s.cat || '').toLowerCase();
    var shop = Boolean(s.shop);
    var src = s.src || '';
    var isB2b = !shop && B2B_OFFER_RE.test(lo);
    var out = 'industrial';

    if (!isB2b && /\b(pharmacy|pharmacies|drug\s*store|cvs|walgreens|rite\s+aid)\b/.test(lo)) {
      out = 'pharmacy';
    } else if (!isB2b && /\b(dispensary|dispensaries|cannabis|marijuana|zen\s+leaf|verilife|curaleaf|cbd\s+kratom|apothecarium|compassion\s+center)\b/.test(lo)) {
      out = 'dispensary';
    } else if (ch && CHAIN_OFFERING[ch]) {
      out = CHAIN_OFFERING[ch];
    } else if (src === 'fmcs_chain') {
      out = 'grocery';
    } else if (/\b(museum|museums|academy\s+of\s+(?:natural\s+)?sciences?|science\s+center|planetarium|exploratorium|zoo\b|zoos\b|zoological|aquarium|botanical\s+garden|arboretum|historical\s+society|art\s+institute|art\s+gallery|galleries)\b/.test(lo)) {
      out = 'museum';
    } else if (!isB2b && /\b(book\s*stores?|book\s*shops?|booksellers?|books\b|library|libraries|comic\s+books?|comics\s+shop|record\s+stores?|vinyl|card\s+kingdom|board\s*games?)\b/.test(lo)) {
      out = 'books';
    } else if (/\b(university|universities|college|colleges|schools?|academy|montessori|preschools?|head\s+start|child\s*care|day\s*care|conservatory|seminary|institute\s+of\s+(?:art|music|technology))\b/.test(lo) && !/\b(hospital|medical|clinic|nursing|university\s+place|school\s+bus|first\s+student|transdev|durham\s+school)\b/.test(lo)) {
      out = 'education';
    } else if (cat === 'care' || /\b(hospitals?|medical\s+(?:center|group|clinic|associates|care)|health\s+(?:center|system|services|care|plan|network|clinic)|healthcare|clinics?|nursing|rehab|rehabilitation|hospice|dental|orthodont\w*|optometr\w*|veterinar\w*|animal\s+hospital|ambulance|paramedic|senior\s+(?:living|care|center)|assisted\s+living|convalescent|blood\s+(?:center|services)|planned\s+parenthood)\b/.test(lo)) {
      out = 'health';
    } else if (isB2b) {
      out = 'industrial';
    } else if (/\b(coffee|cafe|cafes|caf[e\u00e9]|espresso|roasters?|tea\s+(?:house|room|shop|company|bar)|boba|bakery|bakeries|bakeshop|patisserie|bread\s+co|donuts?|doughnuts?|bagels?|ice\s+cream|creamery|gelato|cupcakes?|pastry|pastries)\b/.test(lo)) {
      out = 'coffee';
    } else if (/\b(brewery|breweries|brewing|taproom|brewpub|winery|wineries|vineyards?|distillery|distilleries|tavern|pub\b|saloon|cocktail|ale\s+house|beer\s+garden|whiskey\s+bar|nightclub)\b/.test(lo)) {
      out = 'bar';
    } else if (/\b(grocery|groceries|grocer|supermarkets?|markets?|food\s+co-?op|co-?op|consumers\s+co-?op|food\s+fair|rosauers|plaid\s+pantry|pantry\s+markets?|bodega|trader\s+joe|whole\s+foods|safeway|kroger|albertsons|stop\s*&\s*shop|shoprite|giant\s+food|giant\s+eagle|jewel[- ]osco|ralphs|vons|fred\s+meyer|king\s+soopers|shaw'?s|star\s+market|acme\s+markets?|meijer|aldi|food\s+bazaar|mariano'?s|cub\s+foods|food\s+4\s+less|save\s+mart|stater\s+bros|schnucks|haggen|pcc\s+|butcher|seafood|liquor|delicatessen)\b/.test(lo) && !/\b(flea\s+market|stock\s+market|media\s+market|labor\s+market)\b/.test(lo)) {
      out = 'grocery';
    } else if (/\b(restaurants?|pizzerias?|pizza|taquerias?|tacos?|burgers?|diners?|bistros?|steakhouse|sushi|ramen|noodles?|bbq|barbecue|eatery|grill|kitchen|deli\b|catering\s+cafe|fried\s+egg|sandwich|wings|chicken)\b/.test(lo)) {
      out = 'dining';
    } else if (cat === 'food') {
      out = /\b(foods?|farms?|dairy|produce|meats?|super)\b/.test(lo) ? 'grocery' : 'dining';
    } else if (/\b(gyms?|climbing|fitness|ymca|ywca|athletic\s+club|country\s+club|golf\s+(?:club|course)|ski\s+(?:area|resort|corp|bowl)|bowling|recreation|ice\s+rink|tennis\s+club)\b/.test(lo)) {
      out = 'fitness';
    } else if ((cat === 'lodging' || /\b(hotels?|motels?|resorts?|inn\b|inns\b|lodge\b|suites\b|hilton|marriott|hyatt|sheraton|westin|doubletree|courtyard|hampton\s+inn|residence\s+inn|holiday\s+inn|radisson|omni\s+hotel|fairmont|intercontinental)\b/.test(lo)) && !/\b(casinos?|gaming|downs\b|racetrack)\b/.test(lo)) {
      out = 'lodging';
    } else if (cat === 'arts' || /\b(theaters?|theatres?|cinemas?|drafthouse|opera\b|symphony|orchestra|philharmonic|ballet|casinos?|gaming|downs\b|racetrack|amusement|arenas?|stadiums?|concert|music\s+hall|comedy\s+club|performing\s+arts|stage\s+emp|bowl\b|playhouse|repertory|shakespeare)\b/.test(lo)) {
      out = 'venue';
    } else if (/\b(chevrolet|ford\b|toyota|honda|nissan|mazda|subaru|hyundai|kia\b|bmw|mercedes|lexus|jeep|dodge|chrysler|buick|gmc|cadillac|volkswagen|audi|volvo|porsche|mack\s+sales|peterbilt|kenworth|auto\s+(?:sales|mall|group|repair|service|parts|body|center)|automotive|motors?\b|dealerships?|car\s+wash|car\s+rental|rent[- ]a[- ]car|hertz|avis|enterprise\s+rent|tires?\b|muffler|lube|collision)\b/.test(lo) && !/\b(general\s+motors\s+corp|ford\s+motor\s+co)\b/.test(lo)) {
      out = 'auto';
    } else if (shop || cat === 'retail' || /\b(stores?|shops?|thrift|goodwill|savers|retail|hardware|florists?|pet\s+(?:co|smart|supplies|food)|furniture|appliances?|clothing|apparel|boutique|jewelry|jewelers?|piercing|tattoo|opticians?|eyewear|banks?\b|credit\s+unions?|salons?|barbers?|spas?\b|dry\s+cleaners?|laundromat)\b/.test(lo)) {
      out = 'retail';
    } else if (/\b(law\b|legal|attorneys?|counsel|times\b|newspapers?|news\b|press\b|magazine|publishing|radio|television|broadcast\w*|media\b|union\b|brotherhood|federation|guild\b|association|foundation|society|council|committee|nonprofit|community\s+action|legal\s+aid|legal\s+services|housing|apartments?|realty|properties|insurance|architects?|consulting)\b/.test(lo)) {
      out = 'office';
    }

    s._off = out;
    return out;
  }

  function offeringLabel(s) {
    var k = storeOffering(s);
    return (OFFERING_DEFS[k] && OFFERING_DEFS[k][0]) || 'Workplace';
  }

  function storeTierClass(s) {
    if (!s.shop) return isConsumerNonShop(s) ? 'tier-nonshop' : 'tier-industrial';
    return s.s === 'pending' ? 'tier-pending' : 'tier-yes';
  }

  function makeLogoBadge(_domain, offeringKey, tierCls, cls) {
    var wrap = el('span', cls + ' is-icon' + (tierCls ? ' ' + tierCls : ''));
    wrap.appendChild(makeOfferingSvg(offeringKey || 'retail'));
    return wrap;
  }

  function fmtDate(iso) {
    if (!iso || iso.length < 10) return iso || '';
    var p = iso.split('-');
    var m = parseInt(p[1], 10) - 1;
    var d = parseInt(p[2], 10);
    return (MONTHS[m] || p[1]) + ' ' + d + ', ' + p[0];
  }

  function isFmcsExpired(s) {
    if (!s || !s.exp) return false;
    var ref = (STATE.meta && STATE.meta.built_at) || new Date().toISOString().slice(0, 10);
    return s.exp < ref;
  }

  function statusLabel(s) {
    if (s.src === 'nlrb_vr') return ['Voluntary recognition (FOIA)', 'fmcs'];
    if (s.src === 'fmcs_chain') {
      return isFmcsExpired(s) ? ['Regional FMCS notice (expired)', 'fmcs'] : ['Regional FMCS notice', 'fmcs'];
    }
    if (s.src === 'fmcs') {
      return isFmcsExpired(s) ? ['FMCS F-7 notice (expired)', 'fmcs'] : ['FMCS F-7 notice (current)', 'fmcs'];
    }
    return LABELS[s.s] || [s.s, 'none'];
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

  function latestCaseDate(s) {
    if (s.src === 'nlrb_vr') {
      return s.nd ? 'Recognized ' + fmtDate(s.nd) : '';
    }
    if (s.s === 'fmcs_contract') {
      if (s.exp) return (isFmcsExpired(s) ? 'Expired ' : 'Exp. ') + fmtDate(s.exp);
      return s.nd ? 'Filed ' + fmtDate(s.nd) : '';
    }
    var last = pickDisplayCase(s);
    if (!last) return '';
    return last.td ? 'Voted ' + fmtDate(last.td) : (last.f ? 'Filed ' + fmtDate(last.f) : '');
  }

  function isExactPin(s) {
    return s.g === 'street' || s.g === 'place';
  }

  var CONSUMER_NONSHOP_RE = /\b(hospital|medical|health|clinic|care|nursing|rehab|hospice|dental|vet|veterinary|pharmacy|urgent|tire|auto|automotive|motors?|chevrolet|ford|toyota|honda|nissan|mazda|subaru|hyundai|kia|bmw|mercedes|lexus|jeep|dodge|chrysler|buick|gmc|dealership|car wash|collision|body shop|cannabis|dispensary|compassion|apothecary|marijuana|wellness|school|college|university|academy|montessori|preschool|daycare|childcare|library|museum|zoo|aquarium|ymca|ywca|community center|bank|credit union|funeral|mortuary|cemetery|fitness|gym|salon|barber|spa|laundry|cleaners|tailor|theater|theatre|cinema|bowling|golf|country club|resort|inn|lodge|hotel|motel|cafe|coffee|bakery|brewery|restaurant|grill|market|grocery|supermarket|co-op|coop|book|pet|hardware|furniture|appliance|florist)\b/i;
  var INDUSTRIAL_RE = /\b(manufacturing|mfg|industrial|factory|warehouse|distribution|logistics|freight|trucking|transport|shipping|chemical|steel|metal|foundry|plastic|packaging|paper|corrugated|concrete|asphalt|aggregate|quarry|mining|excavating|construction|contracting|contractors|plumbing|electric|mechanical|roofing|welding|machining|fabrication|stamping|casting|printing|wholesale|supply|supplies|equipment|materials|pipeline|refining|refinery|waste|disposal|sanitation|recycling|environmental|security|guard|janitorial|maintenance|staffing|telecom)\b/i;

  function isConsumerNonShop(s) {
    if (s.shop) return false;
    if (s.cat === 'care' || s.cat === 'food' || s.cat === 'retail' || s.cat === 'lodging' || s.cat === 'arts') return true;
    var nm = s.dba || s.n || '';
    return CONSUMER_NONSHOP_RE.test(nm) && !INDUSTRIAL_RE.test(nm);
  }

  function isVisibleStore(s) {
    if (!STATE.activeStates[s.s]) return false;
    if (!STATE.allFilingsMode && !isExactPin(s)) return false;
    if (STATE.exactOnly && !isExactPin(s)) return false;
    if (STATE.activeCat === 'shop') return Boolean(s.shop);
    if (STATE.activeCat !== 'all' && s.cat !== STATE.activeCat) return false;
    return true;
  }

  function mountLedgerLayout() {
    return;
  }

  function haversineMi(lat1, lon1, lat2, lon2) {
    var R = 3958.8;
    var p1 = lat1 * Math.PI / 180;
    var p2 = lat2 * Math.PI / 180;
    var dp = (lat2 - lat1) * Math.PI / 180;
    var dl = (lon2 - lon1) * Math.PI / 180;
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) +
            Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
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

  // Initialize Leaflet street map
  var mapEl = document.getElementById('map');
  var map = null;
  var markerLayer = null;
  var userLayer = null;
  var canvasRenderer = null;
  var lastMarkerTapAt = 0;

  function initMap() {
    if (!mapEl || typeof L === 'undefined' || map) return;
    map = L.map(mapEl, {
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
    var baseUpdateCircle = canvasRenderer._updateCircle;
    canvasRenderer._updateCircle = function (layer) {
      baseUpdateCircle.call(this, layer);
      if (!this._drawing || layer._empty()) return;
      if (!layer.options.showIcon || !layer.options.offeringKey) return;
      var r = Math.max(Math.round(layer._radius), 1);
      if (r < 8) return;
      var path2d = getOfferingPath2D(layer.options.offeringKey);
      if (!path2d) return;
      var p = layer._point;
      var ctx = this._ctx;
      var sz = r * 1.16;
      var scale = sz / 24;
      ctx.save();
      ctx.globalAlpha = layer.options.dimmed ? 0.34 : 0.98;
      ctx.translate(p.x - sz / 2, p.y - sz / 2);
      ctx.scale(scale, scale);
      ctx.strokeStyle = layer.options.glyphColor || '#ffffff';
      ctx.lineWidth = r >= 13 ? 2.2 : 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path2d);
      ctx.restore();
    };
    markerLayer = L.layerGroup().addTo(map);
    userLayer = L.layerGroup().addTo(map);
    map.on('zoomend moveend', updateMarkerRadii);
    map.on('popupopen', function (e) {
      if (isMobileLayout() && e && e.popup) map.closePopup(e.popup);
    });
    map.on('click', function () {
      if (!isMobileLayout() || Date.now() - lastMarkerTapAt < 250) return;
      var panel = document.getElementById('results-panel');
      if (panel && !panel.hidden && panel.classList.contains('is-single')) {
        setPanelOpen(false);
      }
    });
  }

  function sheetOverlapPx() {
    if (!isMobileLayout() || !map) return 0;
    var panel = document.getElementById('results-panel');
    if (!panel || panel.hidden) return 0;
    var mr = map.getContainer().getBoundingClientRect();
    var pr = panel.getBoundingClientRect();
    var cap = panel.classList.contains('is-expanded') ? 0.82 : (panel.classList.contains('is-single') ? 0.46 : 0.52);
    var estTop = Math.max(pr.top, window.innerHeight - Math.round(window.innerHeight * cap));
    return estTop < mr.bottom ? Math.max(0, mr.bottom - estTop) : 0;
  }

  function panAboveSheet(lat, lon, zoom) {
    if (!map) return;
    var targetZoom = zoom != null ? zoom : Math.max(map.getZoom(), 15);
    if (!isMobileLayout()) {
      map.flyTo([lat, lon], targetZoom, { duration: 0.45 });
      return;
    }
    var overlap = sheetOverlapPx();
    var pt = map.project([lat, lon], targetZoom);
    pt.y += overlap / 2;
    map.flyTo(map.unproject(pt, targetZoom), targetZoom, { duration: 0.35 });
  }

  function isCityDimmed(s) {
    return Boolean(
      STATE.lastView &&
      STATE.lastView.type === 'city' &&
      STATE.lastView.ck &&
      (s.c + ', ' + s.st).toLowerCase() !== STATE.lastView.ck
    );
  }

  var RENDER_PRIORITY_IDXS = [];

  function badgeRadiusForZoom(zoom) {
    return zoom >= 15 ? 15 : (zoom >= 13 ? 13.5 : (zoom >= 11 ? 12 : (zoom >= 9 ? 10.5 : 9.5)));
  }

  function dotRadiusForZoom(zoom, stateKind, isDimmed) {
    var base = zoom >= 10 ? 4.8 : (zoom >= 7 ? 4.0 : 3.2);
    if (stateKind === 'no_tally') base = Math.max(2.2, base - 1);
    return isDimmed ? Math.max(2.6, base - 0.8) : base;
  }

  function updateMarkerRadii() {
    if (!map || !markerLayer) return;
    var z = map.getZoom();
    var cityMode = Boolean(STATE.lastView && STATE.lastView.type === 'city' && STATE.lastView.ck);
    var badgeR = badgeRadiusForZoom(z);
    var allIcons = z >= 12;
    var bounds = !allIcons ? map.getBounds().pad(0.08) : null;
    var south = bounds ? bounds.getSouth() : -90;
    var north = bounds ? bounds.getNorth() : 90;
    var west = bounds ? bounds.getWest() : -180;
    var east = bounds ? bounds.getEast() : 180;
    var cellPx = badgeR * 2 + 2;
    var minSepSq = (badgeR * 2 + 1.2) * (badgeR * 2 + 1.2);
    var grid = {};
    var winners = [];
    var isDark = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var selRing = isDark ? '#fde047' : '#111827';

    function applyStyle(m, s, showIcon, r, sel, dimmed, inCity) {
      m.options.showIcon = showIcon;
      m.options.dimmed = dimmed;
      m.options.weight = sel ? 2.8 : (showIcon ? 1.6 : (dimmed ? 0.5 : (inCity ? 1.5 : 0.9)));
      m.options.color = sel ? selRing : (s.s === 'voted_no_or_decert' && s.shop ? '#1d63a5' : '#ffffff');
      m.options.fillOpacity = sel ? 1 : (dimmed ? 0.24 : (showIcon ? 0.96 : (s.s === 'no_tally' ? 0.42 : 0.78)));
      m.setRadius(r);
    }

    if (STATE.selectedIdx >= 0 && STATE.markersByIdx[STATE.selectedIdx]) {
      var selM = STATE.markersByIdx[STATE.selectedIdx];
      var selS = STATE.stores[STATE.selectedIdx];
      if (selS) {
        if (!allIcons) {
          var selPt = map.latLngToContainerPoint([selS.lat, selS.lon]);
          var sgx = Math.floor(selPt.x / cellPx);
          var sgy = Math.floor(selPt.y / cellPx);
          grid[sgx + ',' + sgy] = [selPt.x, selPt.y];
        }
        applyStyle(selM, selS, true, badgeR + 3, true, false, true);
      }
    }

    for (var p = 0; p < RENDER_PRIORITY_IDXS.length; p++) {
      var idx = RENDER_PRIORITY_IDXS[p];
      if (idx === STATE.selectedIdx) continue;
      var m = STATE.markersByIdx[idx];
      var s = STATE.stores[idx];
      if (!m || !s) continue;
      var dimmed = isCityDimmed(s);
      var inCity = cityMode && !dimmed;

      if (dimmed) {
        applyStyle(m, s, false, dotRadiusForZoom(z, s.s, true), false, true, false);
        continue;
      }

      if (allIcons) {
        applyStyle(m, s, true, inCity ? badgeR + 1 : badgeR, false, false, inCity);
        continue;
      }

      var tier = m.options.tier || 0;
      if (tier === 0 && z < 9 && STATE.activeCat === 'all') {
        applyStyle(m, s, false, dotRadiusForZoom(z, s.s, false), false, false, false);
        continue;
      }

      if (s.lat < south || s.lat > north || s.lon < west || s.lon > east) {
        applyStyle(m, s, false, dotRadiusForZoom(z, s.s, false), false, false, false);
        continue;
      }

      var pt = map.latLngToContainerPoint([s.lat, s.lon]);
      var gx = Math.floor(pt.x / cellPx);
      var gy = Math.floor(pt.y / cellPx);
      var hit = false;
      for (var dx = -1; dx <= 1 && !hit; dx++) {
        for (var dy = -1; dy <= 1; dy++) {
          var prev = grid[(gx + dx) + ',' + (gy + dy)];
          if (prev) {
            var ddx = pt.x - prev[0];
            var ddy = pt.y - prev[1];
            if (ddx * ddx + ddy * ddy < minSepSq) {
              hit = true;
              break;
            }
          }
        }
      }
      if (!hit) {
        grid[gx + ',' + gy] = [pt.x, pt.y];
        applyStyle(m, s, true, inCity ? badgeR + 1 : badgeR, false, false, inCity);
        winners.push(m);
      } else {
        applyStyle(m, s, false, dotRadiusForZoom(z, s.s, false), false, false, inCity);
      }
    }

    if (!allIcons && winners.length) {
      for (var w = winners.length - 1; w >= 0; w--) {
        winners[w].bringToFront();
      }
    }
    if (STATE.selectedIdx >= 0 && STATE.markersByIdx[STATE.selectedIdx]) {
      STATE.markersByIdx[STATE.selectedIdx].bringToFront();
    }
  }

  function osmMapLink(s) {
    var m = el('a', 'map-link', 'Map');
    m.href = 'https://www.openstreetmap.org/?mlat=' + encodeURIComponent(s.lat) + '&mlon=' + encodeURIComponent(s.lon) + '#map=18/' + s.lat + '/' + s.lon;
    m.target = '_blank';
    m.rel = 'noopener';
    return m;
  }

  function buildPopupDom(s) {
    var box = el('div', 'pop-box');
    var title = el('div', 'pop-title', cleanStoreName(s.dba || s.n));
    title.setAttribute('data-record', '');
    box.appendChild(title);

    var addr = [s.a, s.c, s.st, s.z].filter(Boolean).join(', ');
    if (addr) box.appendChild(el('div', 'pop-addr', addr));

    var lab = statusLabel(s);
    var dt = latestCaseDate(s);
    box.appendChild(el('div', 'pop-status ' + lab[1], offeringLabel(s) + ' \u00b7 ' + lab[0] + (dt ? ' \u00b7 ' + dt : '')));

    var links = el('div', 'pop-links');
    if (isExactPin(s) && s.lat != null && s.lon != null) {
      links.appendChild(osmMapLink(s));
      var dir = el('a', 'dir-link', 'Directions');
      dir.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(s.lat + ',' + s.lon);
      dir.target = '_blank';
      dir.rel = 'noopener';
      links.appendChild(dir);
    }
    if (s.ch) {
      var ca = el('a', '', 'Chain map (' + s.n + ')');
      ca.href = '../chains/index.html?chain=' + encodeURIComponent(s.ch);
      links.appendChild(ca);
    } else if (s.slug) {
      var ea = el('a', '', 'Employer docket');
      ea.href = '../employers/' + encodeURIComponent(s.slug) + '.html';
      links.appendChild(ea);
    }
    if (s.src === 'nlrb_vr') {
      var vrSrc = el('a', '', 'FOIA source (labordata)');
      vrSrc.href = 'https://github.com/labordata/nlrb-voluntary-recognitions';
      vrSrc.target = '_blank';
      vrSrc.rel = 'noopener';
      links.appendChild(vrSrc);
    }
    if (links.childNodes.length) box.appendChild(links);
    return box;
  }

  function renderMarkers() {
    initMap();
    if (!map || !markerLayer) return;
    markerLayer.clearLayers();
    STATE.markersByIdx = {};
    RENDER_PRIORITY_IDXS = [];

    var cPaper = cssVar('--paper') || '#f2efe8';
    var cInk = cssVar('--ink') || '#141413';
    var cYes = '#1d63a5';
    var cPend = '#c96a04';
    var cService = '#9d28b0';
    var cInd = '#526071';
    var cNone = cssVar('--none') || '#9a9488';

    var cityMode = Boolean(STATE.lastView && STATE.lastView.type === 'city' && STATE.lastView.ck);
    var order = ['no_tally', 'voted_no_or_decert', 'fmcs_contract', 'voted_yes', 'pending'];
    var priBuckets = [[], [], [], []]; // 0: city hits, 1: shops, 2: consumer services, 3: industrial

    [0, 1, 2].forEach(function (tierPass) {
      order.forEach(function (kind) {
        if (!STATE.activeStates[kind]) return;
        for (var i = 0; i < STATE.stores.length; i++) {
          var s = STATE.stores[i];
          if (s.s !== kind || !isVisibleStore(s)) continue;
          var sTier = s.shop ? 2 : (isConsumerNonShop(s) ? 1 : 0);
          if (sTier !== tierPass) continue;

          var isSel = i === STATE.selectedIdx;
          var dimmed = isCityDimmed(s);
          var inCity = cityMode && !dimmed;
          var offKey = storeOffering(s);
          var tierCls = storeTierClass(s);
          var fill = sTier === 0
            ? cInd
            : (sTier === 1
              ? cService
              : ((kind === 'voted_yes' || kind === 'fmcs_contract') ? cYes : (kind === 'pending' ? cPend : (kind === 'voted_no_or_decert' ? cPaper : cNone))));
          var opts = {
            renderer: canvasRenderer,
            radius: 4,
            weight: 1.4,
            color: (kind === 'voted_no_or_decert' && sTier === 2) ? cYes : '#ffffff',
            fillColor: fill,
            fillOpacity: isSel ? 0.98 : (dimmed ? 0.24 : 0.94),
            offeringKey: offKey,
            glyphColor: (kind === 'voted_no_or_decert' && sTier === 2) ? cYes : '#ffffff',
            tier: sTier,
            showIcon: false,
            dimmed: dimmed
          };

          var marker = L.circleMarker([s.lat, s.lon], opts);
          var dc = pickDisplayCase(s);
          var uName = s.u || (dc && dc.u ? dc.u : '');
          var isPending = s.s === 'pending';
          var isUnionized = s.s === 'voted_yes' || s.s === 'fmcs_contract';
          var badgeTxt = isPending ? 'Vote pending' : (isUnionized ? 'Unionized' : statusLabel(s)[0]);
          var badgeCls = isPending ? 'pt-badge pending' : (isUnionized ? 'pt-badge yes' : 'pt-badge muted');

          function fmtMonYr(iso) {
            if (!iso || iso.length < 7) return '';
            var p = iso.split('-');
            var m = parseInt(p[1], 10) - 1;
            return (MONTHS[m] || p[1]) + ' ' + p[0];
          }
          var infoTxt = '';
          if (s.s === 'voted_yes') {
            var lc = dc;
            var my = lc ? fmtMonYr(lc.td || lc.f) : '';
            var tally = (lc && lc.y != null && lc.no != null) ? ('Voted ' + lc.y + ' to ' + lc.no)
              : ((lc && lc.y != null) ? ('Voted ' + lc.y + ' yes') : 'Voted yes');
            infoTxt = (uName ? uName + ' · ' : '') + tally + (my ? ' (' + my + ')' : '');
          } else if (s.s === 'fmcs_contract') {
            var kindTxt = s.src === 'nlrb_vr' ? 'Voluntary recognition' : 'Contract on file';
            infoTxt = (uName ? uName + ' · ' : '') + kindTxt;
          } else if (s.s === 'pending') {
            var lp = dc;
            var pmy = lp ? fmtMonYr(lp.f) : '';
            infoTxt = (uName ? uName + ' · ' : '') + 'Filed' + (pmy ? ' ' + pmy : '');
          } else {
            infoTxt = (uName ? uName + ' · ' : '') + statusLabel(s)[0];
          }

          var addr = [cleanStoreAddr(s.a), cleanCityName(s.c), s.st].filter(Boolean).join(', ');
          var dispName = cleanStoreName(s.dba || s.n) || '?';
          var bDom = brandDomainFor(s);
          var uLogoSrc = unionLogoSrc(uName);

          var tipEl = el('div', 'pin-tip');
          var topRow = el('div', 'pt-top');
          var brandPair = el('span', 'pt-brand');
          brandPair.appendChild(makeLogoBadge(bDom, offKey, tierCls, 'pt-logo'));
          brandPair.appendChild(el('span', 'pt-name', dispName));
          topRow.appendChild(brandPair);
          topRow.appendChild(el('span', badgeCls, badgeTxt));
          tipEl.appendChild(topRow);

          var infoRow = el('div', 'pt-info');
          infoRow.appendChild(el('span', 'pt-offer', offeringLabel(s)));
          if (uLogoSrc) infoRow.appendChild(makeUnionLogoBadge(uLogoSrc));
          infoRow.appendChild(el('span', '', infoTxt));
          tipEl.appendChild(infoRow);

          var footRow = el('div', 'pt-foot');
          if (addr) footRow.appendChild(el('span', 'pt-addr', addr));
          footRow.appendChild(el('span', 'pt-cta', 'Click for details'));
          tipEl.appendChild(footRow);
          if (!isTouchDevice() && !isMobileLayout()) {
            marker.bindTooltip(tipEl, { direction: 'top', offset: [0, -10], opacity: 0.99 });
          }
          if (!isMobileLayout()) {
            marker.bindPopup(function (idxRef) {
              return function () { return buildPopupDom(STATE.stores[idxRef]); };
            }(i), { maxWidth: 280 });
          }

          (function (idxRef) {
            marker.on('click', function () {
              lastMarkerTapAt = Date.now();
              selectStoreFromMap(idxRef);
            });
          }(i));

          marker.addTo(markerLayer);
          STATE.markersByIdx[i] = marker;
          if (inCity) priBuckets[0].push(i);
          else if (sTier === 2) priBuckets[1].push(i);
          else if (sTier === 1) priBuckets[2].push(i);
          else priBuckets[3].push(i);
        }
      });
    });

    // Reverse within each bucket so pending / voted_yes claim icon slots first
    priBuckets.forEach(function (b) {
      for (var k = b.length - 1; k >= 0; k--) RENDER_PRIORITY_IDXS.push(b[k]);
    });
    updateMarkerRadii();

    userLayer.clearLayers();
    if (STATE.userLocation) {
      L.circleMarker([STATE.userLocation.lat, STATE.userLocation.lon], {
        renderer: canvasRenderer,
        radius: 7,
        color: cPaper,
        weight: 2.5,
        fillColor: cInk,
        fillOpacity: 1
      }).bindTooltip('Your location').addTo(userLayer);
    }
  }

  function setPanelOpen(open, isSingle) {
    var panel = document.getElementById('results-panel');
    var stage = document.getElementById('stage');
    if (panel) {
      panel.hidden = !open;
      panel.classList.toggle('is-single', Boolean(open && isSingle));
      if (!open || isSingle) panel.classList.remove('is-expanded');
    }
    if (stage) stage.classList.toggle('has-panel', !!open);
    if (map) {
      map.invalidateSize();
      setTimeout(function () { map.invalidateSize(); }, 80);
    }
  }

  function selectStoreFromMap(idx) {
    STATE.selectedIdx = idx;
    var s = STATE.stores[idx];
    if (!s) return;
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
      document.getElementById('panel-title').textContent = 'Selected business';
      var card = buildWorkplaceCard(s, idx, null);
      card.classList.add('active');
      list.appendChild(card);
      setPanelOpen(true, true);
    }
    updateMarkerRadii();
    if (isMobileLayout() && map && s.lat != null && s.lon != null) {
      requestAnimationFrame(function () {
        panAboveSheet(s.lat, s.lon, Math.max(map.getZoom(), 14));
      });
    }
  }

  function syncControlButtons() {
    document.querySelectorAll('.cbtn').forEach(function (btn) {
      var cat = btn.getAttribute('data-cat');
      btn.setAttribute('aria-pressed', String(STATE.activeCat === cat));
    });
    var pendBtn = document.getElementById('pending-btn');
    if (pendBtn) pendBtn.setAttribute('aria-pressed', String(STATE.includePending));
    var allChk = document.getElementById('chk-all-filings');
    if (allChk) allChk.checked = STATE.allFilingsMode;
    var advBox = document.getElementById('all-filings-controls');
    if (advBox) advBox.hidden = !STATE.allFilingsMode;
    document.querySelectorAll('.fbtn').forEach(function (btn) {
      var st = btn.getAttribute('data-state');
      btn.setAttribute('aria-pressed', String(Boolean(STATE.activeStates[st])));
    });
    var exactBtn = document.getElementById('exact-only-btn');
    if (exactBtn) exactBtn.setAttribute('aria-pressed', String(STATE.exactOnly));
  }

  function buildWorkplaceCard(s, idx, distMi) {
    var card = el('div', 'store-card' + (idx === STATE.selectedIdx ? ' active' : ''));
    card.setAttribute('data-idx', String(idx));

    var top = el('div', 'store-top');
    var displayTitle = cleanStoreName(s.dba || s.n);
    var bDom = brandDomainFor(s);
    var offKey = storeOffering(s);
    var tierCls = storeTierClass(s);
    var brandWrap = el('div', 'sc-brand');
    brandWrap.appendChild(makeLogoBadge(bDom, offKey, tierCls, 'sc-logo'));
    var titleEl;
    if (s.ch) {
      titleEl = el('a', 'store-addr', displayTitle);
      titleEl.href = '../chains/index.html?chain=' + encodeURIComponent(s.ch);
    } else if (s.slug) {
      titleEl = el('a', 'store-addr', displayTitle);
      titleEl.href = '../employers/' + encodeURIComponent(s.slug) + '.html';
    } else {
      titleEl = el('div', 'store-addr', displayTitle);
    }
    titleEl.setAttribute('data-record', '');
    brandWrap.appendChild(titleEl);
    top.appendChild(brandWrap);
    if (distMi != null) {
      top.appendChild(el('div', 'store-dist', (distMi < 10 ? distMi.toFixed(1) : Math.round(distMi)) + ' mi'));
    }
    card.appendChild(top);

    var dc = pickDisplayCase(s);
    var uName = s.u || (dc && dc.u ? dc.u : '');
    var uLogoSrc = unionLogoSrc(uName);
    var isPending = s.s === 'pending';
    var isUnionized = s.s === 'voted_yes' || s.s === 'fmcs_contract';
    var pillTxt = isPending ? 'Vote pending' : (isUnionized ? 'Unionized' : statusLabel(s)[0]);
    var pillCls = isPending ? 'sc-pill pending' : (isUnionized ? 'sc-pill yes' : 'sc-pill muted');

    var subTxt = '';
    if (s.s === 'voted_yes') {
      var lc = dc;
      var tally = (lc && lc.y != null && lc.no != null) ? (lc.y + '–' + lc.no)
        : ((lc && lc.y != null) ? (lc.y + ' yes') : '');
      subTxt = [uName, tally].filter(Boolean).join(' · ');
    } else if (s.s === 'fmcs_contract') {
      subTxt = uName || (s.src === 'nlrb_vr' ? 'Voluntary recognition' : 'Contract on file');
    } else if (s.s === 'pending') {
      var lp = dc;
      subTxt = [uName, lp && lp.f ? ('Filed ' + fmtDate(lp.f)) : ''].filter(Boolean).join(' · ');
    } else {
      subTxt = uName;
    }

    var mid = el('div', 'sc-mid');
    mid.appendChild(el('span', pillCls, pillTxt));
    mid.appendChild(el('span', 'sc-offer', offeringLabel(s)));
    if (subTxt || uLogoSrc) {
      var subSpan = el('span', 'sc-sub');
      if (uLogoSrc) subSpan.appendChild(makeUnionLogoBadge(uLogoSrc));
      if (subTxt) subSpan.appendChild(document.createTextNode(subTxt));
      mid.appendChild(subSpan);
    }
    card.appendChild(mid);

    var foot = el('div', 'sc-foot');
    var addrText = [cleanStoreAddr(s.a), cleanCityName(s.c), s.st].filter(Boolean).join(', ');
    if (addrText) foot.appendChild(el('span', 'store-city', addrText));
    card.appendChild(foot);

    var actions = el('div', 'sc-actions');
    if (isExactPin(s) && s.lat != null && s.lon != null) {
      var dir = el('a', 'sc-action-btn primary', 'Directions');
      dir.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(s.lat + ',' + s.lon);
      dir.target = '_blank';
      dir.rel = 'noopener';
      actions.appendChild(dir);
    }
    if (s.ch) {
      var ca = el('a', 'sc-action-btn', 'Chain map');
      ca.href = '../chains/index.html?chain=' + encodeURIComponent(s.ch);
      actions.appendChild(ca);
    } else if (s.slug) {
      var ea = el('a', 'sc-action-btn', 'Employer docket');
      ea.href = '../employers/' + encodeURIComponent(s.slug) + '.html';
      actions.appendChild(ea);
    }
    if (s.src === 'nlrb_vr') {
      var vrSrc = el('a', 'sc-action-btn', 'FOIA source');
      vrSrc.href = 'https://github.com/labordata/nlrb-voluntary-recognitions';
      vrSrc.target = '_blank';
      vrSrc.rel = 'noopener';
      actions.appendChild(vrSrc);
    }
    if (actions.childNodes.length) card.appendChild(actions);

    card.addEventListener('click', function (ev) {
      if (ev.target.closest && ev.target.closest('a')) return;
      STATE.selectedIdx = idx;
      card.parentNode.querySelectorAll('.store-card').forEach(function (n) { n.classList.remove('active'); });
      card.classList.add('active');
      var panel = document.getElementById('results-panel');
      if (isMobileLayout() && panel) panel.classList.remove('is-expanded');
      if (map) {
        panAboveSheet(s.lat, s.lon, 16);
        var m = STATE.markersByIdx[idx];
        if (m && !isMobileLayout() && m.getPopup && m.getPopup()) m.openPopup();
      }
      updateMarkerRadii();
    });
    return card;
  }

  function loadAllFilings() {
    if (STATE.allLoaded) return Promise.resolve();
    if (STATE.allLoading) return STATE.allLoading;
    STATE.allLoading = fetch(ALL_DATA_URL)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.stores && d.stores.length) {
          STATE.stores = STATE.stores.concat(d.stores);
        }
        STATE.unmapped = d.unmapped_cases || [];
        STATE.allLoaded = true;
        buildIndexes();
        var unSum = document.getElementById('unmapped-summary');
        if (unSum) unSum.textContent = 'Petitions without a matched city or state (' + STATE.unmapped.length.toLocaleString() + ')';
        var uqEl = document.getElementById('unmapped-q');
        renderUnmapped(uqEl ? uqEl.value : '');
      })
      .catch(function () {
        STATE.allLoading = null;
      });
    return STATE.allLoading;
  }

  function buildIndexes() {
    var zSum = {}, cSum = {};
    STATE.zipIndex = {};
    STATE.cityIndex = {};
    STATE.stores.forEach(function (s) {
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
    Object.keys(cSum).forEach(function (k) {
      STATE.cityIndex[k] = [cSum[k][0] / cSum[k][2], cSum[k][1] / cSum[k][2], cSum[k][3]];
    });
  }

  function fitMapToPoints(points, maxZoom) {
    if (!map || !points.length) return;
    map.invalidateSize(false);
    if (points.length === 1) {
      panAboveSheet(points[0][0], points[0][1], Math.min(maxZoom || 15, 14));
      return;
    }
    var bounds = L.latLngBounds(points);
    if (isMobileLayout()) {
      var overlap = sheetOverlapPx();
      map.fitBounds(bounds, {
        paddingTopLeft: [24, 24],
        paddingBottomRight: [24, Math.max(24, overlap + 20)],
        maxZoom: maxZoom || 15,
        animate: false
      });
    } else {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: maxZoom || 15, animate: false });
    }
  }

  function renderNearest(lat, lon, st, heading, skipZoom) {
    STATE.lastView = { type: 'nearest', lat: lat, lon: lon, st: st, heading: heading };
    var radiusMi = 25;
    var cands = [];
    for (var i = 0; i < STATE.stores.length; i++) {
      var s = STATE.stores[i];
      if (!isVisibleStore(s)) continue;
      var d = haversineMi(lat, lon, s.lat, s.lon);
      if (d <= radiusMi) cands.push([d, i, s]);
    }
    if (!cands.length) {
      radiusMi = 50;
      for (var j = 0; j < STATE.stores.length; j++) {
        var sj = STATE.stores[j];
        if (!isVisibleStore(sj)) continue;
        var dj = haversineMi(lat, lon, sj.lat, sj.lon);
        if (dj <= radiusMi) cands.push([dj, j, sj]);
      }
    }
    cands.sort(function (a, b) {
      if (Math.abs(a[0] - b[0]) > 0.05) return a[0] - b[0];
      var rank = { voted_yes: 3, fmcs_contract: 2, pending: 1 };
      var sa = rank[a[2].s] || 0;
      var sb = rank[b[2].s] || 0;
      if (sb !== sa) return sb - sa;
      return (isExactPin(b[2]) ? 1 : 0) - (isExactPin(a[2]) ? 1 : 0);
    });

    var list = document.getElementById('nearest-list');
    list.textContent = '';
    setPanelOpen(true);
    document.getElementById('panel-title').textContent = heading;
    renderMarkers();

    if (!cands.length) {
      list.appendChild(el('p', 'meta', 'No matching businesses found within 50 miles for the active filters.'));
      if (!skipZoom && map) map.setView([lat, lon], 11);
      return;
    }

    var unionizedCount = cands.filter(function (x) { return x[2].s === 'voted_yes' || x[2].s === 'fmcs_contract'; }).length;
    var pendCount = cands.filter(function (x) { return x[2].s === 'pending'; }).length;
    var parts = [];
    if (unionizedCount) parts.push(unionizedCount.toLocaleString() + ' unionized');
    if (pendCount) parts.push(pendCount.toLocaleString() + ' pending');
    var summary = parts.length ? parts.join(' · ') + ' within ' + radiusMi + ' mi' : cands.length.toLocaleString() + ' nearby';
    var p = el('p', 'sc-summary', summary);
    list.appendChild(p);

    var shown = cands.slice(0, 20);
    shown.forEach(function (x) {
      list.appendChild(buildWorkplaceCard(x[2], x[1], x[0]));
    });

    if (!skipZoom) {
      var pts = [[lat, lon]];
      shown.slice(0, 10).forEach(function (x) { pts.push([x[2].lat, x[2].lon]); });
      fitMapToPoints(pts, 14);
    }
  }

  function renderCity(ck, lat, lon, st, skipZoom) {
    STATE.lastView = { type: 'city', ck: ck, lat: lat, lon: lon, st: st };
    var exact = [];
    for (var i = 0; i < STATE.stores.length; i++) {
      var s = STATE.stores[i];
      if (!isVisibleStore(s)) continue;
      if ((s.c + ', ' + s.st).toLowerCase() === ck) exact.push([i, s]);
    }
    exact.sort(function (a, b) {
      var ta = a[1].shop ? 2 : (isConsumerNonShop(a[1]) ? 1 : 0);
      var tb = b[1].shop ? 2 : (isConsumerNonShop(b[1]) ? 1 : 0);
      if (tb !== ta) return tb - ta;
      var rank = { voted_yes: 3, fmcs_contract: 2, pending: 1 };
      var sa = rank[a[1].s] || 0;
      var sb = rank[b[1].s] || 0;
      if (sb !== sa) return sb - sa;
      var ea = isExactPin(a[1]) ? 1 : 0;
      var eb = isExactPin(b[1]) ? 1 : 0;
      if (eb !== ea) return eb - ea;
      return latestCaseDate(b[1]).localeCompare(latestCaseDate(a[1]));
    });

    var label = exact.length ? (exact[0][1].c + ', ' + exact[0][1].st) : ck;
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    setPanelOpen(true);
    document.getElementById('panel-title').textContent = 'In ' + label;

    if (!exact.length) {
      renderNearest(lat, lon, st, 'Near ' + label, skipZoom);
      return;
    }

    renderMarkers();

    var yesCount = exact.filter(function (x) { return x[1].s === 'voted_yes'; }).length;
    var fmcsCount = exact.filter(function (x) { return x[1].s === 'fmcs_contract'; }).length;
    var pendCount = exact.filter(function (x) { return x[1].s === 'pending'; }).length;
    var cparts = [];
    if (yesCount) cparts.push(yesCount.toLocaleString() + ' voted yes');
    if (fmcsCount) cparts.push(fmcsCount.toLocaleString() + ' FMCS notices');
    if (pendCount) cparts.push(pendCount.toLocaleString() + ' pending');
    var citySummary = (cparts.length ? cparts.join(', ') : exact.length.toLocaleString() + ' matching') + '. ';

    var p = el('p', 'meta', citySummary);
    var nearbyBtn = el('button', 'sec', 'Expand to 25 mi');
    nearbyBtn.type = 'button';
    nearbyBtn.style.marginLeft = '4px';
    nearbyBtn.style.padding = '2px 7px';
    nearbyBtn.style.fontSize = '11px';
    nearbyBtn.addEventListener('click', function () {
      renderNearest(lat, lon, st, 'Within 25 mi of ' + label);
    });
    p.appendChild(nearbyBtn);
    p.style.marginBottom = '8px';
    list.appendChild(p);

    exact.slice(0, 20).forEach(function (x) {
      list.appendChild(buildWorkplaceCard(x[1], x[0], null));
    });
    if (exact.length > 20) {
      list.appendChild(el('p', 'meta', 'Showing top 20 of ' + exact.length.toLocaleString() + ' matching businesses in ' + label + '.'));
    }

    if (!skipZoom) {
      var exactPts = exact.filter(function (x) { return isExactPin(x[1]); }).map(function (x) { return [x[1].lat, x[1].lon]; });
      var pts = exactPts.length ? exactPts : exact.map(function (x) { return [x[1].lat, x[1].lon]; });
      fitMapToPoints(pts, 14);
    }
  }

  function renderDefaultPanel() {
    STATE.lastView = { type: 'default' };
    var list = document.getElementById('nearest-list');
    list.textContent = '';
    setPanelOpen(false);
    renderMarkers();
  }

  function refreshCurrentView() {
    var v = STATE.lastView || { type: 'default' };
    if (v.type === 'city') renderCity(v.ck, v.lat, v.lon, v.st, true);
    else if (v.type === 'nearest') renderNearest(v.lat, v.lon, v.st, v.heading, true);
    else if (v.type === 'query') lookupQuery(v.q, true);
    else renderDefaultPanel();
  }

  function normWpSearch(s) {
    return String(s || '').toLowerCase()
      .replace(/_/g, ' ')
      .replace(/([a-z0-9])['\u2019]([a-z0-9])/g, '$1$2')
      .replace(/\b([a-z0-9]{1,2})\s*&\s*([a-z0-9]{1,2})\b/g, '$1_$2')
      .replace(/[^a-z0-9_ ]+/g, ' ')
      .replace(/_/g, '&')
      .replace(/\s+/g, ' ').trim();
  }

  function storeMatchesQuery(s, qNorm) {
    if (!qNorm) return true;
    var hay = ' ' + normWpSearch((s.dba || '') + ' ' + (s.n || '') + ' ' + (s.a || '') + ' ' + (s.c || '') + ' ' + (s.st || '')) + ' ';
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

  function syncWorkplacesUrl() {
    if (!window.history || !window.history.replaceState) return;
    var u = new URL(window.location.href);
    var sp = u.searchParams;
    var qVal = (document.getElementById('q') && document.getElementById('q').value || '').trim();
    if (qVal) sp.set('q', qVal); else sp.delete('q');
    if (STATE.activeCat && STATE.activeCat !== 'all') sp.set('cat', STATE.activeCat); else sp.delete('cat');
    if (!STATE.includePending) sp.set('pending', '0'); else sp.delete('pending');
    window.history.replaceState(null, '', u.toString());
  }

  function lookupQuery(raw, skipZoom) {
    var q = (raw || '').trim();
    if (!q) return;
    STATE.userLocation = null;
    if (!skipZoom) syncWorkplacesUrl();

    var zm = q.match(/^(\d{5})/);
    if (zm) {
      var z = zm[1];
      if (STATE.zipIndex[z]) {
        var p = STATE.zipIndex[z];
        renderNearest(p[0], p[1], p[2], 'Near ZIP ' + z, skipZoom);
        return;
      }
    }
    var low = q.toLowerCase().replace(/\s+/g, ' ');
    var ck = Object.keys(STATE.cityIndex).find(function (k) { return k === low || k.indexOf(low) === 0; });
    if (ck) {
      var cp = STATE.cityIndex[ck];
      renderCity(ck, cp[0], cp[1], cp[2], skipZoom);
      return;
    }

    STATE.lastView = { type: 'query', q: q };
    var qNorm = normWpSearch(q);
    var matches = [];
    for (var i = 0; i < STATE.stores.length; i++) {
      var s = STATE.stores[i];
      if (!isVisibleStore(s)) continue;
      if (storeMatchesQuery(s, qNorm)) matches.push([i, s]);
    }
    matches.sort(function (a, b) {
      var sa = a[1].s === 'voted_yes' ? 2 : (a[1].s === 'pending' ? 1 : 0);
      var sb = b[1].s === 'voted_yes' ? 2 : (b[1].s === 'pending' ? 1 : 0);
      if (sb !== sa) return sb - sa;
      var ea = isExactPin(a[1]) ? 1 : 0;
      var eb = isExactPin(b[1]) ? 1 : 0;
      if (eb !== ea) return eb - ea;
      return latestCaseDate(b[1]).localeCompare(latestCaseDate(a[1]));
    });

    var list = document.getElementById('nearest-list');
    list.textContent = '';
    setPanelOpen(true);
    document.getElementById('panel-title').textContent = 'Matches (' + matches.length.toLocaleString() + ')';
    renderMarkers();

    if (!matches.length) {
      list.appendChild(el('p', 'meta', 'No city or business matched "' + q + '". Try "City, ST", a brand, or Reset.'));
      return;
    }
    matches.slice(0, 25).forEach(function (m) { list.appendChild(buildWorkplaceCard(m[1], m[0], null)); });
    if (matches.length > 25) {
      list.appendChild(el('p', 'meta', 'Showing top 25 of ' + matches.length.toLocaleString() + ' matches. Search a city or click Near me to narrow.'));
    }
    if (!skipZoom && map) {
      var pts = matches.slice(0, 15).map(function (m) { return [m[1].lat, m[1].lon]; });
      fitMapToPoints(pts, 12);
    }
  }

  function renderUnmapped(filterText) {
    var q = (filterText || '').trim().toLowerCase();
    var body = document.getElementById('unmapped-body');
    if (!body) return;
    body.textContent = '';
    if (!STATE.allLoaded) {
      var trLoad = document.createElement('tr');
      var tdLoad = el('td', 'meta', 'Loading petitions without a matched city or state...');
      tdLoad.colSpan = 6;
      trLoad.appendChild(tdLoad);
      body.appendChild(trLoad);
      return;
    }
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

  // Event wiring
  document.getElementById('go').addEventListener('click', function () { lookupQuery(document.getElementById('q').value); });
  document.getElementById('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') lookupQuery(e.target.value); });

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
          if (!STATE.allFilingsMode) {
            STATE.includePending = true;
            STATE.activeStates.pending = true;
            syncControlButtons();
          }
          renderNearest(pos.coords.latitude, pos.coords.longitude, null, 'Near you');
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

  document.querySelectorAll('.examples button[data-q]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var q = btn.getAttribute('data-q');
      document.getElementById('q').value = q;
      lookupQuery(q);
    });
  });

  document.getElementById('reset').addEventListener('click', function () {
    document.getElementById('q').value = '';
    if (geoNote) { geoNote.hidden = true; geoNote.textContent = ''; }
    STATE.selectedIdx = -1;
    STATE.userLocation = null;
    STATE.activeCat = 'shop';
    STATE.includePending = false;
    STATE.allFilingsMode = false;
    STATE.exactOnly = false;
    STATE.activeStates = { voted_yes: true, fmcs_contract: true, pending: false, voted_no_or_decert: false, no_tally: false };
    syncControlButtons();
    renderDefaultPanel();
    syncWorkplacesUrl();
    if (map) map.setView([39.5, -98.35], 4);
  });

  document.querySelectorAll('.cbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      STATE.activeCat = btn.getAttribute('data-cat') || 'shop';
      syncControlButtons();
      refreshCurrentView();
      syncWorkplacesUrl();
    });
  });

  var pendBtn = document.getElementById('pending-btn');
  if (pendBtn) {
    pendBtn.addEventListener('click', function () {
      STATE.includePending = !STATE.includePending;
      STATE.activeStates.pending = STATE.includePending;
      syncControlButtons();
      refreshCurrentView();
      syncWorkplacesUrl();
    });
  }

  var allChk = document.getElementById('chk-all-filings');
  if (allChk) {
    allChk.addEventListener('change', function () {
      STATE.allFilingsMode = allChk.checked;
      if (STATE.allFilingsMode) {
        STATE.activeCat = 'all';
        STATE.includePending = true;
        STATE.activeStates = { voted_yes: true, fmcs_contract: true, pending: true, voted_no_or_decert: true, no_tally: true };
        syncControlButtons();
        loadAllFilings().then(function () {
          refreshCurrentView();
        });
      } else {
        STATE.activeCat = 'shop';
        STATE.exactOnly = false;
        STATE.includePending = false;
        STATE.activeStates = { voted_yes: true, fmcs_contract: true, pending: false, voted_no_or_decert: false, no_tally: false };
        syncControlButtons();
        refreshCurrentView();
      }
    });
  }

  var unmappedWrap = document.querySelector('.unmapped-wrap');
  if (unmappedWrap) {
    unmappedWrap.addEventListener('toggle', function () {
      if (unmappedWrap.open) loadAllFilings();
    });
  }

  document.querySelectorAll('.fbtn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var st = btn.getAttribute('data-state');
      var on = btn.getAttribute('aria-pressed') === 'true';
      STATE.activeStates[st] = !on;
      if (st === 'pending') STATE.includePending = STATE.activeStates.pending;
      syncControlButtons();
      refreshCurrentView();
    });
  });

  var exactBtn = document.getElementById('exact-only-btn');
  if (exactBtn) {
    exactBtn.addEventListener('click', function () {
      STATE.exactOnly = !STATE.exactOnly;
      syncControlButtons();
      refreshCurrentView();
    });
  }

  var uq = document.getElementById('unmapped-q');
  if (uq) uq.addEventListener('input', function (e) { renderUnmapped(e.target.value); });

  Promise.all([
    fetch(DATA_URL).then(function (r) { return r.json(); }),
    fetch(META_URL).then(function (r) { return r.json(); }),
    fetch(UNION_LOGOS_URL).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    fetch(INDIE_DOMAINS_URL).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (res) {
    var data = res[0];
    var meta = res[1];
    STATE.unionLogos = res[2];
    STATE.indieDomains = res[3];
    STATE.stores = data.stores || [];
    STATE.unmapped = data.unmapped_cases || [];
    STATE.meta = meta;
    buildIndexes();
    initMap();

    var shopYesN = meta.shop_local_exact_voted_yes || meta.shop_local_voted_yes || 0;
    var fmcsN = meta.fmcs_shop_count || 0;
    var fmcsChainN = meta.fmcs_chain_count || 0;
    var vrN = meta.vr_shop_count || 0;
    var totalShown = shopYesN + fmcsN + fmcsChainN + vrN;
    var chainShopN = meta.chain_shop_count || 0;
    var chainShopChains = meta.chain_shop_chains || 0;
    var chainN = meta.chain_count || 3732;
    var dl = document.getElementById('dateline');
    if (dl) {
      dl.textContent = totalShown.toLocaleString() + ' street-located unionized storefronts (' +
        shopYesN.toLocaleString() + ' NLRB majority for, ' +
        fmcsN.toLocaleString() + ' FMCS F-7 notices, ' +
        fmcsChainN.toLocaleString() + ' regional grocery stores, ' +
        vrN.toLocaleString() + ' FOIA voluntary recognitions; updated ' +
        fmtDate(meta.built_at) + ').';
    }

    var cov = document.getElementById('cov-strip');
    if (cov) {
      cov.textContent = '';
      cov.appendChild(document.createTextNode('Combined NLRB coverage (' + chainN.toLocaleString() + ' chains + ' + meta.workplace_count.toLocaleString() + ' non-chain workplaces): '));
      cov.appendChild(el('strong', '', meta.combined_mapped_r_cases.toLocaleString() + ' / ' + meta.total_r_cases.toLocaleString()));
      cov.appendChild(document.createTextNode(' R-cases mapped (' + meta.combined_mapped_pct + '%)'));
    }

    var un = document.getElementById('union-note');
    if (un && meta.union_breakdown && meta.union_breakdown.length) {
      un.textContent = 'Includes ' + chainShopN.toLocaleString() + ' storefronts across ' +
        chainShopChains.toLocaleString() + ' consumer chains. Top non-chain unions: ' +
        meta.union_breakdown.slice(0, 4).map(function (r) { return r[0] + ' (' + r[1].toLocaleString() + ')'; }).join(', ') + '.';
    }

    var unSum = document.getElementById('unmapped-summary');
    var unmappedCount = (meta.unmapped_count != null) ? meta.unmapped_count : STATE.unmapped.length;
    if (unSum) unSum.textContent = 'Petitions without a matched city or state (' + unmappedCount.toLocaleString() + ')';

    var pClose = document.getElementById('panel-close');
    if (pClose) pClose.addEventListener('click', function () { setPanelOpen(false); });

    var sHandle = document.getElementById('sheet-handle');
    var panelEl = document.getElementById('results-panel');
    var panelHead = panelEl ? panelEl.querySelector('.panel-head') : null;
    if (sHandle && panelEl) {
      sHandle.addEventListener('click', function () {
        if (panelEl.classList.contains('is-single')) {
          setPanelOpen(false);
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
            setPanelOpen(false);
          }
        }
      }, { passive: true });
    });

    var initParams = new URLSearchParams(window.location.search);
    var initCat = (initParams.get('cat') || '').trim();
    if (initCat && document.querySelector('.cbtn[data-cat="' + initCat.replace(/[^a-z]/g, '') + '"]')) {
      STATE.activeCat = initCat;
    }
    if (initParams.get('pending') === '0') {
      STATE.includePending = false;
      STATE.activeStates.pending = false;
    }
    var initQ = (initParams.get('q') || '').trim();
    if (initQ) {
      var qBox = document.getElementById('q');
      if (qBox) qBox.value = initQ;
    }

    syncControlButtons();
    if (initQ) {
      lookupQuery(initQ, false);
    } else {
      renderDefaultPanel();
      if (map) map.fitBounds([[24.5, -125.0], [49.5, -66.5]], { padding: [12, 12] });
    }
    renderUnmapped('');

    loadAllFilings().then(function () {
      if (initQ) lookupQuery(initQ, false);
      else refreshCurrentView();
    });

    if (!initQ && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          STATE.userLocation = { lat: pos.coords.latitude, lon: pos.coords.longitude };
          if (!STATE.allFilingsMode) {
            STATE.includePending = true;
            STATE.activeStates.pending = true;
            syncControlButtons();
          }
          renderNearest(pos.coords.latitude, pos.coords.longitude, null, 'Near you');
        },
        function () { /* Keep default continental US view silently if denied or unavailable */ },
        { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
      );
    }
  });
}());
