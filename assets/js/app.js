(function () {
  var STORAGE_TRANSLATION = 'selectedTranslation';
  var STORAGE_ROMAN = 'useRomanNumerals';
  var STORAGE_DARK = 'darkMode';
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
      return localStorage.getItem(STORAGE_ROMAN) === 'true';
    } catch (e) {
      return false;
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
    if (meta) meta.content = value ? '#111111' : '#ffffff';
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
      if (window.location.hash) {
        var target = document.querySelector(window.location.hash);
        if (target) target.scrollIntoView();
      }
    });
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

  function resetPlayButtons() {
    document.querySelectorAll('.play-btn.playing').forEach(function (btn) {
      btn.classList.remove('playing');
      btn.querySelector('.play-label').textContent = 'Listen';
      btn.setAttribute('aria-label', 'Play audio');
    });
  }

  function initPlayer() {
    var audio = document.getElementById('chapter-audio');
    if (!audio) return;
    audio.addEventListener('ended', resetPlayButtons);
    audio.addEventListener('pause', resetPlayButtons);
    audio.addEventListener('error', function () {
      resetPlayButtons();
      audio.removeAttribute('src');
      audio.removeAttribute('data-current');
    });
    document.querySelectorAll('.play-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var src = btn.getAttribute('data-audio');
        if (!src) return;
        if (audio.getAttribute('data-current') === src && !audio.paused) {
          audio.pause();
          resetPlayButtons();
          return;
        }
        resetPlayButtons();
        audio.src = src;
        audio.setAttribute('data-current', src);
        audio.play().catch(function () {
          resetPlayButtons();
          audio.removeAttribute('data-current');
        });
        btn.classList.add('playing');
        btn.querySelector('.play-label').textContent = 'Pause';
        btn.setAttribute('aria-label', 'Pause audio');
      });
    });
  }

  function init() {
    applyNumerals();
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
