import { IVA_RATE, SEED_MATERIALS } from "./purchasingData";
import { uploadDataUrl } from "./firestoreHelpers";

/* ===== Purchasing (Requis / Compras) =====
   Collections:
   - purchaseMaterials   global catalog {name, unit, category, createdBy, createdAt}
   - purchaseProviders   global provider list {name, contact, phone} (starts empty; Compras adds them)
   - purchaseDraftItems  the shopping list a project is building before "Crear Requi",
                         one doc per line so two people adding at once never overwrite each other
   - purchaseRequis      sent requis {projectId, projectName, number, code, items[], locked, ...}
   - purchaseMeta/seed   remembers that the starting material catalog was written once
   Requi + OC numbers are per project, from counters on the constructionProjects doc
   (requiCounter / ocCounter), taken inside a transaction so two requis can't get the same number. */

export function normalizeText(s) {
  return (s || "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/* Every typed word must appear somewhere in the name; names that start with what was typed
   come first. More typing → fewer matches, like the Sheets prototype. */
export function searchMaterials(materials, query, limit = 8) {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const q = words.join(" ");
  return materials
    .map(m => ({m, n:normalizeText(m.name)}))
    .filter(({n}) => words.every(w => n.includes(w)))
    .sort((a, b) => (b.n.startsWith(q) - a.n.startsWith(q)) || a.n.localeCompare(b.n))
    .slice(0, limit)
    .map(({m}) => m);
}

export function newItemId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
export function fmtCode(prefix, n) { return `${prefix}-${String(n).padStart(3, "0")}`; }
export function fmtMoney(n) { return "$" + (Number(n) || 0).toLocaleString("es-MX", {minimumFractionDigits:2, maximumFractionDigits:2}); }
export function fmtDay(iso) {
  if (!iso) return "";
  return new Date(iso.length <= 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-MX", {day:"numeric", month:"short", year:"numeric"});
}
export function fmtDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("es-MX", {day:"numeric", month:"short"}) + " " + d.toLocaleTimeString("es-MX", {hour:"2-digit", minute:"2-digit"});
}

/* ===== Money ===== */
export function lineSubtotal(it) { return (Number(it.qty) || 0) * (Number(it.unitPrice) || 0); }
export function totalsOf(items) {
  const subtotal = items.reduce((s, it) => s + lineSubtotal(it), 0);
  const iva = subtotal * IVA_RATE;
  return {subtotal, iva, total:subtotal + iva};
}

/* Items grouped by purchase order (one OC per provider within a requi). Items with no
   provider yet land in a trailing "Sin asignar" group. */
export function ocGroups(requi) {
  const groups = {};
  (requi.items || []).forEach(it => {
    const key = it.ocNumber ? `oc:${it.ocNumber}` : it.providerId ? `prov:${it.providerId}` : "none";
    if (!groups[key]) groups[key] = {key, ocNumber:it.ocNumber || "", providerId:it.providerId || "", providerName:it.providerName || "", items:[]};
    groups[key].items.push(it);
  });
  return Object.values(groups)
    .map(g => ({...g, ...totalsOf(g.items)}))
    .sort((a, b) => (a.key === "none") - (b.key === "none") || (a.ocNumber || "zzz").localeCompare(b.ocNumber || "zzz"));
}

/* ===== Status ===== */
export const ITEM_STATUS = {
  pending:   {label:"Pendiente",       bg:"#F1F1F4", color:"#666"},
  quoted:    {label:"Con OC",          bg:"#EEEDFE", color:"#534AB7"},
  purchased: {label:"Comprado",        bg:"#E6F1FB", color:"#1F6FB8"},
  partial:   {label:"Entrega parcial", bg:"#FAEEDA", color:"#854F0B"},
  delivered: {label:"Entregado",       bg:"#E1F5EE", color:"#137A5A"},
};
export function itemStatus(it) {
  if (it.deliveryStatus === "full") return "delivered";
  if (it.deliveryStatus === "partial") return "partial";
  if (it.purchased) return "purchased";
  if (it.ocNumber) return "quoted";
  return "pending";
}

export const REQUI_STATUS = {
  pendingAuth:{label:"Por autorizar",    bg:"#FFF4D6", color:"#8A6100"},
  sent:       {label:"Enviada",          bg:"#FDEEE3", color:"#B75A17"},
  processing: {label:"En proceso",       bg:"#EEEDFE", color:"#534AB7"},
  partBought: {label:"Compra parcial",   bg:"#E6F1FB", color:"#1F6FB8"},
  bought:     {label:"Comprada",         bg:"#E6F1FB", color:"#1F6FB8"},
  partDeliv:  {label:"Entrega parcial",  bg:"#FAEEDA", color:"#854F0B"},
  delivered:  {label:"Entregada",        bg:"#E1F5EE", color:"#137A5A"},
  cancelled:  {label:"Cancelada",        bg:"#FCEBEB", color:"#A32D2D"},
};
/* Requis need the project supervisor's (or admin's) signed authorization before Compras sees
   them. Requis from before this step existed have no authStatus and count as authorized. */
export function isAuthorized(r) { return !r.authStatus || r.authStatus === "authorized"; }
export function canAuthorizeRequi(user, projectId) {
  if (!user) return false;
  if (user.role === "admin") return true;
  return user.role === "construction" && user.constructionSubrole === "super" && (user.superProjectIds || []).includes(projectId);
}

export function requiStatus(r) {
  if (r.cancelled) return "cancelled";
  if (!isAuthorized(r)) return "pendingAuth";
  const items = r.items || [];
  if (items.length && items.every(it => it.deliveryStatus === "full")) return "delivered";
  if (items.some(it => it.deliveryStatus)) return "partDeliv";
  if (items.length && items.every(it => it.purchased)) return "bought";
  if (items.some(it => it.purchased)) return "partBought";
  if (r.locked) return "processing";
  return "sent";
}

/* Badge logic. Compras: a requi nobody in Compras has opened yet, or one where construction
   reported a delivery / cancelled after Compras last looked. Construction: Compras changed
   something since construction last opened it. */
export function comprasNeedsAttention(r) {
  if (!isAuthorized(r)) return false;
  const seen = r.comprasSeenAt || "";
  if (!seen) return !r.cancelled;
  return (r.deliveryUpdatedAt || "") > seen || (r.cancelledAt || "") > seen || (r.editedAt || "") > seen || (r.authorizedAt || "") > seen;
}
export function constructionNeedsAttention(r) {
  return !!r.comprasUpdatedAt && r.comprasUpdatedAt > (r.constructionSeenAt || "");
}

/* ===== Seed (runs once, ever) ===== */
let seedStarted = false;
export async function ensurePurchasingSeed(db, currentUser) {
  if (seedStarted) return;
  seedStarted = true;
  try {
    const metaRef = db.collection("purchaseMeta").doc("seed");
    const meta = await metaRef.get();
    const done = meta.exists ? meta.data() : {};
    const now = new Date().toISOString();
    const batch = db.batch();
    let writes = 0;
    /* Deterministic doc ids, so if two people open the module at the same moment the second
       seed just rewrites the same docs instead of creating duplicates. */
    if (!done.materials) {
      SEED_MATERIALS.forEach(([category, name, unit], i) => {
        batch.set(db.collection("purchaseMaterials").doc(`seed-${String(i + 1).padStart(3, "0")}`), {name, unit, category, createdBy:"Catálogo inicial", createdAt:now});
        writes++;
      });
    }
    if (!writes) return;
    batch.set(metaRef, {materials:true, seededAt:now, seededBy:currentUser?.name || ""}, {merge:true});
    await batch.commit();
  } catch (e) {
    seedStarted = false;
    console.error("Purchasing seed:", e);
  }
}

/* ===== Catalog ===== */
export async function addMaterial(currentUser, db, existing, {name, unit, category}) {
  const clean = name.trim().replace(/\s+/g, " ").toUpperCase();
  const dup = existing.find(m => normalizeText(m.name) === normalizeText(clean));
  if (dup) return dup;
  try {
    const data = {name:clean, unit, category:category || "Otros", createdBy:currentUser.name, createdAt:new Date().toISOString()};
    const ref = await db.collection("purchaseMaterials").add(data);
    return {id:ref.id, ...data};
  } catch (e) { alert("Error: " + e.message); return null; }
}

export async function addProvider(currentUser, db, data) {
  try {
    const payload = {name:data.name.trim(), contact:(data.contact || "").trim(), phone:(data.phone || "").trim(), createdBy:currentUser.name, createdAt:new Date().toISOString()};
    const ref = await db.collection("purchaseProviders").add(payload);
    return {id:ref.id, ...payload};
  } catch (e) { alert("Error: " + e.message); return null; }
}
export async function updateProvider(db, id, data) {
  try { await db.collection("purchaseProviders").doc(id).update(data); } catch (e) { alert("Error: " + e.message); }
}
export async function removeProvider(db, id) {
  try { await db.collection("purchaseProviders").doc(id).delete(); } catch (e) { alert("Error: " + e.message); }
}

/* ===== Draft list (before Crear Requi) ===== */
function cleanLine(line) {
  return {materialId:line.materialId || "", name:line.name, unit:line.unit || "", qty:Number(line.qty) || 0, notes:(line.notes || "").trim(), neededBy:line.neededBy || "", partida:line.partida || "", subpartida:line.subpartida || ""};
}
/* "045 - ALBAÑILERIA › 045.020 - MATERIALES" (blank for lines from before partidas existed). */
export function partidaLabel(it) { return it.partida ? `${it.partida}${it.subpartida ? " › " + it.subpartida : ""}` : ""; }
export async function addDraftItem(currentUser, db, projectId, line) {
  try { await db.collection("purchaseDraftItems").add({...cleanLine(line), projectId, addedBy:currentUser.name, addedAt:new Date().toISOString()}); }
  catch (e) { alert("Error: " + e.message); }
}
export async function updateDraftItem(db, id, line) {
  try { await db.collection("purchaseDraftItems").doc(id).update(cleanLine(line)); } catch (e) { alert("Error: " + e.message); }
}
export async function removeDraftItem(db, id) {
  try { await db.collection("purchaseDraftItems").doc(id).delete(); } catch (e) { alert("Error: " + e.message); }
}

/* ===== Requis ===== */
function offlineMsg(e) {
  return (e && (e.code === "unavailable" || /offline/i.test(e.message || "")))
    ? "Sin conexión. Esta acción necesita internet para asignar el número correctamente — inténtalo de nuevo con señal."
    : "Error: " + (e?.message || e);
}

/* Takes the next REQ number for the project, writes the requi and clears the project's draft
   list, all in one transaction — either everything happens or nothing does. */
export async function createRequi(currentUser, db, project, draftItems, signatureUrl) {
  if (!draftItems.length) return null;
  const projRef = db.collection("constructionProjects").doc(project.id);
  const reqRef = db.collection("purchaseRequis").doc();
  try {
    return await db.runTransaction(async t => {
      const proj = await t.get(projRef);
      const number = ((proj.data() || {}).requiCounter || 0) + 1;
      const now = new Date().toISOString();
      const items = [...draftItems]
        .sort((a, b) => (a.addedAt || "").localeCompare(b.addedAt || ""))
        .map(d => ({id:newItemId(), ...cleanLine(d)}));
      t.set(reqRef, {
        projectId:project.id, projectName:project.name, number, code:fmtCode("REQ", number),
        items, locked:false, cancelled:false,
        createdBy:currentUser.name, createdById:currentUser.id, createdAt:now, updatedAt:now,
        createdSignatureUrl:signatureUrl || "", authStatus:"pending",
      });
      t.update(projRef, {requiCounter:number});
      draftItems.forEach(d => t.delete(db.collection("purchaseDraftItems").doc(d.id)));
      return {id:reqRef.id, code:fmtCode("REQ", number)};
    });
  } catch (e) { alert(offlineMsg(e)); return null; }
}

/* Construction can still change or cancel a requi until Compras saves anything on it.
   The lock is re-checked inside the transaction, so an edit racing a Compras save loses
   cleanly instead of overwriting Compras' work. */
export async function updateRequiItems(currentUser, db, requiId, items) {
  const ref = db.collection("purchaseRequis").doc(requiId);
  try {
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const r = snap.data();
      if (r.locked || r.cancelled) throw new Error("LOCKED");
      const now = new Date().toISOString();
      // Any change after authorization needs a new authorization before Compras works it.
      const reauth = r.authStatus === "authorized" ? {authStatus:"pending", authorizedBy:"", authorizedById:"", authorizedAt:"", authSignatureUrl:""} : {};
      t.update(ref, {items:items.map(it => ({id:it.id || newItemId(), ...cleanLine(it)})), editedAt:now, editedBy:currentUser.name, updatedAt:now, ...reauth});
    });
    return true;
  } catch (e) {
    alert(e.message === "LOCKED" ? "Compras ya empezó a trabajar esta requi, así que ya no se puede modificar. Habla con Compras para cualquier cambio." : offlineMsg(e));
    return false;
  }
}

