/*! Kothon Theme v1.2.0 | (c) Kothon | Released under the MIT License */
(function (win, doc) {
  'use strict';

  /* Clickjacking guard: if this page is framed by an unknown site, hide it and break out */
  (function () {
    if (win.top === win.self) { return; }
    var trusted = ['blogger.com', 'blogspot.com', 'google.com', 'googleusercontent.com', 'translate.goog'];
    function ok(o) {
      var h = '';
      try { h = new URL(o).hostname; } catch (e) { return true; }
      return trusted.some(function (t) { return h === t || h.slice(-(t.length + 1)) === '.' + t; });
    }
    var parents = win.location.ancestorOrigins ? Array.prototype.slice.call(win.location.ancestorOrigins) : (doc.referrer ? [doc.referrer] : []);
    if (!parents.every(ok)) {
      doc.documentElement.style.display = 'none';
      try { win.top.location.href = win.self.location.href; } catch (e) { /* cross-origin: stay hidden */ }
    }
  })();

  /* ================================================================
     2. HELPERS
  ================================================================ */
  var CFG = win.KT_CONFIG || {};
  var html = doc.documentElement;

  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function on(el, ev, fn, opt) { if (el) { el.addEventListener(ev, fn, opt || false); } }
  function ready(fn) {
    if (doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', fn); } else { fn(); }
  }
  function esc(s) {
    var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return map[c]; });
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : '#'; }
  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(win.location.search);
    return m ? decodeURIComponent(m[1]) : null;
  }
  function shuffle(arr) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function store(key, val) {
    try {
      if (val === undefined) { return win.localStorage.getItem(key); }
      win.localStorage.setItem(key, val);
    } catch (e) { return null; }
  }
  function loadScript(src, cb) {
    var s = doc.createElement('script');
    s.src = src; s.async = true;
    if (cb) { s.onload = cb; }
    doc.head.appendChild(s);
  }
  function fmtDate(iso) {
    try {
      return new Date(iso).toLocaleDateString(CFG.locale || 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (e) { return ''; }
  }
  function resizeImg(url, w, h) {
    if (!url || !/(googleusercontent|blogspot)/.test(url)) { return url || ''; }
    var size = 'w' + w + '-h' + h + '-c';
    if (/\/s\d+(-c)?\//.test(url)) { return url.replace(/\/s\d+(-c)?\//, '/' + size + '/'); }
    if (/=[swh]\d[^/]*$/.test(url)) { return url.replace(/=[swh]\d[^/]*$/, '=' + size); }
    return url;
  }
  /* Post images: serve a width-limited copy (no crop) and a 2x copy for sharp screens */
  function fitImg(url, w) {
    if (!url || !/(googleusercontent|blogspot)/.test(url)) { return url || ''; }
    var size = 'w' + w;
    if (/\/s\d+(-c)?\//.test(url)) { return url.replace(/\/s\d+(-c)?\//, '/' + size + '/'); }
    if (/\/w\d+(-h\d+)?(-[a-z-]+)?\//.test(url)) { return url.replace(/\/w\d+(-h\d+)?(-[a-z-]+)?\//, '/' + size + '/'); }
    if (/=[swh]\d[^/]*$/.test(url)) { return url.replace(/=[swh]\d[^/]*$/, '=' + size); }
    return url;
  }
  function sizeBodyImages() {
    $$('[data-kt="post-body"] img').forEach(function (img) {
      if (img.getAttribute('data-kt-sized')) { return; }
      var src = img.getAttribute('src') || '';
      if (!/(googleusercontent|blogspot)/.test(src)) { return; }
      img.setAttribute('data-kt-sized', '1');
      img.setAttribute('src', fitImg(src, 800));
      img.setAttribute('srcset', fitImg(src, 800) + ' 800w, ' + fitImg(src, 1600) + ' 1600w');
      img.setAttribute('sizes', '(max-width: 800px) 100vw, 800px');
    });
  }
  function getJSON(path) {
    return fetch(path, { credentials: 'omit' }).then(function (r) {
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.json();
    });
  }
  function feedPath(label) {
    return label ? '/feeds/posts/summary/-/' + encodeURIComponent(label) : '/feeds/posts/summary';
  }
  function parseFeed(j) {
    var f = j.feed || {};
    var posts = (f.entry || []).map(function (e) {
      var url = '';
      (e.link || []).forEach(function (l) { if (l.rel === 'alternate') { url = l.href; } });
      return {
        url: url,
        title: e.title ? e.title.$t : '',
        img: e.media$thumbnail ? resizeImg(e.media$thumbnail.url, 640, 360) : '',
        date: e.published ? e.published.$t : ''
      };
    });
    return { posts: posts, total: parseInt(f.openSearch$totalResults ? f.openSearch$totalResults.$t : 0, 10) || 0 };
  }

  /* ================================================================
     3. LAZY IMAGES  (img[data-src])
  ================================================================ */
  function lazy(root) {
    var imgs = $$('img[data-src]', root);
    function show(img) {
      on(img, 'load', function () { img.classList.add('is-loaded'); });
      img.src = img.getAttribute('data-src');
      img.removeAttribute('data-src');
    }
    if (!('IntersectionObserver' in win)) { imgs.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { io.unobserve(en.target); show(en.target); }
      });
    }, { rootMargin: '200px' });
    imgs.forEach(function (img) { io.observe(img); });
  }

  /* ================================================================
     4. THEME (dark mode)
  ================================================================ */
  function initDark() {
    var btn = $('[data-kt="dark-toggle"]');
    on(btn, 'click', function (e) {
      e.preventDefault();
      var dark = html.classList.toggle('dark-mode');
      store('kt-theme', dark ? 'dark' : 'light');
    });
  }

  /* ================================================================
     5. HEADER, NAV, SEARCH, BACK-TO-TOP, READING PROGRESS
  ================================================================ */
  function initChrome() {
    var header = $('[data-kt="header"]');
    var nav = $('[data-kt="nav"]');
    var navBtn = $('[data-kt="nav-btn"]');
    var searchBox = $('[data-kt="search-box"]');
    var searchBtn = $('[data-kt="search-btn"]');
    var top = $('[data-kt="top"]');
    var bar = $('[data-kt="progress"]');
    var lastY = 0, ticking = false;

    function setOpen(el, btn, open) {
      if (!el) { return; }
      el.classList.toggle('is-open', open);
      if (btn) { btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    }
    function closeAll() {
      setOpen(nav, navBtn, false);
      setOpen(searchBox, searchBtn, false);
      html.classList.remove('kt-lock');
    }

    on(navBtn, 'click', function (e) {
      e.preventDefault();
      var open = !nav.classList.contains('is-open');
      closeAll();
      setOpen(nav, navBtn, open);
      html.classList.toggle('kt-lock', open);
    });
    on(searchBtn, 'click', function (e) {
      e.preventDefault();
      var open = !searchBox.classList.contains('is-open');
      closeAll();
      setOpen(searchBox, searchBtn, open);
      if (open) {
        var input = $('input[name="q"]', searchBox);
        if (input) { setTimeout(function () { input.focus(); }, 80); }
      }
    });
    on(doc, 'click', function (e) {
      if (nav && nav.classList.contains('is-open') && !nav.contains(e.target) && !navBtn.contains(e.target)) { closeAll(); }
      if (searchBox && searchBox.classList.contains('is-open') && !searchBox.contains(e.target) && !searchBtn.contains(e.target)) { closeAll(); }
    });
    on(doc, 'keydown', function (e) { if (e.key === 'Escape') { closeAll(); } });

    function onScroll() {
      var y = win.pageYOffset || html.scrollTop;
      if (header) {
        header.classList.toggle('is-shadow', y > 1);
        var menuOpen = (nav && nav.classList.contains('is-open')) || (searchBox && searchBox.classList.contains('is-open'));
        header.classList.toggle('is-away', y > lastY && y > 120 && !menuOpen);
      }
      if (top) { top.classList.toggle('is-hidden', y <= 300); }
      if (bar) {
        var max = html.scrollHeight - html.clientHeight;
        bar.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
      }
      lastY = y;
      ticking = false;
    }
    on(win, 'scroll', function () {
      if (!ticking) { ticking = true; win.requestAnimationFrame(onScroll); }
    }, { passive: true });
    onScroll();

    on(top, 'click', function (e) {
      e.preventDefault();
      win.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ================================================================
     6. POST LISTS  (related, sidebar, inline)
     <div data-kt-posts data-layout="related|sidebar|inline"
          data-label="A,B" data-count="5" data-pick="4"
          data-exclude="URL" data-title="Heading"></div>
  ================================================================ */
  function cardHTML(p) {
    var img = p.img
      ? '<a class="kt-thumb" href="' + esc(safeUrl(p.url)) + '"><img class="kt-lazy" alt="' + esc(p.title) +
        '" width="480" height="270" data-src="' + esc(resizeImg(p.img, 480, 270)) +
        '" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=="></a>'
      : '';
    return '<article class="kt-card">' + img + '<div class="kt-card-body"><h3 class="kt-card-title"><a href="' +
      esc(safeUrl(p.url)) + '">' + esc(p.title) + '</a></h3><span class="kt-meta">' + esc(fmtDate(p.date)) + '</span></div></article>';
  }
  function rowHTML(p) {
    var img = p.img
      ? '<a class="kt-row-thumb" href="' + esc(safeUrl(p.url)) + '"><img class="kt-lazy" alt="' + esc(p.title) +
        '" width="85" height="85" data-src="' + esc(resizeImg(p.img, 170, 170)) +
        '" src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=="></a>'
      : '';
    return '<div class="kt-row">' + img + '<div class="kt-row-body"><h3 class="kt-row-title"><a href="' + esc(safeUrl(p.url)) +
      '">' + esc(p.title) + '</a></h3><span class="kt-meta">' + esc(fmtDate(p.date)) + '</span></div></div>';
  }
  function placeInline(box, posts, title) {
    var body = $('[data-kt="post-body"]');
    var paras = body ? Array.prototype.filter.call(body.children, function (el) {
      return el.tagName === 'P' && el.textContent.trim().length > 40;
    }) : [];
    if (!paras.length) { box.parentNode.removeChild(box); return; }
    var n = paras.length, first = null;
    posts.forEach(function (p, i) {
      var idx = Math.max(0, Math.min(n - 1, Math.round((n / (posts.length + 1)) * (i + 1)) - 1));
      var item = doc.createElement('div');
      item.className = 'kt-ri-item';
      item.innerHTML = '<a class="kt-ri-card" href="' + esc(safeUrl(p.url)) + '">' +
        (p.img ? '<span class="kt-ri-thumb"><img alt="" decoding="async" height="64" loading="lazy" width="96" src="' + esc(resizeImg(p.img, 192, 128)) + '"></span>' : '') +
        '<span class="kt-ri-title">' + esc(p.title) + '</span></a>';
      paras[idx].parentNode.insertBefore(item, paras[idx].nextSibling);
      if (!first) { first = item; }
    });
    if (title && first) {
      var k = doc.createElement('div');
      k.className = 'kt-ri-kicker';
      k.textContent = title;
      first.parentNode.insertBefore(k, first);
    }
    box.parentNode.removeChild(box);
  }
  function renderPosts(box, posts) {
    var layout = box.getAttribute('data-layout') || 'sidebar';
    var title = box.getAttribute('data-title') || '';
    var head = title ? '<div class="kt-widget-title"><span>' + esc(title) + '</span></div>' : '';
    var body;
    if (layout === 'inline') { placeInline(box, posts, title); return; }
    if (layout === 'related') {
      body = '<div class="kt-grid">' + posts.map(cardHTML).join('') + '</div>';
    } else {
      body = '<div class="kt-rows">' + posts.map(rowHTML).join('') + '</div>';
    }
    box.innerHTML = head + body;
    box.classList.remove('is-hidden');
    lazy(box);
  }
  function loadPosts(box) {
    var labels = (box.getAttribute('data-label') || box.textContent || '').split(',')
      .map(function (s) { return s.trim(); }).filter(Boolean);
    var label = labels.length ? labels[Math.floor(Math.random() * labels.length)] : '';
    var count = parseInt(box.getAttribute('data-count'), 10) || 5;
    var pick = parseInt(box.getAttribute('data-pick'), 10) || 0;
    var exclude = box.getAttribute('data-exclude') || '';
    getJSON(feedPath(label) + '?alt=json&max-results=' + (count + 1))
      .then(function (j) {
        var posts = parseFeed(j).posts.filter(function (p) { return p.url && p.url !== exclude; });
        if (pick) { posts = shuffle(posts); }
        posts = posts.slice(0, pick || count);
        if (posts.length) { renderPosts(box, posts); }
      })
      .catch(function () { /* silent: widget stays hidden */ });
  }
  function initPosts() {
    var boxes = $$('[data-kt-posts]');
    if (!boxes.length) { return; }
    if (!('IntersectionObserver' in win)) { boxes.forEach(loadPosts); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { io.unobserve(en.target); loadPosts(en.target); }
      });
    }, { rootMargin: '300px' });
    boxes.forEach(function (b) { io.observe(b); });
  }

  /* ================================================================
     7. PAGINATION
     <div data-kt="pagination" data-label="" data-per-page="10"></div>
  ================================================================ */
  function initPagination() {
    var box = $('[data-kt="pagination"]');
    if (!box || box.getAttribute('data-js') !== '1') { return; }
    var label = box.getAttribute('data-label') || '';
    /* use the number of posts Blogger actually shows on the page, so numbers match what the reader sees */
    var shown = $$('#blog-content > article').length;
    var per = parseInt(param('max-results'), 10) || shown || parseInt(box.getAttribute('data-per-page'), 10) || 10;
    var page = parseInt(param('page'), 10) || 1;
    var base = label ? '/search/label/' + encodeURIComponent(label) : '/search';

    function go(p) {
      if (p === 1) {
        win.location.href = label ? base + '?max-results=' + per : '/';
        return;
      }
      getJSON(feedPath(label) + '?alt=json&start-index=' + ((p - 1) * per) + '&max-results=1')
        .then(function (j) {
          var e = (j.feed.entry || [])[0];
          if (!e) { return; }
          var d = e.published.$t;
          d = d.slice(0, 19) + d.slice(23);
          win.location.href = base + '?updated-max=' + encodeURIComponent(d) + '&max-results=' + per + '&page=' + p;
        });
    }
    function item(text, p, current, aria) {
      var a = doc.createElement('a');
      a.textContent = text;
      a.href = '#';
      if (aria) { a.setAttribute('aria-label', aria); }
      if (current) { a.className = 'is-current'; a.setAttribute('aria-current', 'page'); }
      else { on(a, 'click', function (e) { e.preventDefault(); go(p); }); }
      return a;
    }

    getJSON(feedPath(label) + '?alt=json&max-results=1').then(function (j) {
      var total = parseFeed(j).total;
      var pages = Math.ceil(total / per);
      if (pages < 2) { return; }
      var nums = [], i, s, e;
      if (pages <= 7) {
        for (i = 1; i <= pages; i++) { nums.push(i); }
      } else {
        s = Math.max(2, page - 1); e = Math.min(pages - 1, page + 1);
        if (page <= 3) { s = 2; e = 4; }
        if (page >= pages - 2) { s = pages - 3; e = pages - 1; }
        nums.push(1);
        if (s > 2) { nums.push(0); }
        for (i = s; i <= e; i++) { nums.push(i); }
        if (e < pages - 1) { nums.push(0); }
        nums.push(pages);
      }
      box.textContent = '';
      if (page > 1) { box.appendChild(item('\u2039', page - 1, false, 'Previous page')); }
      nums.forEach(function (n) {
        if (n === 0) {
          var d = doc.createElement('span');
          d.className = 'kt-pg-dots';
          d.setAttribute('aria-hidden', 'true');
          d.textContent = '\u2026';
          box.appendChild(d);
        } else {
          box.appendChild(item(String(n), n, n === page));
        }
      });
      if (page < pages) { box.appendChild(item('\u203A', page + 1, false, 'Next page')); }
      box.classList.remove('is-hidden');
    }).catch(function () {});
  }

  /* ================================================================
     8. TABLE OF CONTENTS  (enabled by KT_CONFIG.toc = true)
  ================================================================ */
  function initTOC() {
    var body = $('[data-kt="post-body"]');
    if (!body) { return; }
    /* Settings come from the Layout widget "TOC Settings": content "true|3"
       (on/off | minimum number of headings). Falls back to Customize. */
    var on = !!CFG.toc, min = 3;
    var cfgEl = $('[data-kt="toc-settings"]');
    if (cfgEl) {
      var parts = (cfgEl.textContent || '').split('|');
      on = (parts[0] || '').trim().toLowerCase() === 'true';
      min = parseInt((parts[1] || '').trim(), 10) || 3;
    }
    if (!on) { return; }
    var heads = $$('h2, h3', body);
    if (heads.length < min) { return; }
    var wrap = doc.createElement('details');
    var sum = doc.createElement('summary');
    var ul = doc.createElement('ul');
    wrap.className = 'kt-toc';
    sum.textContent = CFG.tocTitle || 'Table of contents';
    heads.forEach(function (h, i) {
      h.id = 'kt-h-' + i;
      var li = doc.createElement('li');
      var a = doc.createElement('a');
      a.href = '#kt-h-' + i;
      a.textContent = h.textContent;
      li.appendChild(a);
      if (h.tagName === 'H3' && ul.lastChild) {
        var sub = ul.lastChild.querySelector('ul');
        if (!sub) { sub = doc.createElement('ul'); ul.lastChild.appendChild(sub); }
        sub.appendChild(li);
      } else {
        ul.appendChild(li);
      }
    });
    wrap.appendChild(sum);
    wrap.appendChild(ul);
    body.insertBefore(wrap, body.firstChild);
  }

  /* ================================================================
     9. POST BODY IMAGES
  ================================================================ */
  function initPostImages() {
    $$('[data-kt="post-body"] img').forEach(function (img, i) {
      if (i > 0 && !img.hasAttribute('loading')) { img.setAttribute('loading', 'lazy'); }
      img.setAttribute('decoding', 'async');
    });
  }

  /* ================================================================
     10. COMMENTS (Blogger iframe form)
  ================================================================ */
  function initComments() {
    var btn = $('[data-kt="comment-btn"]');
    var form = $('[data-kt="comment-form"]');
    var frame = $('[data-kt="comment-frame"]');
    var script = $('[data-kt="comment-script"]');
    if (!btn || !form || !frame || !script) { return; }
    var BLOGGER = /^https:\/\/www\.blogger\.com\//;
    var booted = false;

    function show(url, anchor) {
      if (!BLOGGER.test(url)) { return; }
      var srcLink = doc.getElementById('comment-editor-src');
      if (srcLink) { srcLink.setAttribute('href', url); }
      if (frame.getAttribute('src') !== url) {
        form.classList.add('is-loading');
        frame.setAttribute('src', url);
      }
      if (anchor) { anchor.appendChild(form); }
      form.classList.remove('is-hidden');
      if (!booted) {
        var m = /src=['"]([^'"]+)['"]/.exec(script.value);
        if (m && BLOGGER.test(m[1])) {
          booted = true;
          loadScript(m[1], function () {
            if (win.BLOG_CMT_createIframe) { win.BLOG_CMT_createIframe('https://www.blogger.com/rpc_relay.html'); }
          });
        }
      }
    }
    on(frame, 'load', function () { form.classList.remove('is-loading'); });
    on(btn, 'click', function (e) {
      e.preventDefault();
      show(btn.href, $('[data-kt="comment-add"]'));
    });
    $$('[data-kt="comment-reply"]').forEach(function (r) {
      on(r, 'click', function (e) {
        e.preventDefault();
        var holder = doc.getElementById('c' + r.getAttribute('data-comment-id'));
        show(r.href, holder);
      });
    });
  }

  /* ================================================================
     11. CONTACT FORM
  ================================================================ */
  var lastSend = 0;
  function initContact() {
    $$('[data-kt="contact-form"]').forEach(function (form) {
      on(form, 'submit', function (e) {
        e.preventDefault();
        var trap = form.elements['website'];
        if (trap && trap.value) { form.classList.add('is-success'); return; }
        var now = Date.now();
        if (now - lastSend < 30000) { form.classList.add('is-error'); return; }
        lastSend = now;
        form.classList.remove('is-success', 'is-error');
        form.classList.add('is-loading');
        var data = new FormData(form);
        var body = 'blogID=' + encodeURIComponent(CFG.blogId || '');
        data.forEach(function (v, k) { if (k !== 'website') { body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(v); } });
        fetch('https://www.blogger.com/contact-form.do', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body
        }).then(function (r) { return r.text(); }).then(function (t) {
          var ok = false;
          try { ok = JSON.parse(t.trim()).details.emailSentStatus === 'true'; } catch (err) { ok = false; }
          form.classList.remove('is-loading');
          form.classList.toggle('is-success', ok);
          form.classList.toggle('is-error', !ok);
          if (ok) { form.reset(); }
        }).catch(function () {
          form.classList.remove('is-loading');
          form.classList.add('is-error');
        });
      });
    });
  }

  /* ================================================================
     12. LINK HARDENING
  ================================================================ */
  function hardenLinks() {
    $$('a[target="_blank"]').forEach(function (a) {
      var rel = (a.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
      ['noopener', 'noreferrer'].forEach(function (x) { if (rel.indexOf(x) < 0) { rel.push(x); } });
      a.setAttribute('rel', rel.join(' '));
    });
  }

  /* ================================================================
     13. ANALYTICS (gtag only, validated ID)
  ================================================================ */
  function initTagManager() {
    var g = CFG.gtmId;
    if (!g || !/^GTM-[A-Z0-9]{4,}$/.test(g) || CFG.preview) { return; }
    win.dataLayer = win.dataLayer || [];
    win.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(g));
  }
  function initAnalytics() {
    initTagManager();
    var id = CFG.analyticsId;
    if (!id || !/^G-[A-Z0-9]{4,}$/.test(id) || CFG.preview) { return; }
    win.dataLayer = win.dataLayer || [];
    win.gtag = function () { win.dataLayer.push(arguments); };
    win.gtag('js', new Date());
    win.gtag('config', id);
    loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id));
  }

  /* ================================================================
     12b. MENU ACTIVE STATE
  ================================================================ */
  function markActive() {
    var path = win.location.pathname;
    $$('[data-kt="nav"] a').forEach(function (a) {
      var u;
      try { u = new URL(a.href, win.location.origin); } catch (e) { return; }
      if (u.pathname === path) {
        a.classList.add('is-active');
        a.setAttribute('aria-current', 'page');
      }
    });
  }

  /* ================================================================
     12c. HERO TYPING TEXT   <span data-kt-typed="One|Two|Three">
  ================================================================ */
  function initTyped() {
    var el = $('[data-kt-typed]');
    if (!el) { return; }
    var words = (el.getAttribute('data-kt-typed') || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!words.length) { return; }
    if (win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = words[0];
      return;
    }
    var w = 0, n = 0, erasing = false;
    (function tick() {
      var chars = Array.from(words[w]);
      if (!erasing) {
        n++;
        el.textContent = chars.slice(0, n).join('');
        if (n === chars.length) { erasing = true; setTimeout(tick, 1600); return; }
        setTimeout(tick, 90);
      } else {
        n--;
        el.textContent = chars.slice(0, n).join('');
        if (n === 0) { erasing = false; w = (w + 1) % words.length; setTimeout(tick, 400); return; }
        setTimeout(tick, 45);
      }
    })();
  }

  /* ================================================================
     12d. PREVIOUS / NEXT POST TITLES   <nav data-kt="postnav">
  ================================================================ */
  function initPostNav() {
    $$('[data-kt="postnav"] a').forEach(function (a) {
      var holder = $('.kt-postnav-title', a);
      if (!holder || a.origin !== win.location.origin) { return; }
      fetch(a.href, { credentials: 'omit' }).then(function (r) { return r.text(); }).then(function (t) {
        var title = new DOMParser().parseFromString(t, 'text/html').title || '';
        holder.textContent = title.split(' \u2022 ')[0];
      }).catch(function () {});
    });
  }

  /* ================================================================
     12e. SITEMAP PAGE   <div data-kt-sitemap></div>
  ================================================================ */
  function initSitemap() {
    var box = $('[data-kt-sitemap]');
    if (!box) { return; }
    getJSON('/feeds/posts/summary?alt=json&max-results=1').then(function (j) {
      var terms = ((j.feed || {}).category || []).map(function (c) { return c.term; }).sort();
      box.textContent = '';
      terms.forEach(function (term) {
        var det = doc.createElement('details');
        var sum = doc.createElement('summary');
        var body = doc.createElement('div');
        var loaded = false;
        det.className = 'kt-acc';
        body.className = 'kt-acc-body';
        sum.textContent = term;
        det.appendChild(sum);
        det.appendChild(body);
        on(det, 'toggle', function () {
          if (!det.open || loaded) { return; }
          loaded = true;
          getJSON(feedPath(term) + '?alt=json&max-results=500').then(function (r) {
            var ul = doc.createElement('ul');
            parseFeed(r).posts.forEach(function (p) {
              var li = doc.createElement('li');
              var a = doc.createElement('a');
              a.href = safeUrl(p.url);
              a.textContent = p.title;
              li.appendChild(a);
              ul.appendChild(li);
            });
            body.appendChild(ul);
          }).catch(function () { loaded = false; });
        });
        box.appendChild(det);
      });
    }).catch(function () {});
  }

  /* ================================================================
     12f. ADMIN TOOLS (edit links visible only to the blog owner)
  ================================================================ */
  function initAdmin() {
    var id = CFG.blogId;
    if (!id || !/^\d+$/.test(id)) { return; }
    var l = doc.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://www.blogger.com/dyn-css/authorization.css?targetBlogID=' + id;
    doc.head.appendChild(l);
  }

  /* ================================================================
     12g. PAGE NUMBER IN <title> (avoids duplicate titles on ?page=N)
  ================================================================ */
  function initPageTitle() {
    var page = parseInt(param('page'), 10);
    if (page > 1 && $('[data-kt="pagination"]')) { doc.title = doc.title + ' | Page ' + page; }
  }

  /* ================================================================
     12h. INLINE SLOTS (move [data-kt-slot] blocks into the post body)
  ================================================================ */
  function initInlineSlots() {
    var body = $('[data-kt="post-body"]');
    var slots = $$('[data-kt-slot]');
    if (!body || !slots.length) { return; }
    var blocks = Array.prototype.filter.call(body.children, function (el) {
      return /^(P|DIV|H2|H3)$/.test(el.tagName) && !el.hasAttribute('data-kt-slot') && el.textContent.trim().length > 0;
    });
    if (blocks.length < slots.length * 3) { return; }
    slots.forEach(function (slot, i) {
      var ref = blocks[Math.floor(blocks.length * (i + 1) / (slots.length + 1))];
      if (ref && ref.parentNode) {
        if (slot.getAttribute('data-from') === 'related') {
          var rel = $('[data-kt-posts][data-layout="related"]');
          if (rel) {
            var lb = rel.getAttribute('data-label');
            slot.setAttribute('data-label', lb !== null ? lb : rel.textContent.trim());
            slot.setAttribute('data-exclude', rel.getAttribute('data-exclude') || '');
          }
        }
        ref.parentNode.insertBefore(slot, ref.nextSibling);
      }
    });
  }

  /* ================================================================
     12h. "ALSO READ" cards inside posts. Layout > Also Read Posts holds one number (for example 3).
     The script picks that many recent posts (same label as the related box when there is one)
     and spreads the cards evenly through the post body.
  ================================================================ */
  function buildAlsoRead(item) {
    var wrap = doc.createElement('div');
    wrap.className = 'kt-ar';
    var a = doc.createElement('a');
    a.className = 'kt-ar-card';
    a.href = safeUrl(item.url);
    if (item.image) {
      var th = doc.createElement('span');
      th.className = 'kt-ar-thumb';
      var im = doc.createElement('img');
      im.alt = '';
      im.loading = 'lazy';
      im.src = item.image;
      th.appendChild(im);
      a.appendChild(th);
    }
    var bd = doc.createElement('span');
    bd.className = 'kt-ar-body';
    var tt = doc.createElement('span');
    tt.className = 'kt-ar-title';
    tt.textContent = item.title || 'Read more';
    bd.appendChild(tt);
    a.appendChild(bd);
    wrap.appendChild(a);
    return wrap;
  }

  function initAlsoRead() {
    var src = $('[data-kt="also-read"]');
    var body = $('[data-kt="post-body"]');
    if (!src || !body) { return; }
    var m = /\d+/.exec(src.textContent || '');
    var count = m ? Math.min(6, parseInt(m[0], 10)) : 0;
    if (!count) { return; }
    var here = win.location.pathname;
    var rel = $('[data-kt-posts][data-layout="related"]');
    var labels = rel ? (rel.getAttribute('data-label') || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [];
    var label = labels.length ? labels[Math.floor(Math.random() * labels.length)] : '';
    getJSON(feedPath(label) + '?alt=json&max-results=' + (count + 4))
      .then(function (j) {
        var posts = parseFeed(j).posts.filter(function (p) {
          if (!p.url) { return false; }
          try { return new URL(p.url).pathname !== here; } catch (e) { return false; }
        }).slice(0, count);
        var paras = $$('[data-kt="post-body"] > p');
        if (!posts.length || !paras.length) { return; }
        var n = posts.length;
        posts.forEach(function (p, k) {
          var idx = Math.max(0, Math.min(paras.length - 1, Math.round(paras.length * (k + 1) / (n + 1)) - 1));
          var card = buildAlsoRead({ title: p.title, url: p.url, image: p.img ? resizeImg(p.img, 192, 128) : '' });
          paras[idx].parentNode.insertBefore(card, paras[idx].nextSibling);
        });
      })
      .catch(function () { /* silent: no cards if the feed cannot load */ });
  }

  /* ================================================================
     12i. "LAST UPDATED" (shown only when the post was edited on a later day)
  ================================================================ */
  function initUpdated() {
    var box = $('[data-kt="updated"]');
    var pub = $('[data-kt="published"]');
    if (!box || !pub) { return; }
    var t1 = $('time', pub), t2 = $('time', box);
    if (!t1 || !t2) { return; }
    /* Both dates are already formatted by Blogger in the blog's timezone,
       so equal text means the same day: no "Last updated" line. */
    if (t1.textContent.trim() !== t2.textContent.trim()) {
      /* Edited on a later day: show only the "Last updated" line */
      box.classList.remove('is-hidden');
      pub.classList.add('is-hidden');
    }
  }

  /* ================================================================
     12j. OLD POSTS: images stored inside <noscript> become real lazy images
  ================================================================ */
  function initNoscriptImages() {
    $$('[data-kt="post-body"] noscript').forEach(function (ns) {
      var raw = ns.textContent || ns.innerHTML;
      if (!/<img/i.test(raw)) { return; }
      var t = doc.createElement('template');
      t.innerHTML = raw;
      $$('script, iframe, object, embed, link, style', t.content).forEach(function (n) { n.remove(); });
      $$('*', t.content).forEach(function (n) {
        Array.prototype.slice.call(n.attributes).forEach(function (a) {
          if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) { n.removeAttribute(a.name); }
        });
      });
      $$('img', t.content).forEach(function (im) { im.setAttribute('loading', 'lazy'); im.setAttribute('decoding', 'async'); });
      ns.parentNode.insertBefore(t.content, ns);
    });
  }

  /* ================================================================
     14. START
  ================================================================ */
  /* ================================================================
     SAVE LINK FLOW (v1.2.0)
     Long link: ?kt=<base64url JSON { u, n, k, t, v }>
     u = destination, n = posts still to pass, k = total posts,
     t = seconds for the header timer.
     ================================================================ */
  var SL_BLOCK = ['porn', 'xxx', 'xvideo', 'xnxx', 'hentai', 'nsfw', 'adult', 'erotic', 'sex', 'nude', 'camgirl', 'onlyfans', 'pornhub', 'redtube', 'youporn', 'brazzers'];
  function slAdult(s) {
    s = String(s || '').toLowerCase();
    for (var i = 0; i < SL_BLOCK.length; i++) { if (s.indexOf(SL_BLOCK[i]) > -1) { return true; } }
    return false;
  }
  function slEncode(obj) {
    return win.btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function slDecode(raw) {
    var s = String(raw || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) { s += '='; }
    try { return JSON.parse(decodeURIComponent(escape(win.atob(s)))); } catch (e) { return null; }
  }
  function slRead() {
    var raw = param('kt');
    if (!raw) { return null; }
    var o = slDecode(raw);
    if (!o || typeof o.u !== 'string' || !/^https?:\/\/[^\s]+$/i.test(o.u)) { return null; }
    var n = parseInt(o.n, 10);
    if (!(n >= 1 && n <= 3)) { return null; }
    if (slAdult(o.u)) { return null; }
    return { u: o.u, n: n, k: parseInt(o.k, 10) || n, t: parseInt(o.t, 10) || 5 };
  }
  function slRandomPost(cb) {
    getJSON('/feeds/posts/summary?alt=json&max-results=150').then(function (j) {
      var list = parseFeed(j).posts.filter(function (p) {
        if (!p.url || slAdult(p.url) || slAdult(p.title)) { return false; }
        try { return new URL(p.url).pathname !== win.location.pathname; } catch (e) { return false; }
      });
      cb(list.length ? list[Math.floor(Math.random() * list.length)] : null);
    }).catch(function () { cb(null); });
  }
  function slGo(post, kt) {
    var sep = post.url.indexOf('?') > -1 ? '&' : '?';
    win.location.href = post.url + sep + 'kt=' + slEncode(kt);
  }
  function slNext(kt) {
    var left = kt.n - 1;
    if (left < 1) { win.location.href = kt.u; return; }
    var nextKt = { u: kt.u, n: left, k: kt.k, t: kt.t, v: 1 };
    slRandomPost(function (p) { if (p) { slGo(p, nextKt); } else { win.location.href = kt.u; } });
  }
  function slEl(tag, cls, html) {
    var e = doc.createElement(tag);
    e.className = cls;
    if (html) { e.innerHTML = html; }
    return e;
  }
  function slFooterStep(kt) {
    var footer = $('footer.kt-footer') || $('.kt-footer');
    if (!footer || $('.kt-sl-next')) { return; }
    var card = slEl('div', 'kt-sl-next',
      '<div class="kt-sl-next-in"><strong>Almost there</strong>' +
      '<p>The next step unlocks in <span class="kt-sl-cnt">5</span> seconds.</p>' +
      '<div class="kt-sl-track"><i class="kt-sl-fill2"></i></div>' +
      '<div class="kt-sl-act"></div></div>');
    footer.parentNode.insertBefore(card, footer);
    var cnt = card.querySelector('.kt-sl-cnt');
    var fill = card.querySelector('.kt-sl-fill2');
    var act = card.querySelector('.kt-sl-act');
    var start = null, T = 5000;
    if (footer.scrollIntoView) { footer.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    function tick(ts) {
      if (start === null) { start = ts; }
      var el = ts - start, k = Math.min(1, el / T);
      fill.style.width = (k * 100).toFixed(2) + '%';
      cnt.textContent = String(Math.max(0, Math.ceil((T - el) / 1000)));
      if (k < 1) { win.requestAnimationFrame(tick); return; }
      cnt.textContent = '0';
      card.querySelector('strong').textContent = 'Ready';
      var b = slEl('button', 'kt-btn', 'Next');
      b.type = 'button';
      b.addEventListener('click', function () { b.disabled = true; b.textContent = 'Loading...'; slNext(kt); });
      act.appendChild(b);
    }
    win.requestAnimationFrame(tick);
  }
  function slHeaderStep(kt, article) {
    if ($('.kt-sl-bar')) { return; }
    var pos = kt.k - kt.n + 1;
    var bar = slEl('div', 'kt-sl-bar',
      '<div class="kt-sl-head"><span class="kt-sl-tag">Post ' + pos + ' of ' + kt.k + '</span>' +
      '<span class="kt-sl-label">Preparing your link</span><span class="kt-sl-num">' + kt.t + '</span></div>' +
      '<div class="kt-sl-track"><i class="kt-sl-fill"></i></div><div class="kt-sl-act"></div>');
    article.parentNode.insertBefore(bar, article);
    var fill = bar.querySelector('.kt-sl-fill');
    var num = bar.querySelector('.kt-sl-num');
    var label = bar.querySelector('.kt-sl-label');
    var act = bar.querySelector('.kt-sl-act');
    var start = null, T = kt.t * 1000;
    function tick(ts) {
      if (start === null) { start = ts; }
      var el = ts - start, k = Math.min(1, el / T);
      fill.style.width = (k * 100).toFixed(2) + '%';
      if (k < 1) { num.textContent = String(Math.max(1, Math.ceil((T - el) / 1000))); win.requestAnimationFrame(tick); return; }
      num.textContent = '\u2713';
      label.textContent = 'Ready to continue';
      var b = slEl('button', 'kt-btn', 'Continue');
      b.type = 'button';
      b.addEventListener('click', function () { b.disabled = true; slFooterStep(kt); });
      act.appendChild(b);
    }
    win.requestAnimationFrame(tick);
  }
  function initSaveLink() {
    var kt = slRead();
    if (!kt) { return; }
    var article = $('#single-content');
    if (article) { slHeaderStep(kt, article); return; }
    /* not a post yet: open a random post first */
    slRandomPost(function (p) {
      if (p) { slGo(p, kt); } else { win.location.href = kt.u; }
    });
  }

  ready(function () {
    var yr = $('[data-kt="year"]');
    if (yr) { yr.textContent = new Date().getFullYear(); }
    initDark();
    initChrome();
    lazy(doc);
    initInlineSlots();
    initAlsoRead();
    sizeBodyImages();
    initPosts();
    initPagination();
    initTOC();
    initPostImages();
    initComments();
    initContact();
    markActive();
    initTyped();
    initPostNav();
    initSitemap();
    initAdmin();
    initPageTitle();
    initNoscriptImages();
    initUpdated();
    hardenLinks();
    initSaveLink();
    if ('requestIdleCallback' in win) { win.requestIdleCallback(initAnalytics); } else { setTimeout(initAnalytics, 2000); }
  });
})(window, document);
