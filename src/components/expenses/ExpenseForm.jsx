import { useState } from "react";
import { PhotoUpload } from "../shared/PhotoUpload";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { BUYER_COMPANIES } from "../../lib/purchasingData";
import { PAYMENT_METHODS, DEST_GROUPS, saveExpense } from "../../lib/expenseHelpers";
import { todayISO } from "../../lib/dateHelpers";

const C = "#B4236A";

function Choice({options, value, onChange}) {
  return <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
    {options.map(([k, l]) => <button key={String(k)} type="button" aria-pressed={value === k} onClick={() => onChange(k)} style={{flex:"1 1 auto", padding:"10px 12px", borderRadius:10, fontSize:13, fontWeight:600, cursor:"pointer", border:`1.5px solid ${value === k ? C : "#e0e0e0"}`, background:value === k ? "#FCE8F1" : "#fafafa", color:value === k ? C : "#666"}}>{l}</button>)}
  </div>;
}

/* New / edit purchase. The same form serves both kinds (reimbursement or direct purchase). */
export function ExpenseForm({db, storage, currentUser, kind, expense, projects, properties, onSaved, onClose}) {
  const [f, setF] = useState(() => expense
    ? {...expense, amount:String(expense.amount), dest:`${expense.destType}:${expense.destId}`}
    : {dest:"", product:"", purpose:"", amount:"", purchaseDate:todayISO(), paymentMethod:"", hasFactura:null, companyCode:""});
  const [photos, setPhotos] = useState(expense?.photos || []);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const isDesktop = useIsDesktop();
  const direct = kind === "direct";
  const needsCompany = direct || f.hasFactura;
  const set = patch => { setTouched(true); setF(x => ({...x, ...patch})); };
  const byName = (a, b) => (a.name || "").localeCompare(b.name || "", "es", {numeric:true});

  const missing = [
    !photos.length && "foto del recibo", !f.dest && "proyecto o propiedad", !f.product.trim() && "producto",
    !f.purpose.trim() && "propósito", !(Number(f.amount) > 0) && "monto", !f.purchaseDate && "fecha",
    !direct && !f.paymentMethod && "método de pago", !direct && f.hasFactura === null && "si hay factura", needsCompany && !f.companyCode && "empresa facturada",
  ].filter(Boolean);

  function close() {
    if (saving) return;
    if ((touched || photos.length !== (expense?.photos || []).length) && !confirm("Tienes datos sin guardar. ¿Salir sin guardar?")) return;
    onClose();
  }
  async function handleSave() {
    if (saving) return;
    if (missing.length) { alert("Falta: " + missing.join(", ") + "."); return; }
    const i = f.dest.indexOf(":");
    const destType = f.dest.slice(0, i), destId = f.dest.slice(i + 1);
    const dest = ({project:projects, property:properties, group:DEST_GROUPS}[destType]).find(x => x.id === destId);
    const company = BUYER_COMPANIES.find(c => c.code === f.companyCode);
    setSaving(true);
    const ok = await saveExpense(currentUser, storage, db, expense || null, {...f, kind, photos, destType, destId, destName:dest ? dest.name : expense?.destName || "", companyName:company ? company.name : ""});
    setSaving(false);
    if (ok) onSaved();
  }

  const missingDest = expense && ![...projects.map(p => `project:${p.id}`), ...properties.map(p => `property:${p.id}`), ...DEST_GROUPS.map(g => `group:${g.id}`)].includes(f.dest);
  return <div className="modal-overlay" onClick={close}>
    <div className="modal-sheet wide-sheet mid" onClick={e => e.stopPropagation()}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div className="modal-title">{expense ? "Editar compra" : kind === "reimburse" ? "Nuevo reembolso" : "Nueva compra directa"}</div>
        <div className="modal-sub">{kind === "reimburse" ? "Pagaste con tu dinero y se te debe reembolsar." : "Compra con crédito de la empresa, siempre con factura."}</div>
        <div style={isDesktop ? {display:"grid", gridTemplateColumns:"1fr 1fr", columnGap:24} : undefined}>
          <div>
            <div className="field"><label>Foto del recibo</label>
              <PhotoUpload photos={photos} setPhotos={setPhotos} maxWidth={1600} quality={0.8} captionPlaceholder="Descripción (opcional)"/>
            </div>
            <div className="field"><label htmlFor="exp-dest">¿Para qué proyecto o propiedad?</label>
              <select id="exp-dest" value={f.dest} onChange={e => set({dest:e.target.value})}>
                <option value="">Elegir…</option>
                {missingDest && <option value={f.dest}>{expense.destName}</option>}
                <optgroup label="Proyectos de construcción">{[...projects].sort(byName).map(p => <option key={p.id} value={`project:${p.id}`}>{p.name}</option>)}</optgroup>
                <optgroup label="Varias propiedades">{DEST_GROUPS.map(g => <option key={g.id} value={`group:${g.id}`}>{g.name}</option>)}</optgroup>
                <optgroup label="Una propiedad">{[...properties].sort(byName).map(p => <option key={p.id} value={`property:${p.id}`}>{p.name}</option>)}</optgroup>
              </select>
            </div>
            <div className="field"><label htmlFor="exp-product">Producto comprado</label>
              <input id="exp-product" value={f.product} onChange={e => set({product:e.target.value})} placeholder="ej. 2 llaves de paso de 1/2"/>
            </div>
            <div className="field"><label htmlFor="exp-purpose">Propósito de la compra</label>
              <textarea id="exp-purpose" value={f.purpose} onChange={e => set({purpose:e.target.value})} placeholder="ej. Reparar fuga en el baño principal" style={{minHeight:64}}/>
            </div>
          </div>
          <div>
            <div style={{display:"flex", gap:10}}>
              <div className="field" style={{flex:1, minWidth:0}}><label htmlFor="exp-amount">Monto total (MXN)</label>
                <input id="exp-amount" type="number" inputMode="decimal" min="0" step="any" value={f.amount} onChange={e => set({amount:e.target.value})} placeholder="$0.00"/>
              </div>
              <div className="field" style={{flex:1, minWidth:0}}><label htmlFor="exp-date">Fecha de compra</label>
                <input id="exp-date" type="date" max={todayISO()} value={f.purchaseDate} onChange={e => set({purchaseDate:e.target.value})}/>
              </div>
            </div>
            {!direct && <><div className="field"><label>Método de pago</label>
              <Choice options={PAYMENT_METHODS.map(m => [m, m])} value={f.paymentMethod} onChange={v => set({paymentMethod:v})}/>
            </div>
            <div className="field"><label>¿Hay factura?</label>
              <Choice options={[[true, "Con factura"], [false, "Sin factura"]]} value={f.hasFactura} onChange={v => set({hasFactura:v, ...(v ? {} : {companyCode:""})})}/>
            </div></>}
            {needsCompany && <div className="field"><label>Empresa a la que se facturó</label>
              <Choice options={BUYER_COMPANIES.map(c => [c.code, `${c.code} · ${c.name}`])} value={f.companyCode} onChange={v => set({companyCode:v})}/>
            </div>}
          </div>
        </div>
      </div>
      <div className="modal-sheet-bottom">
        <div className="btn-row">
          <button className="btn-secondary" onClick={close}>Cancelar</button>
          <button className="btn-primary" style={{background:C, opacity:missing.length || saving ? 0.5 : 1}} onClick={handleSave}>{saving ? "Guardando…" : "Guardar"}</button>
        </div>
      </div>
    </div>
  </div>;
}
