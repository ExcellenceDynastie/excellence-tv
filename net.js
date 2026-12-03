// Transport temps réel : un broker MQTT public sert de relais entre les téléphones.
// Le site est statique ; l'hôte de la salle fait tourner le moteur de jeu.
window.Net = (function () {
  const params = new URLSearchParams(location.search);
  const BROKERS = params.get("broker")
    ? [params.get("broker")]
    : ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
  const PREFIX = "ucv-fr-r2";

  function topic(code, ...rest) {
    return [PREFIX, code, ...rest].join("/");
  }

  function connect(url) {
    return new Promise((resolve, reject) => {
      const client = mqtt.connect(url, {
        clientId: "ucv_" + Math.random().toString(36).slice(2, 12),
        keepalive: 30,
        reconnectPeriod: 2000,
        connectTimeout: 8000,
        clean: true
      });
      const fail = setTimeout(() => { client.end(true); reject(new Error("timeout")); }, 9000);
      client.once("connect", () => { clearTimeout(fail); resolve(client); });
    });
  }

  async function connectAny(preferred) {
    const order = preferred != null && BROKERS[preferred] ? [preferred, ...BROKERS.keys()].filter((v, i, a) => a.indexOf(v) === i) : [...BROKERS.keys()];
    for (const i of order) {
      try { return { client: await connect(BROKERS[i]), broker: i }; } catch (e) { /* broker suivant */ }
    }
    throw new Error("Aucun serveur de jeu joignable. Vérifie ta connexion.");
  }

  // Lit le dernier état publié d'une salle (message retenu par le broker).
  function peekState(client, code, wait) {
    return new Promise((resolve) => {
      const t = topic(code, "state");
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        client.removeListener("message", onMsg);
        client.unsubscribe(t);
        resolve(val);
      };
      const onMsg = (tp, payload) => {
        if (tp !== t) return;
        try { finish(payload.length ? JSON.parse(payload.toString()) : null); } catch (e) { finish(null); }
      };
      client.on("message", onMsg);
      client.subscribe(t, { qos: 1 });
      setTimeout(() => finish(null), wait);
    });
  }

  async function findRoom(code, preferred) {
    const order = preferred != null && BROKERS[preferred] ? [preferred] : [...BROKERS.keys()];
    for (const i of order) {
      let client;
      try { client = await connect(BROKERS[i]); } catch (e) { continue; }
      const state = await peekState(client, code, 2500);
      if (state) return { client, broker: i, state };
      client.end(true);
    }
    return null;
  }

  return { BROKERS, topic, connectAny, peekState, findRoom };
})();