/* Supervisor (of that project) or admin signs the authorization; from then on Compras sees it. */
export async function authorizeRequi(currentUser, db, requiId, signatureUrl) {
  const ref = db.collection("purchaseRequis").doc(requiId);
  try {
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const r = snap.data();
      if (r.cancelled) throw new Error("CANCELLED");
      if (isAuthorized(r)) throw new Error("ALREADY");
      if (!canAuthorizeRequi(currentUser, r.projectId)) throw new Error("NOT_ALLOWED");
      const now = new Date().toISOString();
      t.update(ref, {authStatus:"authorized", authorizedBy:currentUser.name, authorizedById:currentUser.id, authorizedAt:now, authSignatureUrl:signatureUrl, updatedAt:now});
    });
    return true;
  } catch (e) {
    const m = {CANCELLED:"Esta requi fue cancelada.", ALREADY:"Esta requi ya estaba autorizada.", NOT_ALLOWED:"Solo el supervisor de este proyecto (o un administrador) puede autorizar."}[e.message];
    alert(m || offlineMsg(e));
    return false;
  }
}

export async function cancelRequi(currentUser, db, requiId) {
  const ref = db.collection("purchaseRequis").doc(requiId);
  try {
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const r = snap.data();
      if (r.locked || r.cancelled) throw new Error("LOCKED");
      const now = new Date().toISOString();
      t.update(ref, {cancelled:true, cancelledAt:now, cancelledBy:currentUser.name, updatedAt:now});
    });
    return true;
  } catch (e) {
    alert(e.message === "LOCKED" ? "Compras ya empezó a trabajar esta requi, así que ya no se puede cancelar desde aquí." : offlineMsg(e));
    return false;
  }
}

