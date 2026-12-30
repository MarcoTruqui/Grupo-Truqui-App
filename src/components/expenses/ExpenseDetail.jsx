import { useState } from "react";
import { StatusChip } from "../purchasing/StatusChip";
import { ZoomLightbox } from "../shared/ZoomLightbox";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { fmtMoney, fmtDay, fmtDateTime } from "../../lib/purchasingHelpers";
import { EXPENSE_STATUS, DEST_META, canManageExpenses, removeExpense, setExpensePaid } from "../../lib/expenseHelpers";

const C = "#B4236A";

/* One purchase. Its creator (or admin) can edit or delete it until it's reimbursed; admin,
   Compras and contador mark it as reimbursed. */
export function ExpenseDetail({db, currentUser, expense:x, onEdit, onClose}) {
  const [zoom, setZoom] = useState(null);
  const [busy, setBusy] = useState(false);
  const isDesktop = useIsDesktop();
  const isAdmin = currentUser.role === "admin";
  const canManage = canManageExpenses(currentUser);
  const canEdit = x.status !== "paid" && (isAdmin || x.createdById === currentUser.id);

  async function run(fn, thenClose) {
    if (busy) return;
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok && thenClose) onClose();
  }

  const rows = [
    [DEST_META[x.destType]?.label, x.destName],
    ["Propósito", x.purpose],
    ["Fecha de compra", fmtDay(x.purchaseDate)],
    x.kind === "reimburse" && ["Método de pago", x.paymentMethod],
    x.kind === "reimburse" ? ["Factura", x.hasFactura ? `Sí · ${x.companyCode} · ${x.companyName}` : "Sin factura"] : ["Facturado a", `${x.companyCode} · ${x.companyName}`],
    ["Compró", x.createdBy],
    ["Registrado", fmtDateTime(x.createdAt)],
    x.status === "paid" && ["Reembolsado", `${fmtDateTime(x.paidAt)} · ${x.paidBy}`],
  ].filter(Boolean);

  return <div className="modal-overlay" onClick={onClose}>
    <div className="modal-sheet wide-sheet mid" onClick={e => e.stopPropagation()}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:10, marginBottom:12}}>
          <div>
            <div className="modal-title">{x.product}</div>
            <div style={{fontSize:20, fontWeight:800, color:C}}>{fmtMoney(x.amount)}</div>
          </div>
          {x.kind === "reimburse" && <StatusChip meta={EXPENSE_STATUS[x.status] || EXPENSE_STATUS.pending}/>}
        </div>
        <div style={isDesktop ? {display:"grid", gridTemplateColumns:"1fr 1fr", gap:24} : undefined}>
          <div style={{marginBottom:14}}>
            {rows.map(([l, v]) => <div key={l} style={{display:"flex", gap:12, padding:"8px 0", borderBottom:"0.5px solid #eee", fontSize:13}}>
              <span style={{color:"#888", width:115, flexShrink:0}}>{l}</span><span style={{fontWeight:500, minWidth:0, overflowWrap:"anywhere"}}>{v}</span>
            </div>)}
          </div>
          <div>
            <div className="section-label">Recibo</div>
            {(x.photos || []).map((p, i) => <div key={i} style={{marginBottom:10}}>
              <img src={p.url} alt="Recibo" onClick={() => setZoom(p)} style={{width:"100%", maxHeight:420, objectFit:"contain", background:"#f6f6f8", borderRadius:12, cursor:"zoom-in", display:"block"}}/>
              {p.caption && <div style={{fontSize:12, color:"#777", marginTop:4}}>{p.caption}</div>}
            </div>)}
          </div>
        </div>
      </div>
      <div className="modal-sheet-bottom">
        {canManage && x.kind === "reimburse" && <div className="btn-row" style={{marginBottom:10}}>
          {x.status === "paid"
            ? <button className="btn-secondary" onClick={() => { if (confirm("¿Regresar esta compra a \"Por reembolsar\"?")) run(() => setExpensePaid(currentUser, db, x.id, false)); }}>Deshacer reembolso</button>
            : <button className="btn-green" onClick={() => { if (confirm(`¿Marcar ${fmtMoney(x.amount)} como reembolsado a ${x.createdBy}? La app no envía dinero, solo lo registra.`)) run(() => setExpensePaid(currentUser, db, x.id, true)); }}>✓ Marcar reembolsado</button>}
        </div>}
        <div className="btn-row">
          {canEdit && <button className="btn-red" onClick={() => { if (confirm("¿Borrar esta compra? No se puede deshacer.")) run(() => removeExpense(db, x.id), true); }}>Borrar</button>}
          {canEdit && <button className="btn-secondary" onClick={onEdit}>Editar</button>}
          <button className="btn-secondary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
    {zoom && <div onClick={e => e.stopPropagation()}><ZoomLightbox src={zoom.url} caption={zoom.caption} onClose={() => setZoom(null)}/></div>}
  </div>;
}
