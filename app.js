(function () {
  "use strict";

  var cfg = window.JAL_CONFIG || {};
  var LIVE = Boolean(cfg.supabaseUrl && cfg.supabaseKey);
  var DEMO_MEMBERS = ["Guilherme Salvador", "Catarina Lourenço", "Sofia Pascoal", "Mariana Miranda", "Carlota Barradas"];
  var DEMO_CODE = "demo";
  var DEMO_KEY = "jal-demo-facts";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var state = { facts: [], filter: "all", newId: null, loaded: false };

  /* ---------------- Data layer ---------------- */
  function headers(extra) {
    var h = { apikey: cfg.supabaseKey, "Content-Type": "application/json" };
    if (!/^sb_/.test(cfg.supabaseKey)) h.Authorization = "Bearer " + cfg.supabaseKey;
    return Object.assign(h, extra || {});
  }
  function api(path, opts) {
    var base = cfg.supabaseUrl.replace(/\/+$/, "");
    return fetch(base + "/rest/v1/" + path, Object.assign({ headers: headers() }, opts || {}))
      .then(function (res) {
        return res.text().then(function (t) {
          var body = t ? JSON.parse(t) : null;
          if (!res.ok) { var e = new Error((body && body.message) || ("HTTP " + res.status)); e.status = res.status; throw e; }
          return body;
        });
      });
  }
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); })]);
  }

  var data = LIVE ? {
    members: function (c) {
      return api("rpc/get_members", { method: "POST", body: JSON.stringify({ p_code: c }) })
        .then(function (r) { return (r || []).map(function (x) { return typeof x === "string" ? x : (x.get_members || x.name); }); });
    },
    facts: function () { return api("facts?select=id,author,about,body,created_at&order=created_at.desc&limit=500"); },
    add: function (f) {
      return api("rpc/add_fact", { method: "POST", body: JSON.stringify({ p_author: f.author, p_about: f.about, p_body: f.body, p_code: f.code }) });
    }
  } : {
    members: function (c) { return c.trim().toLowerCase() === DEMO_CODE ? Promise.resolve(DEMO_MEMBERS.slice()) : Promise.reject(new Error("codigo_invalido")); },
    facts: function () {
      try { return Promise.resolve(JSON.parse(localStorage.getItem(DEMO_KEY)) || []); } catch (e) { return Promise.resolve([]); }
    },
    add: function (f) {
      if (f.code.trim().toLowerCase() !== DEMO_CODE) return Promise.reject(new Error("codigo_invalido"));
      if (DEMO_MEMBERS.indexOf(f.author) < 0) return Promise.reject(new Error("nome_invalido"));
      var row = { id: String(Date.now()), author: f.author, about: f.about, body: f.body.trim(), created_at: new Date().toISOString() };
      return data.facts().then(function (all) { all.unshift(row); localStorage.setItem(DEMO_KEY, JSON.stringify(all)); return row; });
    }
  };

  /* ---------------- Wall ---------------- */
  var wall = $("#wall");
  var dateFmt = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", year: "numeric" });

  function hash(str) { var h = 0; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return Math.abs(h); }

  function noteEl(f) {
    var h = hash(String(f.id));
    var el = document.createElement("article");
    el.className = "note note--c" + (h % 5);
    el.style.setProperty("--tilt", ((h % 5) - 2) * 0.7 + "deg");
    el.dataset.id = f.id;

    var tag = document.createElement("span");
    tag.className = "note__tag";
    tag.textContent = f.about === "equipa" ? "Sobre a equipa" : "Sobre o JAL";

    var body = document.createElement("p");
    body.className = "note__body";
    body.textContent = f.body;

    var meta = document.createElement("div");
    meta.className = "note__meta";
    var who = document.createElement("span");
    who.append("por ");
    var b = document.createElement("b"); b.textContent = f.author; who.append(b);
    var when = document.createElement("time");
    when.dateTime = f.created_at;
    when.textContent = dateFmt.format(new Date(f.created_at));
    meta.append(who, when);

    el.append(tag, body, meta);
    if (String(f.id) === String(state.newId)) el.classList.add("is-new");
    return el;
  }

  function emptyEl() {
    var box = document.createElement("div");
    box.className = "empty";
    var filtered = state.filter !== "all" && state.facts.length > 0;
    box.innerHTML =
      '<div class="empty__emoji" aria-hidden="true">📝</div>' +
      "<h3>" + (filtered ? "Nada nesta categoria… ainda." : "O mural ainda está em branco") + "</h3>" +
      "<p>" + (filtered ? "Que tal seres tu a estrear?" : "A equipa está a aquecer os dedos. Sê a primeira pessoa a deixar um fun fact!") + "</p>";
    var btn = document.createElement("a");
    btn.className = "btn btn--primary";
    btn.href = "#participa";
    btn.setAttribute("data-open-form", "");
    btn.textContent = "Quero partilhar algo sobre o JAL";
    box.append(btn);
    return box;
  }

  function render() {
    var counts = { all: state.facts.length, jal: 0, equipa: 0 };
    state.facts.forEach(function (f) { counts[f.about === "equipa" ? "equipa" : "jal"]++; });
    Object.keys(counts).forEach(function (k) { var c = $('[data-count="' + k + '"]'); if (c) c.textContent = counts[k]; });

    var list = state.facts.filter(function (f) { return state.filter === "all" || (f.about === "equipa" ? "equipa" : "jal") === state.filter; });
    wall.replaceChildren();
    if (!list.length) { wall.append(emptyEl()); return; }
    list.forEach(function (f) { wall.append(noteEl(f)); });
  }

  function loadFacts(silent) {
    if (!silent && !state.loaded) wall.replaceChildren(statusEl("A carregar o mural…"));
    return withTimeout(data.facts(), 10000).then(function (rows) {
      var same = state.loaded && rows.length === state.facts.length && rows.every(function (r, i) { return String(r.id) === String(state.facts[i].id); });
      state.facts = rows; state.loaded = true;
      if (!same) render();
    }).catch(function () {
      if (!state.loaded) wall.replaceChildren(statusEl("Não foi possível carregar o mural. Tenta recarregar a página daqui a pouco."));
    });
  }
  function statusEl(text) { var p = document.createElement("p"); p.className = "wall__status"; p.textContent = text; return p; }

  $$(".filter").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.filter = btn.dataset.filter;
      $$(".filter").forEach(function (b) { var on = b === btn; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on); });
      render();
    });
  });

  /* ---------------- Form ---------------- */
  var form = $("#fact-form");
  var openBtn = $("#open-form");
  var author = $("#f-author");
  var code = $("#f-code");
  var body = $("#f-body");
  var count = $("#f-count");
  var errBox = $("#form-error");
  var submit = $("#f-submit");

  function openForm(scroll) {
    form.hidden = false;
    openBtn.hidden = true;
    openBtn.setAttribute("aria-expanded", "true");
    if (scroll) $("#participa").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTimeout(function () { (!code.value ? code : (author.value ? body : author)).focus({ preventScroll: true }); }, scroll ? 450 : 0);
  }
  function closeForm() {
    form.hidden = true;
    openBtn.hidden = false;
    openBtn.setAttribute("aria-expanded", "false");
    hideError();
  }
  openBtn.addEventListener("click", function () { openForm(false); });
  $("#f-cancel").addEventListener("click", function () { closeForm(); openBtn.focus(); });

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-open-form]");
    if (!t) return;
    e.preventDefault();
    openForm(true);
  });

  body.addEventListener("input", function () { count.textContent = body.value.length; body.classList.remove("is-invalid"); });
  [author, code].forEach(function (el) { el.addEventListener("input", function () { el.classList.remove("is-invalid"); hideError(); }); });

  /* Names only arrive after the server accepts the team code */
  var codeHint = $("#code-hint");
  var HINT_DEFAULT = codeHint.textContent;
  var membersFor = null, membersSeq = 0, codeTimer;
  function setHint(text, cls) { codeHint.textContent = text; codeHint.className = "hint" + (cls ? " " + cls : ""); }
  function lockAuthor(text) {
    var o = document.createElement("option"); o.value = ""; o.textContent = text;
    author.replaceChildren(o); author.disabled = true;
  }
  function loadMembers() {
    var c = code.value.trim();
    if (c === membersFor) return Promise.resolve();
    membersFor = null;
    if (!c) { lockAuthor("Primeiro, o código da equipa"); setHint(HINT_DEFAULT); return Promise.resolve(); }
    var seq = ++membersSeq;
    lockAuthor("A verificar o código…");
    return withTimeout(data.members(c), 10000).then(function (names) {
      if (seq !== membersSeq) return;
      membersFor = c;
      names = names.slice().sort(function (a, b) { return a.localeCompare(b, "pt"); });
      var first = document.createElement("option"); first.value = ""; first.textContent = "Escolhe o teu nome";
      author.replaceChildren(first);
      names.forEach(function (n) { var o = document.createElement("option"); o.value = n; o.textContent = n; author.append(o); });
      author.disabled = false;
      try { var saved = localStorage.getItem("jal-author"); if (saved && names.indexOf(saved) >= 0) author.value = saved; } catch (_) {}
      setHint("Código certo ✓ Agora escolhe o teu nome.", "is-ok");
    }).catch(function (err) {
      if (seq !== membersSeq) return;
      lockAuthor("Primeiro, o código da equipa");
      if (String(err.message).indexOf("codigo_invalido") >= 0) setHint("Esse não é o código da equipa.", "is-bad");
      else setHint("Não foi possível verificar o código. Tenta outra vez.", "is-bad");
    });
  }
  code.addEventListener("input", function () { clearTimeout(codeTimer); codeTimer = setTimeout(loadMembers, 600); });
  code.addEventListener("change", function () { clearTimeout(codeTimer); loadMembers(); });

  function showError(msg, field) {
    errBox.textContent = msg; errBox.hidden = false;
    if (field) { field.classList.add("is-invalid"); field.focus(); }
  }
  function hideError() { errBox.hidden = true; }

  var ERRORS = {
    codigo_invalido: ["Esse não é o código da equipa. Confirma no chat da equipa.", code],
    nome_invalido: ["Esse nome não está na lista da equipa.", author],
    texto_invalido: ["O fun fact tem de ter entre 3 e 400 caracteres.", body],
    demasiados: ["Calma! Já publicaste vários seguidos. Tenta outra vez daqui a pouco.", null]
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    hideError();
    var payload = {
      author: author.value,
      code: code.value.trim(),
      about: (form.querySelector('input[name="about"]:checked') || {}).value || "jal",
      body: body.value.trim()
    };
    if (!payload.code) return showError("Falta o código da equipa.", code);
    if (membersFor === null) return showError("Confirma o código da equipa primeiro.", code);
    if (!payload.author) return showError("Escolhe o teu nome na lista.", author);
    if (payload.body.length < 3) return showError("Escreve o teu fun fact (pelo menos 3 caracteres).", body);

    submit.disabled = true; submit.textContent = "A publicar…";
    withTimeout(data.add(payload), 12000).then(function (row) {
      try { localStorage.setItem("jal-author", payload.author); localStorage.setItem("jal-code", payload.code); } catch (_) {}
      state.newId = row && row.id;
      body.value = ""; count.textContent = "0";
      closeForm();
      state.filter = "all";
      $$(".filter").forEach(function (b) { var on = b.dataset.filter === "all"; b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on); });
      return loadFacts(true).then(function () {
        render();
        toast("Publicado! Obrigado por participares 🎉");
        var el = wall.querySelector(".is-new");
        (el || $("#fun-facts")).scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }).catch(function (err) {
      var key = Object.keys(ERRORS).find(function (k) { return String(err.message).indexOf(k) >= 0; });
      if (key) showError(ERRORS[key][0], ERRORS[key][1]);
      else showError("Não foi possível publicar agora. Verifica a ligação à internet e tenta de novo.");
    }).finally(function () {
      submit.disabled = false; submit.textContent = "Publicar no mural";
    });
  });

  /* ---------------- Toast ---------------- */
  var toastEl = $("#toast"), toastTimer;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3500);
  }

  /* ---------------- Nav: active section + topbar border ---------------- */
  var topbar = $("#topbar");
  var links = $$(".nav a");
  function onScroll() { topbar.classList.toggle("is-scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          var on = a.getAttribute("href") === "#" + en.target.id;
          a.classList.toggle("is-active", on);
          if (on && window.innerWidth < 720) { var nav = a.parentNode; nav.scrollTo({ left: Math.max(0, a.offsetLeft - nav.offsetLeft - 8), behavior: "smooth" }); }
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach(function (s) { io.observe(s); });
  }

  /* ---------------- Boot ---------------- */
  if (!LIVE) {
    var banner = document.createElement("p");
    banner.className = "demo-banner";
    banner.textContent = "Modo de demonstração: o mural só fica guardado neste browser (código: demo).";
    document.body.prepend(banner);
  }

  try { var savedCode = localStorage.getItem("jal-code"); if (savedCode) { code.value = savedCode; loadMembers(); } } catch (_) {}

  loadFacts(false);
  setInterval(function () { if (document.visibilityState === "visible") loadFacts(true); }, 45000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") loadFacts(true); });
})();
