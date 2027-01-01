(function () {
  var box = document.getElementById('mc');
  if (!box) return;
  var total = Number(box.getAttribute('data-n')) || 0;
  var bar = document.createElement('div');
  bar.className = 'meta';
  bar.style.margin = '12px 0';
  box.parentNode.insertBefore(bar, box);
  var links = document.querySelectorAll('details table a[href^="../employers/"]');
  var urls = [];
  for (var i = 0; i < links.length; i++) {
    urls.push(links[i].getAttribute('href'));
  }
  if (!urls.length) { box.innerHTML = ''; return; }

  Promise.all(urls.map(function (u) {
    return fetch(u)
      .then(function (r) { return r.ok ? r.text() : ''; })
      .catch(function () { return ''; });
  })).then(function (pages) {
    var seen = {};
    var items = [];
    var parser = new DOMParser();
    for (var p = 0; p < pages.length; p++) {
      if (!pages[p]) continue;
      var doc = parser.parseFromString(pages[p], 'text/html');
      var lis = doc.querySelectorAll('ul.caselist > li');
      for (var j = 0; j < lis.length; j++) {
        var li = lis[j];
        var mono = li.querySelector('.mono');
        var num = mono ? mono.textContent.trim() : '';
        if (num && seen[num]) continue;
        if (num) seen[num] = true;
        var kind = li.querySelector('.chip.r') ? 'r' : 'c';
        var firstSpan = li.querySelector('.sub > span');
        var ts = firstSpan ? (Date.parse(firstSpan.textContent.trim()) || 0) : 0;
        items.push({ html: li.outerHTML, num: num, kind: kind, ts: ts });
      }
    }
    items.sort(function (a, b) {
      return (b.ts - a.ts) || b.num.localeCompare(a.num);
    });
    var nR = 0, nC = 0;
    for (var k = 0; k < items.length; k++) {
      if (items[k].kind === 'r') nR++; else nC++;
    }
    var cur = 'all';
    function render() {
      var filt = cur === 'all' ? items : items.filter(function (x) { return x.kind === cur; });
      if (bar) {
        function btn(val, label) {
          var active = cur === val;
          var style = active
            ? 'font-weight:700;border:1px solid currentColor;border-radius:4px;padding:3px 9px;background:none;cursor:pointer;margin-right:6px'
            : 'border:1px solid #bbb;border-radius:4px;padding:3px 9px;background:none;cursor:pointer;margin-right:6px';
          return '<button type="button" data-f="' + val + '" style="' + style + '">' + label + '</button>';
        }
        bar.innerHTML = btn('all', 'All (' + items.length.toLocaleString() + ')')
          + btn('r', 'Election petitions (' + nR.toLocaleString() + ')')
          + btn('c', 'Labor charges (' + nC.toLocaleString() + ')');
        var bs = bar.querySelectorAll('button[data-f]');
        for (var b = 0; b < bs.length; b++) {
          bs[b].addEventListener('click', function () {
            cur = this.getAttribute('data-f');
            render();
          });
        }
      }
      var note = items.length < total
        ? '<p class="meta">Showing ' + items.length.toLocaleString() + ' most recent of ' + total.toLocaleString() + ' filings. Open a name above to browse older pages.</p>'
        : '';
      var out = filt.map(function (x) { return x.html; }).join('');
      box.innerHTML = note + '<ul class="caselist">' + out + '</ul>';
    }
    render();
  });
}());
