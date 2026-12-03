// Moteur de partie : tourne uniquement chez l'hôte, qui fait foi.
// Les autres navigateurs envoient des actions et affichent l'état publié.
(function (root) {
  const MIN_PLAYERS = 3;
  const MAX_PLAYERS = 16;
  const CLUE_MAX = 40;
  const GUESS_TIME = 60000;
  const OFFLINE_AFTER = 30000;

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function normalize(word) {
    return String(word || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/œ/g, "oe").replace(/[^a-z0-9]/g, "");
  }

  function distance(a, b) {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return dp[a.length][b.length];
  }

  function guessMatches(guess, word) {
    const g = normalize(guess), w = normalize(word);
    if (!g) return false;
    if (g === w || g === w + "s" || g + "s" === w) return true;
    return w.length >= 6 && distance(g, w) <= 1;
  }

  function cleanText(text, max) {
    return String(text || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  }

  // Assez de civils pour que la partie ait du sens : au moins 2, et plus nombreux que les undercovers.
  function maxUndercovers(playerCount, mrWhite) {
    let u = 0;
    while (true) {
      const civils = playerCount - (u + 1) - (mrWhite ? 1 : 0);
      if (civils < 2 || civils <= u + 1) break;
      u++;
    }
    return u;
  }

  function setupProblem(state) {
    const n = state.players.length;
    const s = state.settings;
    if (n < MIN_PLAYERS) return `Il faut au moins ${MIN_PLAYERS} joueurs.`;
    if (s.undercovers + (s.mrWhite ? 1 : 0) < 1) return "Il faut au moins un imposteur.";
    const max = maxUndercovers(n, s.mrWhite);
    if (s.undercovers > max) {
      return max === 0
        ? "Pas assez de joueurs pour un Undercover avec Mr White. Retire le Mr White ou attends du monde."
        : `Avec ${n} joueurs, ${max} undercover${max > 1 ? "s" : ""} maximum${s.mrWhite ? " (Mr White compris)" : ""}.`;
    }
    if (!s.categories.length) return "Choisis au moins un thème.";
    const notReady = state.players.filter((p) => p.id !== state.hostId && !p.ready);
    if (notReady.length) return notReady.length === 1 ? `${notReady[0].name} n'est pas prêt.` : `${notReady.length} joueurs ne sont pas prêts.`;
    return null;
  }

  function createRoom(code, host) {
    return {
      state: {
        code,
        hostId: host.id,
        phase: "lobby",
        game: 0,
        settings: { undercovers: 1, mrWhite: true, categories: ["gaming", "anime", "quotidien", "geo"], clueTime: 30, clueRounds: 1 },
        players: [{ id: host.id, name: host.name, avatar: host.avatar, ready: true, alive: true, online: true }],
        acks: {},
        round: 0,
        order: [],
        turn: 0,
        sub: 0,
        turnLeft: null,
        clues: [],
        voted: {},
        candidates: null,
        tieCount: 0,
        lastVote: null,
        eliminated: null,
        guess: null,
        result: null,
        notice: null
      },
      secret: { keys: { [host.id]: host.secret }, roles: {}, words: null, votes: {}, lastSeen: {}, deadline: null, usedPairs: [] }
    };
  }

  class Engine {
    constructor(room, words) {
      this.state = room.state;
      this.secret = room.secret;
      this.words = words;
    }

    snapshot() {
      return { state: this.state, secret: this.secret };
    }

    notify(text) {
      this.state.notice = text ? { text, n: (this.state.notice ? this.state.notice.n : 0) + 1 } : this.state.notice;
    }

    player(id) {
      return this.state.players.find((p) => p.id === id);
    }

    alive() {
      return this.state.players.filter((p) => p.alive);
    }

    // Retourne true si l'état public a changé.
    handle(action, now) {
      const st = this.state;
      const sec = this.secret;
      if (!action || typeof action.id !== "string" || typeof action.secret !== "string") return false;
      const known = sec.keys[action.id];
      if (known && known !== action.secret) return false;

      if (action.type === "hb") {
        if (!known) return false;
        sec.lastSeen[action.id] = now;
        const p = this.player(action.id);
        if (p && !p.online) { p.online = true; return true; }
        return false;
      }

      if (typeof action.nonce === "number") {
        if ((st.acks[action.id] || 0) >= action.nonce) return false;
      }

      let changed = false;
      if (action.type === "join") changed = this.join(action, now);
      else if (known) {
        sec.lastSeen[action.id] = now;
        changed = this.apply(action, now);
      }
      if (typeof action.nonce === "number" && sec.keys[action.id]) {
        st.acks[action.id] = action.nonce;
        changed = true;
      }
      return changed;
    }

    join(action, now) {
      const st = this.state;
      const existing = this.player(action.id);
      const name = cleanText(action.name, 18) || "Anonyme";
      const avatar = root.Avatar ? root.Avatar.sanitize(action.avatar) : action.avatar;
      if (existing) {
        existing.name = name;
        existing.avatar = avatar;
        existing.online = true;
        this.secret.lastSeen[action.id] = now;
        return true;
      }
      if (st.phase !== "lobby") { this.notify(`${name} a essayé de rejoindre en pleine partie.`); return true; }
      if (st.players.length >= MAX_PLAYERS) return false;
      this.secret.keys[action.id] = action.secret;
      this.secret.lastSeen[action.id] = now;
      st.players.push({ id: action.id, name, avatar, ready: false, alive: true, online: true });
      return true;
    }

    apply(action, now) {
      const st = this.state;
      const me = this.player(action.id);
      if (!me) return false;
      const isHost = action.id === st.hostId;

      switch (action.type) {
        case "profile":
          me.name = cleanText(action.name, 18) || me.name;
          if (root.Avatar) me.avatar = root.Avatar.sanitize(action.avatar);
          return true;
        case "ready":
          if (st.phase !== "lobby") return false;
          me.ready = !!action.ready;
          return true;
        case "leave":
          return this.removePlayer(action.id, now);
        case "settings":
          if (!isHost || st.phase !== "lobby") return false;
          return this.updateSettings(action.settings);
        case "kick":
          if (!isHost || action.target === st.hostId) return false;
          return this.removePlayer(action.target, now);
        case "start":
          if (!isHost || st.phase !== "lobby") return false;
          return this.start(now);
        case "clue":
          return this.submitClue(action, now);
        case "vote":
          return this.castVote(action, now);
        case "closeVote":
          if (!isHost || st.phase !== "vote") return false;
          return this.resolveVote(now, true);
        case "next":
          if (!isHost || st.phase !== "reveal") return false;
          return this.afterReveal(now);
        case "guess":
          return this.submitGuess(action, now);
        case "skipTurn":
          if (!isHost || st.phase !== "clues") return false;
          return this.endTurn(now, null);
        case "lobby":
          if (!isHost || (st.phase !== "end" && action.force !== true)) return false;
          this.backToLobby();
          return true;
        default:
          return false;
      }
    }

    updateSettings(input) {
      const s = this.state.settings;
      const ids = this.words.map((c) => c.id);
      if (input.categories) s.categories = input.categories.filter((c) => ids.includes(c));
      if (typeof input.mrWhite === "boolean") s.mrWhite = input.mrWhite;
      if (Number.isInteger(input.undercovers)) s.undercovers = Math.max(0, Math.min(6, input.undercovers));
      if (Number.isInteger(input.clueTime) && [0, 15, 20, 30, 45, 60, 90, 120].includes(input.clueTime)) s.clueTime = input.clueTime;
      if (Number.isInteger(input.clueRounds)) s.clueRounds = Math.max(1, Math.min(3, input.clueRounds));
      return true;
    }

    removePlayer(id, now) {
      const st = this.state;
      const idx = st.players.findIndex((p) => p.id === id);
      if (idx < 0 || id === st.hostId) return false;
      const [gone] = st.players.splice(idx, 1);
      delete this.secret.keys[id];
      delete st.acks[id];
      this.notify(`${gone.name} a quitté la partie.`);
      if (st.phase === "lobby") return true;
      // En pleine partie, on retire le joueur des tours et des votes en cours.
      const turnId = st.order[st.turn];
      st.order = st.order.filter((p) => p !== id);
      delete st.voted[id];
      delete this.secret.votes[id];
      for (const [voter, target] of Object.entries(this.secret.votes)) if (target === id) { delete this.secret.votes[voter]; delete st.voted[voter]; }
      if (st.candidates) st.candidates = st.candidates.filter((c) => c !== id);
      if (this.checkWinner()) return true;
      if (st.phase === "clues") {
        if (turnId === id) { st.turn--; this.endTurn(now, undefined); }
        else st.turn = Math.max(0, st.order.indexOf(turnId));
      }
      if (st.phase === "vote") this.maybeCloseVote(now);
      if (st.phase === "guess" && st.guess && st.guess.id === id) this.afterReveal(now);
      return true;
    }

    pickPair() {
      const pool = [];
      for (const cat of this.words) {
        if (!this.state.settings.categories.includes(cat.id)) continue;
        cat.pairs.forEach((pair, i) => pool.push({ cat, pair, key: cat.id + ":" + i }));
      }
      let fresh = pool.filter((p) => !this.secret.usedPairs.includes(p.key));
      if (!fresh.length) { this.secret.usedPairs = []; fresh = pool; }
      const chosen = fresh[Math.floor(Math.random() * fresh.length)];
      this.secret.usedPairs.push(chosen.key);
      const flip = Math.random() < 0.5;
      return { civil: flip ? chosen.pair[1] : chosen.pair[0], undercover: flip ? chosen.pair[0] : chosen.pair[1], category: chosen.cat.label };
    }

    start(now) {
      const st = this.state;
      const problem = setupProblem(st);
      if (problem) { this.notify(problem); return true; }
      const s = st.settings;
      const ids = shuffle(st.players.map((p) => p.id));
      const roles = {};
      ids.forEach((id, i) => {
        roles[id] = i < s.undercovers ? "undercover" : i === s.undercovers && s.mrWhite ? "mrwhite" : "civil";
      });
      this.secret.roles = roles;
      this.secret.words = this.pickPair();
      this.secret.votes = {};
      st.game++;
      st.players.forEach((p) => { p.alive = true; p.role = null; });
      st.round = 0;
      st.clues = [];
      st.result = null;
      st.eliminated = null;
      st.guess = null;
      st.lastVote = null;
            st.category = this.secret.words.category;
      this.startRound(now);
      return true;
    }

    wordFor(id) {
      const role = this.secret.roles[id];
      if (!role || !this.secret.words) return null;
      if (role === "mrwhite") return { game: this.state.game, mrWhite: true };
      return { game: this.state.game, word: this.secret.words[role] };
    }

    startRound(now) {
      const st = this.state;
      st.round++;
      st.sub = 1;
      st.phase = "clues";
      st.candidates = null;
      st.tieCount = 0;
      st.eliminated = null;
      st.guess = null;
      // Mr White ne parle jamais en premier : il n'aurait aucun indice pour bluffer.
      let order = shuffle(this.alive().map((p) => p.id));
      if (this.secret.roles[order[0]] === "mrwhite" && order.length > 1) {
        const j = 1 + Math.floor(Math.random() * (order.length - 1));
        [order[0], order[j]] = [order[j], order[0]];
      }
      st.order = order;
      st.turn = 0;
      this.armTurn(now);
    }

    armTurn(now) {
      const ms = this.state.settings.clueTime * 1000;
      this.secret.deadline = ms ? now + ms : null;
      this.state.turnLeft = ms || null;
    }

    submitClue(action, now) {
      const st = this.state;
      if (st.phase !== "clues" || st.order[st.turn] !== action.id) return false;
      const text = cleanText(action.text, CLUE_MAX);
      if (!text) return false;
      return this.endTurn(now, text);
    }

    endTurn(now, text) {
      const st = this.state;
      const id = st.order[st.turn];
      if (id && text !== undefined) st.clues.push({ round: st.round, sub: st.sub, id, text });
      st.turn++;
      if (st.turn >= st.order.length) {
        if (st.sub < st.settings.clueRounds) {
          st.sub++;
          st.turn = 0;
        } else {
          this.openVote(null);
          return true;
        }
      }
      this.armTurn(now);
      return true;
    }

    openVote(candidates) {
      const st = this.state;
      st.phase = "vote";
      st.voted = {};
      this.secret.votes = {};
      this.secret.deadline = null;
      st.turnLeft = null;
      st.candidates = candidates;
    }

    castVote(action, now) {
      const st = this.state;
      if (st.phase !== "vote") return false;
      const voter = this.player(action.id);
      const target = this.player(action.target);
      if (!voter || !voter.alive || !target || !target.alive || target.id === voter.id) return false;
      if (st.candidates && !st.candidates.includes(target.id)) return false;
      this.secret.votes[voter.id] = target.id;
      st.voted[voter.id] = true;
      this.maybeCloseVote(now);
      return true;
    }

    maybeCloseVote(now) {
      const everyone = this.alive().every((p) => this.state.voted[p.id]);
      if (everyone) this.resolveVote(now, false);
    }

    resolveVote(now, forced) {
      const st = this.state;
      const tally = {};
      for (const target of Object.values(this.secret.votes)) tally[target] = (tally[target] || 0) + 1;
      const top = Math.max(0, ...Object.values(tally));
      const leaders = Object.keys(tally).filter((id) => tally[id] === top);
      st.lastVote = { round: st.round, votes: { ...this.secret.votes }, tally, forced };

      if (!leaders.length) {
        this.notify("Personne n'a voté, on repart pour un tour.");
        this.startRound(now);
        return true;
      }
      if (leaders.length > 1) {
        st.tieCount++;
        if (st.tieCount === 1) {
          this.notify("Égalité : on revote, uniquement entre les ex æquo.");
          this.openVote(leaders);
          return true;
        }
        this.notify("Encore égalité : personne n'est éliminé ce tour-ci.");
        st.phase = "reveal";
        st.eliminated = null;
        return true;
      }
      this.eliminate(leaders[0], now);
      return true;
    }

    eliminate(id, now) {
      const st = this.state;
      const p = this.player(id);
      p.alive = false;
      p.role = this.secret.roles[id];
      st.eliminated = { id, role: p.role };
      if (p.role === "mrwhite") {
        st.phase = "guess";
        st.guess = { id, text: null, correct: null };
        this.secret.deadline = now + GUESS_TIME;
        st.turnLeft = GUESS_TIME;
        return;
      }
      st.phase = "reveal";
      this.checkWinner();
    }

    submitGuess(action, now) {
      const st = this.state;
      if (st.phase !== "guess" || !st.guess || st.guess.id !== action.id || st.guess.text !== null) return false;
      const text = cleanText(action.text, CLUE_MAX);
      st.guess.text = text || "(rien)";
      st.guess.correct = guessMatches(text, this.secret.words.civil);
      this.secret.deadline = null;
      st.turnLeft = null;
      if (st.guess.correct) { this.finish("mrwhite"); return true; }
      st.phase = "reveal";
      this.checkWinner();
      return true;
    }

    checkWinner() {
      const roles = this.secret.roles;
      const alive = this.alive();
      const impostors = alive.filter((p) => roles[p.id] !== "civil").length;
      const civils = alive.length - impostors;
      if (impostors === 0) { this.finish("civils"); return true; }
      if (civils <= 1) { this.finish("imposteurs"); return true; }
      return false;
    }

    finish(winner) {
      const st = this.state;
      st.phase = "end";
      st.players.forEach((p) => { p.role = this.secret.roles[p.id] || null; });
      st.result = { winner, words: { civil: this.secret.words.civil, undercover: this.secret.words.undercover }, category: this.secret.words.category };
      this.secret.deadline = null;
      st.turnLeft = null;
    }

    afterReveal(now) {
      if (this.state.phase === "end") return false;
      if (this.checkWinner()) return true;
      this.startRound(now);
      return true;
    }

    backToLobby() {
      const st = this.state;
      st.phase = "lobby";
      st.players.forEach((p) => { p.alive = true; p.role = null; p.ready = p.id === st.hostId; });
      st.round = 0;
      st.order = [];
      st.clues = [];
      st.voted = {};
      st.candidates = null;
      st.lastVote = null;
      st.eliminated = null;
      st.guess = null;
      st.result = null;
      st.turnLeft = null;
      this.secret.roles = {};
      this.secret.words = null;
      this.secret.deadline = null;
    }

    // Appelé régulièrement par l'hôte : chronos et joueurs déconnectés.
    tick(now) {
      const st = this.state;
      let changed = false;
      for (const p of st.players) {
        if (p.id === st.hostId) continue;
        const seen = this.secret.lastSeen[p.id] || 0;
        const online = now - seen < OFFLINE_AFTER;
        if (p.online !== online) { p.online = online; changed = true; }
      }
      const dl = this.secret.deadline;
      if (dl && now >= dl) {
        if (st.phase === "clues") { this.endTurn(now, null); changed = true; }
        else if (st.phase === "guess") { this.submitGuess({ id: st.guess.id, text: "" }, now); changed = true; }
      }
      if (dl && this.secret.deadline) st.turnLeft = Math.max(0, this.secret.deadline - now);
      return changed;
    }
  }

  const api = { Engine, createRoom, setupProblem, maxUndercovers, guessMatches, normalize, MIN_PLAYERS, MAX_PLAYERS, CLUE_MAX };
  if (typeof module !== "undefined") module.exports = api;
  root.Game = api;
})(typeof window !== "undefined" ? window : globalThis);
