(function () {
  var STORAGE_TRANSLATION = 'selectedTranslation';
  var STORAGE_ROMAN = 'useRomanNumerals';
  var STORAGE_DARK = 'darkMode';
  var STORAGE_FONT = 'readingFont';
  var STORAGE_SIZE = 'textSize';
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

  function initReadingSettings() {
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
    var jump = function () {
      if (!holding) return;
      if (bar) document.documentElement.style.setProperty('--bar', bar.offsetHeight + 'px');
      target.scrollIntoView();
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
    ['timeupdate', 'loadedmetadata', 'durationchange'].forEach(function (type) {
      audio.addEventListener(type, showProgress);
    });
    audio.addEventListener('ended', function () {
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
