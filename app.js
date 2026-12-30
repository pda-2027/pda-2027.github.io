(function () {
  "use strict";

  var cfg = window.PDA_CONFIG || {};
  var LIVE = Boolean(cfg.supabaseUrl && cfg.supabaseKey);
  var MIDNIGHT = new Date(cfg.midnight).getTime();

  var COLORS = ["var(--pink)", "var(--cyan)", "var(--lime)", "var(--amber)", "var(--violet)", "var(--coral)"];
  var TEAM_NAMES = ["Doze Passas", "Cuecas Azuis", "Pé Direito", "Rolha Voadora", "Última Badalada", "Ressaca Futura"];
  var GAMES = [
    { id: "palavras", name: "Palavras em 30 segundos", color: "var(--pink)",
      text: "O anfitrião explica as regras na festa. Até lá, precisamos de temas.",
      ask: "Sugere um tema", hint: "Coisas que se levam para a praia" },
    { id: "mafia", name: "Máfia", color: "var(--coral)",
      text: "A cidade adormece, os mafiosos acordam. De dia, todos votam em quem acham que está a mentir.",
      ask: "Sugere uma personagem ou regra", hint: "O bruxo que salva uma pessoa" },
    { id: "trivia", name: "Trivia: trends de 2026", color: "var(--lime)",
      text: "Memes, músicas, séries e tudo o que não saiu do feed este ano.",
      ask: "Que trend tem de entrar?", hint: "Aquela música que ninguém aguenta" },
    { id: "wavelength", name: "Wavelength", color: "var(--cyan)",
      text: "Uma pessoa vê um ponto secreto numa escala e dá uma pista. A equipa tenta acertar no sítio.",
      ask: "Sugere uma escala", hint: "Má prenda ↔ Boa prenda" }
  ];
  var ERRORS = {
    codigo_invalido: "Esse não é o código da festa. Confirma na mensagem do convite.",
    anfitriao_invalido: "Esse não é o código do anfitrião.",
    nome_invalido: "Escreve um nome com 2 a 30 letras.",
    texto_invalido: "O texto tem de ter entre 2 e 280 caracteres.",
    demasiados: "Já deixaste muitas entradas. Dá lugar aos outros!",
    festa_cheia: "A lista já está cheia. Fala com o anfitrião.",
    pessoa_desconhecida: "O teu registo foi apagado. Regista-te outra vez."
  };
  function message(err) {
    var key = Object.keys(ERRORS).find(function (k) { return String(err && err.message).indexOf(k) >= 0; });
    return key ? ERRORS[key] : "Não deu para ligar à festa. Verifica a internet e tenta outra vez.";
  }

  var $ = function (s) { return document.querySelector(s); };
  function el(tag, props) {
    var node = Object.assign(document.createElement(tag), props || {});
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) node.append(arguments[i]);
    return node;
  }
  var store = {
    get: function (k) { try { return localStorage.getItem("pda-" + k) || ""; } catch (_) { return ""; } },
    set: function (k, v) { try { v ? localStorage.setItem("pda-" + k, v) : localStorage.removeItem("pda-" + k); } catch (_) {} }
  };

  /* ---------- Dados ---------- */
  function rpc(fn, args) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 12000);
    var headers = { apikey: cfg.supabaseKey, "Content-Type": "application/json" };
    if (!/^sb_/.test(cfg.supabaseKey)) headers.Authorization = "Bearer " + cfg.supabaseKey;
    return fetch(cfg.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/rpc/" + fn, {
      method: "POST", headers: headers, body: JSON.stringify(args), signal: ctl.signal
    }).then(function (res) {
      return res.text().then(function (t) {
        var body = t ? JSON.parse(t) : null;
        if (!res.ok) throw new Error((body && body.message) || "HTTP " + res.status);
        return body;
      });
    }).finally(function () { clearTimeout(timer); });
  }

  // Imita a base de dados neste browser, para experimentar sem publicar.
  function demo(fn, a) {
    return new Promise(function (resolve) {
      var db = JSON.parse(store.get("demo") || '{"info":{},"teams":0,"players":[],"entries":[]}');
      var fail = function (k) { throw new Error(k); };
      var same = function (x, y) { return String(x || "").trim().toLowerCase() === y; };
      if ("p_code" in a && !same(a.p_code, "demo")) fail("codigo_invalido");
      if (fn !== "pda_state" && "p_host" in a && !same(a.p_host, "host")) fail("anfitriao_invalido");
      var out = null;
      if (fn === "pda_state") {
        out = Object.assign({}, db, { host: same(a.p_host, "host") });
      } else if (fn === "pda_join") {
        var name = a.p_name.trim().replace(/\s+/g, " ");
        if (name.length < 2 || name.length > 30) fail("nome_invalido");
        out = db.players.find(function (p) { return p.name.toLowerCase() === name.toLowerCase(); });
        if (!out) {
          out = { id: crypto.randomUUID(), name: name, team: null };
          if (db.teams) {
            var sizes = Array.from({ length: db.teams }, function (_, i) { return db.players.filter(function (p) { return p.team === i + 1; }).length; });
            out.team = sizes.indexOf(Math.min.apply(null, sizes)) + 1;
          }
          db.players.push(out);
        }
      } else if (fn === "pda_add") {
        if (!db.players.some(function (p) { return p.id === a.p_player; })) fail("pessoa_desconhecida");
        if (a.p_body.trim().length < 2) fail("texto_invalido");
        db.entries.unshift({ id: crypto.randomUUID(), player: a.p_player, kind: a.p_kind, body: a.p_body.trim(), at: new Date().toISOString() });
      } else if (fn === "pda_draw") {
        db.teams = a.p_teams;
        db.players.map(function (p) { return { p: p, r: Math.random() }; })
          .sort(function (x, y) { return x.r - y.r; })
          .forEach(function (x, i) { x.p.team = i % a.p_teams + 1; });
      } else if (fn === "pda_set_info") {
        db.info = a.p_info;
      } else if (fn === "pda_remove") {
        if (a.p_what === "player") {
          db.players = db.players.filter(function (p) { return p.id !== a.p_id; });
          db.entries = db.entries.filter(function (e) { return e.player !== a.p_id; });
        } else db.entries = db.entries.filter(function (e) { return e.id !== a.p_id; });
      }
      store.set("demo", JSON.stringify(db));
      resolve(out);
    });
  }
  var call = LIVE ? rpc : demo;

  /* ---------- Estado ---------- */
  var code = store.get("code");
  var hostCode = store.get("host");
  var meId = store.get("me");
  var data = { info: {}, teams: 0, players: [], entries: [], host: false };
  var lastJson = "";

  // O convite pode levar o código no link: …/#c=CODIGO
  var invite = /[#&]c=([^&]+)/.exec(location.hash);
  if (invite) {
    try { code = decodeURIComponent(invite[1]); } catch (_) {}
    history.replaceState(null, "", location.pathname + location.search);
  }

  function me() { return data.players.find(function (p) { return p.id === meId; }); }
  function nameOf(id) { var p = data.players.find(function (x) { return x.id === id; }); return p ? p.name : "Alguém"; }

  var loadSeq = 0;
  function load() {
    var seq = ++loadSeq;
    return call("pda_state", { p_code: code, p_host: hostCode }).then(function (s) {
      if (seq !== loadSeq) return;
      var json = JSON.stringify(s);
      if (json === lastJson) return;
      lastJson = json; data = s;
      store.set("code", code);
      render();
    });
  }
  function act(fn, args, done) {
    return call(fn, args).then(load).then(function () { if (done) toast(done); }).catch(function (e) {
      toast(message(e));
      if (String(e.message).indexOf("pessoa_desconhecida") >= 0) leave();
      throw e;
    });
  }

  /* ---------- Entrada ---------- */
  function showGate() {
    $("#app").hidden = true; $("#gate").hidden = false;
    $("#codeField").hidden = Boolean(lastJson);
    var list = $("#knownList"); list.replaceChildren();
    data.players.forEach(function (p) {
      list.append(el("button", { type: "button", className: "chip", textContent: p.name, onclick: function () { enter(p.id); } }));
    });
    $("#known").hidden = !data.players.length;
  }
  function enter(id) {
    meId = id; store.set("me", id);
    render(); window.scrollTo(0, 0);
  }
  function leave() { meId = ""; store.set("me", ""); showGate(); window.scrollTo(0, 0); }

  $("#join").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("#joinError"), btn = e.target.querySelector(".btn");
    if (!$("#codeField").hidden) code = $("#code").value.trim();
    err.hidden = true; btn.disabled = true;
    call("pda_join", { p_code: code, p_name: $("#name").value }).then(function (p) {
      return load().then(function () {
        $("#name").value = "";
        enter(p.id);
        burst(60);
        toast("Estás na lista, " + p.name + "!");
      });
    }).catch(function (x) {
      err.textContent = message(x); err.hidden = false;
      if (String(x.message).indexOf("codigo_invalido") >= 0) { $("#codeField").hidden = false; $("#code").focus(); }
    }).finally(function () { btn.disabled = false; });
  });
  $("#me").addEventListener("click", leave);

  /* ---------- Separadores ---------- */
  function showTab(id) {
    document.querySelectorAll("[data-tab]").forEach(function (b) {
      var on = b.dataset.tab === id;
      b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1;
      $("#" + b.dataset.tab).hidden = !on;
    });
    store.set("tab", id);
  }
  $(".tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab]"); if (!b) return;
    showTab(b.dataset.tab); window.scrollTo(0, 0);
  });
  $(".tabs").addEventListener("keydown", function (e) {
    var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
    var all = Array.from(document.querySelectorAll("[data-tab]"));
    var next = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
    showTab(next.dataset.tab); next.focus();
  });

  /* ---------- Desenhar ---------- */
  function removeBtn(what, id, label) {
    if (!data.host) return null;
    return el("button", { type: "button", className: "x", textContent: "×", ariaLabel: "Apagar " + label, onclick: function () {
      if (confirm("Apagar " + label + "?")) act("pda_remove", { p_host: hostCode, p_what: what, p_id: id }).catch(function () {});
    } });
  }
  function chip(p) {
    var c = el("span", { className: "chip" + (p.id === meId ? " is-me" : "") }, p.name + (p.id === meId ? " (tu)" : ""), removeBtn("player", p.id, p.name));
    return c;
  }

  function renderInfo() {
    var i = data.info || {}, box = $("#info"), wrap = el("div", { className: "info" });
    if (i.place || i.address) {
      var where = el("div", {}, el("h2", { textContent: "Onde" }), el("p", { className: "big", textContent: i.place || i.address }));
      if (i.place && i.address) where.append(el("p", { textContent: i.address }));
      if (i.address) where.append(el("a", { href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(i.address), target: "_blank", rel: "noopener noreferrer", textContent: "Abrir no mapa" }));
      wrap.append(where);
    }
    if (i.time) wrap.append(el("div", {}, el("h2", { textContent: "Chegada" }), el("p", { className: "big", textContent: i.time })));
    if (i.plan) {
      var ul = el("ul", { className: "plan" });
      i.plan.split("\n").forEach(function (line) {
        if (!line.trim()) return;
        var m = /^\s*(\d{1,2}[:h]\d{0,2})\s*[-–:]?\s*(.*)$/.exec(line);
        ul.append(m ? el("li", {}, el("b", { textContent: m[1] }), el("span", { textContent: m[2] })) : el("li", { textContent: line.trim() }));
      });
      wrap.append(el("div", {}, el("h2", { textContent: "Programa" }), ul));
    }
    if (i.notes) wrap.append(el("div", {}, el("h2", { textContent: "Bom saber" }), el("p", { className: "pre", textContent: i.notes })));
    box.replaceChildren(wrap.children.length ? wrap : el("p", { className: "empty", textContent: "A morada e o programa aparecem aqui assim que o anfitrião os puser." }));
  }

  function renderTeams() {
    var n = data.players.length, mine = me(), box = $("#teams");
    $("#teamsTitle").textContent = data.teams && mine && mine.team ? "A tua equipa: " + TEAM_NAMES[mine.team - 1] : "Equipas";
    if (!data.teams) {
      $("#teamsLead").textContent = (n === 1 ? "1 pessoa registada." : n + " pessoas registadas.") + " As equipas saem quando o anfitrião fizer o sorteio.";
      var chips = el("div", { className: "chips" }); data.players.forEach(function (p) { chips.append(chip(p)); });
      box.replaceChildren(chips);
    } else {
      $("#teamsLead").textContent = n + (n === 1 ? " pessoa" : " pessoas") + " em " + data.teams + " equipas. Quem se registar agora entra na equipa mais pequena.";
      var grid = el("div", { className: "teams" });
      for (var t = 1; t <= data.teams; t++) {
        var members = data.players.filter(function (p) { return p.team === t; });
        var list = el("div", { className: "chips" }); members.forEach(function (p) { list.append(chip(p)); });
        var card = el("div", { className: "team" + (mine && mine.team === t ? " is-mine" : "") }, el("h2", { textContent: TEAM_NAMES[t - 1] }), list);
        card.style.setProperty("--c", COLORS[t - 1]);
        grid.append(card);
      }
      box.replaceChildren(grid);
    }
    $("#drawBtn").textContent = data.teams ? "Sortear de novo" : "Sortear";
  }

  // As caixas de texto são criadas uma vez, para uma atualização não apagar o que se está a escrever.
  GAMES.forEach(function (g) {
    var input = el("input", { id: "g-" + g.id, maxLength: 140, placeholder: g.hint, autocomplete: "off" });
    var btn = el("button", { className: "btn", type: "submit", textContent: "Juntar" });
    var form = el("form", { noValidate: true }, el("label", { htmlFor: input.id, textContent: g.ask }), el("div", { className: "ask" }, input, btn));
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!input.value.trim()) return input.focus();
      btn.disabled = true;
      act("pda_add", { p_code: code, p_player: meId, p_kind: g.id, p_body: input.value }, "Sugestão guardada")
        .then(function () { input.value = ""; }).catch(function () {}).finally(function () { btn.disabled = false; });
    });
    var card = el("article", { className: "game" }, el("h2", { textContent: g.name }), el("p", { textContent: g.text }), form, el("ul", { className: "ideas", id: "l-" + g.id }));
    card.style.setProperty("--c", g.color);
    $("#games").append(card);
  });

  function renderEntries() {
    GAMES.forEach(function (g) {
      var list = $("#l-" + g.id), items = data.entries.filter(function (e) { return e.kind === g.id; });
      list.hidden = !items.length;
      list.replaceChildren.apply(list, items.map(function (e) {
        return el("li", {}, el("span", {}, e.body, el("small", { textContent: nameOf(e.player) })), removeBtn("entry", e.id, "esta sugestão"));
      }));
    });
    var wall = $("#wall"), posts = data.entries.filter(function (e) { return e.kind === "resolucao" || e.kind === "mensagem"; });
    if (!posts.length) return wall.replaceChildren(el("p", { className: "empty", textContent: "Ainda ninguém escreveu. Estreia tu o mural." }));
    wall.replaceChildren.apply(wall, posts.map(function (e) {
      var note = el("article", { className: "note" }, el("p", { textContent: e.body }),
        el("footer", {}, nameOf(e.player) + (e.kind === "resolucao" ? ", resolução" : ""), removeBtn("entry", e.id, "esta entrada")));
      note.style.setProperty("--c", COLORS[parseInt(String(e.id).slice(0, 4), 16) % COLORS.length]);
      return note;
    }));
  }

  function render() {
    document.body.classList.toggle("is-host", Boolean(data.host));
    $("#hostBtn").textContent = data.host ? "Sair do modo anfitrião" : "Sou o anfitrião";
    if (!me()) return showGate();
    $("#gate").hidden = true; $("#app").hidden = false;
    $("#me").textContent = me().name;
    renderInfo(); renderTeams(); renderEntries();
  }

  /* ---------- Mural e anfitrião ---------- */
  $("#post").addEventListener("change", function (e) {
    if (e.target.name === "kind") $("#postBody").placeholder = e.target.value === "resolucao" ? "Em 2027 vou…" : "Uma mensagem para o grupo";
  });
  $("#post").addEventListener("submit", function (e) {
    e.preventDefault();
    var body = $("#postBody"), btn = e.target.querySelector(".btn");
    if (!body.value.trim()) return body.focus();
    btn.disabled = true;
    act("pda_add", { p_code: code, p_player: meId, p_kind: e.target.elements.kind.value, p_body: body.value }, "Publicado no mural")
      .then(function () { body.value = ""; }).catch(function () {}).finally(function () { btn.disabled = false; });
  });

  document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", function () { b.closest("dialog").close(); }); });
  $("#hostBtn").addEventListener("click", function () {
    if (data.host) { hostCode = ""; store.set("host", ""); return load().catch(function (e) { toast(message(e)); }); }
    $("#hostError").hidden = true; $("#hostCode").value = ""; $("#hostDialog").showModal();
  });
  $("#hostForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("#hostError"); err.hidden = true;
    hostCode = $("#hostCode").value.trim();
    load().then(function () {
      if (!data.host) { hostCode = ""; throw new Error("anfitriao_invalido"); }
      store.set("host", hostCode); $("#hostDialog").close();
    }).catch(function (x) { err.textContent = message(x); err.hidden = false; });
  });
  $("#draw").addEventListener("submit", function (e) {
    e.preventDefault();
    var n = Number($("#teamCount").value);
    if (data.players.length < n) return toast("Há menos pessoas do que equipas.");
    if (data.teams && !confirm("Sortear de novo? As equipas atuais desaparecem.")) return;
    act("pda_draw", { p_host: hostCode, p_teams: n }, "Equipas sorteadas!").then(function () { burst(120); }).catch(function () {});
  });
  $("#editInfo").addEventListener("click", function () {
    var f = $("#infoForm").elements;
    ["place", "address", "time", "plan", "notes"].forEach(function (k) { f[k].value = (data.info || {})[k] || ""; });
    $("#infoError").hidden = true; $("#infoDialog").showModal();
  });
  $("#infoForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var info = {}, f = e.target.elements;
    ["place", "address", "time", "plan", "notes"].forEach(function (k) { info[k] = f[k].value.trim(); });
    call("pda_set_info", { p_host: hostCode, p_info: info }).then(load).then(function () { $("#infoDialog").close(); toast("Informações guardadas"); })
      .catch(function (x) { $("#infoError").textContent = message(x); $("#infoError").hidden = false; });
  });

  /* ---------- Contagem ---------- */
  var celebrated = false;
  function tick() {
    var left = Math.ceil((MIDNIGHT - Date.now()) / 1000);
    if (left <= 0) {
      document.body.classList.add("is-2027");
      $("#countTitle").textContent = "Feliz 2027!"; $("#count").hidden = true;
      if (!celebrated) { celebrated = true; burst(160); setTimeout(function () { burst(160); }, 900); setTimeout(function () { burst(160); }, 1800); }
      return;
    }
    var parts = [[Math.floor(left / 86400), "dia", "dias"], [Math.floor(left / 3600) % 24, "hora", "horas"], [Math.floor(left / 60) % 60, "minuto", "minutos"], [left % 60, "segundo", "segundos"]];
    $("#count").replaceChildren.apply($("#count"), parts.map(function (p) {
      return el("div", {}, el("b", { textContent: String(p[0]).padStart(2, "0") }), el("span", { textContent: p[0] === 1 ? p[1] : p[2] }));
    }));
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }

  /* ---------- Fogo de artifício ---------- */
  var cv = $("#fx"), ctx = cv.getContext("2d"), sparks = [], running = false;
  function burst(n) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    cv.width = innerWidth; cv.height = innerHeight;
    var x = innerWidth * (.25 + Math.random() * .5), y = innerHeight * (.25 + Math.random() * .2);
    var hues = ["#ff4fa3", "#2fe0ff", "#c8ff4d", "#ffb53d"];
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 7;
      sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: hues[i % 4] });
    }
    if (!running) { running = true; requestAnimationFrame(frame); }
  }
  function frame() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    sparks = sparks.filter(function (s) { return s.life > 0; });
    sparks.forEach(function (s) {
      s.x += s.vx; s.y += s.vy; s.vx *= .975; s.vy = s.vy * .975 + .07; s.life -= .014;
      ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.c;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.6, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    running = sparks.length > 0;
    if (running) requestAnimationFrame(frame);
  }

  var toastTimer;
  function toast(text) {
    var t = $("#toast"); t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3500);
  }

  /* ---------- Arranque ---------- */
  $("#demo").hidden = LIVE;
  var tab = store.get("tab");
  showTab(["festa", "equipas", "jogos", "mural"].indexOf(tab) >= 0 ? tab : "festa");
  tick();
  if (code) {
    load().catch(function (e) {
      showGate();
      $("#joinError").textContent = message(e); $("#joinError").hidden = false;
    });
  } else showGate();

  function refresh() { if (code && lastJson && document.visibilityState === "visible") load().catch(function () {}); }
  setInterval(refresh, 15000);
  document.addEventListener("visibilitychange", refresh);
})();