/* Compras' save. edits = {[itemId]: {providerId, providerName, unitPrice, purchased, eta, ocNumber, ocManual}}.
   Automatic OCs: each provider in the requi gets its own OC number (next from the project's
   ocCounter) the first time it's saved, and keeps it. Manual OCs: a line with ocManual uses
   the number Compras typed instead; if that's a higher OC-NNN than the counter, the counter
   jumps past it so a later automatic OC can't repeat it. Only Compras' own fields are
   patched onto the freshly-read items, so a delivery construction reported in the meantime
   isn't overwritten. */
export async function saveComprasRequi(currentUser, db, requiId, edits) {
  const ref = db.collection("purchaseRequis").doc(requiId);
  try {
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const r = snap.data();
      const projRef = db.collection("constructionProjects").doc(r.projectId);
      const proj = await t.get(projRef);
      let ocCounter = (proj.data() || {}).ocCounter || 0;
      const ocs = {...(r.ocs || {})};
      const now = new Date().toISOString();
      const signed = oc => !!oc && r.ocDocs && r.ocDocs[oc] && r.ocDocs[oc].status === "created";
      const items = (r.items || []).map(it => {
        const e = edits[it.id];
        if (!e) return it;
        /* Line on a signed OC: provider, price and OC are frozen — only "Comprado" and the
           arrival date can still change. */
        if (signed(it.ocNumber)) {
          const next = {...it, eta:e.eta || ""};
          const purchased = !!e.purchased;
          if (purchased && !it.purchased) { next.purchasedAt = now; next.purchasedBy = currentUser.name; }
          if (!purchased) { next.purchasedAt = ""; next.purchasedBy = ""; }
          next.purchased = purchased;
          next.buyerCompany = r.ocDocs[it.ocNumber].company.code;
          return next;
        }
        const next = {...it, providerId:e.providerId || "", providerName:e.providerName || "", unitPrice:e.unitPrice === "" || e.unitPrice == null ? null : Number(e.unitPrice), eta:e.eta || ""};
        const manual = e.ocManual && (e.ocNumber || "").trim() ? e.ocNumber.toUpperCase().replace(/\s+/g, "") : "";
        if (next.providerId && manual) {
          next.ocNumber = manual; next.ocManual = true;
          const m = /^OC-?(\d+)$/.exec(manual);
          if (m && Number(m[1]) > ocCounter) ocCounter = Number(m[1]);
        } else {
          next.ocManual = false;
          // A provider whose OC is already signed gets a fresh OC for any new lines.
          if (next.providerId && (!ocs[next.providerId] || signed(ocs[next.providerId]))) { ocCounter += 1; ocs[next.providerId] = fmtCode("OC", ocCounter); }
          next.ocNumber = next.providerId ? ocs[next.providerId] : "";
        }
        if (signed(next.ocNumber)) throw new Error("OC_SIGNED:" + next.ocNumber);
        // Not on a signed OC yet → can't be purchased (the OC must be created and signed first).
        next.purchased = false; next.purchasedAt = ""; next.purchasedBy = ""; next.buyerCompany = "";
        return next;
      });
      t.update(ref, {items, ocs, locked:true, comprasUpdatedAt:now, comprasUpdatedBy:currentUser.name, comprasSeenAt:now, updatedAt:now});
      if (ocCounter !== ((proj.data() || {}).ocCounter || 0)) t.update(projRef, {ocCounter});
    });
    return true;
  } catch (e) {
    if ((e.message || "").startsWith("OC_SIGNED:")) alert(`La orden ${e.message.slice(10)} ya está firmada; no se le pueden agregar materiales. Usa otro número o deja la OC en automática.`);
    else alert(offlineMsg(e));
    return false;
  }
}

