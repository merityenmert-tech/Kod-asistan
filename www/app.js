/* ============================================================
   Kod Asistanı — uygulama mantığı
   - Çok dilli yazılı + sesli sohbet
   - OpenRouter / OpenAI uyumlu / Ollama desteği (akışlı)
   - Anahtarsız çalışan yerleşik kütüphane ve kural tabanlı denetim
   - Hata, zaman aşımı ve yeniden deneme yönetimi
   ============================================================ */
(function () {
  "use strict";

  /* ------------------------------------------------------------
     Sabitler
     ------------------------------------------------------------ */
  const LS = {
    settings: "ka.settings.v1",
    sessions: "ka.sessions.v1",
    current: "ka.current.v1",
  };

  const FENCE = "```";

  const DEFAULT_SETTINGS = {
    provider: "openrouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openrouter/auto",
    apiKey: "",
    transport: "auto",
    replyLang: "auto",
    sttLang: "tr-TR",
    tts: true,
    autoSpeak: true,
    autoSend: false,
    rate: 1,
    pitch: 1,
    voiceURI: "",
    theme: "dark",
    compact: false,
    systemExtra: "",
  };

  const PROVIDERS = {
    openrouter: {
      baseUrl: "https://openrouter.ai/api/v1",
      model: "openrouter/auto",
      models: [
        "openrouter/auto",
        "meta-llama/llama-3.3-70b-instruct:free",
        "deepseek/deepseek-chat",
        "qwen/qwen-2.5-coder-32b-instruct",
        "google/gemini-2.0-flash-001",
        "openai/gpt-4o-mini",
      ],
    },
    custom: {
      baseUrl: "http://192.168.1.10:1234/v1",
      model: "local-model",
      models: ["local-model", "gpt-4o-mini", "qwen2.5-coder"],
    },
    ollama: {
      baseUrl: "http://localhost:11434/v1",
      model: "qwen2.5-coder:7b",
      models: ["qwen2.5-coder:7b", "llama3.1:8b", "deepseek-coder-v2:16b", "mistral:7b"],
    },
    offline: { baseUrl: "", model: "", models: [] },
  };

  const LANG_NAMES = {
    tr: "Türkçe", en: "English", de: "Deutsch", fr: "Français", es: "Español",
    it: "Italiano", pt: "Português", ru: "Русский", ar: "العربية", zh: "中文",
    ja: "日本語", ko: "한국어", hi: "हिन्दी", nl: "Nederlands", pl: "Polski",
    uk: "Українська", el: "Ελληνικά", he: "עברית", th: "ไทย",
  };

  const TTS_LANG = {
    tr: "tr-TR", en: "en-US", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT",
    pt: "pt-BR", ru: "ru-RU", ar: "ar-SA", zh: "zh-CN", ja: "ja-JP", ko: "ko-KR",
    hi: "hi-IN", nl: "nl-NL", pl: "pl-PL", uk: "uk-UA", el: "el-GR", he: "he-IL", th: "th-TH",
  };

  const LANG_NOTES = {
    de: "Hinweis: Der Offline-Modus antwortet ausführlich auf Türkisch/Englisch. Für volle deutsche Antworten verbinde ein KI-Modell in den Einstellungen.",
    fr: "Remarque : le mode hors ligne répond en détail en turc/anglais. Pour des réponses complètes en français, connectez un modèle IA dans les réglages.",
    es: "Nota: el modo sin conexión responde en detalle en turco/inglés. Para respuestas completas en español, conecta un modelo de IA en Ajustes.",
    it: "Nota: la modalità offline risponde in dettaglio in turco/inglese. Per risposte complete in italiano, collega un modello IA nelle impostazioni.",
    pt: "Nota: o modo offline responde em detalhes em turco/inglês. Para respostas completas em português, conecte um modelo de IA nas configurações.",
    ru: "Примечание: офлайн-режим подробно отвечает на турецком/английском. Для полных ответов на русском подключите ИИ-модель в настройках.",
    ar: "ملاحظة: يرد الوضع دون الاتصال بالتفصيل بالتركية/الإنجليزية. للحصول على إجابات كاملة بالعربية، اربط نموذج ذكاء اصطناعي من الإعدادات.",
    zh: "提示：离线模式目前提供土耳其语/英语的详细回答。要获得完整中文回答，请在设置中连接 AI 模型。",
    ja: "ヒント：オフラインモードはトルコ語/英語で詳しく回答します。日本語で完全な回答を得るには、設定で AI モデルを接続してください。",
    ko: "안내: 오프라인 모드는 터키어/영어로 자세히 답변합니다. 한국어로 완전한 답변을 받으려면 설정에서 AI 모델을 연결하세요.",
    hi: "नोट: ऑफ़लाइन मोड तुर्की/अंग्रेज़ी में विस्तृत उत्तर देता है। पूरी हिंदी में उत्तर के लिए सेटिंग्स में AI मॉडल जोड़ें।",
  };

  const SUGGESTION_MODES = { chat: "chat", code: "code", review: "review" };

  /* ------------------------------------------------------------
     Kısayollar ve yardımcılar
     ------------------------------------------------------------ */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
  function escapeAttr(s) { return escapeHtml(s).replace(/`/g, "&#096;"); }

  let toastTimer = null;
  function toast(msg, isErr) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("err", !!isErr);
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  const debounce = (fn, ms) => {
    let t = null;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  };

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleString("tr-TR", {
        day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
      });
    } catch { return ""; }
  }

  /* ------------------------------------------------------------
     Durum
     ------------------------------------------------------------ */
  let settings = loadSettings();
  let sessions = loadSessions();
  let currentId = localStorage.getItem(LS.current) || null;
  let mode = "chat";
  let busy = false;
  let abortCtrl = null;
  let stopRequested = false;
  let proxyAvailable = false;
  let voices = [];
  let libCat = "all";
  let libQuery = "";
  let speaking = false;

  const messagesEl = $("#messages");
  const promptEl = $("#prompt");
  const chatEl = $("#chat");
  const welcomeEl = $("#welcome");

  /* ------------------------------------------------------------
     Ayarlar
     ------------------------------------------------------------ */
  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS.settings) || "{}");
      const merged = Object.assign({}, DEFAULT_SETTINGS, raw);
      if (!LANG_NAMES[merged.replyLang] && merged.replyLang !== "auto") merged.replyLang = "auto";
      return merged;
    } catch {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function persistSettings() {
    try { localStorage.setItem(LS.settings, JSON.stringify(settings)); } catch { /* dolu olabilir */ }
  }

  function applyTheme() {
    document.documentElement.dataset.theme = settings.theme === "light" ? "light" : "dark";
    document.body.classList.toggle("compact", !!settings.compact);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", settings.theme === "light" ? "#f4f6fb" : "#0b1020");
  }

  function hasCredentials() {
    if (settings.provider === "offline") return false;
    if (settings.provider === "openrouter") return !!String(settings.apiKey || "").trim();
    return !!String(settings.baseUrl || "").trim();
  }

  function canUseAI() { return hasCredentials(); }

  function shortModel() {
    if (settings.provider === "offline") return "kütüphane";
    const m = String(settings.model || "").split("/").pop();
    return m || "model";
  }

  function updateStatus(text, cls) {
    const pill = $("#statusPill");
    const label = $("#statusText");
    if (!pill || !label) return;
    pill.className = "status-pill" + (cls ? " " + cls : "");
    label.textContent = text;
    pill.title = text;
  }

  function refreshStatus() {
    if (busy) return updateStatus("Düşünüyor…", "busy");
    if (settings.provider === "offline") return updateStatus("Kütüphane modu", "warn");
    if (!hasCredentials()) return updateStatus("Anahtar gerekli", "warn");
    updateStatus("Hazır • " + shortModel(), "ok");
  }

  /* ------------------------------------------------------------
     Oturumlar
     ------------------------------------------------------------ */
  function loadSessions() {
    try {
      const arr = JSON.parse(localStorage.getItem(LS.sessions) || "[]");
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((s) => s && s.id && Array.isArray(s.messages))
        .map((s) => {
          s.messages = s.messages.filter((m) => m && m.role && !(m.pending && !m.content));
          return s;
        })
        .filter((s) => s.messages.length > 0);
    } catch { return []; }
  }

  function persistSessions() {
    try {
      const trimmed = sessions.slice(-40).map((s) => ({
        id: s.id,
        title: s.title,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        messages: s.messages.slice(-200),
      }));
      localStorage.setItem(LS.sessions, JSON.stringify(trimmed));
    } catch (e) {
      /* Yer dolduysa eski oturumları at */
      try {
        sessions = sessions.slice(-8);
        localStorage.setItem(LS.sessions, JSON.stringify(sessions));
      } catch { /* yoksay */ }
    }
  }

  function currentSession() {
    if (!currentId) return null;
    return sessions.find((s) => s.id === currentId) || null;
  }

  function ensureSession() {
    let s = currentSession();
    if (s) return s;
    s = {
      id: uid(),
      title: "Yeni sohbet",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    sessions.push(s);
    currentId = s.id;
    try { localStorage.setItem(LS.current, currentId); } catch { /* yoksay */ }
    renderSessions();
    return s;
  }

  function saveCurrent() {
    const s = currentSession();
    if (!s) return;
    s.updatedAt = Date.now();
    persistSessions();
  }

  function newChat() {
    if (busy && abortCtrl) { stopRequested = true; abortCtrl.abort(); }
    currentId = null;
    try { localStorage.removeItem(LS.current); } catch { /* yoksay */ }
    messagesEl.innerHTML = "";
    showWelcome(true);
    renderSessions();
    speechStop();
    closeDrawer();
    promptEl.focus();
  }

  function loadSession(id) {
    const s = sessions.find((x) => x.id === id);
    if (!s) return;
    currentId = id;
    try { localStorage.setItem(LS.current, currentId); } catch { /* yoksay */ }
    renderMessages();
    renderSessions();
    closeDrawer();
    speechStop();
  }

  function deleteSession(id) {
    sessions = sessions.filter((s) => s.id !== id);
    persistSessions();
    if (currentId === id) {
      currentId = null;
      try { localStorage.removeItem(LS.current); } catch { /* yoksay */ }
      messagesEl.innerHTML = "";
      showWelcome(true);
    }
    renderSessions();
    toast("Sohbet silindi");
  }

  function titleFrom(text) {
    const clean = String(text).replace(/\s+/g, " ").trim();
    return clean.length > 48 ? clean.slice(0, 48) + "…" : clean || "Yeni sohbet";
  }

  /* ------------------------------------------------------------
     Markdown
     ------------------------------------------------------------ */
  function highlight(code, lang) {
    if (!code) return "";
    if (String(lang).toLowerCase() === "text") return escapeHtml(code);

    const re = new RegExp(
      [
        "(\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)", // yorum
        "(\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'|`(?:\\\\.|[^`\\\\])*`)", // metin
        "\\b(\\d+(?:\\.\\d+)?)\\b", // sayı
        "\\b(if|else|elif|for|while|return|function|def|class|import|from|using|namespace|public|private|protected|internal|static|void|int|float|double|string|bool|boolean|var|let|const|async|await|try|catch|finally|throw|new|this|self|super|extends|implements|interface|struct|enum|switch|case|break|continue|true|false|null|None|True|False|and|or|not|in|is|with|as|yield|lambda|package|end|func|match|when|SELECT|FROM|WHERE|JOIN|GROUP|ORDER|BY|INSERT|UPDATE|DELETE|CREATE|TABLE|CONSTRAINT|NOT|NULL|PRIMARY|KEY|FOREIGN|REFERENCES|INDEX)\\b",
      ].join("|"),
      "g"
    );

    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) out += escapeHtml(code.slice(last, m.index));
      const cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "n" : "k";
      out += '<span class="tok-' + cls + '">' + escapeHtml(m[0]) + "</span>";
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    out += escapeHtml(code.slice(last));
    return out;
  }

  function codeBlockHtml(block) {
    const lang = (block.lang || "kod").toLowerCase();
    return (
      '<div class="code-block"><div class="code-head">' +
      '<span class="lang">' + escapeHtml(lang) + "</span>" +
      '<button class="copy-code" type="button">Kopyala</button>' +
      "</div><pre><code>" + highlight(block.code, lang) + "</code></pre></div>"
    );
  }

  function inlineMd(s) {
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    s = s.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
    return s;
  }

  function splitTableRow(line) {
    let s = line.trim();
    if (s.startsWith("|")) s = s.slice(1);
    if (s.endsWith("|")) s = s.slice(0, -1);
    return s.split("|").map((c) => c.trim());
  }

  function renderMarkdown(src) {
    if (!src) return "";
    const blocks = [];
    const inlines = [];

    let text = String(src).replace(/```([\w+#.\-]*)[ \t]*\r?\n([\s\S]*?)```/g,
      function (m, lang, code) {
        const i = blocks.length;
        blocks.push({ lang: lang || "", code: code.replace(/\n+$/, "") });
        return "\u0000B" + i + "\u0000";
      });

    text = text.replace(/`([^`\n]+)`/g, function (m, code) {
      const i = inlines.length;
      inlines.push(code);
      return "\u0000I" + i + "\u0000";
    });

    text = escapeHtml(text);

    const lines = text.split(/\r?\n/);
    const out = [];
    let i = 0;

    const isBlockStart = (ln) => {
      const t = ln.trim();
      return (
        /^#{1,6}\s+/.test(ln) ||
        /^>/.test(t) ||
        /^([-*+]|\d+\.)\s+/.test(t) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(t) ||
        /^\u0000B\d+\u0000$/.test(t)
      );
    };

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      if (/^\u0000B\d+\u0000$/.test(line.trim())) { out.push(line.trim()); i++; continue; }

      let m = line.match(/^\s*(#{1,6})\s+(.*)$/);
      if (m) {
        const lv = Math.min(6, m[1].length);
        out.push("<h" + lv + ">" + inlineMd(m[2]) + "</h" + lv + ">");
        i++; continue;
      }

      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push("<hr>"); i++; continue; }

      if (/^\s*>/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) {
          buf.push(lines[i].replace(/^\s*>\s?/, ""));
          i++;
        }
        out.push("<blockquote>" + inlineMd(buf.join(" ")) + "</blockquote>");
        continue;
      }

      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
          items.push("<li>" + inlineMd(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, "")) + "</li>");
          i++;
        }
        out.push(ordered ? "<ol>" + items.join("") + "</ol>" : "<ul>" + items.join("") + "</ul>");
        continue;
      }

      if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?/.test(lines[i + 1])) {
        const head = splitTableRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        out.push(
          "<table><thead><tr>" +
          head.map((h) => "<th>" + inlineMd(h) + "</th>").join("") +
          "</tr></thead><tbody>" +
          rows.map((r) => "<tr>" + r.map((c) => "<td>" + inlineMd(c) + "</td>").join("") + "</tr>").join("") +
          "</tbody></table>"
        );
        continue;
      }

      const para = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
        para.push(lines[i]);
        i++;
      }
      out.push("<p>" + inlineMd(para.join(" ")) + "</p>");
    }

    let html = out.join("\n");
    html = html.replace(/\u0000B(\d+)\u0000/g, function (m, n) {
      return codeBlockHtml(blocks[Number(n)] || { code: "" });
    });
    html = html.replace(/\u0000I(\d+)\u0000/g, function (m, n) {
      return "<code>" + escapeHtml(inlines[Number(n)] || "") + "</code>";
    });
    return html;
  }

  /* ------------------------------------------------------------
     Dil algılama
     ------------------------------------------------------------ */
  const LATIN_WORDS = {
    tr: ["bir", "ve", "bu", "için", "ile", "nasıl", "neden", "çok", "ama", "veya", "kod", "yaz", "oyun", "hata", "nerede", "olarak", "ben", "sen", "bana", "lütfen", "merhaba", "teşekkür", "değil", "var", "yok", "daha", "şu", "şey", "yap", "olsun", "isterim", "kullan", "göster", "denetle", "açıkla"],
    en: ["the", "and", "this", "that", "for", "with", "how", "why", "what", "code", "write", "game", "error", "where", "please", "hello", "thanks", "not", "have", "want", "make", "use", "show", "fix", "need", "review", "explain"],
    de: ["und", "der", "die", "das", "für", "mit", "wie", "warum", "was", "code", "schreiben", "spiel", "fehler", "bitte", "hallo", "danke", "nicht", "haben", "will", "machen", "prüfen", "erklären"],
    fr: ["et", "le", "la", "les", "pour", "avec", "comment", "pourquoi", "quoi", "code", "écrire", "jeu", "erreur", "bonjour", "merci", "pas", "avoir", "vouloir", "faire", "vérifier", "expliquer"],
    es: ["y", "el", "la", "los", "para", "con", "cómo", "por", "qué", "código", "escribir", "juego", "error", "hola", "gracias", "no", "tener", "querer", "hacer", "revisar", "explicar"],
    it: ["e", "il", "la", "per", "con", "come", "perché", "cosa", "codice", "scrivere", "gioco", "errore", "ciao", "grazie", "non", "avere", "volere", "fare", "controllare", "spiegare"],
    pt: ["e", "o", "a", "para", "com", "como", "por", "que", "código", "escrever", "jogo", "erro", "olá", "obrigado", "não", "ter", "querer", "fazer", "revisar", "explicar"],
  };

  function detectLang(text) {
    const t = String(text || "");
    if (!t.trim()) return "tr";

    const scripts = [
      ["ru", (t.match(/[\u0400-\u04FF]/g) || []).length],
      ["ar", (t.match(/[\u0600-\u06FF]/g) || []).length],
      ["he", (t.match(/[\u0590-\u05FF]/g) || []).length],
      ["el", (t.match(/[\u0370-\u03FF]/g) || []).length],
      ["th", (t.match(/[\u0E00-\u0E7F]/g) || []).length],
      ["hi", (t.match(/[\u0900-\u097F]/g) || []).length],
      ["ko", (t.match(/[\uAC00-\uD7AF]/g) || []).length],
      ["ja", (t.match(/[\u3040-\u30FF]/g) || []).length],
      ["zh", (t.match(/[\u4E00-\u9FFF]/g) || []).length],
    ];
    scripts.sort((a, b) => b[1] - a[1]);
    if (scripts[0][1] >= 2) return scripts[0][0];

    const lower = t.toLowerCase();
    const words = lower.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    let best = "tr";
    let bestScore = 0;
    Object.keys(LATIN_WORDS).forEach((lang) => {
      let score = 0;
      const list = LATIN_WORDS[lang];
      words.forEach((w) => { if (list.indexOf(w) !== -1) score += 1; });
      if (score > bestScore) { bestScore = score; best = lang; }
    });
    if (bestScore >= 1) return best;

    const trChars = (lower.match(/[ğış]/g) || []).length;
    if (trChars >= 1) return "tr";
    if (/[a-zA-Z]/.test(t)) return "en";
    return "tr";
  }

  function resolveLang(text) {
    if (settings.replyLang && settings.replyLang !== "auto") return settings.replyLang;
    return detectLang(text);
  }

  function langTitle(code) { return LANG_NAMES[code] || code || "Türkçe"; }

  function lastUserText() {
    const s = currentSession();
    if (!s) return "";
    for (let i = s.messages.length - 1; i >= 0; i--) {
      if (s.messages[i].role === "user") return s.messages[i].content;
    }
    return "";
  }

  /* ------------------------------------------------------------
     Kütüphane
     ------------------------------------------------------------ */
  const LIB = (window.KA_LIBRARY && Array.isArray(window.KA_LIBRARY.entries))
    ? window.KA_LIBRARY
    : { entries: [], categories: [{ id: "all", label: "Tümü", icon: "✨" }] };

  function libEntry(id) { return LIB.entries.find((e) => e.id === id) || null; }

  function searchLibrary(text, limit) {
    const t = String(text || "").toLocaleLowerCase("tr");
    if (!t.trim()) return [];
    const tokens = t.split(/[^\p{L}\p{N}+#.]+/u).filter((w) => w.length > 2);

    const scored = LIB.entries.map((entry) => {
      let score = 0;
      const hay = (entry.title + " " + entry.desc + " " + entry.tags.join(" ")).toLocaleLowerCase("tr");
      entry.tags.forEach((tag) => {
        if (t.indexOf(tag) !== -1) score += tag.length > 4 ? 3 : 2;
      });
      tokens.forEach((tok) => {
        if (hay.indexOf(tok) !== -1) score += 1;
      });
      return { entry: entry, score: score };
    }).filter((x) => x.score > 0);

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit || 3).map((x) => x.entry);
  }

  function detectTech(text) {
    const t = String(text || "");
    const list = [
      ["unity", /unity|monobehaviour|rigidbody|gameobject|c#|csharp/i],
      ["godot", /godot|gdscript/i],
      ["python", /python|pygame|django|flask|fastapi|pandas|\.py\b/i],
      ["web", /html|css|javascript|typescript|\bjs\b|canvas|tarayıcı|web sitesi|web app/i],
      ["react", /react native|react|next\.?js|flutter|dart|mobil uygulama/i],
      ["dotnet", /\.net|dotnet|asp\.net/i],
      ["cpp", /c\+\+|cpp/i],
      ["java", /\bjava\b/i],
      ["sql", /sql|veritaban|database|sorgu|sqlite/i],
      ["git", /\bgit\b|commit|branch|merge/i],
    ];
    for (let i = 0; i < list.length; i++) {
      if (list[i][1].test(t)) return list[i][0];
    }
    return null;
  }

  /* ------------------------------------------------------------
     Ses (TTS)
     ------------------------------------------------------------ */
  const speech = {
    supported: typeof window.speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined",
    loadVoices: function () {
      if (!this.supported) return;
      try { voices = window.speechSynthesis.getVoices() || []; } catch { voices = []; }
      populateVoiceSelect();
    },
    pickVoice: function (tag) {
      if (!voices.length) return null;
      if (settings.voiceURI) {
        const exact = voices.find((v) => v.voiceURI === settings.voiceURI);
        if (exact) return exact;
      }
      const full = tag.toLowerCase();
      const prefix = full.split("-")[0];
      let v = voices.find((x) => x.lang && x.lang.toLowerCase() === full);
      if (!v) v = voices.find((x) => x.lang && x.lang.toLowerCase().split("-")[0] === prefix);
      if (!v) v = voices.find((x) => x.default);
      return v || null;
    },
    speak: function (text, langCode, force) {
      if (!this.supported) { toast("Bu tarayıcı sesli okumayı desteklemiyor.", true); return; }
      if (!force && !settings.tts) return;
      const clean = stripForSpeech(text);
      if (!clean) return;

      this.stop();
      const tag = TTS_LANG[langCode] || TTS_LANG[detectLang(text)] || "tr-TR";
      const voice = this.pickVoice(tag);
      const chunks = chunkText(clean, 220);
      if (!chunks.length) return;

      speaking = true;
      setSpeakingBar(true);

      chunks.forEach(function (part, idx) {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = tag;
        if (voice) u.voice = voice;
        u.rate = clamp(Number(settings.rate) || 1, 0.5, 2);
        u.pitch = clamp(Number(settings.pitch) || 1, 0.5, 2);
        if (idx === chunks.length - 1) {
          u.onend = function () { speaking = false; setSpeakingBar(false); };
          u.onerror = function () { speaking = false; setSpeakingBar(false); };
        }
        try { window.speechSynthesis.speak(u); } catch { /* yoksay */ }
      });
    },
    stop: function () {
      if (!this.supported) return;
      try { window.speechSynthesis.cancel(); } catch { /* yoksay */ }
      speaking = false;
      setSpeakingBar(false);
    },
  };

  function speechStop() { speech.stop(); }

  function stripForSpeech(text) {
    return String(text || "")
      .replace(/```[\s\S]*?```/g, " Kod bloğu ekranda. ")
      .replace(/`[^`]*`/g, " ")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, " bağlantı ")
      .replace(/^[>\-#*\s]+/gm, " ")
      .replace(/[*_~|]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 6000);
  }

  function chunkText(text, maxLen) {
    const parts = String(text).split(/(?<=[.!?…])\s+/);
    const out = [];
    let buf = "";
    parts.forEach(function (p) {
      if ((buf + " " + p).trim().length > maxLen && buf) {
        out.push(buf.trim());
        buf = p;
      } else {
        buf = (buf ? buf + " " : "") + p;
      }
    });
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  let speakBar = null;
  function setSpeakingBar(on) {
    if (!speakBar) {
      speakBar = document.createElement("button");
      speakBar.className = "speak-bar";
      speakBar.type = "button";
      speakBar.textContent = "⏹ Sesli yanıtı durdur";
      speakBar.addEventListener("click", function () { speechStop(); });
      document.body.appendChild(speakBar);
    }
    speakBar.classList.toggle("show", !!on);
  }

  /* ------------------------------------------------------------
     Ses (STT)
     ------------------------------------------------------------ */
  function initMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const micBtn = $("#micBtn");
    if (!micBtn) return;

    if (!SR) {
      micBtn.addEventListener("click", function () {
        toast("Bu tarayıcıda mikrofon desteği yok. Chrome/Edge kullan veya yaz.", true);
      });
      return;
    }

    let rec = null;
    micBtn.addEventListener("click", function () {
      if (rec) {
        try { rec.stop(); } catch { /* yoksay */ }
        return;
      }
      if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
        toast("Mikrofon için HTTPS veya localhost gerekir.", true);
      }

      const base = promptEl.value.trim();
      let finalText = "";

      try {
        rec = new SR();
      } catch {
        toast("Mikrofon başlatılamadı.", true);
        rec = null;
        return;
      }

      rec.lang = settings.sttLang || "tr-TR";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onstart = function () {
        micBtn.classList.add("recording");
        toast("Dinliyorum… konuş");
      };
      rec.onresult = function (ev) {
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const t = ev.results[i][0].transcript;
          if (ev.results[i].isFinal) finalText += t;
          else interim += t;
        }
        promptEl.value = [base, finalText, interim].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
        autoGrow();
        updateCharHint();
      };
      rec.onerror = function (ev) {
        const map = {
          "not-allowed": "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.",
          "no-speech": "Ses duyamadım, tekrar dene.",
          "audio-capture": "Mikrofon bulunamadı.",
          "network": "Konuşma tanıma için internet bağlantısı gerekli.",
          "aborted": "",
        };
        const msg = map[ev.error] || ("Mikrofon hatası: " + ev.error);
        if (msg) toast(msg, true);
      };
      rec.onend = function () {
        micBtn.classList.remove("recording");
        rec = null;
        if (settings.autoSend && finalText.trim() && !busy) {
          setTimeout(function () { if (!busy) sendMessage(); }, 280);
        } else if (finalText.trim()) {
          toast("Yazıya döküldü ✓");
        }
      };

      try { rec.start(); } catch {
        rec = null;
        toast("Mikrofon zaten meşgul olabilir; bir saniye sonra dene.", true);
      }
    });
  }

  function populateVoiceSelect() {
    const sel = $("#voiceSelect");
    if (!sel) return;
    const current = settings.voiceURI;
    sel.innerHTML = '<option value="">Otomatik seç</option>';
    voices
      .slice()
      .sort(function (a, b) { return (a.lang || "").localeCompare(b.lang || ""); })
      .forEach(function (v) {
        const opt = document.createElement("option");
        opt.value = v.voiceURI;
        opt.textContent = v.name + " (" + v.lang + ")";
        if (v.voiceURI === current) opt.selected = true;
        sel.appendChild(opt);
      });
  }

  /* ------------------------------------------------------------
     Kütüphane arayüzü
     ------------------------------------------------------------ */
  function renderCats() {
    const wrap = $("#libCats");
    if (!wrap) return;
    wrap.innerHTML = "";
    LIB.categories.forEach(function (c) {
      const b = document.createElement("button");
      b.className = "cat" + (libCat === c.id ? " active" : "");
      b.type = "button";
      b.dataset.cat = c.id;
      b.textContent = (c.icon ? c.icon + " " : "") + c.label;
      wrap.appendChild(b);
    });
  }

  function renderLibList() {
    const wrap = $("#libList");
    if (!wrap) return;
    const q = libQuery.toLocaleLowerCase("tr").trim();
    const list = LIB.entries.filter(function (e) {
      if (libCat !== "all" && e.cat !== libCat) return false;
      if (!q) return true;
      const hay = (e.title + " " + e.desc + " " + e.lang + " " + e.tags.join(" ")).toLocaleLowerCase("tr");
      return hay.indexOf(q) !== -1;
    });

    if (!list.length) {
      wrap.innerHTML = '<div class="lib-empty">Sonuç yok. Farklı bir kelime dene.</div>';
      return;
    }

    wrap.innerHTML = list.map(function (e) {
      return (
        '<div class="lib-item" data-lib-id="' + escapeAttr(e.id) + '">' +
        "<h4>" + escapeHtml(e.title) + "</h4>" +
        "<p>" + escapeHtml(e.desc) + "</p>" +
        '<div class="lib-tags"><span class="lib-tag">' + escapeHtml(e.lang) + "</span>" +
        e.tags.slice(0, 3).map(function (t) { return '<span class="lib-tag">' + escapeHtml(t) + "</span>"; }).join("") +
        "</div></div>"
      );
    }).join("");
  }

  function showLibDetail(id) {
    const e = libEntry(id);
    const wrap = $("#libList");
    if (!e || !wrap) return;
    wrap.innerHTML =
      '<button class="mini-btn" type="button" data-lib-back style="margin-bottom:12px">← Geri</button>' +
      "<h3 style=\"margin:0 0 6px;font-size:1rem\">" + escapeHtml(e.title) + "</h3>" +
      '<p style="color:var(--muted);font-size:0.8rem;line-height:1.5;margin:0 0 8px">' + escapeHtml(e.desc) + "</p>" +
      codeBlockHtml(e) +
      '<div class="row-actions" style="margin-top:10px">' +
      '<button class="ghost-btn" type="button" data-lib-insert="' + escapeAttr(e.id) + '">➕ Sohbete ekle</button>' +
      "</div>";
    wrap.scrollTop = 0;
  }

  function renderSessions() {
    const wrap = $("#sessionList");
    if (!wrap) return;
    if (!sessions.length) {
      wrap.innerHTML = '<div class="lib-empty">Henüz sohbet yok. Yeni bir sohbet başlat.</div>';
      return;
    }
    wrap.innerHTML = sessions.slice().reverse().map(function (s) {
      return (
        '<div class="session-item' + (s.id === currentId ? " active" : "") + '">' +
        '<div class="s-main" data-session-open="' + escapeAttr(s.id) + '">' +
        "<strong>" + escapeHtml(s.title || "Sohbet") + "</strong>" +
        "<small>" + formatDate(s.updatedAt || s.createdAt) + " · " + s.messages.length + " mesaj</small>" +
        "</div>" +
        '<button class="session-del" type="button" data-session-del="' + escapeAttr(s.id) + '" aria-label="Sil">🗑</button>' +
        "</div>"
      );
    }).join("");
  }

  /* ------------------------------------------------------------
     Mesaj arayüzü
     ------------------------------------------------------------ */
  function showWelcome(show) {
    if (!welcomeEl) return;
    welcomeEl.classList.toggle("hidden", !show);
  }

  function scheduleScroll(force) {
    requestAnimationFrame(function () {
      if (!chatEl) return;
      const nearBottom = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 180;
      if (force || nearBottom) chatEl.scrollTop = chatEl.scrollHeight;
    });
  }

  function badge(text, cls) {
    return '<span class="badge ' + (cls || "") + '">' + escapeHtml(text) + "</span>";
  }

  function msgHtml(msg) {
    const isUser = msg.role === "user";
    const meta = msg.meta || {};
    const pending = !!msg.pending;
    const content = pending && !msg.content
      ? '<span class="typing"><i></i><i></i><i></i></span>'
      : '<div class="md">' + renderMarkdown(msg.content) + "</div>";

    let badges = "";
    if (!isUser) {
      if (meta.offline) badges += badge("çevrimdışı", "offline");
      else if (meta.model) badges += badge(meta.model, "model");
      if (meta.stopped) badges += badge("durduruldu");
    }

    let actions = "";
    if (!pending) {
      actions += '<button class="mini-btn" type="button" data-act="copy" data-id="' + escapeAttr(msg.id) + '">📋 Kopyala</button>';
      if (!isUser) {
        actions += '<button class="mini-btn" type="button" data-act="speak" data-id="' + escapeAttr(msg.id) + '">🔊 Dinle</button>';
      }
    }

    return (
      '<div class="msg ' + msg.role + '" data-id="' + escapeAttr(msg.id) + '">' +
      '<div class="avatar">' + (isUser ? "🧑" : "✦") + "</div>" +
      '<div class="bubble">' + content +
      '<div class="meta">' + badges +
      (actions ? '<div class="msg-actions">' + actions + "</div>" : "") +
      "</div></div></div>"
    );
  }

  function appendMessageEl(msg) {
    const holder = document.createElement("div");
    holder.innerHTML = msgHtml(msg);
    const el = holder.firstElementChild;
    messagesEl.appendChild(el);
    scheduleScroll(true);
    return el;
  }

  function addMessage(role, content, meta) {
    const sess = ensureSession();
    const msg = {
      id: uid(),
      role: role,
      content: content,
      meta: meta || {},
      at: Date.now(),
    };
    sess.messages.push(msg);
    showWelcome(false);
    appendMessageEl(msg);
    saveCurrent();
    return msg;
  }

  function renderMessages() {
    const s = currentSession();
    messagesEl.innerHTML = "";
    if (!s || !s.messages.length) {
      showWelcome(true);
      return;
    }
    showWelcome(false);
    s.messages.forEach(function (m) { appendMessageEl(m); });
    scheduleScroll(true);
  }

  function findMsg(id) {
    const s = currentSession();
    if (!s) return null;
    return s.messages.find(function (m) { return m.id === id; }) || null;
  }

  let liveRaf = null;
  let liveMsg = null;
  function scheduleLive(msg) {
    liveMsg = msg;
    if (liveRaf) return;
    liveRaf = requestAnimationFrame(function () {
      liveRaf = null;
      if (!liveMsg) return;
      const el = messagesEl.querySelector('.msg[data-id="' + liveMsg.id + '"]');
      if (el) {
        const md = el.querySelector(".md");
        if (md) md.innerHTML = renderMarkdown(liveMsg.content);
        const typing = el.querySelector(".typing");
        if (typing) typing.outerHTML = '<div class="md">' + renderMarkdown(liveMsg.content) + "</div>";
      }
      scheduleScroll(false);
    });
  }

  function replaceMessageEl(msg) {
    const el = messagesEl.querySelector('.msg[data-id="' + msg.id + '"]');
    if (!el) return;
    const holder = document.createElement("div");
    holder.innerHTML = msgHtml(msg);
    el.replaceWith(holder.firstElementChild);
  }

  /* ------------------------------------------------------------
     Sistem istemi ve kütüphane bağlamı
     ------------------------------------------------------------ */
  function modeInstruction(tr) {
    if (mode === "code") {
      return tr
        ? "Şu an KOD YAZMA modundasın. Tam, çalışır ve kopyalanabilir kod üret. Dosya adlarını belirt, gerekli kurulum komutlarını yaz, kodu kısa bir açıklamayla sun. Gereksiz uzun teori yerine doğrudan işe yarar kod ver."
        : "You are in CODE WRITING mode. Produce complete, runnable, copy-pasteable code. Name the files, include install commands, and add a short explanation. Prefer working code over long theory.";
    }
    if (mode === "review") {
      return tr
        ? "Şu an KOD DENETLEME modundasın. Kodu güvenlik, hatalar, performans ve okunabilirlik açısından incele. Şu başlıkları kullan: Özet, Kritik, Orta, Düşük, Puan /100, Düzeltilmiş kod. Mümkünse satır numarası ver. Sorun yoksa bunu açıkça söyle."
        : "You are in CODE REVIEW mode. Review the code for security, bugs, performance and readability. Use these sections: Summary, Critical, Medium, Low, Score /100, Fixed code. Include line numbers when possible. If there is no issue, say so clearly.";
    }
    return tr
      ? "Şu an sohbet modundasın. Kullanıcının sorusuna doğrudan, doğru ve faydalı cevap ver. Gerektiğinde kod örneği ekle."
      : "You are in chat mode. Answer directly, accurately and helpfully. Include a code example when useful.";
  }

  function relevantLibraryContext(text) {
    const found = searchLibrary(text, 2);
    if (!found.length) return "";
    const chunks = found.map(function (e) {
      return "### " + e.title + " (" + e.lang + ")\n" + e.desc + "\n\n" + FENCE + e.lang + "\n" +
        e.code.slice(0, 1400) + "\n" + FENCE;
    });
    return "Yerleşik kütüphaneden ilgili referanslar (gerçekten gerekiyorsa kullan; körü körüne kopyalama):\n\n" + chunks.join("\n\n");
  }

  function systemPrompt(text, lang) {
    const tr = lang === "tr";
    const parts = [
      'Sen "Kod Asistanı" adlı, kod yazabilen ve kodu denetleyebilen bir yapay zekâ asistanısın. Python, Unity/C#, web, mobil ve genel programlama konularında geniş bilgin var.',
      "DİL KURALI: Kullanıcı hangi dilde yazarsa o dilde yanıt ver. Şu anki yanıt dili: " + langTitle(lang) + " (" + lang + "). Yanıtını yalnızca bu dilde yaz; kod içindeki tanımlayıcılar doğal olabilir.",
      "BİÇİM: Markdown kullan. Kod bloklarını dil etiketiyle ver (" + FENCE + "python gibi). Kısa başlıklar, maddeler ve gerektiğinde tablo kullan. Cevabın sohbet ekranında gösterilecek ve sesli okunabilecek.",
      modeInstruction(tr),
      "Emin olmadığın bir şey varsa varsayımını açıkça belirt; API, sürüm veya kütüphane uydurma. Çalışmayan kodu çalışıyormuş gibi sunma.",
    ];
    const lib = relevantLibraryContext(text);
    if (lib) parts.push(lib);
    if (settings.systemExtra && settings.systemExtra.trim()) {
      parts.push("Kullanıcının ek talimatı: " + settings.systemExtra.trim());
    }
    return parts.join("\n\n");
  }

  function buildApiMessages(text, lang) {
    const s = currentSession();
    const history = (s ? s.messages : [])
      .filter(function (m) { return m && m.role && m.content && !m.pending; })
      .slice(-24)
      .map(function (m) {
        let c = m.content;
        if (c.length > 14000) c = c.slice(0, 14000) + "\n… (kısaltıldı)";
        return { role: m.role, content: c };
      });

    if (!history.length || history[history.length - 1].content !== text) {
      history.push({ role: "user", content: text });
    }
    return [{ role: "system", content: systemPrompt(text, lang) }].concat(history);
  }

  /* ------------------------------------------------------------
     API
     ------------------------------------------------------------ */
  function joinUrl(base, path) {
    let b = String(base || "").trim().replace(/\/+$/, "");
    if (!b) b = PROVIDERS[settings.provider] ? PROVIDERS[settings.provider].baseUrl : "";
    b = b.replace(/\/+$/, "");
    if (/\/chat\/completions$/.test(b)) return b;
    return b + path;
  }

  async function httpError(res) {
    let detail = "";
    try {
      const txt = await res.text();
      detail = txt.slice(0, 400);
    } catch { /* yoksay */ }
    const err = new Error("HTTP " + res.status + (detail ? ": " + detail : ""));
    err.status = res.status;
    err.detail = detail;
    return err;
  }

  function isNetworkError(e) {
    if (!e) return false;
    return e instanceof TypeError || /failed to fetch|networkerror|load failed|cors|fetch/i.test(String(e.message || ""));
  }

  function isRetryable(e) {
    if (!e) return false;
    if (isNetworkError(e)) return true;
    if (e.status === 429 || (e.status >= 500 && e.status <= 599)) return true;
    if (e.message === "EMPTY") return true;
    return false;
  }

  async function proxyFetch(url, body, key, signal) {
    const endpoint = new URL("api/chat", location.href).href;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: url, apiKey: key, body: body }),
      signal: signal,
    });
    if (!res.ok) throw await httpError(res);
    return res;
  }

  async function doFetch(url, body, key, signal) {
    const headers = { "Content-Type": "application/json" };
    if (key) headers["Authorization"] = "Bearer " + key;
    if (url.indexOf("openrouter.ai") !== -1) {
      try {
        headers["HTTP-Referer"] = location.origin || "https://localhost";
        headers["X-Title"] = "Kod Asistani";
      } catch { /* yoksay */ }
    }

    if (settings.transport === "proxy") {
      return proxyFetch(url, body, key, signal);
    }

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(body),
        signal: signal,
      });
      if (!res.ok) throw await httpError(res);
      return res;
    } catch (e) {
      if (settings.transport === "auto" && proxyAvailable && isNetworkError(e) && !(signal && signal.aborted)) {
        return proxyFetch(url, body, key, signal);
      }
      throw e;
    }
  }

  async function readResponse(res, onDelta) {
    const ct = String(res.headers.get("content-type") || "").toLowerCase();

    if (ct.indexOf("application/json") !== -1) {
      const data = await res.json();
      if (data && data.error) throw new Error(data.error.message || "API hatası");
      const c = (data && data.choices && data.choices[0] &&
        ((data.choices[0].message && data.choices[0].message.content) || data.choices[0].text)) || "";
      if (c) onDelta(c);
      return c;
    }

    if (!res.body) {
      const txt = await res.text();
      try {
        const data = JSON.parse(txt);
        if (data && data.error) throw new Error(data.error.message || "API hatası");
        const c = (data && data.choices && data.choices[0] &&
          ((data.choices[0].message && data.choices[0].message.content) || data.choices[0].text)) || "";
        if (c) onDelta(c);
        return c;
      } catch {
        if (txt) onDelta(txt);
        return txt;
      }
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let full = "";

    function handlePart(part) {
      const dataLines = part.split(/\r?\n/).filter(function (l) {
        return l.trim().indexOf("data:") === 0;
      });
      dataLines.forEach(function (line) {
        const payload = line.trim().slice(5).trim();
        if (!payload || payload === "[DONE]") return;
        let obj;
        try { obj = JSON.parse(payload); } catch { return; }
        if (obj && obj.error) throw new Error(obj.error.message || "API akış hatası");
        const ch = obj && obj.choices && obj.choices[0];
        if (!ch) return;
        const d = (ch.delta && ch.delta.content) || (ch.message && ch.message.content) || ch.text || "";
        if (d) { full += d; onDelta(d); }
      });
    }

    while (true) {
      const r = await reader.read();
      if (r.done) break;
      buf += dec.decode(r.value, { stream: true });
      const parts = buf.split(/\r?\n\r?\n/);
      buf = parts.pop();
      parts.forEach(handlePart);
    }
    if (buf.trim()) handlePart(buf);
    return full;
  }

  async function askModel(messages, opts) {
    const signal = opts.signal;
    const onDelta = opts.onDelta;

    const url = joinUrl(settings.baseUrl, "/chat/completions");
    const key = String(settings.apiKey || "").trim();
    const model = String(settings.model || "").trim() ||
      (PROVIDERS[settings.provider] ? PROVIDERS[settings.provider].model : "openrouter/auto");

    const body = {
      model: model,
      messages: messages,
      stream: true,
      temperature: 0.6,
    };

    let lastErr = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      let full = "";
      if (opts.onReset) opts.onReset();
      const ctrl = new AbortController();
      let stalled = false;
      let stallTimer = null;

      const armStall = function () {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(function () {
          stalled = true;
          try { ctrl.abort(); } catch { /* yoksay */ }
        }, 60000);
      };
      armStall();

      const onOuterAbort = function () {
        try { ctrl.abort(); } catch { /* yoksay */ }
      };
      if (signal) {
        if (signal.aborted) onOuterAbort();
        else signal.addEventListener("abort", onOuterAbort, { once: true });
      }

      try {
        const res = await doFetch(url, body, key, ctrl.signal);
        const text = await readResponse(res, function (d) {
          armStall();
          full += d;
          onDelta(d);
        });
        clearTimeout(stallTimer);
        if (signal) signal.removeEventListener("abort", onOuterAbort);
        if (!text && full) return full;
        if (!text && !full) throw new Error("EMPTY");
        return text;
      } catch (e) {
        clearTimeout(stallTimer);
        if (signal) signal.removeEventListener("abort", onOuterAbort);
        lastErr = e;

        if (signal && signal.aborted) throw e;
        if (stalled) {
          if (full) return full;
          if (attempt < 2) { await sleep(500); continue; }
          throw new Error("STALL");
        }
        if (isRetryable(e) && attempt < 2) {
          await sleep(1200 * (attempt + 1));
          continue;
        }
        throw e;
      }
    }
    throw lastErr || new Error("Bilinmeyen hata");
  }

  function errorText(err, lang) {
    const tr = lang === "tr";
    const msg = String((err && err.message) || err || "");
    if (/NO_KEY/i.test(msg)) return tr ? "API anahtarı yok." : "No API key.";
    if (/401|403/.test(msg)) return tr ? "API anahtarı geçersiz veya yetkisiz (401/403)." : "API key invalid or unauthorized (401/403).";
    if (/402/.test(msg)) return tr ? "Kredi/bakiye yetersiz (402)." : "Insufficient credits (402).";
    if (/429/.test(msg)) return tr ? "Çok fazla istek gönderildi (429)." : "Rate limited (429).";
    if (/404/.test(msg)) return tr ? "Model bulunamadı (404). Model adını kontrol et." : "Model not found (404). Check the model name.";
    if (/STALL/i.test(msg)) return tr ? "Yanıt zaman aşımına uğradı." : "Response timed out.";
    if (isNetworkError(err)) return tr ? "Ağa ulaşılamadı (internet, CORS veya sunucu adresi)." : "Network unreachable (internet, CORS or server URL).";
    if (/EMPTY/i.test(msg)) return tr ? "Model boş yanıt döndürdü." : "The model returned an empty response.";
    const short = msg.replace(/\s+/g, " ").slice(0, 220);
    return tr ? ("Beklenmeyen hata: " + short) : ("Unexpected error: " + short);
  }

  /* ------------------------------------------------------------
     Çevrimdışı beyin
     ------------------------------------------------------------ */
  function extractCode(text) {
    const blocks = [];
    const re = /```[\w+#.\-]*[ \t]*\r?\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m[1] && m[1].trim()) blocks.push(m[1].trim());
    }
    if (blocks.length) return blocks.join("\n\n");

    const after = String(text).replace(/^[\s\S]*?(denetle|incele|review|audit|kontrol et|check|analiz et|analyze)[^:\n]*[:\n]/i, "");
    const cand = (after.trim() || String(text).trim());
    const symbols = (cand.match(/[{}();=<>\[\]]/g) || []).length;
    const words = cand.split(/\s+/).filter(Boolean).length;
    const looksLikeCode =
      (symbols >= 4 && symbols / Math.max(1, words) > 0.1) ||
      /\n\s{2,}\S/.test(cand) ||
      /(^|\n)\s*(def |class |function |import |from |using |namespace |#include|public |private |static |const |let |var )/.test(cand);
    if (looksLikeCode) return cand;
    return "";
  }

  function lineOf(code, index) {
    return String(code).slice(0, index).split("\n").length;
  }

  function staticReview(code, lang) {
    const tr = lang !== "en" && !LANG_NOTES[lang] ? true : lang === "tr";
    const findings = [];
    const add = function (sev, title, detail, index) {
      findings.push({ sev: sev, title: title, detail: detail, line: index == null ? null : lineOf(code, index) });
    };

    let m;

    if (/^[\s]*$/.test(code) || code.length < 8) {
      return tr
        ? "Kod çok kısa görünüyor. Lütfen denetlenecek kodu tam olarak yapıştır."
        : "The code looks too short. Please paste the full code you want reviewed.";
    }

    if ((m = /(api[_-]?key|secret|token|password|sifre|şifre)\s*[:=]\s*['"][^'"]{8,}['"]/i.exec(code))) {
      add("kritik",
        tr ? "Koda gömülü gizli bilgi" : "Hardcoded secret",
        tr ? "API anahtarı/şifre doğrudan kodda. Bunu ortam değişkenine taşı ve anahtarı iptal edip yenile." :
          "An API key/password is embedded in code. Move it to an environment variable and rotate the key.",
        m.index);
    }

    const texts = code.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""')
      .replace(/\/\/[^\n]*/g, "").replace(/#[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");

    if ((m = /\b(eval|exec)\s*\(/.exec(texts))) {
      add("kritik", tr ? "eval/exec kullanımı" : "Use of eval/exec",
        tr ? "Kullanıcı girdisiyle birleşirse uzaktan kod çalıştırma riski doğurur. Mümkünse kaldır; zorunluysa girdiyi katı biçimde doğrula." :
          "Combined with user input this can allow remote code execution. Remove it if possible, or strictly validate input.", m.index);
    }

    if ((m = /\b(SELECT|INSERT|UPDATE|DELETE)\b[^\n;]{0,160}(\+|\$\{|\.format\(|%\s*\()/i.exec(code))) {
      add("kritik", tr ? "SQL enjeksiyonu riski" : "SQL injection risk",
        tr ? "Sorgu string birleştirmeyle kuruluyor. Parametreli sorgu (placeholder) kullan." :
          "The query is built by string concatenation. Use parameterized queries (placeholders).", m.index);
    }

    if ((m = /innerHTML\s*=/.exec(code))) {
      add("orta", tr ? "innerHTML ile HTML basma" : "Assigning HTML with innerHTML",
        tr ? "Değişken içerik basılıyorsa XSS oluşabilir. textContent kullan veya içeriği temizle." :
          "Dynamic content can cause XSS. Use textContent or sanitize the content.", m.index);
    }

    if ((m = /catch\s*(\([^)]*\))?\s*\{\s*\}/.exec(code))) {
      add("orta", tr ? "Boş catch bloğu" : "Empty catch block",
        tr ? "Hata sessizce yutuluyor. En azından logla ve kullanıcıya durumu bildir." :
          "The error is silently swallowed. At least log it and inform the user.", m.index);
    }

    if ((m = /except\s*:/.exec(code))) {
      add("orta", tr ? "Çıplak except" : "Bare except",
        tr ? "Tüm hataları yakalar; KeyboardInterrupt gibi kritik durumları da yutar. Belirli istisnaları yakala." :
          "Catches everything, including critical signals. Catch specific exceptions.", m.index);
    }

    if ((m = /def\s+\w+\([^)]*=\s*(\[\]|\{\})/.exec(code))) {
      add("orta", tr ? "Değiştirilebilir varsayılan argüman" : "Mutable default argument",
        tr ? "Liste/sözlük varsayılanı çağrılar arasında paylaşılır. None kullanıp içeride oluştur." :
          "A list/dict default is shared between calls. Use None and create it inside.", m.index);
    }

    if ((m = /==(?!=)/.exec(code)) && /(function|=>|const |let |console\.)/.test(code)) {
      add("orta", tr ? "== yerine === kullan" : "Prefer === over ==",
        tr ? "JavaScript'te == tür dönüşümü yapar. Katı eşitlik (===) beklenmeyen hataları önler." :
          "== coerces types in JavaScript. Strict equality (===) prevents surprises.", m.index);
    }

    if ((m = /void\s+Update\s*\([^)]*\)\s*\{[\s\S]{0,800}?GetComponent/.exec(code))) {
      add("orta", tr ? "Update içinde GetComponent" : "GetComponent inside Update",
        tr ? "Her karede arama yapar. Sonucu Awake/Start'ta bir alana cache'le." :
          "Searches every frame. Cache the result in a field during Awake/Start.", m.index);
    }

    if ((m = /FindObjectOfType\s*</.exec(code)) || (m = /FindObjectOfType\s*\(/.exec(code))) {
      add("dusuk", tr ? "FindObjectOfType kullanımı" : "FindObjectOfType usage",
        tr ? "Sahne genelinde arama pahalıdır ve Unity'de artık önerilmez. Referansı Inspector'dan veya FindFirstObjectByType ile bir kez al." :
          "Scene-wide search is expensive and deprecated. Get a reference once via the Inspector or FindFirstObjectByType.", m.index);
    }

    if ((m = /\b(TODO|FIXME)\b/.exec(code))) {
      add("dusuk", tr ? "Tamamlanmamış iş notu" : "Unfinished task note",
        tr ? "TODO/FIXME kalmış. Yayına çıkmadan önce çöz veya bir göreve dönüştür." :
          "TODO/FIXME left in code. Resolve it before release or turn it into a task.", m.index);
    }

    if ((m = /\b(console\.log|Debug\.Log|print\s*\()/.exec(code))) {
      add("dusuk", tr ? "Hata ayıklama çıktısı" : "Debug output",
        tr ? "Geliştirme çıktısı üretimde kalabilir. Log seviyesi kullan veya kaldır." :
          "Debug output may ship to production. Use a log level or remove it.", m.index);
    }

    if ((m = /\bvar\s+\w+/.exec(code)) && /(function|=>|const |let )/.test(code)) {
      add("dusuk", tr ? "var kullanımı" : "var usage",
        tr ? "Modern JavaScript'te let/const tercih edilir; var fonksiyon kapsamına taşar." :
          "Prefer let/const in modern JavaScript; var leaks to function scope.", m.index);
    }

    const lines = code.split("\n");
    for (let li = 0; li < lines.length; li++) {
      if (lines[li].length > 140) {
        add("dusuk", tr ? "Çok uzun satır" : "Very long line",
          tr ? "Satır " + (li + 1) + " çok uzun (" + lines[li].length + " karakter). Okunabilirlik için böl." :
            "Line " + (li + 1) + " is very long (" + lines[li].length + " chars). Split it for readability.");
        break;
      }
    }

    const pairs = [["{", "}"], ["(", ")"], ["[", "]"]];
    for (let pi = 0; pi < pairs.length; pi++) {
      const open = (texts.split(pairs[pi][0]).length - 1);
      const close = (texts.split(pairs[pi][1]).length - 1);
      if (open !== close) {
        add("kritik", tr ? "Dengesiz parantez/süslü parantez" : "Unbalanced brackets",
          tr ? (open + " adet '" + pairs[pi][0] + "' ve " + close + " adet '" + pairs[pi][1] + "' var. Kod büyük olasılıkla sözdizimi hatası verecek.") :
            (open + " '" + pairs[pi][0] + "' vs " + close + " '" + pairs[pi][1] + "'. The code will likely fail to parse."));
      }
    }

    const counts = { kritik: 0, orta: 0, dusuk: 0 };
    findings.forEach(function (f) { counts[f.sev] = (counts[f.sev] || 0) + 1; });
    const score = Math.max(5, 100 - counts.kritik * 20 - counts.orta * 8 - counts.dusuk * 2);

    const sevLabel = {
      kritik: tr ? "🔴 Kritik" : "🔴 Critical",
      orta: tr ? "🟠 Orta" : "🟠 Medium",
      dusuk: tr ? "🟡 Düşük" : "🟡 Low",
    };
    const sevTitle = {
      kritik: tr ? "Kritik" : "Critical",
      orta: tr ? "Orta" : "Medium",
      dusuk: tr ? "Düşük" : "Low",
    };

    const out = [];
    out.push("## 🔍 " + (tr ? "Kod Denetim Raporu" : "Code Review Report"));
    out.push(
      "**" + (tr ? "Puan" : "Score") + ": " + score + "/100** · " +
      counts.kritik + " " + sevTitle.kritik.toLocaleLowerCase("tr") + ", " +
      counts.orta + " " + sevTitle.orta.toLocaleLowerCase("tr") + ", " +
      counts.dusuk + " " + sevTitle.dusuk.toLocaleLowerCase("tr") + " " +
      (tr ? "bulgu" : "findings")
    );

    if (!findings.length) {
      out.push(tr
        ? "Kodda bilinen yaygın hatalara rastlamadım. Yine de birim testleri, sınır durumları (boş/0/çok büyük değer) ve hata yollarını elle dene."
        : "I did not find common issues. Still add unit tests and check edge cases (empty/zero/huge values) and error paths manually.");
      return out.join("\n\n");
    }

    ["kritik", "orta", "dusuk"].forEach(function (sev) {
      const list = findings.filter(function (f) { return f.sev === sev; });
      if (!list.length) return;
      out.push("### " + sevLabel[sev] + " (" + list.length + ")");
      out.push(list.map(function (f, idx) {
        return (idx + 1) + ". **" + f.title + "**" +
          (f.line ? " — " + (tr ? "satır" : "line") + " " + f.line : "") +
          "\n   " + f.detail;
      }).join("\n"));
    });

    out.push("### ✅ " + (tr ? "Sonraki adım" : "Next step"));
    out.push(tr
      ? "Önce kritik bulguları düzelt, sonra test ekle. Düzeltilmiş kodun tamamını isteyebilirsin: “bunu düzelt” yazman yeterli."
      : "Fix critical issues first, then add tests. You can ask for the corrected code: just say “fix this”.");

    out.push(tr
      ? "> Not: Bu, cihaz üzerindeki kural tabanlı ön denetimdir. Daha derin ve dile özel analiz için Ayarlar'dan bir yapay zekâ modeli bağla."
      : "> Note: This is a rule-based preliminary check on your device. Connect an AI model in Settings for deeper, language-aware analysis.");

    return out.join("\n\n");
  }

  function howToRun(tech, tr) {
    const map = {
      python: tr
        ? ["Python 3.10+ kur.", "Gerekli paketler: `pip install -r requirements.txt` (yoksa dosyada belirtilen paketleri kur).", "Çalıştır: `python dosya.py`."]
        : ["Install Python 3.10+.", "Install dependencies: `pip install -r requirements.txt` (or the packages named in the code).", "Run: `python file.py`."],
      unity: tr
        ? ["Unity Hub'den bir 3D proje aç.", "`Assets/Scripts` klasörüne .cs dosyalarını ekle.", "Script'i sahnedeki uygun GameObject'e ekle ve Inspector'dan referansları bağla.", "Play'e bas."]
        : ["Open a 3D project in Unity Hub.", "Add the .cs files under `Assets/Scripts`.", "Attach the script to the right GameObject and wire references in the Inspector.", "Press Play."],
      web: tr
        ? ["Kodu `index.html` olarak kaydet.", "Dosyayı tarayıcıda aç veya `python -m http.server` ile servis et.", "Telefonda test için aynı ağdaki bilgisayarın IP'sinden aç."]
        : ["Save as `index.html`.", "Open it in a browser or serve with `python -m http.server`.", "To test on a phone, open your computer's LAN IP."],
      godot: tr
        ? ["Godot 4'te yeni proje aç.", "Sahne oluştur ve script'i kök düğüme bağla.", "F5 ile çalıştır."]
        : ["Create a project in Godot 4.", "Create a scene and attach the script to the root node.", "Run with F5."],
      react: tr
        ? ["Node.js 18+ kur.", "`npx create-expo-app` (mobil) veya `npm create vite@latest` (web) ile proje oluştur.", "Kodu ilgili dosyaya koy, `npm start` / `npm run dev` çalıştır."]
        : ["Install Node.js 18+.", "Create a project with `npx create-expo-app` (mobile) or `npm create vite@latest` (web).", "Paste the code into the right file and run `npm start` / `npm run dev`."],
      dotnet: tr
        ? ["`.NET SDK` kur.", "`dotnet new console` veya `dotnet new web` ile proje oluştur.", "`dotnet run` ile çalıştır."]
        : ["Install the .NET SDK.", "Create a project with `dotnet new console` or `dotnet new web`.", "Run with `dotnet run`."],
      cpp: tr
        ? ["Bir C++ derleyicisi kur (g++/clang++).", "`g++ -std=c++17 dosya.cpp -o uygulama` ile derle.", "`./uygulama` çalıştır."]
        : ["Install a C++ compiler (g++/clang++).", "Compile: `g++ -std=c++17 file.cpp -o app`.", "Run `./app`."],
      java: tr
        ? ["JDK 17+ kur.", "`javac Main.java` ile derle.", "`java Main` ile çalıştır."]
        : ["Install JDK 17+.", "Compile with `javac Main.java`.", "Run with `java Main`."],
      sql: tr
        ? ["SQLite/PostgreSQL/MySQL'den birini seç.", "Tabloları oluştur, sonra sorguyu çalıştır.", "Büyük tablolarda indeks eklemeyi unutma."]
        : ["Pick SQLite/PostgreSQL/MySQL.", "Create the tables, then run the query.", "Add indexes for large tables."],
      git: tr
        ? ["Komutları proje klasöründe çalıştır.", "Önce `git status` ile durumu gör.", "Geri dönüşü olmayan komutlardan önce yedek al."]
        : ["Run the commands in your project folder.", "Check `git status` first.", "Back up before irreversible commands."],
    };
    const steps = map[tech] || (tr
      ? ["Kodu projenin uygun klasörüne koy.", "Gerekli bağımlılıkları kur.", "Küçük bir örnekle çalıştırıp sonucu doğrula."]
      : ["Put the code in the right project folder.", "Install dependencies.", "Run a small example and verify the result."]);
    return "### ▶️ " + (tr ? "Nasıl çalıştırılır" : "How to run") + "\n" +
      steps.map(function (s, i) { return (i + 1) + ". " + s; }).join("\n");
  }

  function offlineCapabilities(tr) {
    const cats = LIB.categories.filter(function (c) { return c.id !== "all"; })
      .map(function (c) { return c.icon + " " + c.label; }).join(" · ");
    return [
      "## 🧰 " + (tr ? "Neler yapabilirim?" : "What can I do?"),
      tr
        ? "Şu anda **yerleşik kütüphane modundayım**. Şunları yapabilirim:"
        : "I am currently in **built-in library mode**. I can:",
      (tr ? "- **Kod yazmak:** " : "- **Write code:** ") + cats,
      tr ? "- **Kod denetlemek:** güvenlik, hata, performans ve okunabilirlik taraması + puan." : "- **Review code:** security, bugs, performance and readability scan + score.",
      tr ? "- **Anlatmak:** kavram, komut ve hata çözümleri." : "- **Explain:** concepts, commands and bug fixes.",
      "",
      tr ? "### Deneyebileceğin örnekler" : "### Examples to try",
      "- “Python ile yılan oyunu yaz.”",
      "- “Unity'de düşman yapay zekâsı kur.”",
      "- “Bu kodu denetle: …”",
      "- “React Native'de liste ekranı yaz.”",
      "",
      tr
        ? "> 💡 Sınırsız ve akıllı yanıtlar için **Ayarlar → API anahtarı** ekle. OpenRouter'da ücretsiz modeller var."
        : "> 💡 For unlimited, smarter answers add an **API key in Settings**. OpenRouter has free models.",
    ].join("\n");
  }

  function genericOffline(prompt, tech, tr) {
    const e = libEntry("py-basics");
    const out = [];
    out.push("## 🧩 " + (tr ? "Başlangıç planı" : "Starter plan"));
    out.push(tr
      ? "İsteğini tam olarak eşleştiren hazır bir şablon bulamadım; ama şu planla hızlıca başlayabilirsin:"
      : "I could not match an exact template, but this plan gets you started fast:");
    out.push([
      tr ? "1. **Girdi/çıktıyı netleştir:** program ne alacak, ne üretecek?" : "1. **Clarify input/output:** what goes in, what comes out?",
      tr ? "2. **En küçük çalışan sürümü yaz:** tek dosya, tek ekran." : "2. **Write the smallest working version:** one file, one screen.",
      tr ? "3. **Hata yolunu ekle:** boş/yanlış girdi, ağ hatası, izin hatası." : "3. **Add the error path:** empty/invalid input, network error, permission error.",
      tr ? "4. **Test et ve büyüt:** yeni özelliği tek tek ekle." : "4. **Test and grow:** add one feature at a time.",
    ].join("\n"));
    if (e) {
      out.push("### " + (tr ? "Python ile iskelet" : "Python skeleton"));
      out.push(FENCE + "python\n" + e.code + "\n" + FENCE);
    }
    out.push(tr
      ? "Daha isabetli kod için şunu belirt: **hangi dil/teknoloji**, **hangi ekran/özellik**, **girdi ve çıktı**. Örnek: “Python'da CSV okuyup aylık ciro özeti çıkaran bir script yaz.”"
      : "For more precise code, say: **which language/tech**, **which screen/feature**, **input and output**. Example: “Write a Python script that reads a CSV and outputs monthly revenue.”");
    return out.join("\n\n");
  }

  function offlineAnswer(prompt, answerMode, lang, reason, detail) {
    const tr = lang === "tr";
    const parts = [];

    if (reason === "no-key") {
      parts.push(tr
        ? "> 🔑 **API anahtarı yok.** Şimdilik yerleşik kütüphaneden yanıt veriyorum. Gerçek yapay zekâ için **Ayarlar → API anahtarı** ekle."
        : "> 🔑 **No API key.** Answering from the built-in library. Add a key in **Settings** for full AI.");
    } else if (reason === "error") {
      parts.push(tr
        ? "> ⚠️ **Model bağlantısı kurulamadı.** " + (detail ? detail + " " : "") + "Yerleşik kütüphaneden yanıt veriyorum."
        : "> ⚠️ **Could not reach the model.** " + (detail ? detail + " " : "") + "Answering from the built-in library.");
    } else if (reason === "offline") {
      parts.push(tr ? "> 📚 **Yerleşik kütüphane modu.**" : "> 📚 **Built-in library mode.**");
    }

    const code = extractCode(prompt);
    const wantsReview = answerMode === "review" ||
      /denetle|incele|review|audit|güvenlik|security|puanla|score|hata var|bug\b/i.test(prompt);

    if (wantsReview) {
      if (code) {
        parts.push(staticReview(code, lang));
      } else {
        const chk = libEntry("debug-checklist");
        parts.push(tr
          ? "## 🔍 Kod denetimi için kodu paylaş\n\nKodu mesajına yapıştır (``` ile çevrelemen en iyisi). İstersen hatanın ne olduğunu da yaz; birlikte inceleyelim."
          : "## 🔍 Share the code to review\n\nPaste the code in your message (wrapping it in ``` is best). Mention the error too if you have one.");
        if (chk) parts.push("### " + (tr ? "Bu arada hata ayıklama listesi" : "Meanwhile, a debugging checklist") + "\n" + FENCE + "text\n" + chk.code + "\n" + FENCE);
      }
      return parts.join("\n\n");
    }

    const isGreeting = /^(merhaba|selam|hey|hello|hi|günaydın|iyi akşamlar)\b/i.test(prompt.trim());
    const isExplain = /nedir|nasıl|ne demek|ne işe|açıkla|anlat|explain|what is|how (do|to)|difference|farkı|örnek ver/i.test(prompt);
    const tech = detectTech(prompt);
    const entries = searchLibrary(prompt, isExplain ? 1 : 2);

    if (isGreeting && !entries.length) {
      parts.push(offlineCapabilities(tr));
    } else if (entries.length) {
      parts.push("## " + (isExplain ? (tr ? "Açıklama" : "Explanation") : (tr ? "Hazır başlangıç" : "Starter code")));
      entries.forEach(function (e) {
        parts.push("### " + e.title + "\n" + e.desc);
        parts.push(FENCE + e.lang + "\n" + e.code + "\n" + FENCE);
      });
      if (!isExplain) parts.push(howToRun(tech, tr));
      parts.push(tr
        ? "### 💡 Sıradaki adımlar\n- Kodu kendi projene göre uyarla (isimler, yollar, değerler).\n- Kenar durumları test et: boş girdi, 0, çok büyük değer.\n- İstersen “bunu geliştir” veya “hatasını bul” yaz."
        : "### 💡 Next steps\n- Adapt the code to your project (names, paths, values).\n- Test edge cases: empty input, 0, very large values.\n- Say “improve this” or “find the bug” when ready.");
    } else {
      parts.push(genericOffline(prompt, tech, tr));
    }

    if (LANG_NOTES[lang]) parts.push("> " + LANG_NOTES[lang]);
    return parts.join("\n\n");
  }

  /* ------------------------------------------------------------
     Üretim akışı
     ------------------------------------------------------------ */
  async function generate(userText) {
    const lang = resolveLang(userText);
    const assistant = addMessage("assistant", "", { model: shortModel(), pending: true });
    let langForSpeech = lang;

    busy = true;
    stopRequested = false;
    setBusy(true);

    const ctrl = new AbortController();
    abortCtrl = ctrl;

    try {
      if (!canUseAI()) {
        await sleep(220);
        const reason = settings.provider === "offline" ? "offline" : "no-key";
        const content = offlineAnswer(userText, mode, lang, reason);
        finishAssistant(assistant, content, { offline: true }, langForSpeech);
        return;
      }

      const apiMessages = buildApiMessages(userText, lang);
      let full = "";

      const text = await askModel(apiMessages, {
        signal: ctrl.signal,
        onReset: function () {
          full = "";
          assistant.content = "";
          scheduleLive(assistant);
        },
        onDelta: function (d) {
          full += d;
          assistant.content = full;
          scheduleLive(assistant);
        },
      });

      if (!full && text) full = text;

      if (!full) {
        throw new Error("EMPTY");
      }

      finishAssistant(assistant, full, { model: shortModel() }, langForSpeech);
    } catch (err) {
      if (stopRequested) {
        const stoppedText = assistant.content ||
          (lang === "tr" ? "_Yanıt durduruldu._" : "_Response stopped._");
        finishAssistant(assistant, stoppedText, { stopped: true, model: shortModel() }, null);
        return;
      }

      const reason = errorText(err, lang);

      /* Kısmi yanıt geldiyse onu atmak yerine koru. */
      if (assistant.content && assistant.content.trim()) {
        const note = lang === "tr"
          ? "\n\n> ⚠️ " + reason + " — Yanıt tamamlanamadı; yukarıdaki kısım korundu."
          : "\n\n> ⚠️ " + reason + " — The response could not be completed; the partial answer above was kept.";
        finishAssistant(assistant, assistant.content + note, { model: shortModel() }, langForSpeech);
        toast(reason, true);
        return;
      }

      const content = offlineAnswer(userText, mode, lang, "error", reason);
      finishAssistant(assistant, content, { offline: true, model: shortModel() }, langForSpeech);
      toast(reason, true);
    } finally {
      busy = false;
      abortCtrl = null;
      setBusy(false);
      refreshStatus();
      saveCurrent();
    }
  }

  function finishAssistant(msg, content, meta, speakLang) {
    msg.content = content;
    msg.pending = false;
    msg.meta = Object.assign({}, msg.meta || {}, meta || {});
    replaceMessageEl(msg);
    saveCurrent();
    if (settings.tts && settings.autoSpeak && speakLang && content) {
      const spoken = content.replace(/^>\s*[^\n]*\n+/, "");
      setTimeout(function () { speech.speak(spoken, speakLang, true); }, 120);
    }
  }

  async function sendMessage(rawText) {
    const text = String(rawText == null ? promptEl.value : rawText).trim();
    if (!text || busy) return;

    speechStop();
    const sess = ensureSession();
    if (sess.messages.length === 0 || sess.title === "Yeni sohbet") {
      sess.title = titleFrom(text);
    }

    addMessage("user", text);
    renderSessions();

    promptEl.value = "";
    autoGrow();
    updateCharHint();
    closeDrawer();

    await generate(text);
  }

  async function regenerateLast() {
    if (busy) return;
    const s = currentSession();
    if (!s) return;

    let idx = -1;
    for (let i = s.messages.length - 1; i >= 0; i--) {
      if (s.messages[i].role === "assistant") { idx = i; break; }
    }
    if (idx === -1) return;

    s.messages.splice(idx);
    persistSessions();
    renderMessages();

    let userText = "";
    for (let i = s.messages.length - 1; i >= 0; i--) {
      if (s.messages[i].role === "user") { userText = s.messages[i].content; break; }
    }
    if (userText) await generate(userText);
  }

  function setBusy(on) {
    const send = $("#sendBtn");
    const stop = $("#stopBtn");
    const mic = $("#micBtn");
    if (send) send.classList.toggle("hidden", on);
    if (stop) stop.classList.toggle("hidden", !on);
    if (mic) mic.disabled = on;
    if (promptEl) promptEl.disabled = false;
    updateStatus(on ? "Düşünüyor…" : "", on ? "busy" : "");
    if (!on) refreshStatus();
  }

  /* ------------------------------------------------------------
     Giriş alanı
     ------------------------------------------------------------ */
  function autoGrow() {
    if (!promptEl) return;
    promptEl.style.height = "auto";
    promptEl.style.height = Math.min(180, promptEl.scrollHeight) + "px";
  }

  function updateCharHint() {
    const h = $("#charHint");
    if (!h) return;
    const n = promptEl.value.length;
    h.textContent = n ? n + " karakter" : "";
    h.style.color = n > 8000 ? "var(--warn)" : "";
  }

  function setMode(next, silent) {
    mode = next;
    $$(".mode").forEach(function (b) {
      const on = b.dataset.mode === mode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    const ph = {
      chat: "Bir şey yaz veya mikrofonla söyle… (Enter gönderir, Shift+Enter alt satır)",
      code: "Ne kodlayalım? Örn: Unity'de envanter sistemi, Python'da CSV analizi…",
      review: "Kodunu buraya yapıştır; güvenlik, hata ve performans açısından denetleyeyim…",
    };
    if (promptEl) promptEl.placeholder = ph[mode] || ph.chat;
    if (!silent) promptEl.focus();
  }

  function updateReplyLangSelect() {
    const sel = $("#replyLang");
    if (sel) sel.value = settings.replyLang || "auto";
    const setLang = $("#setLang");
    if (setLang) setLang.value = settings.replyLang || "auto";
  }

  function setSpeakToggle() {
    const t = $("#speakToggle");
    if (t) t.checked = !!settings.tts;
  }

  /* ------------------------------------------------------------
     Ayarlar arayüzü
     ------------------------------------------------------------ */
  function updateModelList(provider) {
    const dl = $("#modelList");
    if (!dl) return;
    dl.innerHTML = "";
    const p = PROVIDERS[provider];
    if (!p) return;
    p.models.forEach(function (m) {
      const o = document.createElement("option");
      o.value = m;
      dl.appendChild(o);
    });
  }

  function fillSettingsForm() {
    const p = $("#provider");
    if (p) p.value = settings.provider;
    const b = $("#baseUrl");
    if (b) b.value = settings.baseUrl || "";
    const m = $("#model");
    if (m) m.value = settings.model || "";
    const k = $("#apiKey");
    if (k) { k.value = settings.apiKey || ""; k.type = "password"; }
    const tr = $("#transport");
    if (tr) tr.value = settings.transport || "auto";
    updateModelList(settings.provider);

    updateReplyLangSelect();

    const stt = $("#sttLang");
    if (stt) stt.value = settings.sttLang || "tr-TR";

    const rate = $("#rate");
    if (rate) rate.value = settings.rate || 1;
    const pitch = $("#pitch");
    if (pitch) pitch.value = settings.pitch || 1;

    const autoSpeak = $("#autoSpeak");
    if (autoSpeak) autoSpeak.checked = !!settings.autoSpeak;
    const autoSend = $("#autoSend");
    if (autoSend) autoSend.checked = !!settings.autoSend;
    const extra = $("#systemExtra");
    if (extra) extra.value = settings.systemExtra || "";
    const compact = $("#compactMode");
    if (compact) compact.checked = !!settings.compact;
    const theme = $("#theme");
    if (theme) theme.value = settings.theme === "light" ? "light" : "dark";
    const vs = $("#voiceSelect");
    if (vs) vs.value = settings.voiceURI || "";
    setSpeakToggle();
  }

  function readSettingsForm() {
    return {
      provider: ($("#provider") || {}).value || "openrouter",
      baseUrl: (($("#baseUrl") || {}).value || "").trim(),
      model: (($("#model") || {}).value || "").trim(),
      apiKey: (($("#apiKey") || {}).value || "").trim(),
      transport: ($("#transport") || {}).value || "auto",
      replyLang: ($("#setLang") || {}).value || "auto",
      sttLang: ($("#sttLang") || {}).value || "tr-TR",
      rate: Number((($("#rate") || {}).value) || 1),
      pitch: Number((($("#pitch") || {}).value) || 1),
      autoSpeak: !!(($("#autoSpeak") || {}).checked),
      autoSend: !!(($("#autoSend") || {}).checked),
      systemExtra: (($("#systemExtra") || {}).value || "").trim(),
      compact: !!(($("#compactMode") || {}).checked),
      theme: ($("#theme") || {}).value || "dark",
      voiceURI: ($("#voiceSelect") || {}).value || "",
    };
  }

  function openSettings() {
    fillSettingsForm();
    const modal = $("#settings");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    closeDrawer();
    setTimeout(function () { const f = $("#provider"); if (f) f.focus(); }, 120);
  }

  function closeSettings() {
    const modal = $("#settings");
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  async function testConnection() {
    const out = $("#testResult");
    const btn = $("#testBtn");
    if (!out) return;

    const form = readSettingsForm();
    out.className = "test-result";
    out.textContent = "Deneniyor…";
    if (btn) btn.disabled = true;

    try {
      if (form.provider === "offline") {
        out.classList.add("ok");
        out.textContent = "Kütüphane modu hazır ✓";
        return;
      }
      if (form.provider === "openrouter" && !form.apiKey) throw new Error("API anahtarı gerekli.");
      if (!form.baseUrl) throw new Error("API adresi gerekli.");

      const url = joinUrl(form.baseUrl, "/chat/completions");
      const body = {
        model: form.model || "openrouter/auto",
        messages: [{ role: "user", content: "Sadece 'tamam' yaz." }],
        stream: false,
      };
      const headers = { "Content-Type": "application/json" };
      if (form.apiKey) headers["Authorization"] = "Bearer " + form.apiKey;

      const ctrl = new AbortController();
      const timer = setTimeout(function () { ctrl.abort(); }, 20000);

      let res;
      try {
        res = await fetch(url, { method: "POST", headers: headers, body: JSON.stringify(body), signal: ctrl.signal });
      } catch (e) {
        if (proxyAvailable || form.transport === "proxy") {
          res = await proxyFetch(url, body, form.apiKey, ctrl.signal);
        } else {
          throw e;
        }
      } finally {
        clearTimeout(timer);
      }

      if (!res.ok) {
        const detail = await res.text();
        throw new Error("HTTP " + res.status + (detail ? ": " + detail.slice(0, 120) : ""));
      }
      const data = await res.json();
      if (data && data.error) throw new Error(data.error.message || "API hatası");
      out.classList.add("ok");
      out.textContent = "Bağlantı başarılı ✓ (" + (form.model || "model") + ")";
    } catch (e) {
      out.classList.add("err");
      out.textContent = "Başarısız: " + errorText(e, "tr");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function saveSettingsFromForm() {
    const form = readSettingsForm();
    settings = Object.assign({}, settings, form);
    persistSettings();
    applyTheme();
    updateReplyLangSelect();
    setSpeakToggle();
    refreshStatus();
    closeSettings();
    toast("Ayarlar kaydedildi ✓");
  }

  /* ------------------------------------------------------------
     Çekmece
     ------------------------------------------------------------ */
  function openDrawer(panel) {
    const d = $("#library");
    const s = $("#scrim");
    if (!d) return;
    d.classList.add("open");
    d.setAttribute("aria-hidden", "false");
    if (s) s.classList.add("show");
    if (panel) switchPanel(panel);
  }

  function closeDrawer() {
    const d = $("#library");
    const s = $("#scrim");
    if (!d) return;
    d.classList.remove("open");
    d.setAttribute("aria-hidden", "true");
    if (s) s.classList.remove("show");
  }

  function switchPanel(panel) {
    $$(".tab").forEach(function (t) {
      t.classList.toggle("active", t.dataset.panel === panel);
    });
    const lp = $("#libraryPanel");
    const sp = $("#sessionsPanel");
    if (lp) lp.classList.toggle("hidden", panel !== "libraryPanel");
    if (sp) sp.classList.toggle("hidden", panel !== "sessionsPanel");
  }

  /* ------------------------------------------------------------
     Proxy sağlık kontrolü + service worker
     ------------------------------------------------------------ */
  async function checkProxy() {
    try {
      const res = await fetch(new URL("api/health", location.href).href, { cache: "no-store" });
      if (!res.ok) { proxyAvailable = false; return; }
      const data = await res.json();
      proxyAvailable = !!data.ok;
    } catch {
      proxyAvailable = false;
    }
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
    try {
      navigator.serviceWorker.register(new URL("sw.js", location.href).href).catch(function () { /* yoksay */ });
    } catch { /* yoksay */ }
  }

  /* ------------------------------------------------------------
     Olaylar
     ------------------------------------------------------------ */
  function bindEvents() {
    // Gönder / durdur
    const send = $("#sendBtn");
    if (send) send.addEventListener("click", function () { sendMessage(); });

    const stop = $("#stopBtn");
    if (stop) stop.addEventListener("click", function () {
      stopRequested = true;
      if (abortCtrl) { try { abortCtrl.abort(); } catch { /* yoksay */ } }
      speechStop();
      toast("Durduruldu");
    });

    // Enter
    promptEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (!busy) sendMessage();
      }
    });
    promptEl.addEventListener("input", function () { autoGrow(); updateCharHint(); });

    // Modlar
    $$(".mode").forEach(function (b) {
      b.addEventListener("click", function () { setMode(b.dataset.mode); });
    });

    // Öneriler
    const sug = $("#suggestions");
    if (sug) sug.addEventListener("click", function (e) {
      const b = e.target.closest(".suggestion");
      if (!b) return;
      setMode(b.dataset.mode || "chat", true);
      promptEl.value = b.dataset.fill || "";
      autoGrow();
      updateCharHint();
      sendMessage();
    });

    // Dil ve ses
    const rl = $("#replyLang");
    if (rl) rl.addEventListener("change", function () {
      settings.replyLang = rl.value;
      persistSettings();
      const sl = $("#setLang");
      if (sl) sl.value = rl.value;
      toast("Yanıt dili: " + (rl.value === "auto" ? "Otomatik" : langTitle(rl.value)));
    });

    const st = $("#speakToggle");
    if (st) st.addEventListener("change", function () {
      settings.tts = st.checked;
      persistSettings();
      if (!settings.tts) speechStop();
    });

    // Mikrofon
    initMic();

    // Ayarlar
    const setBtn = $("#settingsBtn");
    if (setBtn) setBtn.addEventListener("click", openSettings);
    const setupHint = $("#setupHint");
    if (setupHint) setupHint.addEventListener("click", openSettings);

    $$("[data-close-modal]").forEach(function (b) { b.addEventListener("click", closeSettings); });
    const modal = $("#settings");
    if (modal) modal.addEventListener("click", function (e) { if (e.target === modal) closeSettings(); });

    const provider = $("#provider");
    if (provider) provider.addEventListener("change", function () {
      const preset = PROVIDERS[provider.value];
      if (!preset) return;
      const b = $("#baseUrl");
      const m = $("#model");
      if (b) b.value = preset.baseUrl;
      if (m) m.value = preset.model;
      updateModelList(provider.value);
    });

    const toggleKey = $("#toggleKey");
    if (toggleKey) toggleKey.addEventListener("click", function () {
      const k = $("#apiKey");
      if (!k) return;
      const showing = k.type === "text";
      k.type = showing ? "password" : "text";
      toggleKey.textContent = showing ? "Göster" : "Gizle";
    });

    const testBtn = $("#testBtn");
    if (testBtn) testBtn.addEventListener("click", testConnection);

    const saveBtn = $("#saveSettings");
    if (saveBtn) saveBtn.addEventListener("click", saveSettingsFromForm);

    const voiceTest = $("#voiceTest");
    if (voiceTest) voiceTest.addEventListener("click", function () {
      const sample = "Merhaba! Ben Kod Asistanı. Sesli yanıt hazır. İstediğin dilde konuşabilirim.";
      const lang = ($("#setLang") || {}).value || "tr";
      settings.rate = Number(($("#rate") || {}).value || 1);
      settings.pitch = Number(($("#pitch") || {}).value || 1);
      settings.voiceURI = ($("#voiceSelect") || {}).value || "";
      speech.speak(sample, lang === "auto" ? "tr" : lang, true);
    });

    const themeSel = $("#theme");
    if (themeSel) themeSel.addEventListener("change", function () {
      document.documentElement.dataset.theme = themeSel.value === "light" ? "light" : "dark";
    });

    const clearBtn = $("#clearData");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      if (!confirm("Tüm sohbetler, ayarlar ve API anahtarı silinecek. Emin misin?")) return;
      try {
        localStorage.removeItem(LS.settings);
        localStorage.removeItem(LS.sessions);
        localStorage.removeItem(LS.current);
      } catch { /* yoksay */ }
      location.reload();
    });

    // Çekmece
    const libBtn = $("#libraryBtn");
    if (libBtn) libBtn.addEventListener("click", function () { openDrawer("libraryPanel"); });
    const sesBtn = $("#sessionsBtn");
    if (sesBtn) sesBtn.addEventListener("click", function () { openDrawer("sessionsPanel"); });
    const scrim = $("#scrim");
    if (scrim) scrim.addEventListener("click", closeDrawer);
    $$("[data-close-drawer]").forEach(function (b) { b.addEventListener("click", closeDrawer); });

    $$(".tab").forEach(function (t) {
      t.addEventListener("click", function () { switchPanel(t.dataset.panel); });
    });

    const newBtn = $("#newChatBtn");
    if (newBtn) newBtn.addEventListener("click", newChat);

    const libCats = $("#libCats");
    if (libCats) libCats.addEventListener("click", function (e) {
      const b = e.target.closest(".cat");
      if (!b) return;
      libCat = b.dataset.cat;
      renderCats();
      renderLibList();
    });

    const libSearch = $("#libSearch");
    if (libSearch) libSearch.addEventListener("input", debounce(function () {
      libQuery = libSearch.value;
      renderLibList();
    }, 140));

    const libList = $("#libList");
    if (libList) libList.addEventListener("click", function (e) {
      const back = e.target.closest("[data-lib-back]");
      if (back) { renderLibList(); return; }

      const ins = e.target.closest("[data-lib-insert]");
      if (ins) {
        const entry = libEntry(ins.dataset.libInsert);
        if (!entry) return;
        promptEl.value = "Şu kodu açıkla ve projeme uyarlanabilir hale getir:\n" + FENCE + entry.lang + "\n" + entry.code + "\n" + FENCE;
        autoGrow();
        updateCharHint();
        closeDrawer();
        promptEl.focus();
        toast("Kod giriş alanına eklendi");
        return;
      }

      const item = e.target.closest("[data-lib-id]");
      if (item) showLibDetail(item.dataset.libId);
    });

    const sessionList = $("#sessionList");
    if (sessionList) sessionList.addEventListener("click", function (e) {
      const del = e.target.closest("[data-session-del]");
      if (del) { deleteSession(del.dataset.sessionDel); return; }
      const open = e.target.closest("[data-session-open]");
      if (open) loadSession(open.dataset.sessionOpen);
    });

    // Mesaj eylemleri
    messagesEl.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const msg = findMsg(btn.dataset.id);
      if (!msg) return;
      const act = btn.dataset.act;

      if (act === "copy") {
        copyText(msg.content).then(function (ok) {
          toast(ok ? "Kopyalandı ✓" : "Kopyalanamadı", !ok);
        });
      } else if (act === "speak") {
        const lang = resolveLang(msg.content);
        speech.speak(msg.content, lang, true);
      } else if (act === "regen") {
        regenerateLast();
      }
    });

    // Kod kopyala
    document.addEventListener("click", function (e) {
      const btn = e.target.closest(".copy-code");
      if (!btn) return;
      const code = btn.closest(".code-block") ? btn.closest(".code-block").querySelector("code") : null;
      if (!code) return;
      copyText(code.textContent).then(function (ok) {
        if (!ok) { toast("Kopyalanamadı", true); return; }
        const old = btn.textContent;
        btn.textContent = "Kopyalandı ✓";
        setTimeout(function () { btn.textContent = old || "Kopyala"; }, 1400);
      });
    });

    // Klavye
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeDrawer();
        closeSettings();
        speechStop();
      }
    });

    // Ses listesi
    if (speech.supported) {
      speech.loadVoices();
      if (typeof window.speechSynthesis.onvoiceschanged !== "undefined") {
        window.speechSynthesis.onvoiceschanged = function () { speech.loadVoices(); };
      }
    }

    // Görünürlük değişince sesi durdurma yok; kullanıcı devam edebilsin.
    window.addEventListener("beforeunload", function () { speechStop(); });
  }

  /* ------------------------------------------------------------
     Başlangıç
     ------------------------------------------------------------ */
  function init() {
    applyTheme();
    renderCats();
    renderLibList();
    renderSessions();
    setMode("chat", true);
    try {
      const m = new URLSearchParams(location.search).get("mode");
      if (m && SUGGESTION_MODES[m]) setMode(m, true);
    } catch { /* yoksay */ }
    updateReplyLangSelect();
    setSpeakToggle();
    updateCharHint();
    fillSettingsForm();

    if (currentId) {
      const s = currentSession();
      if (s) renderMessages();
      else { currentId = null; renderMessages(); }
    } else {
      renderMessages();
    }

    bindEvents();
    refreshStatus();
    checkProxy();
    registerSW();

    if (settings.provider === "openrouter" && !settings.apiKey) {
      setTimeout(function () {
        toast("İpucu: Ayarlar → API anahtarı ile gerçek yapay zekâyı bağla. Şimdilik kütüphane modu hazır.");
      }, 1200);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
