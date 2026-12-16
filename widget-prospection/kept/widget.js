// Suivi de la prospection MASKAI. Les données arrivent par data.json, publié par la conversation Claude Code du PC.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#FFFFFF", "#111418"), WELL = P("#F3F4F6", "#1E232B"), INK = P("#111827", "#F3F4F6");
const GRAY = P("#111827B3", "#F3F4F6B3"), MUTED = P("#1118279E", "#F3F4F68C"), ACCENT = P("#2563EB", "#60A5FA");
const LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };
const PILOTE = "https://claude.ai/code/session_01QWqgMphAphs6Kud8EguY36";
const DAY = 86400000;
// États de l'envoi : mot, couleur, icône
const ETATS = {
  envoi: { mot: "En cours", color: P("#1E7B34", "#4ADE80"), icon: "paper-plane-tilt" },
  pret: { mot: "Prêt", color: ACCENT, icon: "check-circle" },
  pause: { mot: "En pause", color: P("#B45309", "#FBBF24"), icon: "pause-circle" },
  stop: { mot: "Arrêté", color: P("#B91C1C", "#F87171"), icon: "stop-circle" },
  bloque: { mot: "Bloqué", color: P("#B91C1C", "#F87171"), icon: "warning" },
  nuit: { mot: "Travail de nuit", color: P("#4338CA", "#A5B4FC"), icon: "moon-stars" },
};
const ETAPES = {
  ok: { icon: "check-circle", color: P("#1E7B34", "#4ADE80"), label: "Fait" },
  afaire: { icon: "circle", color: ACCENT, label: "À faire" },
  prevu: { icon: "clock", color: MUTED, label: "Prévu" },
  bloque: { icon: "warning", color: P("#B91C1C", "#F87171"), label: "Bloqué" },
};
const txt = v => (typeof v === "string" ? v.trim() : "");
const num = v => (typeof v === "number" && isFinite(v) && v >= 0 ? Math.round(v) : null);
const url = v => (typeof v === "string" && /^https:\/\//.test(v.trim()) ? v.trim() : "");
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const pill = (label, color, icon, o) => HStack({ spacing: 6, clip: "capsule", ...o }, Icon(icon, { font: 17, weight: "semibold", color }), t(label, 15, "semibold", { color, padding: { trailing: 4 } }));
const mainLink = (b, o = {}) => Link(b.url, pill(b.label, GROUND, b.icon, { height: 36, padding: { horizontal: 14 }, background: INK, maxWidth: "infinity", ...o }));
const quietLink = (label, icon, href, o = {}) => Link(href, pill(label, INK, icon, { height: 36, padding: { horizontal: 12 }, border: { color: { color: INK, opacity: 0.2 }, width: 1 }, ...o }));

// Le bouton principal suit l'état : lancer, débloquer, relire, sinon piloter
const mainOf = s => {
  if (s.etat === "stop") return { label: "Lancer", icon: "play", url: s.piloter };
  if (s.etat === "pause" || s.etat === "bloque") return { label: "Débloquer", icon: "lock-open", url: s.piloter };
  if (s.relire && s.etapes.some(e => e.etat === "afaire")) return { label: "Relire", icon: "envelope-simple", url: s.relire };
  return { label: "Piloter", icon: "terminal-window", url: s.piloter };
};

const bar = (s, w, e, h = 6) => {
  const part = s.objectif > 0 && s.envoyes != null ? Math.min(1, s.envoyes / s.objectif) : 0;
  return ZStack({ align: "leading", width: w, height: h, clip: "capsule" },
    Capsule({ fill: { color: INK, opacity: 0.15 }, width: w, height: h }),
    part > 0 ? Capsule({ fill: e.color, width: Math.max(h, part * w), height: h, accentable: true }) : null);
};
const heroValue = s => (s.envoyes == null ? "—" : s.objectif > 0 ? s.envoyes + " sur " + s.objectif : String(s.envoyes));

widget = {
  layout: 2,
  initialState: { at: 0, etat: "", titre: "", detail: "", envoyes: null, objectif: 0, stock: null, reecrire: null, bloques: null, relire: "", piloter: PILOTE, etapes: [] },
  refreshMinutes: 30,
  async load(ctx) {
    const d = storage.get("data", null), s = ctx.state;
    const at = d && typeof d.at === "string" ? Date.parse(d.at) : NaN;
    s.at = isNaN(at) ? 0 : at;
    const ok = d && typeof d === "object";
    s.etat = ok && ETATS[txt(d.etat)] ? txt(d.etat) : "";
    s.titre = ok ? txt(d.titre) : "";
    s.detail = ok ? txt(d.detail) : "";
    s.envoyes = ok ? num(d.envoyes) : null;
    s.objectif = ok ? num(d.objectif) || 0 : 0;
    s.stock = ok ? num(d.stock) : null;
    s.reecrire = ok ? num(d.reecrire) : null;
    s.bloques = ok ? num(d.bloques) : null;
    s.relire = ok ? url(d.relire) : "";
    s.piloter = (ok && url(d.piloter)) || PILOTE;
    s.etapes = (ok && Array.isArray(d.etapes) ? d.etapes : []).filter(e => e && txt(e.titre)).slice(0, 12)
      .map(e => ({ titre: txt(e.titre), note: txt(e.note), etat: ETAPES[txt(e.etat)] ? txt(e.etat) : "prevu", lien: url(e.lien) }));
  },
  render(ctx) {
    const s = ctx.state, f = ctx.family, w = ctx.width - 40, H = ctx.height;
    const small = f === "small", medium = f === "medium", xl = f === "extraLarge", tall = !small && !medium;
    const e = ETATS[s.etat] || { mot: "En attente", color: MUTED, icon: "hourglass" };
    const titre = s.at ? s.titre || e.mot : "Pas encore de données";
    const old = s.at > 0 && ctx.now - s.at > 3 * 3600000;   // plus de 3 h sans nouvelles du PC : on montre l'âge des données
    const m = mainOf(s);
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: ACCENT, color: INK, lineGap: 3, padding: 4, ...FULL, align: "leading", spacing: 0 };
    const age = z => [second("Données", z, { fixedSize: true }), Text({ date: s.at, style: "relative", font: z, color: GRAY, lineLimit: 1, ...LEFT })];
    const head = (text, z) => Header({ height: 32, spacing: 4 }, old && !small ? age(z) : t(text, z, "semibold", { minScale: 0.8, ...LEFT }));
    const z = xl ? 15 : 13;
    // Une étape : son état, son nom, sa note ; elle ouvre sa page si elle en a une
    const row = (it, h) => {
      const k = ETAPES[it.etat];
      const body = HStack({ spacing: small ? 0 : 12, height: h, ...LEFT },
        small ? null : Icon(k.icon, { font: 17, style: it.etat === "ok" ? "fill" : undefined, color: k.color, label: k.label }),
        VStack({ align: "leading", spacing: z > 13 ? 6 : 4, ...LEFT },
          t(it.titre, z, "semibold", { lineLimit: tall ? 1 : 2, ...LEFT }),
          tall && it.note ? second(it.note, z, LEFT) : null),
        tall ? Icon("arrow-square-out", { font: 17, color: MUTED, label: "Ouvrir", hidden: !it.lien }) : null);
      return it.lien ? Link(it.lien, body) : body;
    };
    // Quand l'envoi est arrêté ou en pause, une ligne en tête ouvre la conversation du PC pour lancer ou débloquer
    const go = /stop|pause|bloque/.test(s.etat) ? [{ titre: s.etat === "stop" ? "Lancer l'envoi" : "Débloquer l'envoi", note: "Ouvre la conversation du PC", etat: "afaire", lien: s.piloter }] : [];
    const steps = (listH, title, hz, pitch, header = true) => {
      if (!s.etapes.length) return VStack({ ...FULL, align: "leading", spacing: 4 }, Spacer({ minLength: 0 }),
        t(old ? "Données anciennes" : s.at ? "Aucune étape" : "Pas encore de données", hz, "semibold", { lineLimit: 2, ...LEFT }),
        second(s.at ? "Rien à suivre" : "Bientôt là", 13, { lineLimit: 2, ...LEFT }));
      const room = listH - (header ? 32 : 24), n = Math.max(1, Math.floor(room / pitch)), rh = room / n;
      const items = (small ? go : []).concat(s.etapes);
      return header ? List({ id: "etapes", spacing: 0 }, head(title, hz), items.map(it => row(it, rh))) : List({ id: "etapes", spacing: 0 }, items.map(it => row(it, rh)));
    };

    if (small) return VStack(root,
      VStack({ align: "leading", spacing: 6, ...LEFT },
        t(e.mot, 17, "bold", { color: e.color, accentable: true, ...LEFT }),
        second(s.envoyes == null ? "Envoyés : —" : s.envoyes + "/" + s.objectif + " envoyés", 15, LEFT)),
      VStack({ padding: { top: 6 } }),
      steps(H - 40 - 45 - 6, "Étapes", 15, 39));

    if (medium) { const colW = 150;
      return HStack({ ...root, spacing: 16, align: "top" },
        VStack({ align: "leading", spacing: 0, width: colW, maxHeight: "infinity" },
          t(e.mot, 15, "semibold", { color: e.color, ...LEFT }),
          t(s.envoyes == null ? "—" : s.envoyes + "/" + s.objectif, 28, "bold", { contentTransition: "numericText", accentable: true, padding: { top: 2 }, ...LEFT }),
          second("mails envoyés", 13, LEFT),
          VStack({ padding: { top: 6 } }, bar(s, colW, e, 8)),
          Spacer({ minLength: 0 }),
          mainLink(m, { margin: { leading: -4, bottom: -4 } })),
        VStack({ width: ctx.width - 40 - colW - 16, maxHeight: "infinity" }, steps(H - 40, "", 13, 49, false))); }

    const tile = (label, v) => VStack({ align: "leading", spacing: 8, padding: 12, background: WELL, cornerRadius: 16, maxWidth: "infinity" },
      t(v == null ? "—" : String(v), 15, "semibold", LEFT), second(label, 13, LEFT));
    const top = HStack({ spacing: 12, align: "bottom", maxWidth: "infinity" },
      VStack({ align: "leading", spacing: 2, ...LEFT },
        second("Mails envoyés aujourd'hui", 15, LEFT),
        t(s.envoyes == null ? "—" : s.envoyes + " sur " + s.objectif, 34, "bold", { contentTransition: "numericText", accentable: true, ...LEFT })),
      VStack({ margin: { trailing: -4 } }, mainLink(m, { maxWidth: undefined })));
    const track = h => VStack({ padding: { top: 8 } }, bar(s, w, e, h));
    const used = 61 + 18 + 12 + (xl ? 22 + 82 : 0);
    return VStack(root, top, track(10),
      xl ? second(s.detail || " ", 13, { padding: { top: 6 }, height: 22, frameAlign: "bottomLeading", ...LEFT }) : null,
      xl ? HStack({ spacing: 8, maxWidth: "infinity", margin: { leading: -4, trailing: -4 }, padding: { top: 16 } },
        tile("mails prêts", s.stock), tile("à réécrire", s.reecrire), tile("bloqués", s.bloques)) : null,
      VStack({ padding: { top: 12 } }),
      steps(H - 40 - used, titre, 17, xl ? 56 : 48));
  },
  lockScreen: {
    circular: ctx => { const s = ctx.state; return s.objectif > 0 && s.envoyes != null
      ? Gauge({ value: Math.min(s.envoyes, s.objectif), min: 0, max: s.objectif, valueLabel: String(s.envoyes), label: "Mails", style: "circularCapacity" })
      : VStack({ spacing: 0 }, Icon("envelope-simple", { font: 17 }), Text("—", { font: 15, lineLimit: 1 })); },
    rectangular: ctx => { const s = ctx.state, e = ETATS[s.etat];
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text("Prospection", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(s.at ? s.titre || (e ? e.mot : "En attente") : "En attente", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(s.envoyes == null ? "Envoyés : —" : heroValue(s) + " envoyés", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const s = ctx.state, e = ETATS[s.etat];
      return Text(s.envoyes == null ? "Prospection en attente" : (e ? e.mot : "Prospection") + " · " + s.envoyes + "/" + s.objectif + " mails", { lineLimit: 1 }); },
  },
};