/* ===== Purchase order documents (create + sign / cancel) =====
   requi.ocDocs = {[ocNumber]: {status:"created"|"cancelled", company:{code,name,rfc,email},
   providerId, providerName, signedBy, signedById, signedAt, signatureUrl, history:[…]}}.
   Creating an OC means choosing the buying company and signing; from then on its lines are
   locked until the OC is cancelled. */
export function ocDocOf(requi, ocNumber) {
  const d = ocNumber && requi.ocDocs && requi.ocDocs[ocNumber];
  return d && d.status === "created" ? d : null;
}

export async function createOcDoc(currentUser, db, requiId, ocNumber, company, signatureUrl) {
  const ref = db.collection("purchaseRequis").doc(requiId);
  try {
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const r = snap.data();
      const lines = (r.items || []).filter(it => it.ocNumber === ocNumber);
      if (!lines.length) throw new Error("NO_LINES");
      if (lines.some(it => it.unitPrice == null)) throw new Error("NO_PRICE");
      const prev = (r.ocDocs || {})[ocNumber];
      if (prev && prev.status === "created") throw new Error("ALREADY");
      const now = new Date().toISOString();
      const {history = [], ...prevRest} = prev || {};
      const doc = {
        ocNumber, status:"created", company:{...company},
        providerId:lines[0].providerId || "", providerName:lines[0].providerName || "",
        signedBy:currentUser.name, signedById:currentUser.id, signedAt:now, signatureUrl,
        history:prev ? [...history, prevRest] : [],
      };
      const items = (r.items || []).map(it => it.ocNumber === ocNumber ? {...it, buyerCompany:company.code} : it);
      t.update(ref, {items, ocDocs:{...(r.ocDocs || {}), [ocNumber]:doc}, comprasUpdatedAt:now, comprasUpdatedBy:currentUser.name, comprasSeenAt:now, updatedAt:now});
    });
    return true;
  } catch (e) {
    const m = {NO_LINES:"Esta orden de compra ya no tiene materiales. Guarda los cambios y vuelve a intentar.", NO_PRICE:"Todos los materiales de la orden necesitan precio antes de crearla.", ALREADY:"Esta orden de compra ya fue creada."}[e.message];
    alert(m || offlineMsg(e));
    return false;
  }
}

