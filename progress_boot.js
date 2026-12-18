(function() {
  var BANK_PREFIX = __V20_BANK_PREFIX__;
  var BANK_TITLE = __V20_BANK_TITLE__;
  var META_KEY = BANK_PREFIX + '__v20_progress_saved_at';

  var proto = Storage.prototype;
  var _get = proto.getItem;
  var _set = proto.setItem;
  var _remove = proto.removeItem;

  function rawGet(k) {
    try { return _get.call(localStorage, k); } catch (_) { return null; }
  }
  function rawSet(k, v) {
    try { _set.call(localStorage, k, String(v)); } catch (_) {}
  }
  function rawRemove(k) {
    try { _remove.call(localStorage, k); } catch (_) {}
  }

  // Auto-import embedded progress if newer than localStorage
  try {
    var embEl = document.getElementById('v20-embedded-progress');
    if (embEl) {
      var rawText = (embEl.textContent || '').trim();
      if (rawText && rawText !== 'null') {
        var obj = JSON.parse(rawText);
        if (obj && obj.v === 1 && obj.bankPrefix === BANK_PREFIX &&
            typeof obj.savedAt === 'number' && obj.savedAt > 0 &&
            obj.data && typeof obj.data === 'object') {
          var localSavedAt = Number(rawGet(META_KEY) || '0') || 0;
          if (obj.savedAt > localSavedAt) {
            var toRemove = [];
            for (var i = 0; i < localStorage.length; i++) {
              var key = localStorage.key(i);
              if (key && key.indexOf(BANK_PREFIX) === 0) toRemove.push(key);
            }
            for (var j = 0; j < toRemove.length; j++) {
              rawRemove(toRemove[j]);
            }
            var dataKeys = Object.keys(obj.data);
            for (var m = 0; m < dataKeys.length; m++) {
              var rk = dataKeys[m];
              if (rk === '__v20_progress_saved_at') continue;
              rawSet(BANK_PREFIX + rk, String(obj.data[rk]));
            }
            rawSet(META_KEY, String(obj.savedAt));
            window.__V20_AUTO_IMPORTED__ = { savedAt: obj.savedAt, data: obj.data };
          }
        }
      }
    }
  } catch (_) {}

  // Capture pristine HTML snapshot before DOMContentLoaded renderers mutate DOM
  document.addEventListener('DOMContentLoaded', function() {
    try {
      var body = document.body;
      var hadFocus = body && body.classList.contains('layout-focus');
      if (hadFocus) body.classList.remove('layout-focus');
      window.__V20_PRISTINE_HTML__ = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
      if (hadFocus) body.classList.add('layout-focus');
    } catch (_) {}
  }, { once: true });

  // Track real user-driven or post-boot localStorage writes to update savedAt
  var userInteracted = false;
  var bootDone = false;
  function markInteracted() { userInteracted = true; }
  ['pointerdown', 'click', 'keydown', 'touchend', 'change'].forEach(function(evt) {
    document.addEventListener(evt, markInteracted, { capture: true, passive: true });
  });
  window.addEventListener('load', function() {
    setTimeout(function() { bootDone = true; }, 700);
  }, { once: true });

  var IGNORED_SUFFIX = '__v20_progress_saved_at';
  var INIT_KEY = BANK_PREFIX + 'initialized';

  proto.setItem = function(k, v) {
    var track = (this === localStorage && typeof k === 'string' &&
      k.indexOf(BANK_PREFIX) === 0 && k !== META_KEY && k !== INIT_KEY &&
      k.slice(BANK_PREFIX.length) !== IGNORED_SUFFIX);
    var prev = track ? rawGet(k) : null;
    var res = _set.apply(this, arguments);
    if (track && (userInteracted || bootDone) && prev !== String(v)) {
      rawSet(META_KEY, String(Date.now()));
    }
    return res;
  };

  proto.removeItem = function(k) {
    var track = (this === localStorage && typeof k === 'string' &&
      k.indexOf(BANK_PREFIX) === 0 && k !== META_KEY && k !== INIT_KEY &&
      k.slice(BANK_PREFIX.length) !== IGNORED_SUFFIX);
    var prev = track ? rawGet(k) : null;
    var res = _remove.apply(this, arguments);
    if (track && (userInteracted || bootDone) && prev !== null) {
      rawSet(META_KEY, String(Date.now()));
    }
    return res;
  };

  window.__V20_BOOT__ = {
    bankPrefix: BANK_PREFIX,
    bankTitle: BANK_TITLE,
    metaKey: META_KEY,
    rawGet: rawGet,
    rawSet: rawSet,
    rawRemove: rawRemove
  };
})();
