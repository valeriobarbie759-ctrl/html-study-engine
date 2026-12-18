(function() {
  var boot = window.__V20_BOOT__;
  if (!boot) return;

  var BANK_PREFIX = boot.bankPrefix;
  var BANK_TITLE = boot.bankTitle;
  var META_KEY = boot.metaKey;
  var rawGet = boot.rawGet;
  var rawSet = boot.rawSet;
  var rawRemove = boot.rawRemove;

  var pendingPayload = null;

  function safeParse(str, fallback) {
    if (!str || typeof str !== 'string') return fallback;
    try { return JSON.parse(str); } catch (_) { return fallback; }
  }

  function collectData() {
    try {
      if (typeof window.saveProgress === 'function') window.saveProgress();
    } catch (_) {}
    var data = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!k || k.indexOf(BANK_PREFIX) !== 0) continue;
      var rel = k.slice(BANK_PREFIX.length);
      if (rel === '__v20_progress_saved_at') continue;
      var val = rawGet(k);
      if (val !== null) data[rel] = val;
    }
    var storedTs = Number(rawGet(META_KEY) || '0') || 0;
    var savedAt = Math.max(storedTs, Date.now());
    return {
      v: 1,
      bankPrefix: BANK_PREFIX,
      title: BANK_TITLE,
      savedAt: savedAt,
      data: data
    };
  }

  function summarize(data) {
    var masteredSet = new Set();
    var trickySet = new Set();
    var answeredSet = new Set();

    var unified = safeParse(data['study_v13_unified_state_v2'], null);
    if (unified && typeof unified === 'object') {
      if (unified.mastered && typeof unified.mastered === 'object') {
        Object.keys(unified.mastered).forEach(function(id) {
          if (unified.mastered[id]) masteredSet.add(id);
        });
      }
      if (unified.tricky && typeof unified.tricky === 'object') {
        Object.keys(unified.tricky).forEach(function(id) {
          if (unified.tricky[id]) trickySet.add(id);
        });
      }
    }

    var mList = safeParse(data['masteredList'], null);
    if (Array.isArray(mList)) {
      mList.forEach(function(id) { if (id) masteredSet.add(String(id)); });
    }

    var trickyEng = safeParse(data['study_tricky_engine_v13'], null);
    if (trickyEng && typeof trickyEng === 'object') {
      ['manual', 'auto'].forEach(function(pool) {
        if (trickyEng[pool] && typeof trickyEng[pool] === 'object') {
          Object.keys(trickyEng[pool]).forEach(function(id) {
            if (trickyEng[pool][id]) trickySet.add(id);
          });
        }
      });
    }

    var rev = safeParse(data['reviewProgress_v5.3'], null);
    if (rev && typeof rev === 'object') {
      Object.keys(rev).forEach(function(cat) {
        var bucket = rev[cat];
        if (!bucket || typeof bucket !== 'object' || Array.isArray(bucket)) return;
        Object.keys(bucket).forEach(function(qid) {
          var item = bucket[qid];
          if (!item || typeof item !== 'object') return;
          if (item.locked || item.selected || item.answer || item.pairs ||
              (Array.isArray(item.order) && item.order.length) ||
              (Array.isArray(item.inputs) && item.inputs.some(Boolean)) ||
              (Array.isArray(item.revealed) && item.revealed.some(Boolean))) {
            answeredSet.add(cat + ':' + qid);
          }
        });
      });
    }

    return {
      mastered: masteredSet.size,
      tricky: trickySet.size,
      answered: answeredSet.size
    };
  }

  function buildExportHtml(payload) {
    var snap = window.__V20_PRISTINE_HTML__;
    if (!snap || typeof snap !== 'string') {
      throw new Error('页面源码快照未就绪，请刷新后再试');
    }
    rawSet(META_KEY, String(payload.savedAt));
    var safeJson = JSON.stringify(payload)
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
    var re = new RegExp('<script\\b(?=[^>]*\\bid="v20-embedded-progress")[^>]*>[\\s\\S]*?<\\/script>');
    var updated = snap.replace(re, function() {
      return '<script id="v20-embedded-progress" type="application/json">' + safeJson + '<' + '/script>';
    });
    if (updated === snap) {
      throw new Error('未找到内置进度占位节点');
    }
    return updated;
  }

  function bytesToBase64Url(bytes) {
    var bin = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    var b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function deflateBytes(bytes) {
    var cs = new CompressionStream('deflate-raw');
    var outPromise = new Response(cs.readable).arrayBuffer();
    var writer = cs.writable.getWriter();
    await writer.write(bytes);
    await writer.close();
    return new Uint8Array(await outPromise);
  }

  async function inflateBytes(bytes) {
    var ds = new DecompressionStream('deflate-raw');
    var outPromise = new Response(ds.readable).arrayBuffer();
    var writer = ds.writable.getWriter();
    await writer.write(bytes);
    await writer.close();
    return new Uint8Array(await outPromise);
  }

  async function encodeCode(payload) {
    var json = JSON.stringify(payload);
    var bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream === 'function') {
      try {
        var compressed = await deflateBytes(bytes);
        return 'STUDY1Z:' + bytesToBase64Url(compressed);
      } catch (_) {}
    }
    return 'STUDY1R:' + bytesToBase64Url(bytes);
  }

  async function decodeCode(str) {
    var clean = String(str || '').replace(/\s+/g, '');
    if (!clean) throw new Error('请先粘贴进度码');
    var bytes;
    if (clean.indexOf('STUDY1Z:') === 0) {
      if (typeof DecompressionStream !== 'function') {
        throw new Error('当前浏览器不支持解压进度码，请使用新版 Chrome 或 Edge');
      }
      bytes = await inflateBytes(base64UrlToBytes(clean.slice(8)));
    } else if (clean.indexOf('STUDY1R:') === 0) {
      bytes = base64UrlToBytes(clean.slice(8));
    } else {
      throw new Error('进度码格式无效（应以 STUDY1Z: 或 STUDY1R: 开头）');
    }
    var json = new TextDecoder().decode(bytes);
    var obj = JSON.parse(json);
    if (!obj || obj.v !== 1 || typeof obj.bankPrefix !== 'string' ||
        !obj.data || typeof obj.data !== 'object') {
      throw new Error('进度码内容损坏');
    }
    return obj;
  }

  function mergeRanges(a, b) {
    var list = (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []);
    var seen = {};
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var key = JSON.stringify(item);
      if (!seen[key]) {
        seen[key] = true;
        out.push(item);
      }
    }
    return out;
  }

  function mergeData(localData, importedData, localSavedAt, importedSavedAt) {
    var out = Object.assign({}, localData);
    var newerIsImported = (importedSavedAt || 0) >= (localSavedAt || 0);

    // 1. masteredList
    var lm = safeParse(localData['masteredList'], []);
    var im = safeParse(importedData['masteredList'], []);
    if ((Array.isArray(lm) && lm.length) || (Array.isArray(im) && im.length)) {
      var mSet = {};
      var mArr = [];
      (Array.isArray(lm) ? lm : []).concat(Array.isArray(im) ? im : []).forEach(function(id) {
        if (id && !mSet[id]) { mSet[id] = true; mArr.push(id); }
      });
      out['masteredList'] = JSON.stringify(mArr);
    }

    // 2. study_v13_unified_state_v2
    var lu = safeParse(localData['study_v13_unified_state_v2'], null);
    var iu = safeParse(importedData['study_v13_unified_state_v2'], null);
    if (lu || iu) {
      lu = lu || {};
      iu = iu || {};
      var uMastered = Object.assign({}, lu.mastered || {}, iu.mastered || {});
      var uTricky = Object.assign({}, lu.tricky || {});
      var iTricky = iu.tricky || {};
      Object.keys(iTricky).forEach(function(qid) {
        if (!uTricky[qid]) {
          uTricky[qid] = iTricky[qid];
        } else {
          var a = uTricky[qid];
          var b = iTricky[qid];
          var bSet = {};
          (a.blanks || []).concat(b.blanks || []).forEach(function(n) { bSet[n] = true; });
          uTricky[qid] = {
            source: a.source === 'manual' || b.source === 'manual' ? 'manual' : (a.source || b.source || 'auto'),
            streak: Math.max(a.streak || 0, b.streak || 0),
            blanks: Object.keys(bSet).map(Number).sort(function(x, y) { return x - y; }),
            ranges: mergeRanges(a.ranges, b.ranges)
          };
        }
      });
      var uLastStep = Object.assign({}, lu.lastSeenStep || {});
      Object.keys(iu.lastSeenStep || {}).forEach(function(k) {
        uLastStep[k] = Math.max(uLastStep[k] || 0, iu.lastSeenStep[k] || 0);
      });
      var uLastAt = Object.assign({}, lu.lastSeenAt || {});
      Object.keys(iu.lastSeenAt || {}).forEach(function(k) {
        uLastAt[k] = Math.max(uLastAt[k] || 0, iu.lastSeenAt[k] || 0);
      });
      out['study_v13_unified_state_v2'] = JSON.stringify({
        mastered: uMastered,
        tricky: uTricky,
        globalStep: Math.max(lu.globalStep || 0, iu.globalStep || 0),
        padRemaining: newerIsImported ? (iu.padRemaining ?? lu.padRemaining ?? 0) : (lu.padRemaining ?? iu.padRemaining ?? 0),
        lastSeenStep: uLastStep,
        lastSeenAt: uLastAt,
        spotQueue: newerIsImported ? (iu.spotQueue || lu.spotQueue || null) : (lu.spotQueue || iu.spotQueue || null)
      });
    }

    // 3. study_v13_unified_state_v2.pending
    var lp = safeParse(localData['study_v13_unified_state_v2.pending'], null);
    var ip = safeParse(importedData['study_v13_unified_state_v2.pending'], null);
    if (lp || ip) {
      out['study_v13_unified_state_v2.pending'] = JSON.stringify(Object.assign({}, ip || {}, lp || {}));
    }

    // 4. study_tricky_engine_v13
    var lte = safeParse(localData['study_tricky_engine_v13'], null);
    var ite = safeParse(importedData['study_tricky_engine_v13'], null);
    if (lte || ite) {
      lte = lte || {};
      ite = ite || {};
      var mergedTe = Object.assign({}, newerIsImported ? lte : ite, newerIsImported ? ite : lte);
      mergedTe.manual = Object.assign({}, lte.manual || {}, ite.manual || {});
      mergedTe.auto = Object.assign({}, lte.auto || {}, ite.auto || {});
      out['study_tricky_engine_v13'] = JSON.stringify(mergedTe);
    }

    // 5. reviewProgress_v5.3
    var lr = safeParse(localData['reviewProgress_v5.3'], null);
    var ir = safeParse(importedData['reviewProgress_v5.3'], null);
    if (lr || ir) {
      lr = lr || {};
      ir = ir || {};
      var mergedRev = Object.assign({}, newerIsImported ? lr : ir, newerIsImported ? ir : lr);
      var cats = {};
      Object.keys(lr).concat(Object.keys(ir)).forEach(function(c) { cats[c] = true; });
      Object.keys(cats).forEach(function(cat) {
        var lb = lr[cat];
        var ib = ir[cat];
        if (lb && typeof lb === 'object' && !Array.isArray(lb) && ib && typeof ib === 'object' && !Array.isArray(ib)) {
          mergedRev[cat] = newerIsImported ? Object.assign({}, lb, ib) : Object.assign({}, ib, lb);
        }
      });
      out['reviewProgress_v5.3'] = JSON.stringify(mergedRev);
    }

    // 6. study_focus_last_qid_v13
    if (importedData['study_focus_last_qid_v13'] && (newerIsImported || !localData['study_focus_last_qid_v13'])) {
      out['study_focus_last_qid_v13'] = importedData['study_focus_last_qid_v13'];
    }

    // 7. Other keys: fill if missing in local
    Object.keys(importedData).forEach(function(k) {
      if (!(k in out)) out[k] = importedData[k];
    });

    return out;
  }

  function clearPrefixKeys() {
    var toRemove = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf(BANK_PREFIX) === 0) toRemove.push(k);
    }
    toRemove.forEach(function(k) { rawRemove(k); });
  }

  function applyImport(payload, mode, skipReload) {
    if (!payload || payload.bankPrefix !== BANK_PREFIX) {
      throw new Error('进度不匹配：这份进度属于「' + ((payload && payload.title) || '其他题库') + '」，不能导入当前题库');
    }
    var localSavedAt = Number(rawGet(META_KEY) || '0') || 0;
    var nextData;
    if (mode === 'merge') {
      var cur = collectData().data;
      nextData = mergeData(cur, payload.data || {}, localSavedAt, payload.savedAt || 0);
    } else {
      nextData = payload.data || {};
    }
    clearPrefixKeys();
    Object.keys(nextData).forEach(function(rk) {
      if (rk === '__v20_progress_saved_at') return;
      rawSet(BANK_PREFIX + rk, String(nextData[rk]));
    });
    rawSet(META_KEY, String(Math.max(payload.savedAt || 0, Date.now())));
    if (!skipReload) {
      location.reload();
    }
    return nextData;
  }

  function formatDateYmd(ts) {
    var d = new Date(ts || Date.now());
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + m + day;
  }

  function formatTimeLabel(ts) {
    if (!ts) return '未知时间';
    var d = new Date(ts);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    var h = String(d.getHours()).padStart(2, '0');
    var min = String(d.getMinutes()).padStart(2, '0');
    return m + '-' + day + ' ' + h + ':' + min;
  }

  function safeFilenameTitle(title) {
    return String(title || '复习题库').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '') || '复习题库';
  }

  function setMsg(text, kind) {
    var el = document.getElementById('v20-sync-msg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'v20-sync-msg' + (kind ? ' ' + kind : '');
  }

  function mountUI() {
    var pane = document.getElementById('pane-data');
    if (!pane || document.getElementById('v20-sync-zone')) return;

    var zone = document.createElement('div');
    zone.className = 'v20-sync-zone';
    zone.id = 'v20-sync-zone';
    zone.innerHTML =
      '<div class="v20-sync-head">' +
        '<span>跨设备同步（电脑 ⇄ 手机）</span>' +
        '<span class="v20-sync-badge">纯离线 · 防串库</span>' +
      '</div>' +
      '<div class="v20-sync-rows">' +
        '<div class="v20-sync-row">' +
          '<div class="v20-sync-meta">' +
            '<div class="v20-sync-title">导出带进度的网页 (.html)</div>' +
            '<div class="v20-sync-desc">发给手机直接点开即可续刷，不找文件</div>' +
          '</div>' +
          '<div class="v20-sync-actions">' +
            '<button type="button" class="v20-sync-btn primary" id="v20-export-html-btn">📥 导出网页</button>' +
          '</div>' +
        '</div>' +
        '<div class="v20-sync-row">' +
          '<div class="v20-sync-meta">' +
            '<div class="v20-sync-title">进度码互传（纯文本）</div>' +
            '<div class="v20-sync-desc">适合手机传回电脑或微信快速同步</div>' +
          '</div>' +
          '<div class="v20-sync-actions">' +
            '<button type="button" class="v20-sync-btn" id="v20-copy-code-btn">📋 复制进度码</button>' +
            '<button type="button" class="v20-sync-btn" id="v20-toggle-import-btn">📲 导入进度码</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="v20-code-fallback" id="v20-code-fallback" hidden>' +
        '<div class="v20-sync-desc" style="margin-bottom:6px">请长按全选下方进度码复制：</div>' +
        '<textarea class="v20-import-textarea" id="v20-code-fallback-input" readonly></textarea>' +
      '</div>' +
      '<div class="v20-import-box" id="v20-import-box" hidden>' +
        '<textarea class="v20-import-textarea" id="v20-import-input" placeholder="在此粘贴 STUDY1... 进度码"></textarea>' +
        '<div class="v20-import-bar">' +
          '<button type="button" class="v20-sync-btn primary" id="v20-parse-code-btn">解析并预览</button>' +
          '<button type="button" class="v20-sync-btn" id="v20-cancel-import-btn">取消</button>' +
        '</div>' +
        '<div class="v20-import-preview" id="v20-import-preview" hidden>' +
          '<div id="v20-preview-text"></div>' +
          '<div class="v20-import-bar">' +
            '<button type="button" class="v20-sync-btn primary" id="v20-apply-merge-btn">合并导入</button>' +
            '<button type="button" class="v20-sync-btn warn" id="v20-apply-overwrite-btn">覆盖导入</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="v20-sync-msg" id="v20-sync-msg"></div>';

    var dangerZone = pane.querySelector('.v13-danger-zone');
    if (dangerZone) pane.insertBefore(zone, dangerZone);
    else pane.appendChild(zone);

    ['v20-import-input', 'v20-code-fallback-input'].forEach(function(id) {
      var ta = document.getElementById(id);
      if (ta) {
        ta.addEventListener('keydown', function(e) { e.stopPropagation(); });
      }
    });

    document.getElementById('v20-export-html-btn').addEventListener('click', function() {
      try {
        var payload = collectData();
        var html = buildExportHtml(payload);
        var sum = summarize(payload.data);
        var fname = safeFilenameTitle(BANK_TITLE) + '-带进度-' + formatDateYmd(payload.savedAt) + '.html';
        var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = fname;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
        setMsg('已导出「' + fname + '」（已掌握 ' + sum.mastered + ' 题 · 易错 ' + sum.tricky + ' 题）', 'ok');
      } catch (err) {
        setMsg('导出失败：' + (err && err.message ? err.message : err), 'err');
      }
    });

    document.getElementById('v20-copy-code-btn').addEventListener('click', async function() {
      try {
        var payload = collectData();
        var code = await encodeCode(payload);
        var sum = summarize(payload.data);
        var fallback = document.getElementById('v20-code-fallback');
        var fallbackTa = document.getElementById('v20-code-fallback-input');
        var copied = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try {
            await navigator.clipboard.writeText(code);
            copied = true;
          } catch (_) {}
        }
        if (!copied && fallback && fallbackTa) {
          fallback.hidden = false;
          fallbackTa.value = code;
          fallbackTa.focus();
          fallbackTa.select();
          try { copied = document.execCommand('copy'); } catch (_) {}
        } else if (fallback) {
          fallback.hidden = true;
        }
        setMsg(
          (copied ? '已复制进度码到剪贴板' : '已生成进度码（请从下方文本框复制）') +
          '（' + code.length + ' 字符 · 已掌握 ' + sum.mastered + ' · 易错 ' + sum.tricky + '）',
          'ok'
        );
      } catch (err) {
        setMsg('生成进度码失败：' + (err && err.message ? err.message : err), 'err');
      }
    });

    document.getElementById('v20-toggle-import-btn').addEventListener('click', function() {
      var box = document.getElementById('v20-import-box');
      if (!box) return;
      box.hidden = !box.hidden;
      if (!box.hidden) {
        var inp = document.getElementById('v20-import-input');
        if (inp) inp.focus();
      }
    });

    document.getElementById('v20-cancel-import-btn').addEventListener('click', function() {
      pendingPayload = null;
      var box = document.getElementById('v20-import-box');
      var prev = document.getElementById('v20-import-preview');
      if (prev) prev.hidden = true;
      if (box) box.hidden = true;
      setMsg('', '');
    });

    document.getElementById('v20-parse-code-btn').addEventListener('click', async function() {
      var inp = document.getElementById('v20-import-input');
      var prev = document.getElementById('v20-import-preview');
      var prevText = document.getElementById('v20-preview-text');
      pendingPayload = null;
      if (prev) prev.hidden = true;
      try {
        var obj = await decodeCode(inp ? inp.value : '');
        if (obj.bankPrefix !== BANK_PREFIX) {
          throw new Error('进度不匹配：这份进度码属于「' + (obj.title || '其他题库') + '」，无法导入当前题库');
        }
        pendingPayload = obj;
        var sum = summarize(obj.data);
        if (prevText) {
          prevText.textContent = '识别到「' + (obj.title || BANK_TITLE) + '」进度（导出于 ' +
            formatTimeLabel(obj.savedAt) + '）：已掌握 ' + sum.mastered + ' 题、易错 ' +
            sum.tricky + ' 题、已作答 ' + sum.answered + ' 题。请选择导入方式：';
        }
        if (prev) prev.hidden = false;
        setMsg('解析成功，请确认合并或覆盖导入', 'ok');
      } catch (err) {
        setMsg(err && err.message ? err.message : String(err), 'err');
      }
    });

    document.getElementById('v20-apply-merge-btn').addEventListener('click', function() {
      if (!pendingPayload) return;
      try {
        applyImport(pendingPayload, 'merge');
      } catch (err) {
        setMsg(err && err.message ? err.message : String(err), 'err');
      }
    });

    document.getElementById('v20-apply-overwrite-btn').addEventListener('click', function() {
      if (!pendingPayload) return;
      try {
        applyImport(pendingPayload, 'overwrite');
      } catch (err) {
        setMsg(err && err.message ? err.message : String(err), 'err');
      }
    });
  }

  function showAutoImportedToast() {
    var info = window.__V20_AUTO_IMPORTED__;
    if (!info || !info.data) return;
    var sum = summarize(info.data);
    var toast = document.createElement('div');
    toast.className = 'v20-toast';
    toast.textContent = '已自动恢复网页内置进度：已掌握 ' + sum.mastered + ' 题 · 易错 ' + sum.tricky + ' 题';
    document.body.appendChild(toast);
    setTimeout(function() {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 4000);
  }

  window.addEventListener('load', function() {
    mountUI();
    showAutoImportedToast();
  });

  document.addEventListener('click', function(e) {
    if (e.target && e.target.closest('[data-action="openSettings"], #settings-modal')) {
      setTimeout(mountUI, 0);
    }
  }, true);

  window.StudyProgressSync = {
    collectData: collectData,
    summarize: summarize,
    buildExportHtml: buildExportHtml,
    encodeCode: encodeCode,
    decodeCode: decodeCode,
    applyImport: applyImport,
    getSavedAt: function() { return Number(rawGet(META_KEY) || '0') || 0; }
  };
})();