/* Cancelling unlocks the OC's lines so they can be fixed and the OC created + signed again
   (same number). Lines already marked purchased go back to not purchased. Not allowed once
   the site has reported a delivery on any of its lines. */
export async function cancelOcDoc(currentUser, db, requiId, ocNumber) {
  const ref = db.collection("purchaseRequis").doc(requiId);
  try {
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const r = snap.data();
      const lines = (r.items || []).filter(it => it.ocNumber === ocNumber);
      if (lines.some(it => it.deliveryStatus)) throw new Error("DELIVERED");
      const now = new Date().toISOString();
      const doc = {...(r.ocDocs || {})[ocNumber], status:"cancelled", cancelledBy:currentUser.name, cancelledAt:now};
      const items = (r.items || []).map(it => it.ocNumber === ocNumber ? {...it, purchased:false, purchasedAt:"", purchasedBy:"", buyerCompany:""} : it);
      t.update(ref, {items, ocDocs:{...(r.ocDocs || {}), [ocNumber]:doc}, comprasUpdatedAt:now, comprasUpdatedBy:currentUser.name, comprasSeenAt:now, updatedAt:now});
    });
    return true;
  } catch (e) {
    alert(e.message === "DELIVERED" ? "Ya se reportó una entrega en esta orden de compra, así que no se puede cancelar." : offlineMsg(e));
    return false;
  }
}

