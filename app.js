(function () {
  const $app = document.getElementById("app");
  const $sheet = document.getElementById("sheet-root");
  const $toast = document.getElementById("toast");
  const CATS = window.WORD_CATEGORIES;
  const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const CLUE_TIMES = [15, 20, 30, 45, 60, 90, 120, 0];
  const ROLE_LABEL = { civil: "Civil", undercover: "Undercover", mrwhite: "Mr White" };

  // ---------- Stockage local ----------
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* navigation privée */ } },
    del(key) { try { localStorage.removeItem(key); } catch (e) { /* idem */ } }
  };
  const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join("");

  // ?seat=2 donne une identité distincte, pour jouer à plusieurs depuis un même navigateur.
  const seat = new URLSearchParams(location.search).get("seat");
  const meKey = "ucv:me" + (seat ? ":" + seat.replace(/[^a-z0-9]/gi, "").slice(0, 8) : "");
  const me = store.get(meKey) || { id: rand(10), secret: rand(24), name: "", avatar: Avatar.random() };
  const saveMe = () => store.set(meKey, me);
  saveMe();

  // ---------- Utilitaires d'affichage ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const avatar = (a, cls = "") => `<div class="av ${cls}">${Avatar.svg(a)}</div>`;
  let toastTimer;
  function toast(text) {
    $toast.textContent = text;
    $toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $toast.classList.remove("show"), 3200);
  }

  // ---------- Session de salle ----------
  let room = null; // { code, broker, client, state, isHost, engine, word, closed }
  let nonce = Date.now();
  let pending = [];
  let lastNotice = 0;
  let ui = { voteConfirm: false, revealWord: false, seenGame: 0 };

  function parseHash() {
    const m = location.hash.replace("#", "").toUpperCase().match(/^([A-Z]{4})(?:\.(\d))?$/);
    return m ? { code: m[1], broker: m[2] != null ? Number(m[2]) : null } : null;
  }

  function shareUrl() {
    const suffix = room.broker ? "." + room.broker : "";
    return location.origin + location.pathname + location.search + "#" + room.code + suffix;
  }

  function hostKey(code) { return "ucv:host:" + code; }

  function send(type, extra = {}) {
    if (!room) return;
    const action = { type, id: me.id, secret: me.secret, nonce: ++nonce, ...extra };
    if (room.isHost) {
      if (room.engine.handle(action, Date.now())) publishState();
      render();
      return;
    }
    pending.push(action);
    publish(action);
  }

  function publish(action) {
    if (room && room.client) room.client.publish(Net.topic(room.code, "act"), JSON.stringify(action), { qos: 1 });
  }

  function flushPending() {
    if (!room || room.isHost || !room.state) return;
    const ack = (room.state.acks && room.state.acks[me.id]) || 0;
    pending = pending.filter((a) => a.nonce > ack);
    pending.forEach(publish);
  }

  function heartbeat() {
    if (room && !room.isHost && room.client) publish({ type: "hb", id: me.id, secret: me.secret });
  }

  function publishState() {
    const r = room;
    if (!r || !r.isHost) return;
    r.state = r.engine.state;
    r.client.publish(Net.topic(r.code, "state"), JSON.stringify(r.state), { qos: 1, retain: true });
    // Chaque joueur reçoit son mot sur un canal que lui seul connaît (son secret).
    for (const p of r.state.players) {
      const w = r.engine.wordFor(p.id);
      const key = r.engine.secret.keys[p.id];
      if (!w || !key) continue;
      const stamp = w.game + ":" + key;
      if (r.sentWords[p.id] === stamp) continue;
      r.sentWords[p.id] = stamp;
      if (p.id === me.id) r.word = w;
      else r.client.publish(Net.topic(r.code, "w", key), JSON.stringify(w), { qos: 1, retain: true });
    }
    store.set(hostKey(r.code), { snapshot: r.engine.snapshot(), broker: r.broker, savedAt: Date.now() });
    onState();
  }

  function onState() {
    const st = room.state;
    if (st && st.notice && st.notice.n > lastNotice) {
      if (lastNotice) toast(st.notice.text);
      lastNotice = st.notice.n;
    }
    if (st && st.turnLeft != null) room.deadline = Date.now() + st.turnLeft;
    else if (room) room.deadline = null;
    render();
  }

  function attachClient(client) {
    client.on("message", (topic, payload) => {
      if (!room) return;
      const text = payload.toString();
      if (topic === Net.topic(room.code, "act")) {
        if (!room.isHost) return;
        let action;
        try { action = JSON.parse(text); } catch (e) { return; }
        if (room.engine.handle(action, Date.now())) publishState();
        return;
      }
      if (topic === Net.topic(room.code, "state")) {
        if (room.isHost) return;
        if (!text) { room.closed = true; render(); return; }
        try { room.state = JSON.parse(text); } catch (e) { return; }
        if (room.state.closed) { room.closed = true; render(); return; }
        flushPending();
        onState();
        return;
      }
      if (topic === Net.topic(room.code, "w", me.secret)) {
        try { room.word = JSON.parse(text); } catch (e) { return; }
        render();
      }
    });
    client.on("connect", () => { if (room) { room.online = true; flushPending(); render(); } });
    client.on("offline", () => { if (room) { room.online = false; render(); } });
  }

  async function createRoom() {
    if (!me.name) { openProfile(createRoom); return; }
    renderLoading("Création de la salle");
    try {
      const { client, broker } = await Net.connectAny(null);
      let code;
      for (let i = 0; i < 6; i++) {
        code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");
        if (!(await Net.peekState(client, code, 900))) break;
      }
      startHosting(client, broker, Game.createRoom(code, me));
    } catch (e) {
      room = null;
      render();
      toast(e.message);
    }
  }

  function startHosting(client, broker, snapshot) {
    const engine = new Game.Engine(snapshot, CATS);
    room = { code: engine.state.code, broker, client, isHost: true, engine, state: engine.state, word: null, sentWords: {}, online: true };
    history.replaceState(null, "", "#" + room.code + (broker ? "." + broker : ""));
    attachClient(client);
    client.subscribe(Net.topic(room.code, "act"), { qos: 1 });
    publishState();
  }

  async function joinRoom(code, broker) {
    if (!me.name) { openProfile(() => joinRoom(code, broker)); return; }
    code = code.toUpperCase();
    const saved = store.get(hostKey(code));
    if (saved && saved.snapshot.state.hostId === me.id) {
      renderLoading("Reprise de ta salle");
      try {
        const { client, broker: b } = await Net.connectAny(saved.broker);
        startHosting(client, b, saved.snapshot);
        room.engine.handle({ type: "profile", id: me.id, secret: me.secret, name: me.name, avatar: me.avatar }, Date.now());
        publishState();
      } catch (e) { room = null; render(); toast(e.message); }
      return;
    }
    renderLoading("Connexion à la salle " + code);
    const found = await Net.findRoom(code, broker);
    if (!found || found.state.closed) {
      room = null;
      history.replaceState(null, "", location.pathname + location.search);
      render();
      toast(found ? "Cette salle a été fermée." : `Aucune salle ${code} trouvée. Vérifie le code.`);
      return;
    }
    room = { code, broker: found.broker, client: found.client, isHost: false, state: found.state, word: null, online: true };
    history.replaceState(null, "", "#" + code + (found.broker ? "." + found.broker : ""));
    lastNotice = found.state.notice ? found.state.notice.n : 0;
    attachClient(found.client);
    found.client.subscribe([Net.topic(code, "state"), Net.topic(code, "w", me.secret)], { qos: 1 });
    send("join", { name: me.name, avatar: me.avatar });
    onState();
  }

  function leaveRoom() {
    if (!room) return;
    if (room.isHost) {
      room.client.publish(Net.topic(room.code, "state"), JSON.stringify({ closed: true, code: room.code }), { qos: 1, retain: true });
      store.del(hostKey(room.code));
    } else {
      send("leave");
    }
    const client = room.client;
    setTimeout(() => client.end(), 600);
    room = null;
    pending = [];
    history.replaceState(null, "", location.pathname + location.search);
    render();
  }

  setInterval(flushPending, 2500);
  setInterval(heartbeat, 10000);
  setInterval(() => {
    if (room && room.isHost && room.engine.tick(Date.now())) publishState();
  }, 400);
  // Republier régulièrement garde le chrono et la présence à jour chez tout le monde.
  setInterval(() => { if (room && room.isHost) publishState(); }, 15000);

  // ---------- Rendu ----------
  function renderLoading(text) {
    $app.innerHTML = `<p class="loading"><span>${esc(text)}</span><span class="dots"></span></p>`;
  }

  function preserveInputs(fn) {
    const active = document.activeElement;
    const activeId = active && active.id;
    const values = {};
    $app.querySelectorAll("input[id]").forEach((el) => { values[el.id] = el.value; });
    const sel = active && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null;
    fn();
    for (const [id, v] of Object.entries(values)) {
      const el = document.getElementById(id);
      if (el && !el.dataset.fresh) el.value = v;
    }
    if (activeId) {
      const el = document.getElementById(activeId);
      if (el) { el.focus(); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* type sans sélection */ } }
    }
  }

  function render() {
    preserveInputs(() => {
      if (!room) $app.innerHTML = homeView();
      else if (room.closed) $app.innerHTML = closedView();
      else $app.innerHTML = roomView();
    });
    updateTimer();
    maybeShowSecret();
  }

  function homeView() {
    const hash = parseHash();
    return `
      <h1 class="logo">Under<span>cover</span></h1>
      <p class="tagline">Le jeu du mot secret, entre potes, chacun sur son téléphone.</p>
      <div class="card profile-card">
        ${avatar(me.avatar, "md")}
        <div class="grow">
          <div class="name">${me.name ? esc(me.name) : "Pas encore de pseudo"}</div>
          <button class="link muted" data-act="profile">${me.name ? "Modifier mon avatar" : "Créer mon avatar"}</button>
        </div>
      </div>
      <button class="btn primary block" data-act="create">Créer une salle</button>
      <div class="divider">ou rejoindre une salle</div>
      <form class="row" data-form="join">
        <input id="join-code" class="field code grow" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" value="${hash ? hash.code : ""}" aria-label="Code de la salle">
        <button class="btn dark" type="submit">Rejoindre</button>
      </form>
      <div class="card flat mt">
        <details>
          <summary>Comment on joue</summary>
          <div class="rules">
            <p>Tout le monde reçoit le même mot secret, sauf les <strong>undercovers</strong> qui ont un mot proche, et <strong>Mr White</strong> qui n'a rien du tout et doit improviser.</p>
            <p>Chacun son tour, donne un indice sur ton mot. Pas trop précis, sinon les imposteurs devinent ; pas trop vague, sinon on te soupçonne.</p>
            <p>Puis tout le monde vote. Le vote dure tant que chacun n'a pas voté. Le joueur le plus désigné est éliminé et son rôle est révélé.</p>
            <p>Mr White éliminé peut encore gagner en devinant le mot des civils. Les civils gagnent quand tous les imposteurs sont dehors ; les imposteurs gagnent s'il ne reste qu'un civil.</p>
          </div>
        </details>
      </div>`;
  }

  function closedView() {
    return `
      <h1 class="logo">Under<span>cover</span></h1>
      <div class="card"><h2>Salle fermée</h2><p class="sub">L'hôte a fermé la salle ${esc(room.code)}.</p>
      <button class="btn block" data-act="home">Retour à l'accueil</button></div>`;
  }

  function roomView() {
    const st = room.state;
    const mine = st.players.find((p) => p.id === me.id);
    const offline = room.online ? "" : `<div class="banner">Connexion perdue, on se reconnecte<span class="dots"></span></div>`;
    if (mine) room.wasIn = true;
    if (!mine && room.wasIn && st.phase === "lobby") {
      return `${offline}<div class="card"><h2>Tu as été retiré de la salle</h2><p class="sub">L'hôte t'a sorti de la salle ${esc(room.code)}.</p>
        <div class="stack"><button class="btn dark block" data-act="rejoin">Revenir dans la salle</button><button class="btn block" data-act="leave">Quitter</button></div></div>`;
    }
    if (!mine) {
      const why = st.phase === "lobby"
        ? `<h2>On t'attend</h2><p class="sub">Connexion à la salle ${esc(room.code)} en cours.</p>`
        : `<h2>Partie en cours</h2><p class="sub">Tu rejoindras automatiquement la salle ${esc(room.code)} à la prochaine partie.</p>`;
      return `${offline}<div class="card">${why}<button class="btn block" data-act="leave">Quitter</button></div>`;
    }
    const view = { lobby: lobbyView, clues: cluesView, vote: voteView, reveal: revealView, guess: guessView, end: endView }[st.phase];
    return offline + (view ? view(st, mine) : "");
  }

  // ----- Salon -----
  function lobbyView(st, mine) {
    const host = room.isHost;
    const players = st.players.map((p) => `
      <li>
        ${avatar(p.avatar)}
        <div class="grow">
          <div class="pname">${esc(p.name)}${p.id === me.id ? " <span class='small'>(toi)</span>" : ""}</div>
          <div class="row wrap" style="gap:6px;margin-top:3px">
            ${p.id === st.hostId ? `<span class="tag host">Hôte</span>` : p.ready ? `<span class="tag ready">Prêt</span>` : `<span class="tag">Pas prêt</span>`}
            ${p.online ? "" : `<span class="tag off">Hors ligne</span>`}
          </div>
        </div>
        ${host && p.id !== me.id ? `<button class="icon-btn" data-kick="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}">✕</button>` : ""}
      </li>`).join("");

    const problem = Game.setupProblem(st);
    const dock = host
      ? `<button class="btn primary block" data-act="start" ${problem ? "disabled" : ""}>Lancer la partie</button>
         <div class="hint">${problem ? esc(problem) : "Tout le monde est prêt."}</div>`
      : `<button class="btn block ${mine.ready ? "ok" : "dark"}" data-act="ready">${mine.ready ? "Prêt, on attend l'hôte" : "Je suis prêt"}</button>
         <div class="hint">${mine.ready ? "Touche à nouveau pour annuler." : "Prends le temps de régler ton avatar."}</div>`;

    return `
      <div class="card room-code">
        <div>
          <h3>Code de la salle</h3>
          <div class="code">${esc(st.code)}</div>
        </div>
        <button class="btn small" data-act="share">Inviter</button>
      </div>
      <div class="card">
        <h3>${st.players.length} joueur${st.players.length > 1 ? "s" : ""}</h3>
        <ul class="players">${players}</ul>
        <div class="row mt" style="justify-content:space-between">
          <button class="link" data-act="profile">Modifier mon avatar</button>
          <button class="link muted" data-act="leave">${host ? "Fermer la salle" : "Quitter"}</button>
        </div>
      </div>
      ${settingsView(st, host)}
      <div class="dock"><div class="dock-inner">${dock}</div></div>`;
  }

  function settingsView(st, host) {
    const s = st.settings;
    const dis = host ? "" : "disabled";
    const maxU = Math.max(1, Game.maxUndercovers(Math.max(st.players.length, Game.MIN_PLAYERS), s.mrWhite));
    const minU = s.mrWhite ? 0 : 1;
    const times = CLUE_TIMES.map((t) => `<button class="chip" data-time="${t}" aria-pressed="${s.clueTime === t}" ${dis}>${t === 0 ? "Illimité" : t >= 60 && t % 60 === 0 ? t / 60 + " min" : t + " s"}</button>`).join("");
    const rounds = [1, 2, 3].map((n) => `<button class="chip" data-rounds="${n}" aria-pressed="${s.clueRounds === n}" ${dis}>${n}</button>`).join("");
    const allOn = s.categories.length === CATS.length;
    const cats = CATS.map((c) => `<button class="chip" data-cat="${c.id}" aria-pressed="${s.categories.includes(c.id)}" ${dis}>${esc(c.label)}<span class="count">${c.pairs.length}</span></button>`).join("");
    const pairCount = CATS.filter((c) => s.categories.includes(c.id)).reduce((n, c) => n + c.pairs.length, 0);
    return `
      <div class="card">
        <h3>Réglages${host ? "" : " de l'hôte"}</h3>
        <div class="setting">
          <div class="setting-head only">
            <div><strong>Undercovers</strong><div class="small">Ils ont un mot proche du tien.</div></div>
            ${host ? `<div class="stepper"><button data-under="-1" ${s.undercovers <= minU ? "disabled" : ""} aria-label="Un de moins">−</button><span>${s.undercovers}</span><button data-under="1" ${s.undercovers >= maxU ? "disabled" : ""} aria-label="Un de plus">+</button></div>` : `<strong>${s.undercovers}</strong>`}
          </div>
        </div>
        <div class="setting">
          <div class="setting-head only">
            <div><strong>Mr White</strong><div class="small">Il n'a aucun mot. Éliminé, il peut gagner en devinant celui des civils.</div></div>
            ${host ? `<button class="switch" role="switch" aria-checked="${s.mrWhite}" data-act="mrwhite" aria-label="Mr White"></button>` : `<strong>${s.mrWhite ? "Oui" : "Non"}</strong>`}
          </div>
        </div>
        <div class="setting">
          <div class="setting-head"><div><strong>Temps pour donner son indice</strong><div class="small">Par joueur, à chaque passage.</div></div></div>
          <div class="chips">${times}</div>
        </div>
        <div class="setting">
          <div class="setting-head"><div><strong>Indices avant chaque vote</strong><div class="small">Nombre de passages par joueur.</div></div></div>
          <div class="chips">${rounds}</div>
        </div>
        <div class="setting">
          <div class="setting-head">
            <div><strong>Thèmes</strong><div class="small">${pairCount} paires de mots en jeu.</div></div>
            ${host ? `<button class="link" data-act="allcats">${allOn ? "Aucun" : "Tous"}</button>` : ""}
          </div>
          <div class="chips">${cats}</div>
        </div>
        <p class="small" style="margin:6px 0 0">Le vote n'a pas de limite de temps : il se termine quand tout le monde a voté.</p>
      </div>`;
  }

  // ----- En jeu -----
  function topbar(st) {
    const mine = st.players.find((p) => p.id === me.id);
    const w = room.word && room.word.game === st.game ? room.word : null;
    const label = !w ? "…" : w.mrWhite ? "Mr White" : w.word;
    const chip = mine && st.phase !== "end"
      ? `<button class="word-chip ${ui.revealWord ? "" : "hidden-word"}" data-act="toggleword" aria-label="Afficher ou masquer mon mot"><span>${ui.revealWord ? esc(label) : "Mon mot"}</span></button>`
      : "";
    return `
      <div class="topbar">
        <div><div class="round">Manche ${st.round}</div><div class="theme">Thème : ${esc(st.category || "")}</div></div>
        ${chip}
      </div>
      ${mine && !mine.alive && st.phase !== "end" ? `<div class="banner">Tu es éliminé. Tu peux suivre la suite, sans indice ni vote.</div>` : ""}`;
  }

  function cluesOf(st, id) {
    return st.clues.filter((c) => c.id === id);
  }

  function clueChips(st, id) {
    const list = cluesOf(st, id);
    if (!list.length) return "";
    return `<div class="clues">${list.map((c) => {
      const old = c.round !== st.round;
      return c.text == null ? `<span class="clue none${old ? " old" : ""}">pas d'indice</span>` : `<span class="clue${old ? " old" : ""}">${esc(c.text)}</span>`;
    }).join("")}</div>`;
  }

  function cluesView(st, mine) {
    const currentId = st.order[st.turn];
    const current = st.players.find((p) => p.id === currentId);
    const myTurn = currentId === me.id;
    const timed = st.settings.clueTime > 0;
    const head = current ? `
      <div class="card">
        <div class="speaker">
          ${avatar(current.avatar, "md")}
          <div class="grow">
            <div class="small">${st.settings.clueRounds > 1 ? `Passage ${st.sub} sur ${st.settings.clueRounds}` : "Au tour de"}</div>
            <div class="who">${myTurn ? "À toi de jouer" : esc(current.name)}</div>
          </div>
          ${timed ? `<div class="secs" id="secs"></div>` : ""}
        </div>
        ${timed ? `<div class="timer" id="timer"><i></i></div>` : ""}
        ${myTurn ? `
          <form data-form="clue" class="stack mt">
            <input id="clue-input" class="field" maxlength="${Game.CLUE_MAX}" autocomplete="off" placeholder="${room.word && room.word.mrWhite ? "Bluffe : un indice crédible" : "Ton indice, en un ou deux mots"}" enterkeyhint="send">
            <button class="btn primary block" type="submit">Envoyer mon indice</button>
          </form>` : ""}
        ${room.isHost && !myTurn ? `<button class="link muted mt" data-act="skip">Passer son tour</button>` : ""}
      </div>` : "";

    const rows = st.order.map((id, i) => {
      const p = st.players.find((x) => x.id === id);
      if (!p) return "";
      return `<li class="${id === currentId ? "current" : ""}">
        <span class="order-num">${i + 1}</span>
        ${avatar(p.avatar, "sm")}
        <div class="grow"><div class="pname">${esc(p.name)}${p.online ? "" : ` <span class="tag off">Hors ligne</span>`}</div>${clueChips(st, id)}</div>
      </li>`;
    }).join("");
    const out = st.players.filter((p) => !p.alive);
    return `${topbar(st)}${head}
      <div class="card"><h3>Ordre de passage</h3><ul class="clue-list">${rows}</ul></div>
      ${out.length ? eliminatedCard(out) : ""}`;
  }

  function eliminatedCard(out) {
    return `<div class="card flat"><h3>Éliminés</h3><ul class="players">${out.map((p) => `
      <li>${avatar(p.avatar, "sm out")}<div class="grow pname">${esc(p.name)}</div><span class="tag ${p.role}">${ROLE_LABEL[p.role] || ""}</span></li>`).join("")}</ul></div>`;
  }

  function voteView(st, mine) {
    const alive = st.players.filter((p) => p.alive);
    const candidates = alive.filter((p) => !st.candidates || st.candidates.includes(p.id));
    const votedCount = alive.filter((p) => st.voted[p.id]).length;
    const canVote = mine.alive;
    const myVote = room.myVote && room.myVote.game === st.game && room.myVote.round === st.round && room.myVote.tie === st.tieCount ? room.myVote.target : null;
    const cards = candidates.map((p) => {
      const self = p.id === me.id;
      return `<button class="vote-card" data-vote="${esc(p.id)}" aria-pressed="${myVote === p.id}" ${!canVote || self ? "disabled" : ""}>
        ${avatar(p.avatar, "md")}
        <div class="pname">${esc(p.name)}${self ? " (toi)" : ""}</div>
        ${clueChips(st, p.id)}
      </button>`;
    }).join("");
    const voters = alive.map((p) => `<div title="${esc(p.name)}" class="${st.voted[p.id] ? "" : "pending"}">${avatar(p.avatar, "sm")}</div>`).join("");
    const title = st.candidates ? "Égalité : on départage" : "Qui est l'imposteur ?";
    const hint = !canVote ? "Les vivants votent." : myVote ? "Ton vote est pris en compte. Tu peux encore changer d'avis." : "Touche le joueur que tu veux éliminer.";
    return `${topbar(st)}
      <h2>${title}</h2>
      <p class="sub">${hint}</p>
      <div class="vote-grid">${cards}</div>
      <div class="card mt">
        <div class="setting-head only">
          <h3 style="margin:0">Ont voté</h3><strong>${votedCount} / ${alive.length}</strong>
        </div>
        <div class="voters mt">${voters}</div>
        <p class="small" style="margin:10px 0 0">Pas de chrono : le vote se termine quand tout le monde a voté.</p>
        ${room.isHost ? `<button class="link muted mt" data-act="closevote">${ui.voteConfirm ? "Confirmer : clore le vote maintenant" : "Clore le vote sans attendre"}</button>` : ""}
      </div>`;
  }

  function voteLines(st) {
    const lv = st.lastVote;
    if (!lv) return "";
    const name = (id) => { const p = st.players.find((x) => x.id === id); return p ? esc(p.name) : "?"; };
    const lines = Object.entries(lv.votes).map(([from, to]) => `<li><strong>${name(from)}</strong><span class="arrow">→</span>${name(to)}</li>`).join("");
    return `<div class="card flat"><h3>Les votes</h3><ul class="vote-lines">${lines || "<li>Aucun vote.</li>"}</ul></div>`;
  }

  function revealView(st) {
    const el = st.eliminated && st.players.find((p) => p.id === st.eliminated.id);
    let body;
    if (!el) {
      body = `<div class="card reveal"><h2>Personne n'est éliminé</h2><p class="sub">Égalité deux fois de suite. On repart pour une manche.</p></div>`;
    } else {
      const guess = st.guess && st.guess.id === el.id && st.guess.text != null
        ? `<p class="sub mt">Il a tenté « ${esc(st.guess.text)} ». Raté.</p>` : "";
      body = `<div class="card reveal">
        ${avatar(el.avatar, "lg out")}
        <h2>${el.id === me.id ? "Tu es éliminé" : esc(el.name) + " est éliminé"}</h2>
        <div class="stamp ${el.role}">${ROLE_LABEL[el.role]}</div>
        ${guess}
      </div>`;
    }
    const action = room.isHost
      ? `<button class="btn primary block" data-act="next">Manche suivante</button>`
      : `<div class="hint">L'hôte lance la manche suivante<span class="dots"></span></div>`;
    return `${topbar(st)}${body}${voteLines(st)}<div class="dock"><div class="dock-inner">${action}</div></div>`;
  }

  function guessView(st) {
    const mw = st.players.find((p) => p.id === st.guess.id);
    const mine = st.guess.id === me.id;
    return `${topbar(st)}
      <div class="card reveal">
        ${avatar(mw.avatar, "lg")}
        <h2>${mine ? "Démasqué !" : esc(mw.name) + " était Mr White"}</h2>
        <p class="sub">${mine ? "Dernière chance : devine le mot des civils pour gagner." : "Il tente de deviner le mot des civils. S'il trouve, il gagne."}</p>
        <div class="row" style="justify-content:center"><div class="secs" id="secs"></div></div>
        <div class="timer" id="timer"><i></i></div>
        ${mine ? `<form data-form="guess" class="stack mt">
          <input id="guess-input" class="field" maxlength="${Game.CLUE_MAX}" autocomplete="off" placeholder="Le mot des civils" enterkeyhint="send">
          <button class="btn primary block" type="submit">Valider</button>
        </form>` : ""}
      </div>${voteLines(st)}`;
  }

  function endView(st) {
    const r = st.result;
    const titles = { civils: "Les civils gagnent", imposteurs: "Les imposteurs gagnent", mrwhite: "Mr White gagne" };
    const subs = { civils: "Tous les imposteurs ont été démasqués.", imposteurs: "Il ne reste qu'un civil, trop tard.", mrwhite: `Il a deviné le mot : « ${esc(st.guess && st.guess.text)} ».` };
    const order = { undercover: 0, mrwhite: 1, civil: 2 };
    const list = st.players.slice().sort((a, b) => order[a.role] - order[b.role]).map((p) => `
      <li>${avatar(p.avatar, p.alive ? "" : "out")}<div class="grow"><div class="pname">${esc(p.name)}</div>${p.alive ? "" : `<div class="small">Éliminé</div>`}</div><span class="tag ${p.role}">${ROLE_LABEL[p.role] || ""}</span></li>`).join("");
    const action = room.isHost
      ? `<button class="btn primary block" data-act="replay">Rejouer avec la même salle</button>`
      : `<div class="hint">L'hôte relance une partie<span class="dots"></span></div>`;
    return `
      <div class="card winner"><h2>${titles[r.winner]}</h2><p>${subs[r.winner]}</p></div>
      <div class="words">
        <div><span class="small">Mot des civils</span><strong>${esc(r.words.civil)}</strong></div>
        <div><span class="small">Mot des undercovers</span><strong>${esc(r.words.undercover)}</strong></div>
      </div>
      <div class="card mt"><h3>Rôles · ${esc(r.category)}</h3><ul class="players">${list}</ul></div>
      ${voteLines(st)}
      <div class="dock"><div class="dock-inner">${action}</div></div>`;
  }

  // ----- Chrono -----
  function updateTimer() {
    const bar = document.querySelector("#timer > i");
    const secs = document.getElementById("secs");
    if (!room || !room.deadline || !room.state || room.state.turnLeft == null) {
      if (secs) secs.textContent = "";
      return;
    }
    const total = room.state.phase === "guess" ? 60000 : room.state.settings.clueTime * 1000;
    const left = Math.max(0, room.deadline - Date.now());
    if (bar) {
      bar.style.transform = `scaleX(${total ? left / total : 0})`;
      bar.parentElement.classList.toggle("low", left < 5000);
    }
    if (secs) secs.textContent = Math.ceil(left / 1000) + " s";
  }
  setInterval(updateTimer, 200);

  // ----- Carte du mot secret, au début de chaque partie -----
  function maybeShowSecret() {
    if (!room || !room.state || room.state.phase === "lobby" || room.state.phase === "end") return;
    const st = room.state;
    const mine = st.players.find((p) => p.id === me.id);
    const w = room.word;
    if (!mine || !w || w.game !== st.game || ui.seenGame === st.game || $sheet.innerHTML) return;
    ui.seenGame = st.game;
    const content = w.mrWhite
      ? `<h3>Ton rôle</h3><div class="big">Mr White</div><p class="sub">Tu n'as pas de mot. Écoute les indices des autres et bluffe. Si on t'élimine, devine le mot des civils pour gagner.</p>`
      : `<h3>Ton mot secret</h3><div class="big"><span class="redacted" id="redacted">${esc(w.word)}</span></div><p class="sub">Touche le bandeau pour le lire. Personne ne sait s'il est civil ou undercover, toi non plus.</p>`;
    openSheet(`<div class="secret-card">${content}<button class="btn primary block mt" data-sheet="close">C'est noté</button></div>`);
    const red = document.getElementById("redacted");
    if (red) red.addEventListener("click", () => { red.style.color = "var(--paper)"; });
  }

  // ---------- Feuille profil ----------
  let profileDone = null;
  let draft = null;
  function openProfile(after) {
    profileDone = after || null;
    draft = { name: me.name, avatar: Avatar.sanitize(me.avatar) };
    renderProfile();
  }

  function renderProfile() {
    const groups = Object.keys(Avatar.OPTIONS).map((key) => {
      const items = Avatar.OPTIONS[key].map((val, i) => {
        const on = draft.avatar[key] === i;
        if (key === "bg" || key === "skin") {
          return `<button class="swatch" style="background:${val}" data-opt="${key}" data-i="${i}" aria-pressed="${on}" aria-label="${Avatar.LABELS[key]} ${i + 1}"></button>`;
        }
        const variant = { ...draft.avatar, [key]: i };
        return `<button class="opt-av" data-opt="${key}" data-i="${i}" aria-pressed="${on}" aria-label="${esc(val)}">${avatar(variant)}</button>`;
      }).join("");
      return `<div class="opt-group"><h3>${Avatar.LABELS[key]}</h3><div class="option-row">${items}</div></div>`;
    }).join("");
    const scrolls = Array.from($sheet.querySelectorAll(".option-row")).map((el) => el.scrollLeft);
    const sheetScroll = $sheet.querySelector(".sheet") ? $sheet.querySelector(".sheet").scrollTop : 0;
    const nameEl = document.getElementById("name-input");
    const focused = nameEl && document.activeElement === nameEl;
    openSheet(`
      <div class="row" style="justify-content:space-between;margin-bottom:8px">
        <h2>Ton avatar</h2>
        <button class="btn small" data-opt="random">Au hasard</button>
      </div>
      <div class="preview">${avatar(draft.avatar, "lg")}</div>
      <label class="label" for="name-input">Pseudo</label>
      <input id="name-input" class="field" maxlength="18" autocomplete="nickname" placeholder="Comment on t'appelle ?" value="${esc(draft.name)}">
      ${groups}
      <button class="btn primary block mt" data-opt="save">Valider</button>
      ${me.name ? `<button class="link muted block mt" data-sheet="close" style="width:100%">Annuler</button>` : ""}`, true);
    $sheet.querySelectorAll(".option-row").forEach((el, i) => { el.scrollLeft = scrolls[i] || 0; });
    $sheet.querySelector(".sheet").scrollTop = sheetScroll;
    if (focused) document.getElementById("name-input").focus();
  }

  function saveProfile() {
    const name = (document.getElementById("name-input").value || "").trim().slice(0, 18);
    if (!name) { toast("Choisis un pseudo."); document.getElementById("name-input").focus(); return; }
    me.name = name;
    me.avatar = draft.avatar;
    saveMe();
    closeSheet();
    if (room) send("profile", { name: me.name, avatar: me.avatar });
    const after = profileDone;
    profileDone = null;
    if (after) after(); else render();
  }

  function openSheet(html, isProfile) {
    $sheet.innerHTML = `<div class="sheet-backdrop" data-sheet="backdrop"><div class="sheet" role="dialog" aria-modal="true" ${isProfile ? 'data-profile="1"' : ""}>${html}</div></div>`;
  }
  function closeSheet() { $sheet.innerHTML = ""; }

  $sheet.addEventListener("input", (e) => { if (e.target.id === "name-input" && draft) draft.name = e.target.value; });
  $sheet.addEventListener("click", (e) => {
    const t = e.target.closest("[data-opt],[data-sheet]");
    if (!t) return;
    if (t.dataset.sheet === "backdrop" && e.target !== t) return;
    if (t.dataset.sheet === "backdrop" && $sheet.querySelector("[data-profile]") && !me.name) return;
    if (t.dataset.sheet) { closeSheet(); return; }
    const opt = t.dataset.opt;
    if (opt === "save") return saveProfile();
    if (opt === "random") draft.avatar = Avatar.random();
    else draft.avatar[opt] = Number(t.dataset.i);
    renderProfile();
  });
  $sheet.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "name-input") { e.preventDefault(); saveProfile(); } });

  // ---------- Actions ----------
  function changeSettings(patch) { send("settings", { settings: patch }); }

  async function share() {
    const url = shareUrl();
    if (navigator.share) {
      try { await navigator.share({ title: "Undercover", text: `Rejoins ma salle Undercover, code ${room.code}`, url }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); toast("Lien copié, envoie-le à tes potes."); }
    catch (e) { prompt("Copie ce lien :", url); }
  }

  $app.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t || t.disabled) return;
    const st = room && room.state;
    const act = t.dataset.act;
    if (act !== "closevote") ui.voteConfirm = false;
    if (act === "profile") return openProfile();
    if (act === "create") return createRoom();
    if (act === "home") { room = null; history.replaceState(null, "", location.pathname + location.search); return render(); }
    if (act === "leave") return leaveRoom();
    if (act === "share") return share();
    if (act === "ready") return send("ready", { ready: !st.players.find((p) => p.id === me.id).ready });
    if (act === "start") return send("start");
    if (act === "rejoin") { room.wasIn = false; send("join", { name: me.name, avatar: me.avatar }); return render(); }
    if (act === "mrwhite") {
      const mrWhite = !st.settings.mrWhite;
      const patch = { mrWhite };
      if (!mrWhite && st.settings.undercovers < 1) patch.undercovers = 1;
      return changeSettings(patch);
    }
    if (act === "allcats") return changeSettings({ categories: st.settings.categories.length === CATS.length ? [] : CATS.map((c) => c.id) });
    if (act === "toggleword") { ui.revealWord = !ui.revealWord; return render(); }
    if (act === "skip") return send("skipTurn");
    if (act === "closevote") {
      if (!ui.voteConfirm) { ui.voteConfirm = true; return render(); }
      ui.voteConfirm = false;
      return send("closeVote");
    }
    if (act === "next") return send("next");
    if (act === "replay") return send("lobby");
    if (t.dataset.under) return changeSettings({ undercovers: st.settings.undercovers + Number(t.dataset.under) });
    if (t.dataset.time) return changeSettings({ clueTime: Number(t.dataset.time) });
    if (t.dataset.rounds) return changeSettings({ clueRounds: Number(t.dataset.rounds) });
    if (t.dataset.cat) {
      const set = new Set(st.settings.categories);
      set.has(t.dataset.cat) ? set.delete(t.dataset.cat) : set.add(t.dataset.cat);
      return changeSettings({ categories: CATS.map((c) => c.id).filter((id) => set.has(id)) });
    }
    if (t.dataset.kick) {
      const p = st.players.find((x) => x.id === t.dataset.kick);
      if (p && confirm(`Retirer ${p.name} de la salle ?`)) send("kick", { target: p.id });
      return;
    }
    if (t.dataset.vote) {
      room.myVote = { game: st.game, round: st.round, tie: st.tieCount, target: t.dataset.vote };
      send("vote", { target: t.dataset.vote });
      return render();
    }
  });

  $app.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target.dataset.form;
    if (form === "join") {
      const code = document.getElementById("join-code").value.trim().toUpperCase();
      if (!/^[A-Z]{4}$/.test(code)) { toast("Le code fait 4 lettres."); return; }
      const hash = parseHash();
      joinRoom(code, hash && hash.code === code ? hash.broker : null);
    } else if (form === "clue" || form === "guess") {
      const input = document.getElementById(form + "-input");
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      input.value = "";
      input.blur();
      send(form, { text });
    }
  });

  window.addEventListener("hashchange", () => {
    const h = parseHash();
    if (h && (!room || room.code !== h.code)) joinRoom(h.code, h.broker);
  });

  // ---------- Démarrage ----------
  const initial = parseHash();
  if (initial) {
    if (me.name) joinRoom(initial.code, initial.broker);
    else { render(); openProfile(() => joinRoom(initial.code, initial.broker)); }
  } else {
    render();
  }
})();
