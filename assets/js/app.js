(function () {
  var STORAGE_TRANSLATION = 'selectedTranslation';
  var STORAGE_ROMAN = 'useRomanNumerals';
  var STORAGE_DARK = 'darkMode';
  var STORAGE_FONT = 'readingFont';
  var STORAGE_SIZE = 'textSize';
  var STORAGE_FOLLOW = 'followAlong';
  var DEFAULT_FONT = 'cormorant';
  var DEFAULT_SIZE = 2;
  var DEFAULT_TRANSLATION = 'William Abbott Oldfather';

  var AUDIO_SLUGS = {
    'William Abbott Oldfather': 'william-abbott-oldfather'
  };
  var AUDIO_MARK = '(with audio)';

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function chapterAudioUrl(slug, index) {
    return 'assets/audio/' + slug + '/' + pad2(index + 1) + '.mp3';
  }

  function getTranslation() {
    try {
      return localStorage.getItem(STORAGE_TRANSLATION) || DEFAULT_TRANSLATION;
    } catch (e) {
      return DEFAULT_TRANSLATION;
    }
  }

  function getRoman() {
    try {
      return localStorage.getItem(STORAGE_ROMAN) !== 'false';
    } catch (e) {
      return true;
    }
  }

  function setRoman(value) {
    try {
      localStorage.setItem(STORAGE_ROMAN, value ? 'true' : 'false');
    } catch (e) {}
    document.documentElement.classList.toggle('roman', value);
  }

  function getDark() {
    try {
      return localStorage.getItem(STORAGE_DARK) === 'true';
    } catch (e) {
      return false;
    }
  }

  function setDark(value) {
    try {
      localStorage.setItem(STORAGE_DARK, value ? 'true' : 'false');
    } catch (e) {}
    document.documentElement.classList.toggle('dark', value);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = value ? '#1e1d1b' : '#e9e6df';
  }

  function getFont() {
    try {
      return localStorage.getItem(STORAGE_FONT) || DEFAULT_FONT;
    } catch (e) {
      return DEFAULT_FONT;
    }
  }

  function setFont(value) {
    try {
      localStorage.setItem(STORAGE_FONT, value);
    } catch (e) {}
    document.documentElement.dataset.font = value;
  }

  function getSize() {
    try {
      var n = parseInt(localStorage.getItem(STORAGE_SIZE), 10);
      return n >= 0 && n <= 5 ? n : DEFAULT_SIZE;
    } catch (e) {
      return DEFAULT_SIZE;
    }
  }

  function setSize(value) {
    try {
      localStorage.setItem(STORAGE_SIZE, String(value));
    } catch (e) {}
    document.documentElement.dataset.size = String(value);
  }

  function getFollow() {
    try {
      return localStorage.getItem(STORAGE_FOLLOW) !== 'false';
    } catch (e) {
      return true;
    }
  }

  function initReadingSettings() {
    var followToggle = document.getElementById('follow-toggle');
    if (followToggle) {
      followToggle.checked = getFollow();
      followToggle.addEventListener('change', function () {
        try {
          localStorage.setItem(STORAGE_FOLLOW, followToggle.checked ? 'true' : 'false');
        } catch (e) {}
      });
    }

    var radios = document.querySelectorAll('input[name="reading-font"]');
    var range = document.getElementById('size-range');
    var current = getFont();
    Array.prototype.forEach.call(radios, function (radio) {
      radio.checked = radio.value === current;
      radio.addEventListener('change', function () {
        if (radio.checked) setFont(radio.value);
      });
    });
    if (range) {
      range.value = getSize();
      range.addEventListener('input', function () {
        setSize(parseInt(range.value, 10));
      });
    }
  }

  function romanize(number) {
    var romanNumbers = ['M', 'CM', 'D', 'CD', 'C', 'XC', 'L', 'XL', 'X', 'IX', 'V', 'IV', 'I'];
    var romanValues = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
    var romanized = '';
    for (var i = 0; i < romanValues.length; i++) {
      while (number >= romanValues[i]) {
        number -= romanValues[i];
        romanized += romanNumbers[i];
      }
    }
    return romanized;
  }

  function applyNumerals() {
    var useRoman = getRoman();
    document.querySelectorAll('.chapter-number').forEach(function (el) {
      var n = parseInt(el.getAttribute('data-num'), 10);
      if (!n) return;
      el.textContent = useRoman ? romanize(n) : pad2(n);
    });
  }

  var translationPromise = null;

  function loadTranslations() {
    if (translationPromise) return translationPromise;
    translationPromise = fetch(document.querySelector('meta[name="translations-url"]').content)
      .then(function (r) { return r.json(); })
      .catch(function () { return []; });
    return translationPromise;
  }

  function applyContent() {
    loadTranslations().then(function (data) {
      var selected = getTranslation();
      var translation = data.filter(function (t) { return t.title === selected; })[0] || data[0];
      if (!translation) return;
      var texts = translation.chapters || [];
      var page = document.getElementById('content-page');
      var slug = AUDIO_SLUGS[translation.title] || '';
      if (page) page.classList.toggle('show-audio', !!slug);
      document.querySelectorAll('.chapter').forEach(function (sec) {
        var idx = parseInt(sec.getAttribute('data-index'), 10);
        var textEl = sec.querySelector('.text');
        if (textEl && texts[idx] != null) {
          textEl.textContent = texts[idx];
        }
        var play = sec.querySelector('.play-btn');
        if (play) {
          play.setAttribute('data-audio', slug ? chapterAudioUrl(slug, idx) : '');
        }
      });
      pinToHash();
    });
  }

  /* Search. Text is folded (lower case, no accents, no apostrophes, curly
     quotes made straight, runs of whitespace made one space) so "επικτητος"
     finds "Ἐπίκτητος" and "dont" finds "don't". `map` points each folded
     character back to its place in the original text. */
  function fold(text) {
    var out = '';
    var map = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (/\s/.test(ch)) {
        if (out.length && out[out.length - 1] === ' ') continue;
        out += ' ';
        map.push(i);
        continue;
      }
      var f = ch.normalize('NFD').replace(/[\u0300-\u036f\u0345]/g, '').toLowerCase()
        .replace(/['\u2018\u2019\u02bc]/g, '').replace(/[\u201c\u201d]/g, '"');
      for (var j = 0; j < f.length; j++) {
        out += f[j];
        map.push(i);
      }
    }
    return { text: out, map: map };
  }

  function foldQuery(q) {
    return fold(q.trim()).text;
  }

  // Every match of the folded query in the text, as [start, end) in the original
  function findAll(text, query) {
    var folded = fold(text);
    var hits = [];
    if (!query) return hits;
    var at = folded.text.indexOf(query);
    while (at !== -1) {
      hits.push([folded.map[at], folded.map[at + query.length - 1] + 1]);
      at = folded.text.indexOf(query, at + query.length);
    }
    return hits;
  }

  var SNIPPET = 70;

  function snippet(text, hit) {
    var from = Math.max(0, hit[0] - SNIPPET);
    var to = Math.min(text.length, hit[1] + SNIPPET);
    if (from > 0) {
      var space = text.indexOf(' ', from);
      if (space !== -1 && space < hit[0]) from = space + 1;
    }
    if (to < text.length) {
      var back = text.lastIndexOf(' ', to);
      if (back > hit[1]) to = back;
    }
    var frag = document.createDocumentFragment();
    var clean = function (t) { return t.replace(/\s+/g, ' '); };
    frag.appendChild(document.createTextNode((from > 0 ? '…' : '') + clean(text.slice(from, hit[0]))));
    var mark = document.createElement('mark');
    mark.textContent = clean(text.slice(hit[0], hit[1]));
    frag.appendChild(mark);
    frag.appendChild(document.createTextNode(clean(text.slice(hit[1], to)) + (to < text.length ? '…' : '')));
    return frag;
  }

  var MAX_RESULTS = 100;

  function initSearch() {
    var input = document.getElementById('search-input');
    if (!input) return;
    var clear = document.getElementById('search-clear');
    var list = document.getElementById('search-results');
    var count = document.getElementById('search-count');
    var toc = document.getElementById('home-grid');
    var titles = Array.prototype.map.call(toc.querySelectorAll('.title'), function (el) { return el.textContent; });
    var contentUrl = toc.querySelector('a').getAttribute('href').split('#')[0];
    var texts = [];
    var timer = null;

    function row(index, body, href) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = href;
      var num = document.createElement('span');
      num.className = 'num';
      num.textContent = numeral(index + 1);
      var main = document.createElement('span');
      main.className = 'result-main';
      var title = document.createElement('span');
      title.className = 'result-title';
      title.textContent = titles[index];
      main.appendChild(title);
      if (body) {
        var snip = document.createElement('span');
        snip.className = 'result-snippet';
        snip.appendChild(body);
        main.appendChild(snip);
      }
      a.appendChild(num);
      a.appendChild(main);
      li.appendChild(a);
      return li;
    }

    function run() {
      var raw = input.value;
      var query = foldQuery(raw);
      clear.hidden = !raw;
      var url = new URL(window.location.href);
      if (raw.trim()) url.searchParams.set('q', raw.trim()); else url.searchParams.delete('q');
      history.replaceState(history.state, '', url);
      list.textContent = '';
      if (query.length < 2) {
        list.hidden = true;
        count.hidden = true;
        toc.hidden = false;
        return;
      }
      var total = 0;
      var chapters = 0;
      var q = encodeURIComponent(raw.trim());
      titles.forEach(function (title, i) {
        var hits = findAll(texts[i] || '', query);
        var titleHit = findAll(title, query).length > 0;
        if (!hits.length && !titleHit) return;
        chapters++;
        if (titleHit && !hits.length) {
          total++;
          if (list.children.length < MAX_RESULTS) list.appendChild(row(i, null, contentUrl + '#chapter-' + i));
        }
        hits.forEach(function (hit, n) {
          total++;
          if (list.children.length >= MAX_RESULTS) return;
          list.appendChild(row(i, snippet(texts[i], hit), contentUrl + '?q=' + q + '&n=' + n + '#chapter-' + i));
        });
      });
      count.hidden = false;
      count.textContent = total
        ? total + (total === 1 ? ' match' : ' matches') + ' in ' + chapters + (chapters === 1 ? ' chapter' : ' chapters') +
          (total > MAX_RESULTS ? ', first ' + MAX_RESULTS + ' shown' : '')
        : 'No matches';
      list.hidden = !total;
      toc.hidden = true;
    }

    loadTranslations().then(function (data) {
      var selected = getTranslation();
      var translation = data.filter(function (t) { return t.title === selected; })[0] || data[0];
      texts = (translation && translation.chapters) || [];
      var initial = new URL(window.location.href).searchParams.get('q');
      if (initial) input.value = initial;
      if (input.value) run();
    });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(run, 120);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') input.blur();
      if (e.key === 'Escape') { input.value = ''; run(); }
    });
    clear.addEventListener('click', function () {
      input.value = '';
      run();
      input.focus();
    });
  }

  // The search hit a result linked to (?q=...&n=...), as a Range in its chapter
  function searchHitRange() {
    var params = new URL(window.location.href).searchParams;
    var q = params.get('q');
    var hash = window.location.hash;
    var section = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!q || !section) return null;
    var textEl = section.querySelector('.text');
    var node = textEl && textEl.firstChild;
    if (!node) return null;
    var hit = findAll(node.data, foldQuery(q))[parseInt(params.get('n'), 10) || 0];
    if (!hit) return null;
    var range = document.createRange();
    range.setStart(node, hit[0]);
    range.setEnd(node, hit[1]);
    return range;
  }

  function highlight(name, range) {
    if (!window.CSS || !CSS.highlights || !window.Highlight) return;
    if (range) CSS.highlights.set(name, new Highlight(range));
    else CSS.highlights.delete(name);
  }

  /* Opening a chapter: jump to it once its text is in, then hold it under the
     top bar while web fonts finish loading and the chapters above re-wrap.
     Chrome does this by itself (scroll anchoring); Safari doesn't, which left
     the chapter too high or too low. Holding stops as soon as the reader
     scrolls, or after a few seconds. */
  function pinToHash() {
    var hash = window.location.hash;
    var target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    var holding = true;
    var bar = document.querySelector('.appbar');
    var hit = searchHitRange();
    highlight('search-hit', hit);
    var jump = function () {
      if (!holding) return;
      if (bar) document.documentElement.style.setProperty('--bar', bar.offsetHeight + 'px');
      if (hit) {
        var rect = hit.getBoundingClientRect();
        window.scrollTo(0, window.scrollY + rect.top - window.innerHeight * 0.35);
      } else {
        target.scrollIntoView();
      }
    };
    var release = function () {
      holding = false;
    };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (type) {
      window.addEventListener(type, release, { once: true, passive: true });
    });
    setTimeout(release, 4000);
    jump();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(jump);
    if (window.ResizeObserver) {
      var observer = new ResizeObserver(jump);
      observer.observe(document.getElementById('content-page'));
      setTimeout(function () { observer.disconnect(); }, 4000);
    }
  }

  function initSettings(translations) {
    var select = document.getElementById('translation-select');
    var sourceBtn = document.getElementById('translation-source');
    var romanToggle = document.getElementById('roman-toggle');
    var darkToggle = document.getElementById('dark-toggle');
    var devBtn = document.getElementById('dev-website');

    if (select) {
      translations.forEach(function (t) {
        var opt = document.createElement('option');
        opt.value = t.title;
        opt.textContent = AUDIO_SLUGS[t.title] ? t.title + ' ' + AUDIO_MARK : t.title;
        select.appendChild(opt);
      });
      select.value = getTranslation();
      select.addEventListener('change', function () {
        try {
          localStorage.setItem(STORAGE_TRANSLATION, select.value);
        } catch (e) {}
        var url = translations.filter(function (t) { return t.title === select.value; })[0];
        if (sourceBtn) sourceBtn.dataset.url = url ? url.url : '';
      });
    }

    if (sourceBtn) {
      var current = translations.filter(function (t) { return t.title === getTranslation(); })[0];
      sourceBtn.dataset.url = current ? current.url : '';
      sourceBtn.addEventListener('click', function () {
        if (sourceBtn.dataset.url) window.open(sourceBtn.dataset.url, '_blank');
      });
    }

    if (romanToggle) {
      romanToggle.checked = getRoman();
      romanToggle.addEventListener('change', function () {
        setRoman(romanToggle.checked);
      });
    }

    if (darkToggle) {
      darkToggle.checked = getDark();
      darkToggle.addEventListener('change', function () {
        setDark(darkToggle.checked);
      });
    }

    if (devBtn) {
      devBtn.addEventListener('click', function () {
        window.open('https://github.com/Coedice/enchiridion', '_blank');
      });
    }
  }

  /* The player: a bar along the bottom of the reading page, like a music
     app's. Listen on a chapter starts it; the bar scrubs, skips 10 seconds
     either way, pauses, and carries on into the next chapter when one ends. */
  var SKIP = 10;

  function clock(seconds) {
    if (!isFinite(seconds) || seconds < 0) seconds = 0;
    var m = Math.floor(seconds / 60);
    var s = Math.floor(seconds % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function numeral(n) {
    return getRoman() ? romanize(n) : pad2(n);
  }

  function initPlayer() {
    var audio = document.getElementById('chapter-audio');
    var bar = document.getElementById('player');
    if (!audio || !bar) return;
    var toggle = document.getElementById('player-toggle');
    var seek = document.getElementById('player-seek');
    var elapsed = document.getElementById('player-time');
    var total = document.getElementById('player-duration');
    var num = document.getElementById('player-num');
    var name = document.getElementById('player-name');
    var current = null; // the chapter <section> being played
    var dragging = false;

    /* Follow along: underline the word being read. Word start times (in
       centiseconds) come from assets/data/timings/<slug>.json, one list per
       chapter, one entry per /\S+/ run of the chapter's text. If the counts
       don't match the text on screen, follow-along stays off rather than
       marking the wrong words. */
    var timingsCache = {};
    var follow = null;
    var lastUserScroll = 0;
    var frame = 0;

    function loadTimings(slug) {
      if (!timingsCache[slug]) {
        timingsCache[slug] = fetch('assets/data/timings/' + slug + '.json')
          .then(function (r) { return r.ok ? r.json() : null; })
          .catch(function () { return null; });
      }
      return timingsCache[slug];
    }

    function stopFollow() {
      follow = null;
      highlight('reading', null);
      cancelAnimationFrame(frame);
    }

    function prepareFollow(section) {
      stopFollow();
      if (!getFollow()) return;
      var src = buttonOf(section).getAttribute('data-audio');
      var slug = (src.match(/audio\/([^/]+)\//) || [])[1];
      var node = section.querySelector('.text').firstChild;
      if (!slug || !node) return;
      var index = parseInt(section.getAttribute('data-index'), 10);
      loadTimings(slug).then(function (data) {
        if (!data || section !== current) return;
        var offsets = [];
        var re = /\S+/g;
        var m;
        while ((m = re.exec(node.data))) offsets.push([m.index, m.index + m[0].length]);
        var starts = data.starts[index];
        if (!starts || starts.length !== offsets.length) return;
        follow = { section: section, node: node, offsets: offsets, starts: starts, word: -1 };
        tick();
        if (!audio.paused) loop();
      });
    }

    function wordAt(cs) {
      var starts = follow.starts;
      var lo = 0;
      var hi = starts.length - 1;
      while (lo < hi) {
        var mid = (lo + hi + 1) >> 1;
        if (starts[mid] <= cs) lo = mid; else hi = mid - 1;
      }
      return lo;
    }

    function keepInView(range) {
      if (audio.paused || Date.now() - lastUserScroll < 3000) return;
      var rect = range.getBoundingClientRect();
      var appbar = document.querySelector('.appbar');
      var top = (appbar ? appbar.offsetHeight : 0) + 12;
      var bottom = window.innerHeight - bar.offsetHeight - 16;
      if (rect.top < top || rect.bottom > bottom) {
        window.scrollTo({ top: window.scrollY + rect.top - window.innerHeight * 0.3, behavior: 'smooth' });
      }
    }

    function tick() {
      if (!follow || follow.section !== current) return;
      var word = wordAt(Math.round((audio.currentTime || 0) * 100));
      if (word === follow.word) return;
      follow.word = word;
      var range = document.createRange();
      range.setStart(follow.node, follow.offsets[word][0]);
      range.setEnd(follow.node, follow.offsets[word][1]);
      highlight('reading', range);
      keepInView(range);
    }

    function loop() {
      cancelAnimationFrame(frame);
      var step = function () {
        tick();
        if (follow && !audio.paused) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }

    ['wheel', 'touchmove'].forEach(function (type) {
      window.addEventListener(type, function () { lastUserScroll = Date.now(); }, { passive: true });
    });
    window.addEventListener('keydown', function (e) {
      if (/^(Arrow|Page|Home|End| )/.test(e.key)) lastUserScroll = Date.now();
    });

    // Tap a word in the chapter that's playing to hear it from there
    document.querySelectorAll('.chapter .text').forEach(function (textEl) {
      textEl.addEventListener('click', function (e) {
        if (!follow || textEl.parentNode !== follow.section) return;
        var sel = window.getSelection();
        if (sel && !sel.isCollapsed) return;
        var node = null;
        var offset = 0;
        if (document.caretPositionFromPoint) {
          var pos = document.caretPositionFromPoint(e.clientX, e.clientY);
          if (pos) { node = pos.offsetNode; offset = pos.offset; }
        } else if (document.caretRangeFromPoint) {
          var r = document.caretRangeFromPoint(e.clientX, e.clientY);
          if (r) { node = r.startContainer; offset = r.startOffset; }
        }
        if (node !== follow.node) return;
        var word = 0;
        while (word < follow.offsets.length - 1 && follow.offsets[word][1] < offset) word++;
        audio.currentTime = follow.starts[word] / 100;
        lastUserScroll = 0;
        if (audio.paused) play(); else tick();
      });
    });

    function buttonOf(section) {
      return section && section.querySelector('.play-btn');
    }

    function showProgress() {
      var duration = audio.duration || 0;
      seek.max = duration || 0;
      if (!dragging) seek.value = audio.currentTime || 0;
      var shown = dragging ? parseFloat(seek.value) : audio.currentTime;
      elapsed.textContent = clock(shown);
      total.textContent = clock(duration);
      bar.style.setProperty('--progress', duration ? (shown / duration) * 100 + '%' : '0%');
    }

    function showState() {
      var playing = !audio.paused && !audio.ended;
      bar.classList.toggle('playing', playing);
      toggle.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      document.querySelectorAll('.play-btn').forEach(function (btn) {
        var on = playing && current && btn === buttonOf(current);
        btn.classList.toggle('playing', !!on);
        btn.querySelector('.play-label').textContent = on ? 'Pause' : 'Listen';
        btn.setAttribute('aria-label', on ? 'Pause audio' : 'Play audio');
      });
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      }
    }

    function play() {
      audio.play().catch(showState);
    }

    function start(section) {
      var btn = buttonOf(section);
      var src = btn && btn.getAttribute('data-audio');
      if (!src) return;
      current = section;
      var n = parseInt(section.getAttribute('data-index'), 10) + 1;
      var title = section.querySelector('.title').textContent;
      num.setAttribute('data-num', n);
      num.textContent = numeral(n);
      name.textContent = title;
      audio.src = src;
      prepareFollow(section);
      bar.hidden = false;
      document.body.classList.add('has-player');
      showProgress();
      play();
      if ('mediaSession' in navigator && window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: numeral(n) + ' ' + title,
          artist: 'Epictetus',
          album: 'Enchiridion',
          artwork: [{ src: 'assets/images/app_icon_512.png', sizes: '512x512', type: 'image/png' }]
        });
      }
    }

    function skip(by) {
      if (!current) return;
      var to = (audio.currentTime || 0) + by;
      audio.currentTime = Math.max(0, Math.min(to, audio.duration || to));
      showProgress();
    }

    function togglePlay() {
      if (!current) return;
      if (audio.paused) play(); else audio.pause();
    }

    document.querySelectorAll('.play-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var section = btn.closest('.chapter');
        if (section === current) togglePlay();
        else start(section);
      });
    });
    toggle.addEventListener('click', togglePlay);
    document.getElementById('player-back').addEventListener('click', function () { skip(-SKIP); });
    document.getElementById('player-forward').addEventListener('click', function () { skip(SKIP); });
    document.getElementById('player-title').addEventListener('click', function () {
      if (current) current.scrollIntoView({ behavior: 'smooth' });
    });

    seek.addEventListener('input', function () {
      dragging = true;
      showProgress();
    });
    seek.addEventListener('change', function () {
      audio.currentTime = parseFloat(seek.value) || 0;
      dragging = false;
      showProgress();
    });

    ['play', 'pause', 'playing'].forEach(function (type) {
      audio.addEventListener(type, showState);
    });
    audio.addEventListener('playing', function () {
      if (follow) loop();
    });
    audio.addEventListener('seeked', tick);
    audio.addEventListener('timeupdate', function () {
      if (audio.paused) tick();
    });
    ['timeupdate', 'loadedmetadata', 'durationchange'].forEach(function (type) {
      audio.addEventListener(type, showProgress);
    });
    audio.addEventListener('ended', function () {
      stopFollow();
      var next = current && current.nextElementSibling;
      if (next && buttonOf(next) && buttonOf(next).getAttribute('data-audio')) start(next);
      else showState();
    });
    audio.addEventListener('error', function () {
      showState();
    });

    if ('mediaSession' in navigator) {
      var actions = {
        play: play,
        pause: function () { audio.pause(); },
        seekbackward: function () { skip(-SKIP); },
        seekforward: function () { skip(SKIP); },
        seekto: function (e) { audio.currentTime = e.seekTime; showProgress(); }
      };
      Object.keys(actions).forEach(function (action) {
        try { navigator.mediaSession.setActionHandler(action, actions[action]); } catch (e) {}
      });
    }
  }

  function init() {
    applyNumerals();
    initReadingSettings();
    initSearch();
    initPlayer();
    loadTranslations().then(function (data) {
      if (document.getElementById('content-page')) {
        applyContent();
      }
      if (document.getElementById('translation-select')) {
        initSettings(data);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
