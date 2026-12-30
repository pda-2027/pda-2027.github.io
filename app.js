(function () {
  "use strict";

  var cfg = window.PDA_CONFIG || {};
  var LIVE = Boolean(cfg.supabaseUrl && cfg.supabaseKey);
  var MIDNIGHT = new Date(cfg.midnight).getTime();

  var COLORS = ["var(--pink)", "var(--cyan)", "var(--lime)", "var(--amber)", "var(--violet)", "var(--coral)"];
  var TEAM_NAMES = ["Doze Passas", "Cuecas Azuis", "Pé Direito", "Rolha Voadora", "Última Badalada", "Ressaca Futura"];
  var GAMES = [
    { id: "trivia", name: "Trivia: trends de 2026", color: "var(--lime)",
      text: "Memes, músicas, séries e tudo o que não saiu do feed este ano." },
    { id: "palavras", name: "Palavras em 30 segundos", color: "var(--pink)",
      text: "As categorias são vocês que escolhem. Só o admin vê as sugestões, para ninguém ir a pensar nelas.",
      ask: "Sugere uma categoria", hint: "Marcas de carros" },
    { id: "mafia", name: "Máfia", color: "var(--coral)",
      text: "A cidade adormece, os mafiosos acordam. De dia, todos votam em quem acham que está a mentir." },
    { id: "wavelength", name: "Wavelength", color: "var(--cyan)",
      text: "Uma pessoa vê um ponto secreto numa escala e dá uma pista. A equipa tenta acertar no sítio.",
      scale: ["Frio", "Quente"] }
  ];
  // Sem cores diferentes por papel, para ninguém o adivinhar ao longe.
  var ROLES = {
    mafia: { name: "Máfia", text: "À noite, acordas com a máfia e escolhem em silêncio quem eliminar. De dia, disfarça." },
    anjo: { name: "Anjo", text: "À noite, escolhes uma pessoa para proteger. Se a máfia a atacar, ela salva-se." },
    detetive: { name: "Detetive", text: "À noite, apontas para uma pessoa e o narrador diz-te se ela é da máfia." },
    soldadinho: { name: "Soldadinho", text: "À noite, dormes. De dia, descobre quem é da máfia e convence os outros." }
  };
  var ERRORS = {
    papel_ocupado: "Este papel já foi aberto noutro telemóvel. Fala com o narrador.",
    sem_papel: "Não tens papel nesta ronda.",
    poucos_jogadores: "Faltam pessoas. São precisas 5 com um mafioso, já com o narrador, e mais 2 por cada mafioso extra.",
    nao_narrador: "Só o narrador desta ronda pode ver os papéis.",
    codigo_invalido: "Esse não é o código da festa. Confirma na mensagem do convite.",
    anfitriao_invalido: "Esse não é o código de admin.",
    nome_invalido: "Escreve um nome com 2 a 30 letras.",
    texto_invalido: "O texto tem de ter entre 2 e 280 caracteres.",
    demasiados: "Já deixaste muitas entradas. Dá lugar aos outros!",
    festa_cheia: "A lista já está cheia. Fala com o admin.",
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
      var cast = db.cast || [];
      if (fn === "pda_state") {
        out = { info: db.info, teams: db.teams, players: db.players, host: same(a.p_host, "host"),
          entries: db.entries.filter(function (e) { return same(a.p_host, "host") || e.kind === "resolucao" || e.kind === "mensagem"; }),
          mafia: { round: db.round || 0, narrator: (cast.find(function (c) { return c.role === "narrador"; }) || {}).id || null, players: cast.map(function (c) { return c.id; }).sort() } };
      } else if (fn === "pda_mafia_deal") {
        if (a.p_players.length < 2 * a.p_mafia + 3) fail("poucos_jogadores");
        db.round = (db.round || 0) + 1;
        db.cast = a.p_players.map(function (id) { return { id: id, r: Math.random() }; })
          .sort(function (x, y) { return x.r - y.r; })
          .map(function (x, i) { return { id: x.id, role: i === 0 ? "narrador" : i <= a.p_mafia ? "mafia" : i === a.p_mafia + 1 ? "anjo" : i === a.p_mafia + 2 ? "detetive" : "soldadinho" }; });
      } else if (fn === "pda_mafia_role") {
        var mine = cast.find(function (c) { return c.id === a.p_player; });
        if (!mine) fail("sem_papel");
        if (mine.device && mine.device !== a.p_device) fail("papel_ocupado");
        mine.device = a.p_device; out = mine.role;
      } else if (fn === "pda_mafia_cast") {
        var narrator = cast.find(function (c) { return c.id === a.p_player && c.role === "narrador"; });
        if (!narrator) fail("nao_narrador");
        if (narrator.device && narrator.device !== a.p_device) fail("papel_ocupado");
        narrator.device = a.p_device;
        out = cast.filter(function (c) { return c !== narrator; }).map(function (c) { return { id: c.id, role: c.role, seen: Boolean(c.device) }; });
      } else if (fn === "pda_mafia_end") {
        db.cast = [];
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
    try { code = decodeURIComponent(invite[1]); store.set("code", code); } catch (_) {}
    history.replaceState(null, "", location.pathname + location.search);
  }

  function me() { return data.players.find(function (p) { return p.id === meId; }); }
  function nameOf(id) { var p = data.players.find(function (x) { return x.id === id; }); return p ? p.name : "Alguém"; }

  var loadSeq = 0, loadsInFlight = 0, newestLoad;
  // Um pedido ultrapassado por outro espera pelo mais recente, para quem o fez encontrar os dados já atualizados.
  function load() {
    var seq = ++loadSeq;
    loadsInFlight++;
    newestLoad = call("pda_state", { p_code: code, p_host: hostCode }).finally(function () { loadsInFlight--; }).then(function (s) {
      if (seq !== loadSeq) return newestLoad;
      var json = JSON.stringify(s);
      if (json === lastJson) return;
      if (!lastJson) $("#joinError").hidden = true;
      var before = lastJson ? mafia().round : -1;
      lastJson = json; data = s;
      store.set("code", code);
      if (mafia().round !== before) { roleOpen = false; castOpen = false; cast = null; }
      render();
      if (before >= 0 && mafia().round !== before && mafia().players.indexOf(meId) >= 0) callToMafia();
    });
    return newestLoad;
  }
  function callToMafia() {
    document.dispatchEvent(new CustomEvent("pda:game", { detail: "mafia" }));
    if (document.body.dataset.tab === "jogos") return;
    toast(mafia().narrator === meId ? "És o narrador da Máfia. Vê em Jogos." : "Já tens papel na Máfia. Vê em Jogos.");
  }
  // Se ficou guardado mas a página não atualizou, está feito: a próxima atualização mostra-o.
  function act(fn, args, done) {
    return call(fn, args).then(function () { return load().catch(function () {}); }).then(function () { if (done) toast(done); }).catch(function (e) {
      toast(message(e));
      if (String(e.message).indexOf("pessoa_desconhecida") >= 0) leave();
      throw e;
    });
  }

  /* ---------- Entrada ---------- */
  function showGate() {
    $("#loading").hidden = true;
    $("#app").hidden = true; $("#gate").hidden = false;
    document.body.classList.add("at-gate");
    $("#codeField").hidden = Boolean(lastJson);
    if (!$("#code").value) $("#code").value = code;
    var list = $("#knownList"); list.replaceChildren();
    data.players.forEach(function (p) {
      list.append(el("button", { type: "button", className: "chip", textContent: p.name, onclick: function () { enter(p.id); } }));
    });
    $("#known").hidden = !data.players.length;
    announce();
  }
  function enter(id) {
    meId = id; store.set("me", id); roleOpen = false; castOpen = false; cast = null;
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
    document.body.dataset.tab = id;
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
    box.replaceChildren(wrap.children.length ? wrap : el("p", { className: "empty", textContent: "A morada e o programa aparecem aqui assim que o admin os puser." }));
  }

  var shownTeams = 0;
  function renderTeams() {
    var n = data.players.length, mine = me(), box = $("#teams");
    $("#teamsTitle").textContent = data.teams && mine && mine.team ? "A tua equipa: " + TEAM_NAMES[mine.team - 1] : "Equipas";
    if (!data.teams) {
      $("#teamsLead").textContent = (n === 1 ? "1 pessoa registada." : n + " pessoas registadas.") + " As equipas saem quando o admin fizer o sorteio.";
      var chips = el("div", { className: "chips" }); data.players.forEach(function (p) { chips.append(chip(p)); });
      box.replaceChildren(chips);
    } else {
      $("#teamsLead").textContent = n + (n === 1 ? " pessoa" : " pessoas") + " em " + data.teams + " equipas. Quem se registar agora entra na equipa mais pequena.";
      var grid = el("div", { className: "teams" });
      for (var t = 1; t <= data.teams; t++) {
        var members = data.players.filter(function (p) { return p.team === t; });
        var list = el("div", { className: "chips" }); members.forEach(function (p) { list.append(chip(p)); });
        var isMine = Boolean(mine && mine.team === t);
        // Os pontos entram depois, se houver jogos ao vivo. Sem eles, acende-se a equipa de quem está a ver.
        var card = el("div", { className: "team" + (isMine ? " is-mine is-lit" : "") }, el("h2", { textContent: TEAM_NAMES[t - 1] }), list, el("div", { className: "points" }));
        card.style.setProperty("--c", COLORS[t - 1]);
        grid.append(card);
      }
      box.replaceChildren(grid);
    }
    if (data.teams && data.teams !== shownTeams) $("#teamCount").value = shownTeams = data.teams;
    $("#drawBtn").textContent = data.teams ? "Sortear de novo" : "Sortear";
  }

  // As caixas de texto são criadas uma vez, para uma atualização não apagar o que se está a escrever.
  GAMES.forEach(function (g) {
    var card = el("article", { className: "game" }, el("h2", { textContent: g.name }), el("p", { textContent: g.text }));
    card.id = "game-" + g.id;
    card.style.setProperty("--c", g.color);
    $("#games").append(card);
    if (g.scale) card.append(el("div", { className: "dial" }, el("b", { textContent: g.scale[0] }), el("b", { textContent: g.scale[1] })));
    if (!g.ask) return;
    var input = el("input", { id: "g-" + g.id, maxLength: 140, placeholder: g.hint, autocomplete: "off" });
    var btn = el("button", { className: "btn", type: "submit", textContent: "Juntar" });
    var form = el("form", { noValidate: true }, el("label", { htmlFor: input.id, textContent: g.ask }), el("div", { className: "ask" }, input, btn));
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!input.value.trim()) return input.focus();
      btn.disabled = true;
      act("pda_add", { p_code: code, p_player: meId, p_kind: g.id, p_body: input.value }, "Categoria guardada. Só o admin a vê.")
        .then(function () { input.value = ""; }).catch(function () {}).finally(function () { btn.disabled = false; });
    });
    card.append(form, el("ul", { className: "ideas", id: "l-" + g.id }));
  });

  /* ---------- Máfia ---------- */
  var device = store.get("device") || (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random());
  store.set("device", device);
  var roleOpen = false, myRole = null, roleTimer;
  var castOpen = false, cast = null, skipped = {}, mafiaCount = 0;
  $("#game-mafia").append(el("div", { id: "mafiaPlay" }));

  function mafia() { return data.mafia || { round: 0, players: [] }; }

  function toggleRole() {
    clearTimeout(roleTimer);
    if (roleOpen) { roleOpen = false; return renderMafia(); }
    var key = mafia().round + ":" + meId;
    var show = function () {
      if (key !== mafia().round + ":" + meId) return;
      roleOpen = true; renderMafia();
      roleTimer = setTimeout(function () { roleOpen = false; renderMafia(); }, 10000);
    };
    if (myRole && myRole.key === key) return show();
    call("pda_mafia_role", { p_code: code, p_player: meId, p_device: device })
      .then(function (r) { myRole = { key: key, role: r }; show(); })
      .catch(function (e) { toast(message(e)); });
  }
  function loadCast() {
    var who = meId;
    return call("pda_mafia_cast", { p_code: code, p_player: meId, p_device: device }).then(function (c) {
      if (who !== meId || JSON.stringify(c) === JSON.stringify(cast)) return;
      cast = c; renderMafia();
    });
  }

  // O crachá é igual para todos os papéis: só a placa muda, para ninguém o adivinhar ao longe.
  function badge(text) { return el("div", { className: "badge" }, el("b", { textContent: text })); }

  // Só para quem calhou como narrador.
  function narratorPanel() {
    var panel = el("div", { className: "role" }, badge("Narrador"),
      el("p", { textContent: "És tu que conduzes esta ronda. A lista diz quem é quem: não a deixes à vista." }),
      el("button", { type: "button", className: "btn", id: "castBtn", textContent: castOpen ? "Esconder papéis" : "Ver quem é quem", onclick: function () {
        castOpen = !castOpen; renderMafia();
        if (castOpen) loadCast().catch(function (e) { castOpen = false; renderMafia(); toast(message(e)); });
      } }));
    if (castOpen && cast) {
      var list = el("ul", { className: "ideas" });
      Object.keys(ROLES).forEach(function (r) {
        cast.filter(function (c) { return c.role === r; }).forEach(function (c) {
          list.append(el("li", {}, el("span", {}, nameOf(c.id), el("small", { textContent: c.seen ? "Já viu o papel" : "Ainda não viu o papel" })), el("b", { textContent: ROLES[r].name })));
        });
      });
      panel.append(list);
    }
    return panel;
  }

  // O admin começa e termina rondas, mas também joga: nunca vê os papéis.
  function hostMafia(m) {
    var playing = data.players.filter(function (p) { return !skipped[p.id]; });
    // Um mafioso por cada quatro jogadores, sem contar o narrador, arredondado para baixo; o admin pode mudar.
    var n = playing.length, auto = Math.max(1, Math.floor((n - 1) / 4)), count = mafiaCount || auto;
    var chips = el("div", { className: "chips" });
    data.players.forEach(function (p) {
      chips.append(el("button", { type: "button", id: "mp-" + p.id, className: "chip pick", textContent: p.name + (p.id === meId ? " (tu)" : ""), ariaPressed: String(!skipped[p.id]), onclick: function () {
        skipped[p.id] = !skipped[p.id]; renderMafia();
      } }));
    });
    var select = el("select", { id: "mafiaCount", onchange: function () { mafiaCount = Number(select.value); renderMafia(); } });
    [0, 1, 2, 3, 4, 5, 6].forEach(function (x) { select.append(el("option", { textContent: x || "Automático: " + auto, value: x, selected: x === mafiaCount })); });
    return el("div", { className: "narrator" },
      el("h3", { textContent: m.players.length ? "Ronda a decorrer" : "Começar uma ronda" }),
      m.players.length ? el("button", { type: "button", className: "btn btn--line", id: "endBtn", textContent: "Terminar ronda", onclick: function () {
        if (confirm("Terminar a ronda? Os papéis desaparecem dos telemóveis.")) act("pda_mafia_end", { p_host: hostCode }, "Ronda terminada").catch(function () {});
      } }) : null,
      el("p", { textContent: "Toca em quem fica de fora. " + (n === 1 ? "Entra 1 pessoa" : "Entram " + n + " pessoas") + " no sorteio, e uma delas sai como narrador." }), chips,
      el("div", { className: "deal" }, el("label", { htmlFor: "mafiaCount", textContent: "Mafiosos" }), select,
        el("button", { type: "button", className: "btn" + (m.players.length ? " btn--line" : ""), id: "dealBtn", textContent: m.players.length ? "Nova ronda" : "Distribuir papéis", onclick: function (e) {
          if (n < 2 * count + 3) return toast(ERRORS.poucos_jogadores);
          if (m.players.length && !confirm("Começar nova ronda? Os papéis atuais desaparecem.")) return;
          e.target.disabled = true;
          act("pda_mafia_deal", { p_host: hostCode, p_players: playing.map(function (p) { return p.id; }), p_mafia: count })
            .catch(function () { e.target.disabled = false; });
        } })));
  }

  function renderMafia() {
    var box = $("#mafiaPlay"), m = mafia(), focused = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : "";
    box.replaceChildren();
    if (m.narrator && m.narrator === meId) {
      box.append(narratorPanel());
    } else if (m.players.indexOf(meId) >= 0) {
      var open = roleOpen && myRole && myRole.key === m.round + ":" + meId;
      box.append(el("div", { className: "role" },
        badge(open ? ROLES[myRole.role].name : "Papel secreto"),
        el("p", { textContent: open ? ROLES[myRole.role].text : "Já tens papel. Vê-o sem ninguém espreitar: esconde-se sozinho ao fim de 10 segundos." }),
        el("button", { type: "button", className: "btn", id: "roleBtn", textContent: open ? "Esconder" : "Ver o meu papel", onclick: toggleRole }),
        el("p", { textContent: "Narrador desta ronda: " + nameOf(m.narrator) })));
    } else if (m.players.length || !data.host) {
      box.append(badge("Papel secreto"), el("p", { className: "wait", textContent: m.players.length ? "Esta ronda começou sem ti. Entras na próxima." : "O teu papel secreto aparece aqui quando o admin começar a ronda." }));
    }
    if (data.host) box.append(hostMafia(m));
    if (focused && document.getElementById(focused)) document.getElementById(focused).focus();
  }

  function renderEntries() {
    GAMES.forEach(function (g) {
      if (!g.ask) return;
      var list = $("#l-" + g.id), items = data.entries.filter(function (e) { return e.kind === g.id; });
      list.hidden = !items.length;
      list.replaceChildren.apply(list, items.map(function (e) {
        return el("li", {}, el("span", {}, e.body, el("small", { textContent: nameOf(e.player) })), removeBtn("entry", e.id, "esta sugestão"));
      }));
    });
    var wall = $("#wall"), posts = data.entries.filter(function (e) { return e.kind === "resolucao" || e.kind === "mensagem"; });
    if (!posts.length) return wall.replaceChildren(el("p", { className: "empty", textContent: "Ainda ninguém escreveu. Estreia tu o mural." }));
    wall.replaceChildren.apply(wall, posts.map(function (e) {
      return el("article", { className: "note note--" + e.kind }, el("p", { textContent: e.body }),
        el("footer", {}, nameOf(e.player) + (e.kind === "resolucao" ? ", resolução" : ""), removeBtn("entry", e.id, "esta entrada")));
    }));
  }

  function render() {
    document.body.classList.toggle("is-host", Boolean(data.host));
    $("#hostBtn").textContent = data.host ? "Sair de admin" : "Sou admin";
    if (!me()) return showGate();
    $("#loading").hidden = true; $("#gate").hidden = true; $("#app").hidden = false;
    document.body.classList.remove("at-gate");
    $("#me").textContent = me().name;
    renderInfo(); renderTeams(); renderEntries(); renderMafia();
    announce();
  }

  // Diz aos jogos ao vivo (live/) quem está neste telemóvel. Sem eles, não faz nada.
  function announce() {
    var detail = { code: code, hostCode: data.host ? hostCode : "", device: device, me: me() || null,
      players: data.players, teams: data.teams, teamNames: TEAM_NAMES, colors: COLORS };
    window.PDA_STATE = detail;
    document.dispatchEvent(new CustomEvent("pda:state", { detail: detail }));
  }
  document.addEventListener("pda:toast", function (e) { toast(e.detail); });

  /* ---------- Mural e admin ---------- */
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
    }).catch(function (x) { hostCode = ""; err.textContent = message(x); err.hidden = false; });
  });
  $("#draw").addEventListener("submit", function (e) {
    e.preventDefault();
    var n = Number($("#teamCount").value);
    if (data.players.length < n) return toast("Há menos pessoas do que equipas.");
    if (data.teams && !confirm("Sortear de novo? As equipas atuais desaparecem e os pontos voltam a zero.")) return;
    var btn = $("#drawBtn"); btn.disabled = true;
    act("pda_draw", { p_host: hostCode, p_teams: n }, "Equipas sorteadas!").then(function () {
      document.dispatchEvent(new CustomEvent("pda:drawn")); // os pontos vivem nos jogos ao vivo
      burst(120);
    }).catch(function () {}).finally(function () { btn.disabled = false; });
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
    if (left < 86400) parts.shift();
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
    var hues = ["#ffc94a", "#ffe7ad", "#ff8ac4", "#e3222f"];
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

  function refresh() {
    if (!code || loadsInFlight || document.visibilityState !== "visible") return;
    load().then(function () { if (castOpen && mafia().narrator === meId) return loadCast(); }).catch(function () {});
  }
  setInterval(refresh, 7000);
  document.addEventListener("visibilitychange", refresh);
})();
