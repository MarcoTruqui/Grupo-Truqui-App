import { compressImg, UPLOAD_CACHE_CONTROL } from "./firestoreHelpers";

/* ===== Compras directas y reembolsos =====
   Purchases made by a supervisor, construction supervisor or admin without going through Compras.
   Collection directPurchases, one doc per purchase:
   {kind:"reimburse"|"direct", destType:"project"|"property"|"group", destId, destName, product, purpose,
    amount, purchaseDate, paymentMethod, hasFactura, companyCode, companyName, photos[],
    createdBy, createdById, createdAt, updatedAt, status:"pending"|"paid"|"", paidBy, paidAt}
   status only applies to kind "reimburse". Direct purchases always go on company credit and
   always have a factura, so for them the form only asks for the company. */

export const PAYMENT_METHODS = ["Efectivo", "Tarjeta de crédito", "Tarjeta de débito", "Transferencia", "Otro"];

export const COMPANY_CREDIT = "Crédito de empresa";

/* Purchases that serve several properties at once (destType "group"). */
export const DEST_GROUPS = [
  {id:"all",     name:"Todas las propiedades"},
  {id:"LV",      name:"LV · La Vida"},
  {id:"PM",      name:"PM · Punta Mita"},
  {id:"ZANT",    name:"ZANT · Zantamar"},
  {id:"JAG-PEL", name:"JAG-PEL · Jaguar y Pelícano"},
];
export const DEST_META = {project:{icon:"🏗️", label:"Proyecto"}, property:{icon:"🏠", label:"Propiedad"}, group:{icon:"🏘️", label:"Propiedades"}};

export const EXPENSE_STATUS = {
  pending: {label:"Por reembolsar", bg:"#FFF4D6", color:"#8A6100"},
  paid:    {label:"Reembolsado",    bg:"#E1F5EE", color:"#137A5A"},
};

const roleOf = user => (user?.role || "").toLowerCase().trim();
/* Who sees everyone's purchases and marks them reimbursed. */
export function canManageExpenses(user) { return ["admin", "purchasing", "contador"].includes(roleOf(user)); }
/* Who registers purchases. Compras and contador only review them. */
export function canCreateExpenses(user) {
  const role = roleOf(user);
  return role === "admin" || role === "supervisor" || (role === "construction" && user.constructionSubrole === "super");
}
export function canUseExpenses(user) { return canManageExpenses(user) || canCreateExpenses(user); }

export function sumAmounts(list) { return list.reduce((s, x) => s + (Number(x.amount) || 0), 0); }

function errMsg(e) {
  if (e.message === "PAID") return "Esta compra ya fue reembolsada, así que no se puede cambiar.";
  if (e.message === "UPLOAD") return "No se pudo subir la foto del recibo. Revisa tu conexión e inténtalo de nuevo; no se guardó nada.";
  if (e.code === "unavailable" || /offline/i.test(e.message || "")) return "Sin conexión. Inténtalo de nuevo con señal.";
  return "Error: " + (e.message || e);
}

/* Photos already saved keep their link; new ones (data: URLs) are uploaded. Any failure aborts
   the save, so a purchase is never stored without its receipt. */
async function uploadReceipts(storage, userId, photos) {
  return Promise.all(photos.map(async p => {
    if (!p.url.startsWith("data:")) return p;
    try {
      const blob = await compressImg(p.url, 1600, 0.75);
      const ref = storage.ref(`purchases/${userId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`);
      await ref.put(blob, {contentType:"image/jpeg", cacheControl:UPLOAD_CACHE_CONTROL});
      return {url:await ref.getDownloadURL(), name:p.name || "", caption:p.caption || ""};
    } catch (e) { console.error("Error subiendo recibo:", e); throw new Error("UPLOAD"); }
  }));
}

/* Create (existing = null) or edit a purchase. */
export async function saveExpense(currentUser, storage, db, existing, data) {
  try {
    const photos = await uploadReceipts(storage, currentUser.id, data.photos);
    const now = new Date().toISOString();
    const direct = data.kind === "direct";
    const hasFactura = direct || !!data.hasFactura;
    const clean = {
      kind:data.kind, destType:data.destType, destId:data.destId, destName:data.destName,
      product:data.product.trim(), purpose:data.purpose.trim(), amount:Number(data.amount), purchaseDate:data.purchaseDate,
      paymentMethod:direct ? COMPANY_CREDIT : data.paymentMethod, hasFactura,
      companyCode:hasFactura ? data.companyCode : "", companyName:hasFactura ? data.companyName : "",
      photos, status:data.kind === "reimburse" ? "pending" : "", updatedAt:now,
    };
    const col = db.collection("directPurchases");
    if (!existing) {
      await col.doc().set({...clean, createdBy:currentUser.name, createdById:currentUser.id, createdAt:now, paidBy:"", paidAt:""});
    } else {
      const ref = col.doc(existing.id);
      await db.runTransaction(async t => {
        const cur = (await t.get(ref)).data();
        if (cur.status === "paid") throw new Error("PAID");
        t.update(ref, {...clean, updatedBy:currentUser.name});
      });
    }
    return true;
  } catch (e) { alert(errMsg(e)); return false; }
}

export async function removeExpense(db, id) {
  const ref = db.collection("directPurchases").doc(id);
  try {
    await db.runTransaction(async t => {
      const cur = (await t.get(ref)).data();
      if (cur && cur.status === "paid") throw new Error("PAID");
      t.delete(ref);
    });
    return true;
  } catch (e) { alert(errMsg(e)); return false; }
}

export async function setExpensePaid(currentUser, db, id, paid) {
  try {
    const now = new Date().toISOString();
    await db.collection("directPurchases").doc(id).update({status:paid ? "paid" : "pending", paidBy:paid ? currentUser.name : "", paidAt:paid ? now : "", updatedAt:now});
    return true;
  } catch (e) { alert(errMsg(e)); return false; }
}
