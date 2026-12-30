// Cambridge Connect — Main Application Controller
(function () {
  'use strict';

  const { transliterateWord, KEYPADS } = window.CambridgeTranslit;
  const { normalizePhone, parseBulkTextLines, parseImportFile, guessColumnMapping, buildReportCsv } = window.CambridgeData;
  const Storage = window.CambridgeStorage;

  const PAGE_SIZE = 50;

  const DEFAULT_TEMPLATES = [
    {
      id: 'tpl_en_holiday',
      lang: 'EN',
      title: 'Holiday Notice',
      text: 'Dear {Name},\n\nPlease note that Cambridge School ({Group}) will remain closed tomorrow on account of a scheduled holiday. Regular classes will resume the next working day.\n\nRegards,\nCambridge Connect'
    },
    {
      id: 'tpl_en_ptm',
      lang: 'EN',
      title: 'PTM Reminder',
      text: 'Dear {Name},\n\nYou are cordially invited to the Parent-Teacher Meeting for *{Group}* this Saturday from *9:30 AM to 1:00 PM*.\n\nKindly attend on time.\nCambridge Connect'
    },
    {
      id: 'tpl_hi_holiday',
      lang: 'HI',
      title: 'अवकाश सूचना',
      text: 'प्रिय {Name},\n\nआपको सूचित किया जाता है कि कल *कैम्ब्रिज स्कूल ({Group})* में अवकाश रहेगा। कक्षाएं अगले कार्यदिवस पर सामान्य समय से चलेंगी।\n\nधन्यवाद,\nCambridge Connect'
    },
    {
      id: 'tpl_hi_ptm',
      lang: 'HI',
      title: 'पीटीएम आमंत्रण',
      text: 'नमस्ते {Name},\n\n*{Group}* की अभिभावक-शिक्षक बैठक (PTM) इस शनिवार सुबह *9:30 बजे से 1:00 बजे* तक निर्धारित है। कृपया समय पर उपस्थित रहें।\n\nसादर,\nCambridge Connect'
    },
    {
      id: 'tpl_pa_holiday',
      lang: 'PA',
      title: 'ਛੁੱਟੀ ਸੂਚਨਾ',
      text: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ {Name} ਜੀ,\n\nਆਪ ਜੀ ਨੂੰ ਸੂਚਿਤ ਕੀਤਾ ਜਾਂਦਾ ਹੈ ਕਿ ਕੱਲ੍ਹ *ਕੈਂਬਰਿਜ ਸਕੂਲ ({Group})* ਵਿੱਚ ਛੁੱਟੀ ਰਹੇਗੀ। ਅਗਲੇ ਕੰਮਕਾਜੀ ਦਿਨ ਕਲਾਸਾਂ ਆਪਣੇ ਸਹੀ ਸਮੇਂ ਤੇ ਲੱਗਣਗੀਆਂ।\n\nਧੰਨਵਾਦ,\nCambridge Connect'
    },
    {
      id: 'tpl_pa_ptm',
      lang: 'PA',
      title: 'ਮਾਪੇ-ਅਧਿਆਪਕ ਮਿਲਣੀ',
      text: 'ਪਿਆਰੇ {Name} ਜੀ,\n\n*{Group}* ਦੀ ਮਾਪੇ-ਅਧਿਆਪਕ ਮਿਲਣੀ (PTM) ਇਸ ਸ਼ਨੀਵਾਰ ਸਵੇਰੇ *9:30 ਵਜੇ ਤੋਂ 1:00 ਵਜੇ* ਤੱਕ ਹੋਵੇਗੀ। ਕਿਰਪਾ ਕਰਕੇ ਸਮੇਂ ਸਿਰ ਪਹੁੰਚੋ।\n\nਧੰਨਵਾਦ,\nCambridge Connect'
    }
  ];

  const state = {
    lang: 'en-IN',
    script: 'en',
    phonetic: true,
    keypadOpen: false,
    theme: 'light',
    message: DEFAULT_TEMPLATES[0].text,
    undoStack: [],
    customTemplates: [],
    mode: 'guided', // 'guided' | 'cloud_api'
    guidedTarget: 'web', // 'web' | 'app' | 'wame'
    guidedAdvance: 'auto10', // 'auto10' | 'manual'
    chimeEnabled: true,
    autoCopy: true,
    intervalSeconds: 10,
    jitterEnabled: false,
    defaultCountryCode: '91',
    apiConfig: {
      phoneNumberId: '',
      wabaId: '',
      version: 'v22.0',
      accessToken: '',
      messageType: 'template',
      templateName: '',
      templateLang: 'en_US',
      templateVars: ''
    },
    contacts: [],
    searchQuery: '',
    statusFilter: 'all',
    currentPage: 1,
    pendingSpreadsheetRows: null,
    campaign: {
      status: 'idle', // 'idle' | 'running' | 'paused'
      currentContactId: null,
      nextSendAt: 0,
      tickTimer: null,
      sendingInFlight: false,
      wakeLock: null
    }
  };

  // --- Speech Recognition State ---
  let recognition = null;
  let isListening = false;
  let manualMicStop = false;
  let speechErrorCount = 0;
  let paFallbackTried = false;

  // --- DOM Helpers ---
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, type) {
    const stack = $('toastStack');
    const div = document.createElement('div');
    div.className = 'toast' + (type === 'error' ? ' toast-error' : type === 'success' ? ' toast-success' : '');
    div.textContent = msg;
    stack.appendChild(div);
    setTimeout(() => {
      div.remove();
    }, 3600);
  }

  let saveTimer = null;
  function schedulePersistContacts() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      Storage.saveState('contacts', state.contacts);
    }, 250);
  }

  function persistSettings() {
    const draftSaved = $('draftSavedBadge');
    if (draftSaved) draftSaved.textContent = 'Saving...';
    Storage.saveState('settings', {
      lang: state.lang,
      script: state.script,
      phonetic: state.phonetic,
      theme: state.theme,
      message: state.message,
      customTemplates: state.customTemplates,
      mode: state.mode,
      guidedTarget: state.guidedTarget,
      guidedAdvance: state.guidedAdvance,
      chimeEnabled: state.chimeEnabled,
      autoCopy: state.autoCopy,
      intervalSeconds: state.intervalSeconds,
      jitterEnabled: state.jitterEnabled,
      defaultCountryCode: state.defaultCountryCode,
      apiConfig: state.apiConfig
    }).then(() => {
      if (draftSaved) draftSaved.textContent = 'Saved locally';
    });
  }

  // --- Personalization & WhatsApp Formatting ---
  function personalizeMessage(template, contact) {
    const c = contact || { name: 'Parent / Student', group: 'Class 10', custom1: 'Notice', displayPhone: '+919876543210', phone: '919876543210' };
    return String(template || '')
      .replace(/\{Name\}/gi, c.name || 'Friend')
      .replace(/\{Group\}/gi, c.group || '')
      .replace(/\{Custom1\}/gi, c.custom1 || '')
      .replace(/\{Phone\}/gi, c.displayPhone || c.phone || '');
  }

  function formatWhatsAppPreviewHtml(text) {
    let html = escapeHtml(text || '');
    html = html.replace(/\*([^\*\n]+)\*/g, '<strong>$1</strong>');
    html = html.replace(/_([^_\n]+)_/g, '<em>$1</em>');
    html = html.replace(/~([^~\n]+)~/g, '<s>$1</s>');
    return html || '<span style="opacity:.6">Your message preview will appear here...</span>';
  }

  function updateMessageMetaAndPreview() {
    const msg = $('messageInput').value;
    state.message = msg;
    const len = msg.length;
    $('charCountLabel').textContent = `${len} character${len === 1 ? '' : 's'}`;

    const encodedLen = encodeURIComponent(msg).length;
    const urlLabel = $('urlSafetyLabel');
    if (encodedLen > 3500) {
      urlLabel.textContent = 'Very long for wa.me URL (Cloud API OK; Guided mode also copies to clipboard)';
      urlLabel.className = 'url-safe-warn';
    } else {
      urlLabel.textContent = 'WhatsApp link length OK';
      urlLabel.className = 'url-safe-ok';
    }

    const idx = parseInt($('previewRecipientSelect').value, 10);
    const sampleContact = Number.isFinite(idx) && state.contacts[idx] ? state.contacts[idx] : null;
    const rendered = personalizeMessage(msg, sampleContact);
    $('waPreviewText').innerHTML = formatWhatsAppPreviewHtml(rendered);

    const now = new Date();
    $('waPreviewTime').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function pushUndoSnapshot() {
    const current = $('messageInput').value;
    if (state.undoStack[state.undoStack.length - 1] !== current) {
      state.undoStack.push(current);
      if (state.undoStack.length > 40) state.undoStack.shift();
    }
  }

  function insertTextAtCursor(insertion) {
    const el = $('messageInput');
    pushUndoSnapshot();
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const before = el.value.slice(0, start);
    const after = el.value.slice(end);
    el.value = before + insertion + after;
    const pos = start + insertion.length;
    el.setSelectionRange(pos, pos);
    el.focus();
    updateMessageMetaAndPreview();
    persistSettings();
  }

  function wrapSelection(marker) {
    const el = $('messageInput');
    pushUndoSnapshot();
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = el.value.slice(start, end) || 'text';
    const replacement = marker + selected + marker;
    el.value = el.value.slice(0, start) + replacement + el.value.slice(end);
    el.setSelectionRange(start + marker.length, start + marker.length + selected.length);
    el.focus();
    updateMessageMetaAndPreview();
    persistSettings();
  }

  // --- Phonetic Typing Bar & Virtual Keypad ---
  function getActiveRomanToken() {
    const el = $('messageInput');
    if ((state.script !== 'hi' && state.script !== 'pa') || !state.phonetic) return null;
    if (el.selectionStart !== el.selectionEnd) return null;
    const pos = el.selectionStart;
    const left = el.value.slice(0, pos);
    // Avoid transliterating inside {Name} placeholders
    const lastOpenBrace = left.lastIndexOf('{');
    const lastCloseBrace = left.lastIndexOf('}');
    if (lastOpenBrace > lastCloseBrace) return null;

    const match = left.match(/([A-Za-z]+)$/);
    if (!match) return null;
    return {
      word: match[1],
      start: pos - match[1].length,
      end: pos
    };
  }

  function updatePhoneticBar() {
    const token = getActiveRomanToken();
    const bar = $('phoneticBar');
    if (!token) {
      bar.classList.add('hidden');
      return;
    }
    const converted = transliterateWord(token.word, state.script);
    $('phoneticConvertedBtn').textContent = converted;
    $('phoneticRawBtn').textContent = `Keep "${token.word}"`;
    bar.classList.remove('hidden');
  }

  function commitActiveRomanWord(useConverted, trailingChar) {
    const token = getActiveRomanToken();
    if (!token) return false;
    const el = $('messageInput');
    pushUndoSnapshot();
    const replacement = useConverted ? transliterateWord(token.word, state.script) : token.word;
    const extra = trailingChar || '';
    const before = el.value.slice(0, token.start);
    const after = el.value.slice(token.end);
    el.value = before + replacement + extra + after;
    const newPos = before.length + replacement.length + extra.length;
    el.setSelectionRange(newPos, newPos);
    updatePhoneticBar();
    updateMessageMetaAndPreview();
    persistSettings();
    return true;
  }

  function renderKeypad() {
    const grid = $('keypadGrid');
    const chars = KEYPADS[state.script] || KEYPADS.en;
    const titles = {
      en: 'Quick Symbols & Emoji Keypad',
      hi: 'हिन्दी (Devanagari) On-Screen Keypad',
      pa: 'ਪੰਜਾਬੀ (Gurmukhi) On-Screen Keypad'
    };
    $('keypadTitle').textContent = titles[state.script] || titles.en;
    grid.innerHTML = '';
    chars.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key-btn';
      btn.textContent = ch;
      btn.addEventListener('click', () => insertTextAtCursor(ch));
      grid.appendChild(btn);
    });
  }

  function selectLanguage(langCode, scriptCode) {
    state.lang = langCode;
    state.script = scriptCode;
    document.querySelectorAll('.lang-pill').forEach((btn) => {
      const active = btn.dataset.lang === langCode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const phoneticWrap = $('phoneticToggleWrap');
    phoneticWrap.style.opacity = scriptCode === 'en' ? '0.55' : '1';
    renderKeypad();
    updatePhoneticBar();
    persistSettings();

    if (isListening && recognition) {
      paFallbackTried = false;
      manualMicStop = false;
      try {
        recognition.stop();
      } catch (_e) { /* will restart cleanly via onend */ }
    }
  }

  // --- Web Speech API Voice Dictation ---
  function getSpeechRecognitionCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function setMicUi(listening, statusMsg, interim) {
    const btn = $('btnVoiceMic');
    const bar = $('voiceStatusBar');
    btn.classList.toggle('recording', listening);
    btn.setAttribute('aria-pressed', listening ? 'true' : 'false');
    $('voiceMicLabel').textContent = listening ? 'Stop Mic' : 'Speak';
    if (listening) {
      bar.classList.remove('hidden');
      $('voiceStatusText').textContent = statusMsg || `Listening (${state.lang})...`;
      $('voiceInterimText').textContent = interim || '';
    } else {
      bar.classList.add('hidden');
      $('voiceInterimText').textContent = '';
    }
  }

  function startSpeechRecognition(langOverride) {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      showToast('Voice dictation is supported in Chrome & Edge. You can still use Win+H / Gboard Mic or Phonetic Typing.', 'error');
      return;
    }

    const activeLang = langOverride || state.lang;
    try {
      recognition = new Ctor();
    } catch (err) {
      showToast('Could not initialize speech recognizer: ' + err.message, 'error');
      return;
    }

    recognition.lang = activeLang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isListening = true;
      speechErrorCount = 0;
      const names = { 'en-IN': 'English', 'hi-IN': 'हिन्दी (Hindi)', 'pa-IN': 'ਪੰਜਾਬੀ (Punjabi)', 'pa-Guru-IN': 'ਪੰਜਾਬੀ (Punjabi)' };
      setMicUi(true, `Listening in ${names[activeLang] || activeLang}...`, '');
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = (res[0] && res[0].transcript) ? res[0].transcript : '';
        if (res.isFinal) finalChunk += txt;
        else interimChunk += txt;
      }
      if (finalChunk.trim()) {
        const el = $('messageInput');
        const pos = el.selectionStart ?? el.value.length;
        const prevChar = pos > 0 ? el.value[pos - 1] : '';
        const needsSpace = prevChar && !/[\s\n]/.test(prevChar);
        insertTextAtCursor((needsSpace ? ' ' : '') + finalChunk.trim());
      }
      $('voiceInterimText').textContent = interimChunk.trim();
    };

    recognition.onerror = (event) => {
      const code = event.error || 'unknown';
      if (code === 'language-not-supported' && activeLang === 'pa-IN' && !paFallbackTried) {
        paFallbackTried = true;
        startSpeechRecognition('pa-Guru-IN');
        return;
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        manualMicStop = true;
        isListening = false;
        setMicUi(false);
        showToast('Microphone permission denied. Please allow microphone access in your browser.', 'error');
        return;
      }
      if (code === 'network') {
        manualMicStop = true;
        isListening = false;
        setMicUi(false);
        showToast('Browser voice recognition needs internet connection. Phonetic typing & keypad work offline!', 'error');
        return;
      }
      if (code !== 'no-speech' && code !== 'aborted') {
        speechErrorCount++;
        if (speechErrorCount >= 3) {
          manualMicStop = true;
          isListening = false;
          setMicUi(false);
          showToast('Speech dictation stopped (' + code + ').', 'error');
        }
      }
    };

    recognition.onend = () => {
      if (isListening && !manualMicStop) {
        setTimeout(() => {
          if (isListening && !manualMicStop) {
            startSpeechRecognition(state.lang);
          }
        }, 240);
      } else {
        isListening = false;
        setMicUi(false);
      }
    };

    try {
      manualMicStop = false;
      recognition.start();
    } catch (e) {
      showToast('Mic start error: ' + e.message, 'error');
      isListening = false;
      setMicUi(false);
    }
  }

  window.onAndroidSpeechResult = (transcript) => {
    setMicUi(false);
    isListening = false;
    const clean = String(transcript || '').trim();
    if (!clean) return;
    const el = $('messageInput');
    const pos = el.selectionStart ?? el.value.length;
    const prevChar = pos > 0 ? el.value[pos - 1] : '';
    const needsSpace = prevChar && !/[\s\n]/.test(prevChar);
    insertTextAtCursor((needsSpace ? ' ' : '') + clean);
  };

  window.onAndroidSpeechError = (errMsg) => {
    setMicUi(false);
    isListening = false;
    if (errMsg) showToast(String(errMsg), 'error');
  };

  function toggleVoiceMic() {
    if (window.CambridgeAndroid && typeof window.CambridgeAndroid.startVoiceInput === 'function') {
      setMicUi(true, `Opening Android voice input (${state.lang})...`, '');
      window.CambridgeAndroid.startVoiceInput(state.lang);
      return;
    }
    if (isListening) {
      manualMicStop = true;
      isListening = false;
      setMicUi(false);
      if (recognition) {
        try { recognition.stop(); } catch (_e) { /* ignore */ }
      }
    } else {
      paFallbackTried = false;
      startSpeechRecognition(state.lang);
    }
  }

  // --- Templates ---
  function renderTemplates() {
    const container = $('templateChips');
    container.innerHTML = '';
    const all = [...DEFAULT_TEMPLATES, ...state.customTemplates];
    all.forEach((tpl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tpl-chip';
      btn.innerHTML = `<span class="tpl-lang-tag">${escapeHtml(tpl.lang)}</span><span>${escapeHtml(tpl.title)}</span>`;
      btn.addEventListener('click', () => {
        pushUndoSnapshot();
        $('messageInput').value = tpl.text;
        updateMessageMetaAndPreview();
        persistSettings();
        showToast(`Loaded "${tpl.title}" template`, 'success');
      });
      container.appendChild(btn);
    });
  }

  // --- Recipients Filtering, Stats, Pagination ---
  function getFilteredContacts() {
    const q = state.searchQuery.trim().toLowerCase();
    const st = state.statusFilter;
    const out = [];
    for (let i = 0; i < state.contacts.length; i++) {
      const c = state.contacts[i];
      if (st !== 'all' && c.status !== st) continue;
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.displayPhone} ${c.group} ${c.custom1}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push({ contact: c, originalIndex: i });
    }
    return out;
  }

  function formatDuration(totalSec) {
    if (totalSec <= 0) return '0s';
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = Math.round(totalSec % 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  function updateSummaryStats() {
    let pending = 0;
    let sentOrOpened = 0;
    let failedOrInvalid = 0;
    for (let i = 0; i < state.contacts.length; i++) {
      const st = state.contacts[i].status;
      if (st === 'pending') pending++;
      else if (st === 'sent' || st === 'opened') sentOrOpened++;
      else if (st === 'failed' || st === 'invalid') failedOrInvalid++;
    }
    const total = state.contacts.length;
    $('statTotal').textContent = total.toLocaleString();
    $('statPending').textContent = pending.toLocaleString();
    $('statSent').textContent = sentOrOpened.toLocaleString();
    $('statFailed').textContent = failedOrInvalid.toLocaleString();
    $('statIntervalDisp').textContent = state.intervalSeconds;
    $('statEta').textContent = formatDuration(pending * state.intervalSeconds);

    const processed = total - pending;
    const pct = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
    $('campaignProgressFill').style.width = pct + '%';
    $('campaignProgressBar').setAttribute('aria-valuenow', String(pct));
  }

  function renderPreviewRecipientDropdown() {
    const sel = $('previewRecipientSelect');
    const prev = sel.value;
    sel.innerHTML = '';
    if (state.contacts.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Sample Contact (Preview)';
      sel.appendChild(opt);
      return;
    }
    const cap = Math.min(50, state.contacts.length);
    for (let i = 0; i < cap; i++) {
      const c = state.contacts[i];
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `#${i + 1} ${c.name} (${c.displayPhone})`;
      sel.appendChild(opt);
    }
    if (prev && parseInt(prev, 10) < cap) sel.value = prev;
  }

  function renderContactsTable() {
    const filtered = getFilteredContacts();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.currentPage > totalPages) state.currentPage = totalPages;
    if (state.currentPage < 1) state.currentPage = 1;

    const start = (state.currentPage - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);
    const tbody = $('contactsTableBody');

    if (slice.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">${
        state.contacts.length === 0
          ? 'No recipients added yet. Import an Excel/CSV sheet, paste numbers, or click <strong>Load 1,000 Demo</strong> to test.'
          : 'No recipients match your current search or filter.'
      }</td></tr>`;
    } else {
      const rowsHtml = slice.map(({ contact, originalIndex }) => {
        const activeClass = contact.id === state.campaign.currentContactId ? 'active-row' : '';
        const errTitle = contact.error ? ` title="${escapeHtml(contact.error)}"` : '';
        return `<tr class="${activeClass}" data-id="${escapeHtml(contact.id)}">
          <td>${originalIndex + 1}</td>
          <td>
            <div class="cell-name">${escapeHtml(contact.name)}</div>
            ${contact.group ? `<div class="cell-group">${escapeHtml(contact.group)}</div>` : ''}
          </td>
          <td class="cell-phone">${escapeHtml(contact.displayPhone || contact.phoneRaw)}</td>
          <td><span class="status-badge status-${escapeHtml(contact.status)}"${errTitle}>${escapeHtml(contact.status)}</span></td>
          <td class="col-actions">
            <div class="row-actions">
              <button type="button" class="btn btn-ghost btn-xs row-send-btn" data-id="${escapeHtml(contact.id)}" title="Send or open now">Send</button>
              <button type="button" class="btn btn-ghost btn-xs text-danger row-del-btn" data-id="${escapeHtml(contact.id)}" title="Remove contact">&times;</button>
            </div>
          </td>
        </tr>`;
      }).join('');
      tbody.innerHTML = rowsHtml;
    }

    $('paginationInfo').textContent = `Page ${state.currentPage} of ${totalPages} (${filtered.length.toLocaleString()} shown / ${state.contacts.length.toLocaleString()} total)`;
    $('btnPagePrev').disabled = state.currentPage <= 1;
    $('btnPageNext').disabled = state.currentPage >= totalPages;
    const activeFilteredIdx = state.campaign.currentContactId
      ? filtered.findIndex((item) => item.contact.id === state.campaign.currentContactId)
      : -1;
    $('btnJumpActive').classList.toggle('hidden', activeFilteredIdx < 0);
    updateSummaryStats();
    renderPreviewRecipientDropdown();
    updateMessageMetaAndPreview();
  }

  function makeContactId() {
    return 'c_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function mergeContacts(newItems, { deduplicate = true, replace = false } = {}) {
    let base = replace ? [] : state.contacts.slice();
    const seen = new Set(base.filter((c) => c.phone).map((c) => c.phone));
    let added = 0;
    let duplicates = 0;
    let invalid = 0;

    for (const item of newItems) {
      if (item.valid && deduplicate && seen.has(item.phone)) {
        duplicates++;
        continue;
      }
      if (item.valid) seen.add(item.phone);
      if (!item.valid) invalid++;
      base.push({
        id: makeContactId(),
        name: item.name || 'Friend',
        group: item.group || '',
        custom1: item.custom1 || '',
        phoneRaw: item.phoneRaw || item.displayPhone || '',
        phone: item.phone || '',
        displayPhone: item.displayPhone || item.phoneRaw || '',
        status: item.valid ? 'pending' : 'invalid',
        sentMode: '',
        updatedAt: '',
        metaId: '',
        error: item.error || ''
      });
      added++;
    }

    state.contacts = base;
    state.currentPage = 1;
    schedulePersistContacts();
    renderContactsTable();

    const msg = `Imported ${added.toLocaleString()} contacts` +
      (duplicates ? ` • ${duplicates} duplicates skipped` : '') +
      (invalid ? ` • ${invalid} invalid` : '');
    $('importSummaryText').textContent = msg;
    showToast(msg, 'success');
  }

  // --- Soft Web Audio Chime (Zero external files) ---
  function playChime() {
    if (!state.chimeEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      g.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now);
      osc1.frequency.setValueAtTime(783.99, now + 0.09);
      osc1.connect(g);
      osc1.start(now);
      osc1.stop(now + 0.23);
      osc1.onended = () => ctx.close().catch(() => {});
    } catch (_e) { /* ignore autoplay restrictions */ }
  }

  // --- Dual Sending Engine ---
  function buildWhatsAppUrl(phoneDigits, text) {
    const encoded = encodeURIComponent(text);
    if (state.guidedTarget === 'app') {
      return `whatsapp://send?phone=${phoneDigits}&text=${encoded}`;
    }
    if (state.guidedTarget === 'wame') {
      return `https://wa.me/${phoneDigits}?text=${encoded}`;
    }
    return `https://web.whatsapp.com/send?phone=${phoneDigits}&text=${encoded}`;
  }

  function openWhatsAppChat(contact, renderedText) {
    if (state.autoCopy && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(renderedText).catch(() => {});
    }
    const url = buildWhatsAppUrl(contact.phone, renderedText);
    if (window.CambridgeAndroid && typeof window.CambridgeAndroid.openWhatsAppUrl === 'function') {
      const ok = window.CambridgeAndroid.openWhatsAppUrl(url);
      $('popupAlertBanner').classList.add('hidden');
      return !!ok;
    }
    if (state.guidedTarget === 'app') {
      const a = document.createElement('a');
      a.href = url;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      $('popupAlertBanner').classList.add('hidden');
      return true;
    }

    const win = window.open(url, 'cambridge_wa_tab');
    if (!win || win.closed || typeof win.closed === 'undefined') {
      $('popupAlertBanner').classList.remove('hidden');
      return false;
    }
    $('popupAlertBanner').classList.add('hidden');
    try { win.focus(); } catch (_e) { /* ignore */ }
    return true;
  }

  function resolveCloudApiTemplateParams(varsSpec, contact, fullMessage) {
    const tokens = String(varsSpec || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return tokens.map((tok) => {
      let textVal;
      if (/^\{message\}$/i.test(tok)) textVal = fullMessage;
      else textVal = personalizeMessage(tok, contact);
      return { type: 'text', text: textVal || '-' };
    });
  }

  function formatMetaError(data, statusCode) {
    const errObj = data && data.error ? data.error : null;
    const rawMsg = (errObj && errObj.message) ? errObj.message : `HTTP ${statusCode}`;
    const code = errObj && errObj.code ? Number(errObj.code) : 0;
    if (code === 131030) return `${rawMsg} — Add this recipient number to your Meta API Setup "To" test allowlist (or connect a live production number).`;
    if (code === 132001) return `${rawMsg} — Click "Load My Meta Templates" to auto-fill the exact template name and language code (e.g. en_US).`;
    if (code === 132000) return `${rawMsg} — Clear Body Variables for 0-variable templates (like hello_world), or match {{1}}, {{2}} count.`;
    if (code === 131047) return `${rawMsg} — 24h chat window expired. Use "Approved Meta Template" to start a broadcast.`;
    if (code === 190 || statusCode === 401 || statusCode === 403) return `${rawMsg} — Token invalid/expired. Generate a permanent System User token in Meta Business Settings.`;
    return rawMsg;
  }

  async function sendViaCloudApi(contact, renderedText) {
    const cfg = state.apiConfig;
    const phoneId = (cfg.phoneNumberId || '').trim();
    const token = (cfg.accessToken || '').trim();
    const ver = (cfg.version || 'v22.0').trim() || 'v22.0';

    if (!phoneId || !token) {
      return { ok: false, fatal: true, error: 'Missing Phone Number ID or Access Token.' };
    }

    const endpoint = `https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(phoneId)}/messages`;
    let payload;
    if (cfg.messageType === 'template') {
      const tplName = (cfg.templateName || '').trim();
      if (!tplName) {
        return { ok: false, fatal: true, error: 'Template name is required for Template mode.' };
      }
      const params = resolveCloudApiTemplateParams(cfg.templateVars, contact, renderedText);
      const tplObj = {
        name: tplName,
        language: { code: (cfg.templateLang || 'en_US').trim() || 'en_US' }
      };
      if (params.length > 0) {
        tplObj.components = [{ type: 'body', parameters: params }];
      }
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: contact.phone,
        type: 'template',
        template: tplObj
      };
    } else {
      payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: contact.phone,
        type: 'text',
        text: { preview_url: false, body: renderedText }
      };
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const wamid = data && data.messages && data.messages[0] ? data.messages[0].id : 'accepted';
        return { ok: true, metaId: wamid };
      }
      const errMsg = formatMetaError(data, res.status);
      const fatal = res.status === 401 || res.status === 403 || (data && data.error && Number(data.error.code) === 190);
      return { ok: false, fatal, error: errMsg };
    } catch (err) {
      return { ok: false, fatal: false, error: err.message || 'Network/CORS error' };
    }
  }

  let syncedMetaTemplates = [];

  async function verifyCloudApiConnection() {
    const cfg = state.apiConfig;
    const phoneId = (cfg.phoneNumberId || '').trim();
    const token = (cfg.accessToken || '').trim();
    const ver = (cfg.version || 'v22.0').trim() || 'v22.0';
    const box = $('apiTestResult');

    if (!phoneId || !token) {
      box.textContent = 'Enter your Phone Number ID and Access Token first.';
      box.className = 'api-test-result err';
      box.classList.remove('hidden');
      return;
    }

    box.textContent = 'Checking Phone Number ID and Access Token with Meta Graph API...';
    box.className = 'api-test-result';
    box.classList.remove('hidden');

    try {
      const url = `https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(phoneId)}?fields=display_phone_number,verified_name,quality_rating,code_verification_status`;
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const disp = data.display_phone_number || phoneId;
        const name = data.verified_name || 'WhatsApp Business';
        const qual = data.quality_rating ? ` | Quality: ${data.quality_rating}` : '';
        box.textContent = `Connected! ${name} (${disp}${qual})`;
        box.className = 'api-test-result ok';
      } else {
        box.textContent = `Connection failed: ${formatMetaError(data, res.status)}`;
        box.className = 'api-test-result err';
      }
    } catch (err) {
      box.textContent = `Network error: ${err.message}`;
      box.className = 'api-test-result err';
    }
  }

  function countTemplateBodyVars(tpl) {
    const comps = Array.isArray(tpl && tpl.components) ? tpl.components : [];
    const body = comps.find((c) => String(c.type || '').toUpperCase() === 'BODY');
    const txt = body && body.text ? body.text : '';
    const matches = txt.match(/\{\{\s*\d+\s*\}\}/g) || [];
    const indices = matches.map((m) => parseInt(m.replace(/\D/g, ''), 10)).filter((n) => Number.isFinite(n));
    return indices.length ? Math.max(...indices) : 0;
  }

  function defaultVarsForCount(n) {
    if (n <= 0) return '';
    if (n === 1) return '{Message}';
    if (n === 2) return '{Name}, {Message}';
    if (n === 3) return '{Name}, {Group}, {Message}';
    return Array.from({ length: n }, (_, i) => (i === 0 ? '{Name}' : i === n - 1 ? '{Message}' : `{Custom1}`)).join(', ');
  }

  async function loadMetaTemplates() {
    const cfg = state.apiConfig;
    const wabaId = (cfg.wabaId || '').trim();
    const token = (cfg.accessToken || '').trim();
    const ver = (cfg.version || 'v22.0').trim() || 'v22.0';
    const box = $('apiTestResult');

    if (!wabaId || !token) {
      box.textContent = 'Enter your WhatsApp Business Account ID (WABA ID) and Access Token to sync templates.';
      box.className = 'api-test-result err';
      box.classList.remove('hidden');
      return;
    }

    box.textContent = 'Loading templates from Meta WhatsApp Business Account...';
    box.className = 'api-test-result';
    box.classList.remove('hidden');

    try {
      const url = `https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(wabaId)}/message_templates?fields=name,status,language,category,components&limit=100`;
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        box.textContent = `Could not load templates: ${formatMetaError(data, res.status)}`;
        box.className = 'api-test-result err';
        return;
      }

      syncedMetaTemplates = Array.isArray(data.data) ? data.data : [];
      const picker = $('apiTemplatePicker');
      picker.innerHTML = '<option value="">-- Select synced template (' + syncedMetaTemplates.length + ') --</option>';
      syncedMetaTemplates.forEach((tpl, idx) => {
        const vars = countTemplateBodyVars(tpl);
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = `[${tpl.status || 'UNKNOWN'}] ${tpl.name} (${tpl.language}, ${vars} vars)`;
        picker.appendChild(opt);
      });
      const hwOpt = document.createElement('option');
      hwOpt.value = '__hello_world';
      hwOpt.textContent = 'Preset: hello_world (en_US, 0 vars — Meta sandbox test)';
      picker.appendChild(hwOpt);

      const approvedCount = syncedMetaTemplates.filter((t) => String(t.status).toUpperCase() === 'APPROVED').length;
      box.textContent = `Synced ${syncedMetaTemplates.length} templates (${approvedCount} APPROVED). Pick one from the dropdown above.`;
      box.className = 'api-test-result ok';
    } catch (err) {
      box.textContent = `Template sync error: ${err.message}`;
      box.className = 'api-test-result err';
    }
  }

  async function submitMetaTemplate() {
    const cfg = state.apiConfig;
    const wabaId = (cfg.wabaId || '').trim();
    const token = (cfg.accessToken || '').trim();
    const ver = (cfg.version || 'v22.0').trim() || 'v22.0';
    const statusEl = $('tplCreatorStatus');

    if (!wabaId || !token) {
      statusEl.textContent = 'Please enter WABA ID and Access Token in the main Cloud API panel first.';
      statusEl.style.color = 'var(--danger)';
      return;
    }

    const name = $('tplCreatorName').value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const lang = $('tplCreatorLang').value.trim() || 'en_US';
    const category = $('tplCreatorCategory').value || 'UTILITY';
    const bodyText = $('tplCreatorBody').value.trim();

    if (!name || !bodyText) {
      statusEl.textContent = 'Template name and body text are required.';
      statusEl.style.color = 'var(--danger)';
      return;
    }
    $('tplCreatorName').value = name;

    const varCount = countTemplateBodyVars({ components: [{ type: 'BODY', text: bodyText }] });
    const bodyComponent = { type: 'BODY', text: bodyText };
    if (varCount > 0) {
      const sampleVals = Array.from({ length: varCount }, (_, idx) => {
        if (idx === 0) return 'Harpreet Kaur';
        if (idx === 1) return 'School will remain open tomorrow at 8:30 AM';
        return `Value ${idx + 1}`;
      });
      bodyComponent.example = { body_text: [sampleVals] };
    }

    statusEl.textContent = 'Submitting template to Meta...';
    statusEl.style.color = 'var(--text-muted)';

    try {
      const url = `https://graph.facebook.com/${encodeURIComponent(ver)}/${encodeURIComponent(wabaId)}/message_templates`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name,
          language: lang,
          category,
          components: [bodyComponent]
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const st = data.status || 'PENDING';
        statusEl.textContent = `Submitted "${name}" (${lang})! Status: ${st}. ID: ${data.id || 'created'}`;
        statusEl.style.color = 'var(--success)';
        state.apiConfig.messageType = 'template';
        state.apiConfig.templateName = name;
        state.apiConfig.templateLang = lang;
        state.apiConfig.templateVars = defaultVarsForCount(varCount);
        $('apiMessageType').value = 'template';
        $('apiTemplateName').value = name;
        $('apiTemplateLang').value = lang;
        $('apiTemplateVars').value = state.apiConfig.templateVars;
        updateApiTemplateVisibility();
        persistSettings();
      } else {
        statusEl.textContent = `Submit failed: ${formatMetaError(data, res.status)}`;
        statusEl.style.color = 'var(--danger)';
      }
    } catch (err) {
      statusEl.textContent = `Network error: ${err.message}`;
      statusEl.style.color = 'var(--danger)';
    }
  }

  function updateSpotlightCard(contact) {
    const card = $('activeSpotlightCard');
    if (!contact) {
      card.classList.add('hidden');
      return;
    }
    const idx = state.contacts.findIndex((c) => c.id === contact.id);
    card.classList.remove('hidden');
    $('spotlightIndex').textContent = `#${idx + 1} of ${state.contacts.length}`;
    $('spotlightName').textContent = contact.name;
    $('spotlightPhone').textContent = contact.displayPhone;
    $('spotlightMessage').textContent = personalizeMessage(state.message, contact);
  }

  function findNextPendingContact() {
    return state.contacts.find((c) => c.status === 'pending') || null;
  }

  function computeNextDelayMs() {
    const baseMs = Math.max(3, state.intervalSeconds) * 1000;
    const jitter = state.jitterEnabled ? Math.floor(Math.random() * 3000) : 0;
    return baseMs + jitter;
  }

  function updateSchedulerButtons() {
    const st = state.campaign.status;
    $('btnStartCampaign').classList.toggle('hidden', st !== 'idle');
    $('btnPauseCampaign').classList.toggle('hidden', st !== 'running');
    $('btnResumeCampaign').classList.toggle('hidden', st !== 'paused');
    $('btnStopCampaign').classList.toggle('hidden', st === 'idle');
  }

  async function releaseWakeLock() {
    if (state.campaign.wakeLock) {
      try { await state.campaign.wakeLock.release(); } catch (_e) { /* ignore */ }
      state.campaign.wakeLock = null;
    }
  }

  async function acquireWakeLock() {
    if (navigator.wakeLock && navigator.wakeLock.request) {
      try {
        state.campaign.wakeLock = await navigator.wakeLock.request('screen');
      } catch (_e) { /* ignore */ }
    }
  }

  function stopCampaign(reasonText) {
    clearInterval(state.campaign.tickTimer);
    state.campaign.tickTimer = null;
    state.campaign.status = 'idle';
    state.campaign.nextSendAt = 0;
    state.campaign.sendingInFlight = false;
    releaseWakeLock();
    updateSchedulerButtons();
    $('countdownText').textContent = 'Next: --';
    $('campaignStateText').textContent = reasonText || 'Stopped';
    renderContactsTable();
  }

  function pauseCampaign(reasonText) {
    clearInterval(state.campaign.tickTimer);
    state.campaign.tickTimer = null;
    state.campaign.status = 'paused';
    state.campaign.nextSendAt = 0;
    releaseWakeLock();
    updateSchedulerButtons();
    $('countdownText').textContent = 'Paused';
    $('campaignStateText').textContent = reasonText || 'Campaign paused';
  }

  async function dispatchSingleContact(contact, fromCampaign) {
    const msg = personalizeMessage(state.message, contact);
    state.campaign.currentContactId = contact.id;
    updateSpotlightCard(contact);

    if (state.mode === 'guided') {
      const opened = openWhatsAppChat(contact, msg);
      playChime();
      contact.status = 'opened';
      contact.sentMode = `guided:${state.guidedTarget}`;
      contact.updatedAt = new Date().toISOString();
      contact.error = opened ? '' : 'Popup blocked — click Re-open Chat';
      schedulePersistContacts();
      renderContactsTable();

      if (fromCampaign && state.guidedAdvance === 'manual') {
        pauseCampaign(`Waiting for you to tap Send for ${contact.name}, then click Resume / Mark Sent`);
        return { pause: true };
      }
      return { ok: true };
    } else {
      state.campaign.sendingInFlight = true;
      $('campaignStateText').textContent = `Sending via Cloud API to ${contact.name} (${contact.displayPhone})...`;
      const result = await sendViaCloudApi(contact, msg);
      state.campaign.sendingInFlight = false;

      contact.updatedAt = new Date().toISOString();
      contact.sentMode = 'cloud_api';
      if (result.ok) {
        contact.status = 'sent';
        contact.metaId = result.metaId || '';
        contact.error = '';
      } else {
        contact.status = 'failed';
        contact.error = result.error || 'Send failed';
      }
      schedulePersistContacts();
      renderContactsTable();

      if (result.fatal && fromCampaign) {
        pauseCampaign(`Paused: ${result.error}`);
        showToast(result.error, 'error');
        return { pause: true };
      }
      return result;
    }
  }

  async function processCampaignStep() {
    if (state.campaign.status !== 'running' || state.campaign.sendingInFlight) return;
    const next = findNextPendingContact();
    if (!next) {
      playChime();
      stopCampaign('Completed — all pending contacts processed!');
      showToast('Campaign complete!', 'success');
      return;
    }

    const res = await dispatchSingleContact(next, true);
    if (res && res.pause) return;
    if (state.campaign.status !== 'running') return;

    const remainingPending = state.contacts.some((c) => c.status === 'pending');
    if (!remainingPending) {
      playChime();
      stopCampaign('Completed — all pending contacts processed!');
      showToast('Campaign complete!', 'success');
      return;
    }

    state.campaign.nextSendAt = Date.now() + computeNextDelayMs();
    $('campaignStateText').textContent = state.mode === 'guided'
      ? `Running 10s Guided Queue (${next.name} opened)`
      : `Running 10s Cloud API Auto-Sender (last: ${next.name})`;
  }

  function startTickLoop() {
    clearInterval(state.campaign.tickTimer);
    state.campaign.tickTimer = setInterval(() => {
      if (state.campaign.status !== 'running') return;
      if (state.campaign.sendingInFlight) return;
      const msLeft = state.campaign.nextSendAt - Date.now();
      if (msLeft <= 0) {
        $('countdownText').textContent = 'Sending...';
        processCampaignStep();
      } else {
        $('countdownText').textContent = `Next: ${(msLeft / 1000).toFixed(1)}s`;
      }
    }, 200);
  }

  function startCampaign() {
    if (!state.message.trim()) {
      showToast('Please write or dictate a message before starting.', 'error');
      $('messageInput').focus();
      return;
    }
    const next = findNextPendingContact();
    if (!next) {
      showToast('No pending contacts to send. Import contacts or reset statuses.', 'error');
      return;
    }
    if (state.mode === 'cloud_api') {
      if (!state.apiConfig.phoneNumberId.trim() || !state.apiConfig.accessToken.trim()) {
        showToast('Please enter your Meta Cloud API Phone Number ID and Access Token.', 'error');
        return;
      }
      if (state.apiConfig.messageType === 'template' && !state.apiConfig.templateName.trim()) {
        showToast('Please enter an Approved Meta Template Name.', 'error');
        return;
      }
    }

    state.campaign.status = 'running';
    state.campaign.nextSendAt = Date.now();
    updateSchedulerButtons();
    acquireWakeLock();
    startTickLoop();
    processCampaignStep();
  }

  function resumeCampaign() {
    if (!findNextPendingContact()) {
      stopCampaign('Completed — no pending contacts left');
      return;
    }
    state.campaign.status = 'running';
    state.campaign.nextSendAt = Date.now();
    updateSchedulerButtons();
    acquireWakeLock();
    startTickLoop();
    processCampaignStep();
  }

  // --- Engine Mode & Theme Switching ---
  function setEngineMode(mode) {
    state.mode = mode === 'cloud_api' ? 'cloud_api' : 'guided';
    $('tabModeGuided').classList.toggle('active', state.mode === 'guided');
    $('tabModeCloud').classList.toggle('active', state.mode === 'cloud_api');
    $('tabModeGuided').setAttribute('aria-selected', state.mode === 'guided' ? 'true' : 'false');
    $('tabModeCloud').setAttribute('aria-selected', state.mode === 'cloud_api' ? 'true' : 'false');
    $('configGuidedPanel').classList.toggle('hidden', state.mode !== 'guided');
    $('configCloudPanel').classList.toggle('hidden', state.mode !== 'cloud_api');
    $('topbarModeText').textContent = state.mode === 'guided'
      ? 'Personal WhatsApp (10s Queue)'
      : 'Meta Cloud API (Auto-Send)';
    persistSettings();
  }

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    if (state.theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      $('themeLabel').textContent = 'Light';
    } else {
      document.documentElement.removeAttribute('data-theme');
      $('themeLabel').textContent = 'Dark';
    }
  }

  function updateApiTemplateVisibility() {
    const isTpl = $('apiMessageType').value === 'template';
    $('apiTemplateLangWrap').classList.toggle('hidden', !isTpl);
    $('apiTemplateSyncBar').classList.toggle('hidden', !isTpl);
    $('apiTemplateFieldsWrap').classList.toggle('hidden', !isTpl);
  }

  // --- Spreadsheet Column Mapping Modal ---
  function openColumnMappingModal(rows, filename) {
    if (!rows || rows.length === 0) {
      showToast('The selected file has no readable rows.', 'error');
      return;
    }
    state.pendingSpreadsheetRows = rows;
    const firstRow = rows[0] || [];
    const colCount = Math.max(...rows.slice(0, 20).map((r) => r.length), 1);
    const headers = [];
    for (let i = 0; i < colCount; i++) {
      headers.push(firstRow[i] || `Column ${i + 1}`);
    }
    const guessed = guessColumnMapping(headers);

    const fillSelect = (sel, selectedIdx, optional) => {
      sel.innerHTML = '';
      if (optional) {
        const opt = document.createElement('option');
        opt.value = '-1';
        opt.textContent = '-- None --';
        sel.appendChild(opt);
      }
      headers.forEach((h, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = `${idx + 1}: ${h}`;
        sel.appendChild(opt);
      });
      sel.value = String(selectedIdx >= 0 ? selectedIdx : (optional ? -1 : 0));
    };

    fillSelect($('mapColPhone'), guessed.phone, false);
    fillSelect($('mapColName'), guessed.name, true);
    fillSelect($('mapColGroup'), guessed.group, true);
    fillSelect($('mapColCustom1'), guessed.custom1, true);

    $('colMapFileSummary').textContent = `Loaded ${rows.length.toLocaleString()} rows from "${filename}". Verify columns below:`;
    const sampleRows = rows.slice(0, 4);
    $('colMapSamplePreview').innerHTML = `<table><tbody>${
      sampleRows.map((r) => `<tr>${headers.map((_, i) => `<td>${escapeHtml(r[i] || '')}</td>`).join('')}</tr>`).join('')
    }</tbody></table>`;
    $('columnMapModal').classList.remove('hidden');
  }

  // --- Bind Events & Init ---
  function bindEvents() {
    $('btnThemeToggle').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      persistSettings();
    });

    // Guide modal
    $('btnHelpGuide').addEventListener('click', () => $('guideModal').classList.remove('hidden'));
    $('btnCloseGuide').addEventListener('click', () => $('guideModal').classList.add('hidden'));
    $('btnDoneGuide').addEventListener('click', () => $('guideModal').classList.add('hidden'));

    // App Icon & Shortcut modal
    const triggerDownload = (href, filename) => {
      const a = document.createElement('a');
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    $('btnShortcutModal').addEventListener('click', () => $('shortcutModal').classList.remove('hidden'));
    $('btnCloseShortcutModal').addEventListener('click', () => $('shortcutModal').classList.add('hidden'));
    $('btnDoneShortcutModal').addEventListener('click', () => $('shortcutModal').classList.add('hidden'));
    $('btnDownloadIco').addEventListener('click', () => {
      if (window.__CC_ICO_URI__) {
        triggerDownload(window.__CC_ICO_URI__, 'CambridgeConnect.ico');
        showToast('Downloaded CambridgeConnect.ico', 'success');
      }
    });
    $('btnDownloadPng').addEventListener('click', () => {
      if (window.__CC_PNG_URI__) {
        triggerDownload(window.__CC_PNG_URI__, 'CambridgeConnect-Icon.png');
        showToast('Downloaded CambridgeConnect-Icon.png', 'success');
      }
    });
    $('btnDownloadWinBat').addEventListener('click', () => {
      const batContent = [
        '@echo off',
        'setlocal',
        'set "DIR=%~dp0"',
        'set "HTML=%DIR%CambridgeConnect.html"',
        'if not exist "%HTML%" set "HTML=%USERPROFILE%\\Downloads\\CambridgeConnect.html"',
        'if not exist "%HTML%" (',
        '  echo Could not find CambridgeConnect.html in this folder or Downloads.',
        '  pause',
        '  exit /b 1',
        ')',
        'set "ICO=%DIR%CambridgeConnect.ico"',
        'if not exist "%ICO%" set "ICO=%USERPROFILE%\\Downloads\\CambridgeConnect.ico"',
        'set "BROWSER="',
        'for %%B in ("%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe") do (',
        '  if not defined BROWSER if exist %%B set "BROWSER=%%~B"',
        ')',
        'powershell -NoProfile -Command "$ws=New-Object -ComObject WScript.Shell; $s=$ws.CreateShortcut([Environment]::GetFolderPath(\'Desktop\') + \'\\Cambridge Connect.lnk\'); if (\'%BROWSER%\' -ne \'\') { $s.TargetPath=\'%BROWSER%\'; $s.Arguments=\'--app=file:///\' + (\'%HTML%\'.Replace(\'\\\',\'/\')) } else { $s.TargetPath=\'%HTML%\' }; if (Test-Path \'%ICO%\') { $s.IconLocation=\'%ICO%\' }; $s.Description=\'Cambridge Connect - Multilingual WhatsApp Broadcast Desk\'; $s.Save()"',
        'echo Desktop shortcut "Cambridge Connect" created with app icon!',
        'pause'
      ].join('\r\n');
      const blob = new Blob([batContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, 'Install-Cambridge-Connect-Icon.bat');
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Downloaded Install-Cambridge-Connect-Icon.bat', 'success');
    });

    // Language pills
    document.querySelectorAll('.lang-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectLanguage(btn.dataset.lang, btn.dataset.script);
      });
    });

    // Voice & Phonetic & Keypad
    $('btnVoiceMic').addEventListener('click', toggleVoiceMic);
    $('chkPhonetic').addEventListener('change', (e) => {
      state.phonetic = e.target.checked;
      updatePhoneticBar();
      persistSettings();
    });
    $('btnToggleKeypad').addEventListener('click', () => {
      state.keypadOpen = !state.keypadOpen;
      $('scriptKeypad').classList.toggle('hidden', !state.keypadOpen);
      $('btnToggleKeypad').setAttribute('aria-expanded', String(state.keypadOpen));
    });
    $('btnCloseKeypad').addEventListener('click', () => {
      state.keypadOpen = false;
      $('scriptKeypad').classList.add('hidden');
      $('btnToggleKeypad').setAttribute('aria-expanded', 'false');
    });

    $('phoneticConvertedBtn').addEventListener('click', () => {
      commitActiveRomanWord(true, ' ');
      $('messageInput').focus();
    });
    $('phoneticRawBtn').addEventListener('click', () => {
      commitActiveRomanWord(false, ' ');
      $('messageInput').focus();
    });

    // Composer textarea
    const msgEl = $('messageInput');
    msgEl.addEventListener('input', () => {
      updatePhoneticBar();
      updateMessageMetaAndPreview();
      persistSettings();
    });
    msgEl.addEventListener('click', updatePhoneticBar);
    msgEl.addEventListener('keyup', updatePhoneticBar);
    msgEl.addEventListener('keydown', (e) => {
      const token = getActiveRomanToken();
      if (!token) return;
      if (e.key === ' ') {
        e.preventDefault();
        commitActiveRomanWord(true, ' ');
      } else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
        e.preventDefault();
        commitActiveRomanWord(true, '\n');
      } else if ([',', '.', '!', '?', ';', ':'].includes(e.key)) {
        e.preventDefault();
        commitActiveRomanWord(true, e.key);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        commitActiveRomanWord(false, ' ');
      }
    });

    // Formatting & placeholders
    document.querySelectorAll('.tool-btn[data-wrap]').forEach((btn) => {
      btn.addEventListener('click', () => wrapSelection(btn.dataset.wrap));
    });
    document.querySelectorAll('.var-chip').forEach((btn) => {
      btn.addEventListener('click', () => insertTextAtCursor(btn.dataset.var));
    });
    $('btnUndoText').addEventListener('click', () => {
      if (state.undoStack.length === 0) return;
      msgEl.value = state.undoStack.pop();
      updateMessageMetaAndPreview();
      persistSettings();
    });
    $('btnClearText').addEventListener('click', () => {
      pushUndoSnapshot();
      msgEl.value = '';
      updateMessageMetaAndPreview();
      persistSettings();
      msgEl.focus();
    });

    $('btnSaveTemplate').addEventListener('click', () => {
      const txt = msgEl.value.trim();
      if (!txt) {
        showToast('Write a message before saving as template.', 'error');
        return;
      }
      const langTag = state.script.toUpperCase();
      $('newTemplateTitleInput').value = `${langTag} Notice ${state.customTemplates.length + 1}`;
      $('saveTemplateRow').classList.remove('hidden');
      $('newTemplateTitleInput').focus();
      $('newTemplateTitleInput').select();
    });

    $('btnCancelSaveTemplate').addEventListener('click', () => {
      $('saveTemplateRow').classList.add('hidden');
    });

    $('btnConfirmSaveTemplate').addEventListener('click', () => {
      const txt = msgEl.value.trim();
      const title = $('newTemplateTitleInput').value.trim();
      if (!txt || !title) {
        showToast('Enter a template name.', 'error');
        return;
      }
      state.customTemplates.push({
        id: 'tpl_custom_' + Date.now(),
        lang: state.script.toUpperCase(),
        title: title.slice(0, 32),
        text: txt
      });
      $('saveTemplateRow').classList.add('hidden');
      renderTemplates();
      persistSettings();
      showToast('Template saved!', 'success');
    });

    $('previewRecipientSelect').addEventListener('change', updateMessageMetaAndPreview);

    // Engine Mode & Config
    $('tabModeGuided').addEventListener('click', () => setEngineMode('guided'));
    $('tabModeCloud').addEventListener('click', () => setEngineMode('cloud_api'));

    $('guidedTargetSelect').addEventListener('change', (e) => { state.guidedTarget = e.target.value; persistSettings(); });
    $('guidedAdvanceSelect').addEventListener('change', (e) => { state.guidedAdvance = e.target.value; persistSettings(); });
    $('chkChime').addEventListener('change', (e) => { state.chimeEnabled = e.target.checked; persistSettings(); });
    $('chkAutoCopy').addEventListener('change', (e) => { state.autoCopy = e.target.checked; persistSettings(); });

    const bindApiField = (id, key) => {
      $(id).addEventListener('input', (e) => {
        state.apiConfig[key] = e.target.value;
        persistSettings();
      });
    };
    bindApiField('apiPhoneNumberId', 'phoneNumberId');
    bindApiField('apiWabaId', 'wabaId');
    bindApiField('apiVersion', 'version');
    bindApiField('apiAccessToken', 'accessToken');
    bindApiField('apiTemplateName', 'templateName');
    bindApiField('apiTemplateLang', 'templateLang');
    bindApiField('apiTemplateVars', 'templateVars');
    $('apiMessageType').addEventListener('change', (e) => {
      state.apiConfig.messageType = e.target.value;
      updateApiTemplateVisibility();
      persistSettings();
    });
    $('btnToggleToken').addEventListener('click', () => {
      const inp = $('apiAccessToken');
      const isPwd = inp.type === 'password';
      inp.type = isPwd ? 'text' : 'password';
      $('btnToggleToken').textContent = isPwd ? 'Hide' : 'Show';
    });
    $('btnClearApiCreds').addEventListener('click', () => {
      state.apiConfig.phoneNumberId = '';
      state.apiConfig.wabaId = '';
      state.apiConfig.accessToken = '';
      $('apiPhoneNumberId').value = '';
      $('apiWabaId').value = '';
      $('apiAccessToken').value = '';
      $('apiTestResult').classList.add('hidden');
      persistSettings();
      showToast('Cleared saved Cloud API credentials.', 'success');
    });
    $('btnVerifyCloudApi').addEventListener('click', verifyCloudApiConnection);
    $('btnLoadMetaTemplates').addEventListener('click', loadMetaTemplates);
    $('apiTemplatePicker').addEventListener('change', (e) => {
      const val = e.target.value;
      if (!val) return;
      if (val === '__hello_world') {
        state.apiConfig.messageType = 'template';
        state.apiConfig.templateName = 'hello_world';
        state.apiConfig.templateLang = 'en_US';
        state.apiConfig.templateVars = '';
      } else {
        const tpl = syncedMetaTemplates[parseInt(val, 10)];
        if (!tpl) return;
        const varCount = countTemplateBodyVars(tpl);
        state.apiConfig.messageType = 'template';
        state.apiConfig.templateName = tpl.name || '';
        state.apiConfig.templateLang = tpl.language || 'en_US';
        state.apiConfig.templateVars = defaultVarsForCount(varCount);
      }
      $('apiMessageType').value = 'template';
      $('apiTemplateName').value = state.apiConfig.templateName;
      $('apiTemplateLang').value = state.apiConfig.templateLang;
      $('apiTemplateVars').value = state.apiConfig.templateVars;
      updateApiTemplateVisibility();
      persistSettings();
      showToast(`Selected template "${state.apiConfig.templateName}"`, 'success');
    });

    // Cloud API Setup Wizard & Template Creator Modal
    $('btnOpenCloudWizard').addEventListener('click', () => $('cloudSetupModal').classList.remove('hidden'));
    $('btnCloseCloudSetup').addEventListener('click', () => $('cloudSetupModal').classList.add('hidden'));
    $('btnDoneCloudSetup').addEventListener('click', () => $('cloudSetupModal').classList.add('hidden'));
    $('tplCreatorPreset').addEventListener('change', (e) => {
      const presets = {
        en: {
          name: 'cambridge_notice_en',
          lang: 'en_US',
          body: 'Hello {{1}}, notice from Cambridge Connect: {{2}}. Regards, Cambridge Administration.'
        },
        hi: {
          name: 'cambridge_notice_hi',
          lang: 'hi',
          body: 'नमस्ते {{1}}, कैम्ब्रिज कनेक्ट सूचना: {{2}}। धन्यवाद, कैम्ब्रिज प्रशासन।'
        },
        pa: {
          name: 'cambridge_notice_pa',
          lang: 'pa',
          body: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ {{1}}, ਕੈਂਬਰਿਜ ਕਨੈਕਟ ਸੂਚਨਾ: {{2}}। ਧੰਨਵਾਦ, ਕੈਂਬਰਿਜ ਪ੍ਰਸ਼ਾਸਨ।'
        }
      };
      const p = presets[e.target.value];
      if (!p) return;
      $('tplCreatorName').value = p.name;
      $('tplCreatorLang').value = p.lang;
      $('tplCreatorBody').value = p.body;
    });
    $('btnSubmitMetaTemplate').addEventListener('click', submitMetaTemplate);
    $('btnTestCloudApi').addEventListener('click', async () => {
      const rawPhone = $('apiTestPhone').value.trim();
      const norm = normalizePhone(rawPhone, state.defaultCountryCode);
      const box = $('apiTestResult');
      if (!norm.valid) {
        box.textContent = 'Enter a valid test phone number (e.g. 919876543210).';
        box.className = 'api-test-result err';
        box.classList.remove('hidden');
        return;
      }
      const testContact = { name: 'Test User', group: 'Test', custom1: 'Demo', phone: norm.digits, displayPhone: norm.display };
      const testMsg = personalizeMessage(state.message || 'Hello from Cambridge Connect!', testContact);
      box.textContent = `Sending test message to ${norm.display}...`;
      box.className = 'api-test-result';
      box.classList.remove('hidden');
      const res = await sendViaCloudApi(testContact, testMsg);
      if (res.ok) {
        box.textContent = `Test sent! Meta Message ID: ${res.metaId}`;
        box.className = 'api-test-result ok';
      } else {
        box.textContent = `Failed: ${res.error}`;
        box.className = 'api-test-result err';
      }
    });

    // Scheduler Controls
    $('intervalSecondsInput').addEventListener('change', (e) => {
      const val = Math.max(3, Math.min(300, parseInt(e.target.value, 10) || 10));
      state.intervalSeconds = val;
      e.target.value = String(val);
      document.querySelectorAll('.preset-btn').forEach((b) => {
        b.classList.toggle('active', parseInt(b.dataset.sec, 10) === val);
      });
      updateSummaryStats();
      persistSettings();
    });

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = parseInt(btn.dataset.sec, 10) || 10;
        state.intervalSeconds = sec;
        $('intervalSecondsInput').value = String(sec);
        document.querySelectorAll('.preset-btn').forEach((b) => b.classList.toggle('active', b === btn));
        updateSummaryStats();
        persistSettings();
      });
    });

    $('chkJitter').addEventListener('change', (e) => { state.jitterEnabled = e.target.checked; persistSettings(); });

    $('btnStartCampaign').addEventListener('click', startCampaign);
    $('btnPauseCampaign').addEventListener('click', () => pauseCampaign('Paused by user'));
    $('btnResumeCampaign').addEventListener('click', resumeCampaign);
    $('btnStopCampaign').addEventListener('click', () => stopCampaign('Stopped by user'));

    // Spotlight actions
    const findCurrentSpotlightContact = () => state.contacts.find((c) => c.id === state.campaign.currentContactId);
    $('btnSpotlightOpen').addEventListener('click', () => {
      const c = findCurrentSpotlightContact();
      if (!c) return;
      openWhatsAppChat(c, personalizeMessage(state.message, c));
    });
    $('btnSpotlightMarkSent').addEventListener('click', () => {
      const c = findCurrentSpotlightContact();
      if (!c) return;
      c.status = 'sent';
      c.updatedAt = new Date().toISOString();
      c.error = '';
      schedulePersistContacts();
      renderContactsTable();
      if (state.campaign.status === 'paused' && state.guidedAdvance === 'manual') {
        resumeCampaign();
      }
    });
    $('btnSpotlightSkip').addEventListener('click', () => {
      const c = findCurrentSpotlightContact();
      if (!c) return;
      c.status = 'skipped';
      c.updatedAt = new Date().toISOString();
      schedulePersistContacts();
      renderContactsTable();
      if (state.campaign.status === 'paused' && state.guidedAdvance === 'manual') {
        resumeCampaign();
      }
    });
    $('btnSpotlightFail').addEventListener('click', () => {
      const c = findCurrentSpotlightContact();
      if (!c) return;
      c.status = 'failed';
      c.error = 'Marked failed manually';
      c.updatedAt = new Date().toISOString();
      schedulePersistContacts();
      renderContactsTable();
    });

    // Country Code
    $('defaultCountryCode').addEventListener('input', (e) => {
      state.defaultCountryCode = e.target.value.replace(/\D/g, '') || '91';
      persistSettings();
    });

    // Quick Add Single Contact
    $('quickAddForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const rawPhone = $('quickPhone').value.trim();
      const norm = normalizePhone(rawPhone, state.defaultCountryCode);
      mergeContacts([{
        name: $('quickName').value.trim() || 'Friend',
        group: $('quickGroup').value.trim(),
        custom1: '',
        phoneRaw: rawPhone,
        phone: norm.digits,
        displayPhone: norm.display || rawPhone,
        valid: norm.valid,
        error: norm.reason
      }], { deduplicate: true, replace: false });
      $('quickName').value = '';
      $('quickPhone').value = '';
      $('quickGroup').value = '';
      $('quickPhone').focus();
    });

    // File Import (.csv, .tsv, .txt, .xlsx)
    $('btnUploadFile').addEventListener('click', () => $('fileImportInput').click());
    $('fileImportInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const rows = await parseImportFile(file);
        openColumnMappingModal(rows, file.name);
      } catch (err) {
        showToast('Import failed: ' + err.message, 'error');
      }
    });

    $('btnCloseColMap').addEventListener('click', () => $('columnMapModal').classList.add('hidden'));
    $('btnCancelColMap').addEventListener('click', () => $('columnMapModal').classList.add('hidden'));
    $('btnConfirmColMap').addEventListener('click', () => {
      const rows = state.pendingSpreadsheetRows || [];
      const phoneIdx = parseInt($('mapColPhone').value, 10);
      const nameIdx = parseInt($('mapColName').value, 10);
      const groupIdx = parseInt($('mapColGroup').value, 10);
      const custom1Idx = parseInt($('mapColCustom1').value, 10);
      const skipHeader = $('chkFirstRowHeader').checked;

      const startRow = skipHeader && rows.length > 1 ? 1 : 0;
      const items = [];
      for (let i = startRow; i < rows.length; i++) {
        const r = rows[i];
        const phoneRaw = (r[phoneIdx] || '').trim();
        if (!phoneRaw && nameIdx >= 0 && !(r[nameIdx] || '').trim()) continue;
        const norm = normalizePhone(phoneRaw, state.defaultCountryCode);
        items.push({
          name: nameIdx >= 0 ? (r[nameIdx] || '').trim() || 'Friend' : 'Friend',
          group: groupIdx >= 0 ? (r[groupIdx] || '').trim() : '',
          custom1: custom1Idx >= 0 ? (r[custom1Idx] || '').trim() : '',
          phoneRaw,
          phone: norm.digits,
          displayPhone: norm.display || phoneRaw,
          valid: norm.valid,
          error: norm.reason
        });
      }
      $('columnMapModal').classList.add('hidden');
      state.pendingSpreadsheetRows = null;
      mergeContacts(items, { deduplicate: true, replace: false });
    });

    // Bulk Paste Modal
    $('btnOpenPasteModal').addEventListener('click', () => {
      $('pasteModal').classList.remove('hidden');
      $('bulkPasteTextarea').focus();
    });
    const closePaste = () => $('pasteModal').classList.add('hidden');
    $('btnClosePasteModal').addEventListener('click', closePaste);
    $('btnCancelPaste').addEventListener('click', closePaste);
    $('btnImportPaste').addEventListener('click', () => {
      const txt = $('bulkPasteTextarea').value;
      if (!txt.trim()) {
        showToast('Paste at least one phone number first.', 'error');
        return;
      }
      const items = parseBulkTextLines(txt, state.defaultCountryCode);
      mergeContacts(items, {
        deduplicate: $('chkDeduplicatePaste').checked,
        replace: $('chkReplaceList').checked
      });
      $('bulkPasteTextarea').value = '';
      closePaste();
    });

    // Load 1,000 Demo Contacts
    $('btnLoadSample1000').addEventListener('click', () => {
      const groups = ['Class 6A', 'Class 7B', 'Class 8A', 'Class 9C', 'Class 10A', 'Class 11 Sci', 'Class 12 Com'];
      const demo = [];
      for (let i = 1; i <= 1000; i++) {
        const num = '90000' + String(i).padStart(5, '0');
        const norm = normalizePhone(num, state.defaultCountryCode);
        demo.push({
          name: `Parent ${String(i).padStart(4, '0')}`,
          group: groups[i % groups.length],
          custom1: `Roll-${1000 + i}`,
          phoneRaw: num,
          phone: norm.digits,
          displayPhone: norm.display,
          valid: norm.valid,
          error: ''
        });
      }
      mergeContacts(demo, { deduplicate: false, replace: true });
    });

    // Table Filters & Bulk Actions
    $('searchRecipients').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      state.currentPage = 1;
      renderContactsTable();
    });
    $('filterStatus').addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      state.currentPage = 1;
      renderContactsTable();
    });
    $('btnPagePrev').addEventListener('click', () => {
      if (state.currentPage > 1) { state.currentPage--; renderContactsTable(); }
    });
    $('btnPageNext').addEventListener('click', () => {
      state.currentPage++;
      renderContactsTable();
    });
    $('btnJumpActive').addEventListener('click', () => {
      if (!state.campaign.currentContactId) return;
      const filtered = getFilteredContacts();
      const idx = filtered.findIndex((item) => item.contact.id === state.campaign.currentContactId);
      if (idx >= 0) {
        state.currentPage = Math.floor(idx / PAGE_SIZE) + 1;
        renderContactsTable();
      }
    });

    $('btnResetPending').addEventListener('click', () => {
      state.contacts.forEach((c) => {
        if (c.status !== 'invalid') {
          c.status = 'pending';
          c.error = '';
        }
      });
      schedulePersistContacts();
      renderContactsTable();
      showToast('All valid contacts reset to Pending.', 'success');
    });

    $('btnRetryFailed').addEventListener('click', () => {
      let count = 0;
      state.contacts.forEach((c) => {
        if (c.status === 'failed') {
          c.status = 'pending';
          c.error = '';
          count++;
        }
      });
      schedulePersistContacts();
      renderContactsTable();
      showToast(count ? `${count} failed contacts moved back to Pending.` : 'No failed contacts to retry.', 'success');
    });

    $('btnExportCsv').addEventListener('click', () => {
      if (state.contacts.length === 0) {
        showToast('No contacts to export.', 'error');
        return;
      }
      const csv = buildReportCsv(state.contacts);
      const fname = `CambridgeConnect_Report_${new Date().toISOString().slice(0, 10)}.csv`;
      if (window.CambridgeAndroid && typeof window.CambridgeAndroid.saveCsvReport === 'function') {
        const savedPath = window.CambridgeAndroid.saveCsvReport(fname, csv);
        if (savedPath) {
          showToast(`Saved CSV report: ${savedPath}`, 'success');
          return;
        }
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    $('btnClearContacts').addEventListener('click', () => {
      if (state.contacts.length === 0) return;
      stopCampaign('Cleared contact list');
      state.contacts = [];
      state.campaign.currentContactId = null;
      updateSpotlightCard(null);
      schedulePersistContacts();
      renderContactsTable();
      $('importSummaryText').textContent = 'Import Excel (.xlsx), CSV, or paste numbers directly';
      showToast('Cleared all contacts.', 'success');
    });

    // Event delegation on contacts table
    $('contactsTableBody').addEventListener('click', async (e) => {
      const sendBtn = e.target.closest('.row-send-btn');
      if (sendBtn) {
        const contact = state.contacts.find((c) => c.id === sendBtn.dataset.id);
        if (!contact) return;
        if (contact.status === 'invalid') {
          showToast('Cannot send to an invalid phone number.', 'error');
          return;
        }
        await dispatchSingleContact(contact, false);
        return;
      }
      const delBtn = e.target.closest('.row-del-btn');
      if (delBtn) {
        state.contacts = state.contacts.filter((c) => c.id !== delBtn.dataset.id);
        schedulePersistContacts();
        renderContactsTable();
      }
    });
  }

  async function init() {
    const [savedSettings, savedContacts] = await Promise.all([
      Storage.loadState('settings', null),
      Storage.loadState('contacts', [])
    ]);

    if (savedSettings) {
      state.lang = savedSettings.lang || 'en-IN';
      state.script = savedSettings.script || 'en';
      state.phonetic = savedSettings.phonetic !== undefined ? savedSettings.phonetic : true;
      state.theme = savedSettings.theme || 'light';
      state.message = savedSettings.message !== undefined ? savedSettings.message : DEFAULT_TEMPLATES[0].text;
      state.customTemplates = Array.isArray(savedSettings.customTemplates) ? savedSettings.customTemplates : [];
      state.mode = savedSettings.mode || 'guided';
      state.guidedTarget = savedSettings.guidedTarget || (window.CambridgeAndroid ? 'app' : 'web');
      state.guidedAdvance = savedSettings.guidedAdvance || 'auto10';
      state.chimeEnabled = savedSettings.chimeEnabled !== undefined ? savedSettings.chimeEnabled : true;
      state.autoCopy = savedSettings.autoCopy !== undefined ? savedSettings.autoCopy : true;
      state.intervalSeconds = savedSettings.intervalSeconds || 10;
      state.jitterEnabled = !!savedSettings.jitterEnabled;
      state.defaultCountryCode = savedSettings.defaultCountryCode || '91';
      if (savedSettings.apiConfig) {
        Object.assign(state.apiConfig, savedSettings.apiConfig);
      }
    } else if (window.CambridgeAndroid) {
      state.guidedTarget = 'app';
    }

    if (Array.isArray(savedContacts)) {
      state.contacts = savedContacts;
    }

    applyTheme(state.theme);
    $('messageInput').value = state.message;
    $('chkPhonetic').checked = state.phonetic;
    $('guidedTargetSelect').value = state.guidedTarget;
    $('guidedAdvanceSelect').value = state.guidedAdvance;
    $('chkChime').checked = state.chimeEnabled;
    $('chkAutoCopy').checked = state.autoCopy;
    $('intervalSecondsInput').value = String(state.intervalSeconds);
    $('chkJitter').checked = state.jitterEnabled;
    $('defaultCountryCode').value = state.defaultCountryCode;

    $('apiPhoneNumberId').value = state.apiConfig.phoneNumberId || '';
    $('apiWabaId').value = state.apiConfig.wabaId || '';
    $('apiVersion').value = state.apiConfig.version || 'v22.0';
    $('apiAccessToken').value = state.apiConfig.accessToken || '';
    $('apiMessageType').value = state.apiConfig.messageType || 'template';
    $('apiTemplateName').value = state.apiConfig.templateName || '';
    $('apiTemplateLang').value = state.apiConfig.templateLang || 'en_US';
    $('apiTemplateVars').value = state.apiConfig.templateVars !== undefined ? state.apiConfig.templateVars : '';

    document.querySelectorAll('.preset-btn').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.sec, 10) === state.intervalSeconds);
    });

    selectLanguage(state.lang, state.script);
    setEngineMode(state.mode);
    updateApiTemplateVisibility();
    renderTemplates();
    bindEvents();
    renderContactsTable();
    updateMessageMetaAndPreview();
  }

  init();
})();
