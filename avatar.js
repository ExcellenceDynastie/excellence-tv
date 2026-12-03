window.Avatar = (function () {
  const OPTIONS = {
    bg: ["#E5482F", "#F2B33D", "#2F7D5B", "#2E5BBA", "#1B1A17", "#E58FB0", "#6FB7C9", "#9A6B3F"],
    skin: ["#F6D3B3", "#E9B48A", "#C98B5E", "#9A6440", "#6B4329", "#F2E2C9", "#B7D98B", "#A9C6F2"],
    shape: ["rond", "carré", "goutte", "œuf"],
    eyes: ["points", "ovales", "endormis", "clin d'œil", "étoiles", "lunettes noires"],
    mouth: ["sourire", "neutre", "o", "dents", "langue", "moustache"],
    hat: ["aucun", "casquette", "bonnet", "couronne", "casque audio", "bandeau", "cornes", "mèche"]
  };
  const LABELS = { bg: "Fond", skin: "Teint", shape: "Tête", eyes: "Yeux", mouth: "Bouche", hat: "Accessoire" };
  const INK = "#1B1A17";

  function random() {
    const pick = (arr) => Math.floor(Math.random() * arr.length);
    return { bg: pick(OPTIONS.bg), skin: pick(OPTIONS.skin), shape: pick(OPTIONS.shape), eyes: pick(OPTIONS.eyes), mouth: pick(OPTIONS.mouth), hat: pick(OPTIONS.hat) };
  }

  function sanitize(a) {
    const out = {};
    for (const key of Object.keys(OPTIONS)) {
      const n = Number(a && a[key]);
      out[key] = Number.isInteger(n) && n >= 0 && n < OPTIONS[key].length ? n : 0;
    }
    return out;
  }

  function head(shape, skin) {
    const s = `fill="${skin}" stroke="${INK}" stroke-width="3"`;
    switch (shape) {
      case 1: return `<rect x="24" y="26" width="52" height="54" rx="12" ${s}/>`;
      case 2: return `<path d="M50 20 C70 20 78 40 78 56 C78 72 66 82 50 82 C34 82 22 72 22 56 C22 40 30 20 50 20Z" ${s}/>`;
      case 3: return `<ellipse cx="50" cy="54" rx="25" ry="30" ${s}/>`;
      default: return `<circle cx="50" cy="54" r="28" ${s}/>`;
    }
  }

  function eyes(kind) {
    switch (kind) {
      case 1: return `<ellipse cx="40" cy="50" rx="3.5" ry="5.5" fill="${INK}"/><ellipse cx="60" cy="50" rx="3.5" ry="5.5" fill="${INK}"/><circle cx="41" cy="48" r="1.3" fill="#fff"/><circle cx="61" cy="48" r="1.3" fill="#fff"/>`;
      case 2: return `<path d="M34 51 q6 4 12 0 M54 51 q6 4 12 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case 3: return `<circle cx="40" cy="50" r="3.5" fill="${INK}"/><path d="M54 51 q6 -5 12 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case 4: return `<path d="M40 44 l1.8 4 4.2.4-3.2 2.8 1 4.2-3.8-2.3-3.8 2.3 1-4.2-3.2-2.8 4.2-.4z M60 44 l1.8 4 4.2.4-3.2 2.8 1 4.2-3.8-2.3-3.8 2.3 1-4.2-3.2-2.8 4.2-.4z" fill="${INK}"/>`;
      case 5: return `<rect x="30" y="44" width="17" height="11" rx="3" fill="${INK}"/><rect x="53" y="44" width="17" height="11" rx="3" fill="${INK}"/><path d="M47 48 h6" stroke="${INK}" stroke-width="3"/><path d="M33 47 h5" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
      default: return `<circle cx="40" cy="50" r="3.5" fill="${INK}"/><circle cx="60" cy="50" r="3.5" fill="${INK}"/>`;
    }
  }

  function mouth(kind) {
    const line = `stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"`;
    switch (kind) {
      case 1: return `<path d="M43 66 h14" ${line}/>`;
      case 2: return `<ellipse cx="50" cy="67" rx="4.5" ry="5.5" fill="${INK}"/>`;
      case 3: return `<path d="M40 63 h20 q0 9 -10 9 q-10 0 -10 -9z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M40 63 h20" ${line}/>`;
      case 4: return `<path d="M41 63 q9 8 18 0" ${line}/><path d="M50 66 q0 7 5 6 q3 -1 1 -6z" fill="#E5482F" stroke="${INK}" stroke-width="2"/>`;
      case 5: return `<path d="M36 64 q7 -6 14 -1 q7 -5 14 1 q-7 4 -14 0 q-7 4 -14 0z" fill="${INK}"/><path d="M45 71 h10" ${line}/>`;
      default: return `<path d="M41 63 q9 9 18 0" ${line}/>`;
    }
  }

  function hat(kind, shape) {
    const top = shape === 1 ? 26 : shape === 3 ? 24 : shape === 2 ? 20 : 26;
    const s = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;
    switch (kind) {
      case 1: return `<path d="M26 ${top + 10} q0 -18 24 -18 q24 0 24 18z" fill="#2E5BBA" ${s}/><path d="M70 ${top + 10} h18 q2 0 0 3 q-6 4 -18 3z" fill="#2E5BBA" ${s}/>`;
      case 2: return `<path d="M25 ${top + 12} q0 -22 25 -22 q25 0 25 22z" fill="#E5482F" ${s}/><rect x="23" y="${top + 8}" width="54" height="9" rx="4" fill="#F4EFE6" ${s}/><circle cx="50" cy="${top - 12}" r="5" fill="#F4EFE6" ${s}/>`;
      case 3: return `<path d="M32 ${top + 6} l-2 -18 l10 9 l10 -14 l10 14 l10 -9 l-2 18z" fill="#F2B33D" ${s}/>`;
      case 4: return `<path d="M24 54 q0 -32 26 -32 q26 0 26 32" fill="none" stroke="${INK}" stroke-width="5"/><rect x="17" y="47" width="11" height="18" rx="4" fill="#2F7D5B" ${s}/><rect x="72" y="47" width="11" height="18" rx="4" fill="#2F7D5B" ${s}/>`;
      case 5: return `<path d="M24 ${top + 14} q26 -9 52 0 v8 q-26 -9 -52 0z" fill="#E5482F" ${s}/><path d="M76 ${top + 16} l9 -4 l-3 9z" fill="#E5482F" ${s}/>`;
      case 6: return `<path d="M33 ${top + 6} q-8 -10 -4 -20 q4 10 12 14z M67 ${top + 6} q8 -10 4 -20 q-4 10 -12 14z" fill="#F4EFE6" ${s}/>`;
      case 7: return `<path d="M34 ${top + 8} q4 -16 22 -14 q-6 4 -4 10 q8 -8 16 -2 q-14 0 -18 8z" fill="${INK}"/>`;
      default: return "";
    }
  }

  function svg(a) {
    const av = sanitize(a);
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      `<rect width="100" height="100" fill="${OPTIONS.bg[av.bg]}"/>` +
      `<path d="M26 100 q0 -18 24 -18 q24 0 24 18z" fill="${OPTIONS.skin[av.skin]}" stroke="${INK}" stroke-width="3"/>` +
      head(av.shape, OPTIONS.skin[av.skin]) +
      `<circle cx="34" cy="60" r="4" fill="#E5482F" opacity=".25"/><circle cx="66" cy="60" r="4" fill="#E5482F" opacity=".25"/>` +
      eyes(av.eyes) + mouth(av.mouth) + hat(av.hat, av.shape) + `</svg>`;
  }

  return { OPTIONS, LABELS, random, sanitize, svg };
})();
