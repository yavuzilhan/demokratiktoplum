/* demokratiktoplum — arayüz davranışı v2 (prototip, backend yok)
   Sayfalar: index.html (arşiv) ve klasor.html (klasör + madde paneli). */
(function () {
  'use strict';

  var DT = window.DT || { cats: [], folders: [] };
  var S = {
    verified: true,
    pending: 3,
    votes: {},        // itemId -> 'k'|'c'|'r'
    support: {},      // altId  -> true
    extra: {},        // itemId -> [{kind,author,time,text,proposed,support}]
    tab: {},          // itemId -> 'gorus'|'alt'
    comp: {},         // itemId -> {open,mode}
    home: { cat: 'all', q: '', sort: 'tartisma' },
    fol: { q: '', filter: 'all', sort: 'sira', sel: null },
    asec: 'queue',
    fstatus: {},
    queue: [
      { id: 'q1', title: 'Kent İçi Ulaşımda Ücretsiz Toplu Taşıma Yasası', cat: 'ekonomi', author: 'Zeynep Aksoy', time: '2 sa', why: 'Toplu taşıma kullanımını artırmak için zirve saatler dışında ücretsiz tarife uygulayan bir pilot program öneriyor.' },
      { id: 'q2', title: 'Açık Veri ve Kamu İhale Şeffaflığı Tüzüğü', cat: 'dijital', author: 'Mert Doğan', time: '5 sa', why: 'Tüm kamu ihalelerinin makine okunur biçimde, gecikmesiz yayımlanmasını zorunlu kılan tüzük taslağı.' },
      { id: 'q3', title: 'Mahalle Bütçesi Katılımcı Harcama Pilotu', cat: 'cevre', author: 'Elif Şahin', time: '1 g', why: 'İlçe bütçesinin %5’inin mahalle oylamasıyla harcandığı iki yıllık bir pilot program öneriyor.' }
    ],
    audit: [
      { t: '09.12', x: 'Sistem başlatıldı · arşiv yüklendi (4 klasör, 17 madde)' },
      { t: '09.12', x: 'Tek oy kiliti doğrulaması etkin: TCKN + IP + cihaz' }
    ]
  };

  function nowHM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  }
  function auditPush(x) { S.audit.unshift({ t: nowHM(), x: x }); }

  var I = {
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7.4"/><path d="M20.6 20.6l-4.2-4.2"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1.5 14h5M9.5 8h5M17.5 16h5"/></svg>',
    chevR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.3a2 2 0 0 0 2-1.7l1.4-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.7a2 2 0 0 0-2 1.7l-1.4 9a2 2 0 0 0 2 2.3H10z"/><path d="M17 2h2.7A2.3 2.3 0 0 1 22 4v7a2.3 2.3 0 0 1-2.3 2H17"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M8.2 12h7.6"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    shieldCheck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 11.6l2.1 2.1 4-4.2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/></svg>',
    msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.4M12 7.5v.2"/></svg>'
  };

  var raf = (typeof window.requestAnimationFrame === 'function')
    ? window.requestAnimationFrame.bind(window)
    : function (f) { return setTimeout(function () { f(Date.now()); }, 16); };

  var tr = new Intl.NumberFormat('tr-TR');
  function n(v) { return tr.format(Math.max(0, Math.round(v))); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(a, b) { return b > 0 ? Math.round(a * 100 / b) : 0; }
  function low(s) {
    var t = String(s);
    try { t = t.toLocaleLowerCase('tr-TR'); } catch (e) { t = t.toLowerCase(); }
    return t
      .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u')
      .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');
  }
  function pad(no) { return String(no).padStart(2, '0'); }
  function catName(id) {
    for (var i = 0; i < DT.cats.length; i++) if (DT.cats[i].id === id) return DT.cats[i].name;
    return '';
  }

  /* ---------- hesaplar ---------- */
  function counts(item) {
    var c = { k: item.counts.kabul, c: item.counts.cekimser, r: item.counts.red };
    var own = S.votes[item.id];
    if (own) c[own] += 1;
    return c;
  }
  function total(c) { return c.k + c.c + c.r; }
  function kp(item) { var c = counts(item); return pct(c.k, total(c)); }
  function net(item) { var c = counts(item); return c.k - c.r; }
  function extras(item) { return S.extra[item.id] || []; }
  function altList(item) { return item.alternatives.concat(extras(item).filter(function (e) { return e.kind === 'alt'; })); }
  function gorusList(item) { return extras(item).filter(function (e) { return e.kind === 'gorus'; }).concat(item.comments); }
  function discuss(item) { return altList(item).length + gorusList(item).length; }
  function folderStats(f) {
    var v = 0, k = 0, d = 0;
    f.items.forEach(function (it) {
      var c = counts(it), t = total(c);
      v += t; k += c.k; d += discuss(it);
    });
    return { votes: v, kabul: pct(k, v), discuss: d, updated: f.updated };
  }
  function allVotes() {
    return DT.folders.reduce(function (a, f) { return a + folderStats(f).votes; }, 0);
  }
  function getFolder(id) {
    for (var i = 0; i < DT.folders.length; i++) if (DT.folders[i].id === id) return DT.folders[i];
    return null;
  }
  function getItem(f, id) {
    for (var i = 0; i < f.items.length; i++) if (f.items[i].id === id) return f.items[i];
    return null;
  }

  /* ---------- animasyon yardımcıları ---------- */
  function animateStacks(root) {
    raf(function () {
      raf(function () {
        [].forEach.call(root.querySelectorAll('.stack i[data-w]'), function (el) {
          el.style.width = el.getAttribute('data-w') + '%';
        });
        [].forEach.call(root.querySelectorAll('.gauge .val[data-dash]'), function (el) {
          el.style.strokeDasharray = el.getAttribute('data-dash') + ' 339.292';
        });
      });
    });
  }
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        animateStacks(en.target);
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.1 }) : null;

  function observeReveals(root) {
    var els = root.querySelectorAll('.reveal:not(.in)');
    [].forEach.call(els, function (e, i) {
      if (!e.style.getPropertyValue('--rd')) e.style.setProperty('--rd', (Math.min(i, 8) * 80) + 'ms');
    });
    if (!io) {
      [].forEach.call(els, function (e) { e.classList.add('in'); animateStacks(e); });
      return;
    }
    [].forEach.call(els, function (e) { io.observe(e); });
  }

  /* ---------- toast ---------- */
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = I.check + '<span>' + esc(msg) + '</span>';
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
  }

  /* =========================================================
     ANA SAYFA
     ========================================================= */
  function renderHome() {
    var eyebrow = document.querySelector('[data-home-eyebrow]');
    if (eyebrow) {
      eyebrow.innerHTML = '<span class="dot"></span><span>Katılımcı Demokrasi Arşivi · <b class="num" style="color:var(--ink-2)">' + n(allVotes()) + '</b> Kayıtlı Oy</span>';
    }

    /* kategori çipleri */
    var chipHost = document.querySelector('[data-home-chips]');
    if (chipHost) {
      var chips = [{ id: 'all', name: 'Tümü', count: DT.folders.length }].concat(DT.cats.map(function (c) {
        return { id: c.id, name: c.name, count: DT.folders.filter(function (f) { return f.cat === c.id; }).length };
      }));
      chipHost.innerHTML = chips.map(function (c) {
        return '<button class="chip-btn cat-' + c.id + (S.home.cat === c.id ? ' is-active' : '') + '" type="button" data-cat="' + c.id + '">' +
          '<span class="cdot" aria-hidden="true"></span>' + esc(c.name) + ' <span class="n">(' + c.count + ')</span></button>';
      }).join('');
    }

    /* filtre + sırala */
    var q = low(S.home.q);
    var rows = DT.folders.filter(function (f) {
      if (S.home.cat !== 'all' && f.cat !== S.home.cat) return false;
      if (!q) return true;
      return low(f.title + ' ' + f.desc + ' ' + catName(f.cat)).indexOf(q) > -1;
    });
    rows.sort(function (a, b) {
      var sa = folderStats(a), sb = folderStats(b);
      if (S.home.sort === 'oy') return sb.votes - sa.votes;
      if (S.home.sort === 'kabul') return sb.kabul - sa.kabul;
      if (S.home.sort === 'yeni') return sb.updated < sa.updated ? -1 : 1;
      return sb.discuss - sa.discuss;
    });

    var head = document.querySelector('[data-home-count]');
    if (head) head.textContent = '(' + rows.length + ')';

    var host = document.querySelector('[data-home-list]');
    if (!host) return;

    if (!rows.length) {
      host.innerHTML = '<div class="empty reveal">' + I.folder +
        '<h3>Bu arama için klasör bulunamadı</h3>' +
        '<p>Filtreyi temizleyebilir ya da aradığın konuda ilk klasörü sen önerebilirsin.</p>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-open-modal>Yeni Öneri</button></div>';
      observeReveals(host);
      return;
    }

    host.innerHTML = rows.map(function (f) {
      var st = folderStats(f);
      var c = { k: 0, c: 0, r: 0 };
      f.items.forEach(function (it) { var cc = counts(it); c.k += cc.k; c.c += cc.c; c.r += cc.r; });
      var t = c.k + c.c + c.r;
      return '<a class="frow reveal cat-' + f.cat + '" href="klasor.html?f=' + f.id + '">' +
        '<span class="frow-icon">' + I.folder + '</span>' +
        '<span>' +
          '<span class="frow-top"><span class="frow-cat">' + esc(catName(f.cat)) + '</span>' +
            '<span class="sep">·</span><span class="meta">' + f.items.length + ' Madde</span>' +
            '<span class="sep">·</span><span class="meta">' + n(st.votes) + ' Oy</span></span>' +
          '<span class="frow-title">' + esc(f.title) + '</span>' +
          '<span class="frow-desc">' + esc(f.desc) + '</span>' +
        '</span>' +
        '<span class="frow-vote">' +
          '<span class="frow-vote-top"><span>Kabul</span><b>%' + st.kabul + '</b></span>' +
          '<span class="stack stack-thin">' +
            '<i class="s-k" data-w="' + pct(c.k, t) + '"></i>' +
            '<i class="s-c" data-w="' + pct(c.c, t) + '"></i>' +
            '<i class="s-r" data-w="' + pct(c.r, t) + '"></i>' +
          '</span>' +
        '</span>' +
        '<span class="frow-cta">Klasörü Aç ' + I.chevR + '</span>' +
      '</a>';
    }).join('');

    observeReveals(host);
  }

  /* ---------- sayaç animasyonu ---------- */
  function countUp(el, target) {
    if (!el) return;
    var dur = 950, t0 = null;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = n(target * e);
      if (p < 1) raf(step);
    }
    raf(step);
  }

  /* ---------- hero istatistikleri ---------- */
  function homeTotals() {
    var votes = 0, items = 0, alts = 0;
    DT.folders.forEach(function (f) {
      votes += folderStats(f).votes;
      items += f.items.length;
      f.items.forEach(function (it) { alts += it.alternatives.length; });
    });
    return { votes: votes, items: items, alts: alts, folders: DT.folders.length };
  }
  function renderStats() {
    var t = homeTotals();
    countUp(document.querySelector('[data-stat="votes"]'), t.votes);
    countUp(document.querySelector('[data-stat="items"]'), t.items);
    countUp(document.querySelector('[data-stat="alts"]'), t.alts);
    countUp(document.querySelector('[data-stat="folders"]'), t.folders);
    var cv = document.querySelector('[data-cta="votes"]'); if (cv) cv.textContent = n(t.votes);
    var ca = document.querySelector('[data-cta="alts"]'); if (ca) ca.textContent = n(t.alts);
    var ct = document.querySelector('[data-cta="turnout"]'); if (ct) ct.textContent = '%38';
    var ey = document.querySelector('[data-home-eyebrow-text]');
    if (ey) ey.textContent = 'Katılımcı Demokrasi Arşivi · ' + n(t.votes) + ' Kayıtlı Oy';
  }

  /* ---------- öne çıkan dosya vitrini ---------- */
  function renderSpot() {
    var host = document.querySelector('[data-spot]');
    if (!host) return;
    var best = DT.folders.slice().sort(function (a, b) { return folderStats(b).discuss - folderStats(a).discuss; })[0];
    if (!best) { host.innerHTML = ''; return; }
    var st = folderStats(best);
    var agg = { k: 0, c: 0, r: 0 };
    best.items.forEach(function (it) { var cc = counts(it); agg.k += cc.k; agg.c += cc.c; agg.r += cc.r; });
    var t = agg.k + agg.c + agg.r;
    var first = best.items[0];
    var dash = (339.292 * st.kabul / 100).toFixed(1);

    host.innerHTML =
      '<section class="spot reveal cat-' + best.cat + '" aria-label="Öne çıkan dosya">' +
        '<div class="spot-in">' +
          '<div>' +
            '<span class="spot-kicker"><svg class="flame" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c4 0 7-2.7 7-6.6 0-4.6-4-6.7-4.6-11.4-2.5 1.6-4 4-4 6.4 0 1.5.6 2.6.6 2.6s-1.8-.6-2.6-2.4C7 12 5 13.9 5 15.4 5 19.3 8 22 12 22z"/></svg>Öne çıkan dosya · en çok tartışılan</span>' +
            '<h3>' + esc(best.title) + '</h3>' +
            '<p>' + esc(best.desc) + '</p>' +
            '<div class="spot-quote">“' + esc(first.official) + '” <span class="muted" style="font-family:var(--sans);font-size:12px">— Madde ' + first.no + '</span></div>' +
            '<div class="spot-meta">' +
              '<span class="tag">' + esc(catName(best.cat)) + '</span>' +
              '<span class="tag num">' + best.items.length + ' madde</span>' +
              '<span class="tag num">' + n(st.votes) + ' oy</span>' +
              '<span class="tag tag-accent num">' + st.discuss + ' katkı</span>' +
            '</div>' +
            '<div class="spot-cta">' +
              '<a class="btn btn-grad btn-sm" href="klasor.html?f=' + best.id + '">Klasörü Aç</a>' +
              '<a class="btn btn-ghost btn-sm" href="klasor.html?f=' + best.id + '&m=' + first.id + '">İlk maddeyi oyla</a>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="gauge" role="img" aria-label="Ortalama kabul %' + st.kabul + '">' +
              '<svg viewBox="0 0 128 128" aria-hidden="true"><circle class="tr" cx="64" cy="64" r="54"/><circle class="val" cx="64" cy="64" r="54" data-dash="' + dash + '"/></svg>' +
              '<div class="gauge-center"><b class="num">%' + st.kabul + '</b><span>ort. kabul</span></div>' +
            '</div>' +
            '<div class="gauge-legend">' +
              '<span><i style="background:var(--accent)"></i>Kabul <b>' + n(agg.k) + '</b></span>' +
              '<span><i style="background:var(--neutral-bar)"></i>Çekimser <b>' + n(agg.c) + '</b></span>' +
              '<span><i style="background:var(--red)"></i>Red <b>' + n(agg.r) + '</b></span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>';
    observeReveals(host);
  }

  function bindHome() {
    var search = document.querySelector('[data-home-search]');
    if (search) search.addEventListener('input', function () { S.home.q = search.value; renderHome(); });

    var sort = document.querySelector('[data-home-sort]');
    if (sort) sort.addEventListener('change', function () { S.home.sort = sort.value; renderHome(); });

    document.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-cat]');
      if (chip) { S.home.cat = chip.getAttribute('data-cat'); renderHome(); }
    });
  }

  /* =========================================================
     KLASÖR SAYFASI
     ========================================================= */
  var CUR = null; // seçili klasör

  function initFolderPage() {
    var host = document.querySelector('[data-itemlist]');
    if (!host) return;
    var params = new URLSearchParams(location.search);
    CUR = getFolder(params.get('f')) || DT.folders[0];
    var m = params.get('m');
    S.fol.sel = (m && getItem(CUR, m)) ? m : CUR.items[0].id;

    document.title = CUR.title + ' — demokratiktoplum';
    var cn = document.querySelector('[data-crumb-cat]'); if (cn) cn.textContent = catName(CUR.cat);
    var ct = document.querySelector('[data-crumb-title]'); if (ct) ct.textContent = CUR.title;
    var h1 = document.querySelector('[data-folder-title]'); if (h1) h1.textContent = CUR.title;

    var st = folderStats(CUR);
    var meta = document.querySelector('[data-folder-meta]');
    if (meta) {
      meta.innerHTML =
        '<span style="color:var(--accent-ink);font-weight:650">' + esc(catName(CUR.cat)) + '</span><span class="sep">·</span>' +
        '<b>' + CUR.items.length + ' Madde</b><span class="sep">·</span>' +
        '<b>' + n(st.votes) + ' Toplam Oy</b><span class="sep">·</span>' +
        '<b>Ortalama %' + st.kabul + ' Kabul</b><span class="sep">·</span>' +
        '<span class="num">' + esc(CUR.updated) + '</span>';
    }

    var sideSearch = document.querySelector('[data-side-search]');
    if (sideSearch) sideSearch.addEventListener('input', function () { S.fol.q = sideSearch.value; renderSide(); });
    var sideSort = document.querySelector('[data-side-sort]');
    if (sideSort) sideSort.addEventListener('change', function () { S.fol.sort = sideSort.value; renderSide(); });

    renderSide();
    renderPanel();
  }

  function filteredItems() {
    var q = low(S.fol.q);
    var list = CUR.items.filter(function (it) {
      if (S.fol.filter === 'high' && kp(it) < 90) return false;
      if (S.fol.filter === 'debate' && kp(it) >= 85) return false;
      if (S.fol.filter === 'alt' && altList(it).length === 0) return false;
      if (q && low(it.title + ' ' + it.official).indexOf(q) === -1) return false;
      return true;
    });
    list.sort(function (a, b) {
      if (S.fol.sort === 'oy') return total(counts(b)) - total(counts(a));
      if (S.fol.sort === 'kabul') return kp(b) - kp(a);
      return a.no - b.no;
    });
    return list;
  }

  function renderSide() {
    var count = document.querySelector('[data-side-count]');
    if (count) count.textContent = '(' + CUR.items.length + ')';

    var chips = document.querySelector('[data-side-chips]');
    if (chips) {
      chips.innerHTML = [
        ['all', 'Tümü'], ['high', 'Yüksek Kabul'], ['debate', 'Tartışmalı'], ['alt', 'Alternatifli']
      ].map(function (c) {
        return '<button class="chip-btn' + (S.fol.filter === c[0] ? ' is-active' : '') + '" type="button" data-fil="' + c[0] + '">' + c[1] + '</button>';
      }).join('');
    }

    var host = document.querySelector('[data-itemlist]');
    var list = filteredItems();
    if (!list.length) {
      host.innerHTML = '<li class="side-empty">Filtreyle eşleşen madde yok.</li>';
      return;
    }
    host.innerHTML = list.map(function (it) {
      var sel = it.id === S.fol.sel;
      var c = counts(it);
      var voted = !!S.votes[it.id];
      return '<li><button class="mrow' + (sel ? ' is-sel' : '') + '" type="button" data-sel="' + it.id + '"' +
        (sel ? ' aria-current="true"' : '') + '>' +
        '<span class="mno num">' + pad(it.no) + '</span>' +
        '<span style="min-width:0">' +
          '<span class="mtitle">' + esc(it.title) + '</span>' +
          '<span class="mmeta">' + n(total(c)) + ' oy · ' + altList(it).length + ' alternatif' +
            (voted ? ' <span class="tag tag-accent">Oylandı</span>' : '') + '</span>' +
        '</span>' +
        '<span class="mpct">%' + kp(it) + '</span>' +
        '<span class="mchev">' + I.chevR + '</span>' +
      '</button></li>';
    }).join('');
  }

  /* ---------- madde paneli ---------- */
  function tabOf(item) { return S.tab[item.id] || 'gorus'; }

  function commentCard(item, c, isAlt) {
    var sup = isAlt ? (c.support || 0) + (S.support[c.id] ? 1 : 0) : null;
    return '<article class="ccard' + (isAlt ? ' is-alt' : '') + '">' +
      '<div class="chead">' +
        '<span class="cauthor">' + esc(c.author) + '</span>' +
        '<span class="tag' + (isAlt ? ' tag-accent' : '') + '">' + (isAlt ? 'Alternatif Taslak' : 'Görüş') + '</span>' +
        (c.mine ? '<span class="tag">Sen</span>' : '') +
        '<span class="ctime">' + esc(c.time) + '</span>' +
      '</div>' +
      (c.text ? '<p class="cbody">' + esc(c.text) + '</p>' : '') +
      (isAlt ? '<div class="proposed"><span class="micro">Önerilen Madde Metni</span><p>“' + esc(c.proposed) + '”</p></div>' : '') +
      (isAlt ? '<button class="support" type="button" data-support="' + c.id + '" aria-pressed="' + (!!S.support[c.id]) + '">' +
          I.up + ' Alternatifi Destekle <span class="num">(' + n(sup) + ')</span></button>' : '') +
    '</article>';
  }

  function composerHTML(item) {
    var st = S.comp[item.id];
    if (!st || !st.open) return '';
    var isAlt = st.mode === 'alt';
    return '<div class="composer">' +
      '<div class="seg" role="tablist" aria-label="Katkı türü">' +
        '<button type="button" data-cmode="gorus" class="' + (!isAlt ? 'is-active' : '') + '">' + I.msg + ' Görüş</button>' +
        '<button type="button" data-cmode="alt" class="' + (isAlt ? 'is-active' : '') + '">' + I.doc + ' Alternatif Taslak</button>' +
      '</div>' +
      '<div class="field"><label for="comp-text">' + (isAlt ? 'Alternatifini neden öneriyorsun?' : 'Görüşün') + '</label>' +
        '<textarea id="comp-text" maxlength="400" placeholder="' + (isAlt ? 'Mevcut metnin hangi açıdan yetersiz olduğunu kısaca açıkla…' : 'Maddeye ilişkin görüşünü kısaca yaz…') + '"></textarea></div>' +
      (isAlt ? '<div class="field"><label for="comp-prop">Önerilen madde metni</label>' +
        '<textarea id="comp-prop" maxlength="280" class="serif" placeholder="“Önerdiğin madde metnini tırnak içinde yaz…”"></textarea></div>' : '') +
      '<div class="composer-foot">' +
        '<span class="hint num" data-comp-counter>0 / 400</span>' +
        '<span class="grow"></span>' +
        '<button class="btn btn-soft btn-sm" type="button" data-comp-close>Vazgeç</button>' +
        '<button class="btn btn-primary btn-sm" type="button" data-comp-submit>' + (isAlt ? 'Taslağı Oya Aç' : 'Görüşü Yayımla') + '</button>' +
      '</div>' +
    '</div>';
  }

  function panelHTML(item) {
    var c = counts(item);
    var t = total(c);
    var nt = net(item);
    var mine = S.votes[item.id];
    var tab = tabOf(item);
    var alts = altList(item);
    var gorus = gorusList(item);
    var comp = S.comp[item.id];

    var btns = [
      ['k', 'Kabul', I.up, c.k],
      ['c', 'Çekimser', I.minus, c.c],
      ['r', 'Red', I.down, c.r]
    ].map(function (b) {
      return '<button class="vbtn v-' + b[0] + '" type="button" data-vote="' + b[0] + '" aria-pressed="' + (mine === b[0]) + '">' +
        b[2] + '<span>' + b[1] + '</span> <span class="vc">(' + n(b[3]) + ')</span></button>';
    }).join('');

    var listHTML;
    if (tab === 'gorus') {
      listHTML = gorus.length
        ? '<div class="clist">' + gorus.map(function (x) { return commentCard(item, x, false); }).join('') + '</div>'
        : '<div class="cempty">Bu madde için henüz görüş yok. İlk görüşü sen yaz.</div>';
    } else {
      listHTML = alts.length
        ? '<div class="clist">' + alts.map(function (x) { return commentCard(item, x, true); }).join('') + '</div>'
        : '<div class="cempty">Bu madde için henüz alternatif taslak yok.</div>';
    }

    return '<div class="panel-in">' +
      '<div class="panel-top">' +
        '<span class="eyebrow"><span class="dot"></span>Madde ' + item.no + ' · Resmî Metin</span>' +
        '<span class="net ' + (nt >= 0 ? 'net-pos' : 'net-neg') + '">Net Skor: <b>' + (nt < 0 ? '-' : '+') + n(Math.abs(nt)) + '</b></span>' +
      '</div>' +
      '<h2>' + esc(item.title) + '</h2>' +
      '<blockquote class="official">' + esc(item.official) + '</blockquote>' +

      '<div class="votebox">' +
        '<div class="votebox-top"><span>Görüşünüzü oylayın</span>' +
          '<span class="onevote">' + I.shieldCheck + ' Cihaz ve TCKN bazlı tekil oy</span></div>' +
        '<div class="vrow">' + btns + '</div>' +
        '<div class="stack vbar">' +
          '<i class="s-k" data-w="' + pct(c.k, t) + '"></i>' +
          '<i class="s-c" data-w="' + pct(c.c, t) + '"></i>' +
          '<i class="s-r" data-w="' + pct(c.r, t) + '"></i>' +
        '</div>' +
        '<div class="vlegend"><span>Kabul %' + pct(c.k, t) + '</span><span>Çekimser %' + pct(c.c, t) + '</span><span>Red %' + pct(c.r, t) + '</span></div>' +
        (mine ? '<div class="voted-note">' + I.shieldCheck + '<span>Oyunuz: <b>' +
          ({ k: 'Kabul', c: 'Çekimser', r: 'Red' })[mine] + '</b> · oylama kapanana kadar değiştirebilirsin</span></div>' : '') +
      '</div>' +

      '<div class="tabsrow">' +
        '<div class="seg" role="tablist" aria-label="Katkılar">' +
          '<button type="button" data-tab="gorus" class="' + (tab === 'gorus' ? 'is-active' : '') + '" role="tab" aria-selected="' + (tab === 'gorus') + '">Görüşler <span class="n">(' + gorus.length + ')</span></button>' +
          '<button type="button" data-tab="alt" class="' + (tab === 'alt' ? 'is-active' : '') + '" role="tab" aria-selected="' + (tab === 'alt') + '">Alternatifler <span class="n">(' + alts.length + ')</span></button>' +
        '</div>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-comp-toggle>' + I.plus + ' ' +
          (comp && comp.open ? 'Kapat' : 'Görüş / Alternatif Yaz') + '</button>' +
      '</div>' +
      composerHTML(item) +
      listHTML +
    '</div>';
  }

  function renderPanel() {
    var host = document.querySelector('[data-panel]');
    if (!host || !CUR) return;
    var item = getItem(CUR, S.fol.sel) || CUR.items[0];
    host.innerHTML = panelHTML(item);
    animateStacks(host);
  }

  /* ---------- künye ---------- */
  function toggleKunye(force) {
    var host = document.querySelector('[data-kunye-host]');
    if (!host || !CUR) return;
    var existing = host.querySelector('.pop');
    if (existing && force !== true) { existing.remove(); return; }
    if (existing) return;
    var st = folderStats(CUR);
    var div = document.createElement('div');
    div.className = 'pop';
    div.innerHTML = '<h3>Dosya Künyesi</h3><dl>' +
      '<dt>Kategori</dt><dd>' + esc(catName(CUR.cat)) + '</dd>' +
      '<dt>Madde</dt><dd>' + CUR.items.length + '</dd>' +
      '<dt>Toplam oy</dt><dd>' + n(st.votes) + '</dd>' +
      '<dt>Ortalama kabul</dt><dd>%' + st.kabul + '</dd>' +
      '<dt>Son güncelleme</dt><dd class="num">' + esc(CUR.updated) + '</dd>' +
      '<dt>Doğrulama</dt><dd>TCKN + cihaz</dd>' +
      '<dt>Durum</dt><dd>Oylamaya açık</dd>' +
    '</dl>';
    host.appendChild(div);
  }

  /* ---------- olaylar (klasör sayfası) ---------- */
  function bindFolder() {
    if (!document.querySelector('[data-itemlist]')) return;

    document.addEventListener('click', function (e) {
      var el;

      if ((el = e.target.closest('[data-fil]'))) { S.fol.filter = el.getAttribute('data-fil'); renderSide(); return; }

      if ((el = e.target.closest('[data-sel]'))) {
        S.fol.sel = el.getAttribute('data-sel');
        renderSide(); renderPanel();
        try { history.replaceState(null, '', 'klasor.html?f=' + CUR.id + '&m=' + S.fol.sel); } catch (err) {}
        return;
      }

      if ((el = e.target.closest('[data-vote]'))) {
        if (!S.verified) { toast('Oy vermek için doğrulanmış katılımcı olmalısın'); return; }
        var choice = el.getAttribute('data-vote');
        S.votes[S.fol.sel] = (S.votes[S.fol.sel] === choice) ? null : choice;
        renderPanel(); renderSide();
        return;
      }

      if ((el = e.target.closest('[data-tab]'))) { S.tab[S.fol.sel] = el.getAttribute('data-tab'); renderPanel(); return; }

      if ((el = e.target.closest('[data-support]'))) {
        if (!S.verified) { toast('Desteklemek için doğrulanmış katılımcı olmalısın'); return; }
        var id = el.getAttribute('data-support');
        S.support[id] = !S.support[id];
        renderPanel();
        return;
      }

      if ((el = e.target.closest('[data-comp-toggle]'))) {
        if (!S.verified) { toast('Yazmak için doğrulanmış katılımcı olmalısın'); return; }
        var st = S.comp[S.fol.sel] || (S.comp[S.fol.sel] = { open: false, mode: 'gorus' });
        st.open = !st.open;
        renderPanel();
        if (st.open) { var ta = document.querySelector('#comp-text'); if (ta) ta.focus(); }
        return;
      }

      if ((el = e.target.closest('[data-cmode]'))) {
        S.comp[S.fol.sel].mode = el.getAttribute('data-cmode');
        renderPanel();
        return;
      }

      if ((el = e.target.closest('[data-comp-close]'))) { S.comp[S.fol.sel].open = false; renderPanel(); return; }

      if ((el = e.target.closest('[data-comp-submit]'))) {
        var item = getItem(CUR, S.fol.sel);
        var mode = S.comp[S.fol.sel].mode;
        var text = (document.querySelector('#comp-text') || {}).value || '';
        var prop = (document.querySelector('#comp-prop') || {}).value || '';
        if (text.trim().length < 8) { toast('Birkaç cümle daha ekler misin?'); return; }
        if (mode === 'alt' && prop.trim().length < 8) { toast('Önerilen madde metnini de yazmalısın'); return; }
        S.extra[item.id] = S.extra[item.id] || [];
        S.extra[item.id].unshift({
          id: 'x' + Date.now(), kind: mode, author: 'Sen', mine: true, time: 'Az önce',
          text: text.trim().slice(0, 400),
          proposed: mode === 'alt' ? prop.trim().slice(0, 280) : null,
          support: 0
        });
        S.tab[item.id] = mode === 'alt' ? 'alt' : 'gorus';
        S.comp[item.id].open = false;
        renderPanel(); renderSide();
        toast(mode === 'alt' ? 'Alternatif taslağın oya açıldı' : 'Görüşün yayımlandı');
        return;
      }

      if ((el = e.target.closest('[data-kunye]'))) { e.stopPropagation(); toggleKunye(); return; }
      if (!e.target.closest('.pop') && !e.target.closest('[data-kunye]')) {
        var pop = document.querySelector('.pop'); if (pop) pop.remove();
      }
    });

    document.addEventListener('input', function (e) {
      if (e.target.id === 'comp-text') {
        var counter = document.querySelector('[data-comp-counter]');
        if (counter) counter.textContent = e.target.value.length + ' / 400';
      }
    });
  }

  /* =========================================================
     ORTAK: tema, doğrulama, modal, kısayol
     ========================================================= */
  function initProgress() {
    var bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    var tick = false;
    function up() {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? (h.scrollTop / max) : 0) + ')';
      tick = false;
    }
    window.addEventListener('scroll', function () {
      if (!tick) { tick = true; raf(up); }
    }, { passive: true });
    up();
  }

  function syncThemeBtn() {
    var b = document.querySelector('[data-theme-toggle]');
    if (!b) return;
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    b.innerHTML = (dark ? I.sun : I.moon) + '<span class="lbl">' + (dark ? 'Açık' : 'Koyu') + '</span>';
    b.setAttribute('aria-label', dark ? 'Açık temaya geç' : 'Koyu temaya geç');
  }
  function syncVerifyBtn() {
    var b = document.querySelector('[data-verify]');
    if (!b) return;
    b.className = 'nav-link ' + (S.verified ? 'is-on' : 'is-off');
    b.innerHTML = (S.verified ? I.shieldCheck : I.shield) + '<span class="lbl">' + (S.verified ? 'Doğrulandı' : 'Doğrulanmadı') + '</span>';
    b.setAttribute('title', 'Demo: doğrulama durumunu değiştir');
  }
  function syncPending() {
    var b = document.querySelector('[data-pending]');
    if (b) b.textContent = String(S.pending);
  }

  function bindCommon() {
    var t = document.querySelector('[data-theme-toggle]');
    if (t) t.addEventListener('click', function () {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (dark) document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', 'dark');
      try { localStorage.setItem('dt-theme', dark ? 'light' : 'dark'); } catch (e) {}
      syncThemeBtn();
    });

    var v = document.querySelector('[data-verify]');
    if (v) v.addEventListener('click', function () {
      S.verified = !S.verified;
      syncVerifyBtn();
      toast(S.verified ? 'Doğrulandı oturumu etkin (demo)' : 'Doğrulama kapatıldı — oy ve yazma kilitlendi (demo)');
    });

    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-open-modal]')) openModal();
      if (e.target.closest('[data-admin]')) toast(S.pending + ' öneri yönetim kuyruğunda bekliyor (prototip)');
      if (e.target.closest('[data-add]')) toast('Madde ekleme yalnızca yönetici oturumunda açık (prototip)');
      if (e.target.closest('[data-verify-cta]')) {
        if (S.verified) toast('Bu oturum zaten doğrulanmış (demo)');
        else { S.verified = true; syncVerifyBtn(); toast('Doğrulandı oturumu etkin (demo)'); }
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeModal();
        var pop = document.querySelector('.pop'); if (pop) pop.remove();
      }
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
        var s = document.querySelector('[data-home-search]') || document.querySelector('[data-side-search]');
        if (s) { e.preventDefault(); s.focus(); }
      }
    });

    [].forEach.call(document.querySelectorAll('[data-year]'), function (el) {
      el.textContent = String(new Date().getFullYear());
    });
    syncThemeBtn(); syncVerifyBtn(); syncPending();
  }

  /* ---------- modal: yeni öneri ---------- */
  function openModal() {
    if (document.querySelector('.overlay')) return;
    var ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<div class="modal-head"><h2 id="modal-title">Yeni öneri taslağı</h2>' +
        '<button class="x" type="button" data-close-modal aria-label="Kapat">' + I.x + '</button></div>' +
      '<p class="lede">Klasörler yönetici tarafından açılır; ancak her doğrulanmış katılımcı yeni bir dosya önerebilir. Önerin yönetim kuyruğuna düşer.</p>' +
      '<div class="field"><label for="mo-title">Dosya başlığı</label><input id="mo-title" type="text" placeholder="Örn: Kent İçi Ulaşımda Ücretsiz Toplu Taşıma Yasası"></div>' +
      '<div class="field"><label for="mo-cat">Kategori</label><div class="select" style="width:100%"><select id="mo-cat" style="width:100%">' +
        DT.cats.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') +
      '</select></div></div>' +
      '<div class="field"><label for="mo-why">Gerekçe</label><textarea id="mo-why" maxlength="400" placeholder="Bu dosya neden açılmalı? Kısaca gerekçelendir…"></textarea></div>' +
      '<div class="modal-foot"><span class="grow"></span>' +
        '<button class="btn btn-soft" type="button" data-close-modal>Vazgeç</button>' +
        '<button class="btn btn-primary" type="button" data-submit-modal>Öneriyi Gönder</button></div>' +
    '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) closeModal();
      if (e.target.closest('[data-close-modal]')) closeModal();
      if (e.target.closest('[data-submit-modal]')) {
        var title = document.querySelector('#mo-title').value.trim();
        if (title.length < 8) { toast('Başlık en az 8 karakter olmalı'); return; }
        S.pending += 1;
        syncPending();
        closeModal();
        toast('Önerin yönetim kuyruğuna alındı');
      }
    });
    setTimeout(function () { var el = document.querySelector('#mo-title'); if (el) el.focus(); }, 60);
  }
  function closeModal() {
    var ov = document.querySelector('.overlay');
    if (ov) ov.remove();
  }

  /* =========================================================
     YÖNETİM PANELİ
     ========================================================= */
  function folderOpen(f) { return (S.fstatus[f.id] || 'open') === 'open'; }

  function renderAdmin() {
    var meta = document.querySelector('[data-admin-meta]');
    var openCount = DT.folders.filter(folderOpen).length;
    if (meta) {
      meta.innerHTML =
        '<span class="tag tag-accent"><span class="dot"></span>' + S.queue.length + ' bekleyen öneri</span>' +
        '<span class="tag">' + openCount + '/' + DT.folders.length + ' klasör açık</span>' +
        '<span class="tag num">' + n(allVotes()) + ' oy</span>' +
        '<span class="tag">yetki: yönetici</span>';
    }

    var nav = document.querySelector('[data-anav]');
    if (nav) {
      nav.innerHTML = [
        ['queue', 'Bekleyen Öneriler', I.doc, S.queue.length],
        ['folders', 'Klasörler & Maddeler', I.folder, DT.folders.length],
        ['audit', 'Denetim Kaydı', I.shield, S.audit.length]
      ].map(function (x) {
        return '<button type="button" class="' + (S.asec === x[0] ? 'is-active' : '') + '" data-asec="' + x[0] + '">' +
          x[2] + '<span>' + x[1] + '</span><span class="n">' + x[3] + '</span></button>';
      }).join('');
    }

    var st = document.querySelector('[data-astats]');
    if (st) {
      var items = DT.folders.reduce(function (a, f) { return a + f.items.length; }, 0);
      st.innerHTML =
        '<div><span>bekleyen öneri</span><b>' + S.queue.length + '</b></div>' +
        '<div><span>açık klasör</span><b>' + openCount + '</b></div>' +
        '<div><span>toplam madde</span><b>' + items + '</b></div>' +
        '<div><span>kayıtlı oy</span><b>' + n(allVotes()) + '</b></div>';
    }

    var host = document.querySelector('[data-apanel]');
    if (!host) return;

    if (S.asec === 'queue') {
      host.innerHTML =
        '<div class="ahead"><h2>Bekleyen Öneriler</h2>' +
        '<span class="tag num">' + S.queue.length + ' kuyrukta</span><span class="grow"></span>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-open-modal>' + I.plus + ' Yeni öneri</button></div>' +
        (S.queue.length
          ? '<div class="alist">' + S.queue.map(function (q) {
              return '<article class="qcard cat-' + q.cat + '">' +
                '<div class="qhead"><span class="cauthor">' + esc(q.author) + '</span>' +
                  '<span class="tag" style="background:var(--cat-soft);color:var(--cat)">' + esc(catName(q.cat)) + '</span>' +
                  '<span style="margin-left:auto" class="num">' + esc(q.time) + '</span></div>' +
                '<h3 class="qtitle">' + esc(q.title) + '</h3>' +
                '<p class="qwhy">' + esc(q.why) + '</p>' +
                '<div class="qactions">' +
                  '<button class="btn btn-grad btn-sm" type="button" data-approve="' + q.id + '">' + I.check + ' Onayla · klasör taslağına geçir</button>' +
                  '<button class="btn btn-soft btn-sm" type="button" data-reject="' + q.id + '">Reddet</button>' +
                '</div></article>';
            }).join('') + '</div>'
          : '<div class="cempty" style="margin-top:16px">Kuyruk temiz. Yeni öneriler burada birikir.</div>');
    }

    if (S.asec === 'folders') {
      host.innerHTML =
        '<div class="ahead"><h2>Klasörler & Maddeler</h2>' +
        '<span class="tag num">' + DT.folders.length + ' klasör</span><span class="grow"></span>' +
        '<span class="muted" style="font-size:12.5px">Klasörleri yalnızca yönetici açar ve madde ekler.</span></div>' +
        '<div class="alist">' + DT.folders.map(function (f) {
          var fst = folderStats(f);
          var open = folderOpen(f);
          return '<div class="frow2 cat-' + f.cat + '">' +
            '<div style="min-width:0"><div class="t">' + esc(f.title) + '</div>' +
              '<div class="m">' + esc(catName(f.cat)) + ' · ' + f.items.length + ' madde · ' + n(fst.votes) + ' oy · ort. %' + fst.kabul + ' kabul</div></div>' +
            '<span class="tag' + (open ? ' tag-accent' : '') + '"><span class="dot"></span>' + (open ? 'Açık' : 'Kapalı') + '</span>' +
            '<div class="acts">' +
              '<button class="btn btn-ghost btn-sm" type="button" data-additem="' + f.id + '">' + I.plus + ' Madde Ekle</button>' +
              '<button class="btn btn-soft btn-sm" type="button" data-ftoggle="' + f.id + '">' + (open ? 'Kapat' : 'Aç') + '</button>' +
            '</div></div>';
        }).join('') + '</div>';
    }

    if (S.asec === 'audit') {
      host.innerHTML =
        '<div class="ahead"><h2>Denetim Kaydı</h2><span class="tag num">' + S.audit.length + ' kayıt</span></div>' +
        '<ul class="audit">' + S.audit.map(function (a) {
          return '<li><span class="adot" aria-hidden="true"></span><div class="t">' + esc(a.t) + '</div><div class="x">' + esc(a.x) + '</div></li>';
        }).join('') + '</ul>';
    }
  }

  function openItemModal(fid) {
    var f = getFolder(fid);
    if (!f || document.querySelector('.overlay')) return;
    var nextNo = f.items.reduce(function (a, it) { return Math.max(a, it.no); }, 0) + 1;
    var ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="im-title">' +
      '<div class="modal-head"><h2 id="im-title">Madde Ekle</h2><button class="x" type="button" data-close-modal aria-label="Kapat">' + I.x + '</button></div>' +
      '<p class="lede">' + esc(f.title) + ' klasörüne yeni bir madde açılır; madde açıldığı anda oylamaya dahil olur.</p>' +
      '<div class="field"><label for="im-no">Madde numarası</label><input id="im-no" type="text" inputmode="numeric" value="' + nextNo + '"></div>' +
      '<div class="field"><label for="im-t">Madde başlığı</label><input id="im-t" type="text" placeholder="Örn: Geçici Maddeler ve Yürürlük"></div>' +
      '<div class="field"><label for="im-o">Resmî metin</label><textarea id="im-o" class="serif" maxlength="400" placeholder="Maddenin resmî metnini olduğu gibi yapıştır…"></textarea></div>' +
      '<div class="modal-foot"><span class="grow"></span>' +
        '<button class="btn btn-soft" type="button" data-close-modal>Vazgeç</button>' +
        '<button class="btn btn-primary" type="button" data-submit-item="' + fid + '">Maddeyi Oylamaya Aç</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-close-modal]')) { ov.remove(); return; }
      var sb = e.target.closest('[data-submit-item]');
      if (!sb) return;
      var no = parseInt((document.querySelector('#im-no').value || '').replace(/\D/g, ''), 10) || nextNo;
      var t = document.querySelector('#im-t').value.trim();
      var o = document.querySelector('#im-o').value.trim();
      if (t.length < 4) { toast('Madde başlığı gerekli'); return; }
      if (o.length < 4) { toast('Resmî metin gerekli'); return; }
      f.items.push({ id: fid + '-x' + Date.now(), no: no, title: t.slice(0, 140), official: o.slice(0, 400), counts: { kabul: 0, cekimser: 0, red: 0 }, alternatives: [], comments: [] });
      auditPush('Yeni madde oylamaya açıldı: ' + f.title + ' → Madde ' + no + ' ' + t);
      ov.remove();
      renderAdmin();
      toast('Madde oylamaya açıldı');
    });
    setTimeout(function () { var el = document.querySelector('#im-t'); if (el) el.focus(); }, 60);
  }

  function bindAdmin() {
    if (!document.querySelector('[data-apanel]')) return;
    document.addEventListener('click', function (e) {
      var el;
      if ((el = e.target.closest('[data-asec]'))) { S.asec = el.getAttribute('data-asec'); renderAdmin(); return; }
      if ((el = e.target.closest('[data-approve]'))) {
        var id = el.getAttribute('data-approve');
        var i = S.queue.findIndex(function (q) { return q.id === id; });
        if (i > -1) {
          var q = S.queue[i];
          S.queue.splice(i, 1);
          auditPush('Öneri onaylandı → klasör taslağına alındı: ' + q.title);
          S.pending = S.queue.length; syncPending();
          renderAdmin(); toast('Öneri onaylandı');
        }
        return;
      }
      if ((el = e.target.closest('[data-reject]'))) {
        var id2 = el.getAttribute('data-reject');
        var j = S.queue.findIndex(function (qq) { return qq.id === id2; });
        if (j > -1) {
          var q2 = S.queue[j];
          S.queue.splice(j, 1);
          auditPush('Öneri reddedildi: ' + q2.title);
          S.pending = S.queue.length; syncPending();
          renderAdmin(); toast('Öneri reddedildi');
        }
        return;
      }
      if ((el = e.target.closest('[data-ftoggle]'))) {
        var fid = el.getAttribute('data-ftoggle');
        var f = getFolder(fid);
        var now = folderOpen(f) ? 'closed' : 'open';
        S.fstatus[fid] = now;
        auditPush((now === 'closed' ? 'Klasör oylamaya kapatıldı: ' : 'Klasör oylamaya açıldı: ') + f.title);
        renderAdmin(); toast(now === 'closed' ? 'Klasör kapatıldı' : 'Klasör açıldı');
        return;
      }
      if ((el = e.target.closest('[data-additem]'))) { openItemModal(el.getAttribute('data-additem')); return; }
    });
  }

  /* ---------- başlat ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    bindCommon();
    initProgress();
    raf(function () { raf(function () { document.body.classList.add('loaded'); }); });
    observeReveals(document);
    if (document.querySelector('[data-home-list]')) { bindHome(); renderHome(); renderStats(); renderSpot(); }
    if (document.querySelector('[data-itemlist]')) { initFolderPage(); bindFolder(); }
    if (document.querySelector('[data-apanel]')) {
      S.pending = S.queue.length;
      syncPending();
      renderAdmin();
      bindAdmin();
    }
  });
})();
