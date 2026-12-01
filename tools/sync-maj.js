#!/usr/bin/env node
/* Mise à jour d'un enregistrement synchronisé (table sync_enreg) via la fonction Edge « sync ».
   Contrôle de révision : refus si un autre poste a modifié l'enregistrement entre-temps.

   Variables : SYNC_KEY (obligatoire, jamais en argument) · SYNC_URL (défaut : projet ANGELS-GROUP)
   Usage :
     SYNC_KEY=... node tools/sync-maj.js lister  <coll> [--app distribution]
     SYNC_KEY=... node tools/sync-maj.js lire    <coll> <id>
     SYNC_KEY=... node tools/sync-maj.js maj     <coll> <id> '{"champ":"valeur"}' [--dry]
     SYNC_KEY=... node tools/sync-maj.js suppr   <coll> <id> [--dry]
   « maj » fusionne le JSON donné dans data (champs absents conservés). */

const URL_ = process.env.SYNC_URL || "https://gfzqxoolorbejxnxrlji.supabase.co/functions/v1/sync";
const KEY = process.env.SYNC_KEY;
const args = process.argv.slice(2), flag = (n) => args.includes(n), val = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const APP = val("--app", "distribution"), DRY = flag("--dry");
const pos = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--app");
const [cmd, coll, id, json] = pos;

const die = (m) => { console.error("✗ " + m); process.exit(1); };
if (!KEY || KEY.length < 16) die("SYNC_KEY absente ou trop courte (variable d'environnement).");
if (!["lister", "lire", "maj", "suppr"].includes(cmd) || !coll) die("Usage : lister|lire|maj|suppr <coll> [id] [json] [--app x] [--dry]");

const appel = async (corps) => {
  const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json", "x-sync-key": KEY }, body: JSON.stringify({ app: APP, ...corps }) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) die("Clé refusée (ne correspond pas au secret SYNC_KEY).");
  if (!r.ok || !j.ok) die(j.erreur || "Erreur HTTP " + r.status);
  return j;
};

/** Tire toute l'application par pages de 500 et garde la collection demandée. */
const tout = async () => {
  const out = new Map(); let depuis = 0;
  for (;;) {
    const j = await appel({ action: "tirer", depuis, limite: 500 });
    for (const l of j.lignes) if (l.coll === coll) out.set(l.id, l);
    depuis = j.curseur; if (!j.suite) return out;
  }
};

(async () => {
  const lignes = await tout();
  if (cmd === "lister") {
    const v = [...lignes.values()].filter((l) => !l.supprime);
    console.log(`${v.length} actifs / ${lignes.size} (${APP}.${coll})`);
    for (const l of v.slice(0, 50)) console.log(l.id, "rev", l.rev);
    return;
  }
  if (!id) die("id manquant.");
  const cur = lignes.get(id);
  if (cmd === "lire") return console.log(cur ? JSON.stringify(cur, null, 2) : "introuvable");
  if (!cur || cur.supprime) die("Enregistrement introuvable ou supprimé.");

  let op;
  if (cmd === "suppr") op = { coll, id, kind: "enreg", base: cur.rev, del: true };
  else {
    let patch; try { patch = JSON.parse(json); } catch { die("JSON invalide."); }
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) die("Le JSON doit être un objet.");
    op = { coll, id, kind: "enreg", base: cur.rev, data: { ...cur.data, ...patch } };
  }
  console.log("Avant :", JSON.stringify(cur.data)); console.log("Après :", JSON.stringify(op.data ?? null));
  if (DRY) return console.log("— simulation, rien envoyé —");
  const j = await appel({ action: "pousser", par: "script-sync-maj", ops: [op] });
  if (j.rejets.length) die("Refusé : modifié entre-temps par un autre poste. Relance.");
  if (j.trop.length) die("Enregistrement trop volumineux.");
  console.log("✓ appliqué, rev", j.appliques[0].rev);
})().catch((e) => die(e.message));