/* Each person's signature is drawn once and kept on their user profile (signatureUrl), then
   reused every time they sign. Re-drawing uploads a new image (new path), so OCs signed
   earlier keep the signature they were signed with. */
export async function saveUserSignature(storage, db, currentUser, dataUrl) {
  try {
    const url = await uploadDataUrl(storage, dataUrl, `signatures/${currentUser.id}_${Date.now()}.png`);
    await db.collection("users").doc(currentUser.id).update({signatureUrl:url, signatureUpdatedAt:new Date().toISOString()});
    return url;
  } catch (e) { alert("Error al guardar la firma: " + e.message); return null; }
}

/* Construction reports a delivery on one line: "full" or "partial", with an optional note.
   Every report is kept (deliveries[]), so a line can go partial → partial → full. */
export async function recordDelivery(currentUser, db, requiId, itemId, status, note) {
  const ref = db.collection("purchaseRequis").doc(requiId);
  try {
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const r = snap.data();
      const now = new Date().toISOString();
      const items = (r.items || []).map(it => {
        if (it.id !== itemId) return it;
        const deliveries = [...(it.deliveries || []), {status, note:(note || "").trim(), at:now, by:currentUser.name}];
        return {...it, deliveries, deliveryStatus:status, deliveredAt:status === "full" ? now : (it.deliveredAt || ""), lastDeliveryAt:now, lastDeliveryBy:currentUser.name};
      });
      t.update(ref, {items, deliveryUpdatedAt:now, constructionSeenAt:now, updatedAt:now});
    });
    return true;
  } catch (e) { alert(offlineMsg(e)); return false; }
}

export async function markRequiSeen(db, requiId, side) {
  try {
    await db.collection("purchaseRequis").doc(requiId).update({[side === "compras" ? "comprasSeenAt" : "constructionSeenAt"]:new Date().toISOString()});
  } catch (e) { console.error(e); }
}

/* ===== Arrivals report rows =====
   One row per requi line (cancelled requis left out), carrying what the filters and the PDF need. */
export function arrivalRows(requis) {
  const rows = [];
  requis.filter(r => !r.cancelled).forEach(r => (r.items || []).forEach(it => rows.push({
    key:r.id + ":" + it.id, requiId:r.id, requiCode:r.code, projectId:r.projectId, projectName:r.projectName,
    name:it.name, qty:it.qty, unit:it.unit, notes:it.notes, neededBy:it.neededBy, partida:it.partida || "", subpartida:it.subpartida || "",
    providerName:it.providerName || "", providerId:it.providerId || "", ocNumber:it.ocNumber || "",
    eta:it.eta || "", status:itemStatus(it), deliveredAt:it.deliveredAt || it.lastDeliveryAt || "",
    deliveries:it.deliveries || [],
  })));
  return rows;
}
