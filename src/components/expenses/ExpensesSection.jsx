import { useState } from "react";
import { StatusChip } from "../purchasing/StatusChip";
import { ExpenseForm } from "./ExpenseForm";
import { ExpenseDetail } from "./ExpenseDetail";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { fmtMoney, fmtDay, fmtDateTime } from "../../lib/purchasingHelpers";
import { EXPENSE_STATUS, DEST_META, sumAmounts, canManageExpenses, canCreateExpenses } from "../../lib/expenseHelpers";

const C = "#B4236A";
const KINDS = [["reimburse", "💵 Reembolsos"], ["direct", "🧾 Compras directas"]];
const selStyle = {padding:"9px 12px", fontSize:14};

/* Section of the Compras portal: purchases made outside the requi process — ones to be reimbursed, and direct ones that aren't. Admin, Compras and
   contador get everyone's; everybody else gets only their own (App.jsx only loads those). */
export function ExpensesSection({db, storage, currentUser, expenses, projects, properties}) {
  const [kind, setKind] = useState("reimburse");
  const [status, setStatus] = useState("pending");
  const [dest, setDest] = useState("");
  const [person, setPerson] = useState("");
  const [selId, setSelId] = useState(null);
  const [form, setForm] = useState(null);
  const isDesktop = useIsDesktop();
  const seesAll = canManageExpenses(currentUser);
  const canCreate = canCreateExpenses(currentUser);

  const isRefund = kind === "reimburse";
  const history = isRefund && status === "paid";
  const ofKind = expenses.filter(x => x.kind === kind && (!isRefund || x.status === status));
  const destOpts = [...new Map(ofKind.map(x => [`${x.destType}:${x.destId}`, x.destName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const people = [...new Map(ofKind.map(x => [x.createdById, x.createdBy])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const list = ofKind
    .filter(x => !dest || `${x.destType}:${x.destId}` === dest)
    .filter(x => !person || x.createdById === person)
    .sort((a, b) => (history ? (b.paidAt || "").localeCompare(a.paidAt || "") : 0) || (b.purchaseDate || "").localeCompare(a.purchaseDate || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));
  const countOf = st => expenses.filter(x => x.kind === "reimburse" && x.status === st).length;
  const selected = expenses.find(x => x.id === selId);

  function changeKind(k) { setKind(k); setStatus("pending"); setDest(""); setPerson(""); }
  function changeStatus(st) { setStatus(st); setDest(""); setPerson(""); }
  const factura = x => !isRefund ? (x.companyCode || "—") : x.hasFactura ? `Factura ${x.companyCode}` : "Sin factura";

  return <div>
      <div style={{display:"flex", gap:6, marginBottom:12, ...(isDesktop ? {maxWidth:460} : {})}}>
        {KINDS.map(([k, l]) => <button key={k} onClick={() => changeKind(k)} style={{flex:1, padding:"9px 4px", borderRadius:10, fontSize:13, fontWeight:700, cursor:"pointer", background:kind === k ? "#FCE8F1" : "#fff", color:kind === k ? C : "#777", border:`1.5px solid ${kind === k ? "#EDB3CE" : "#e6e6ea"}`}}>{l}</button>)}
      </div>
      {isRefund && <div className="filter-row" style={{marginBottom:12}}>
        {[["pending", "Por reembolsar"], ["paid", seesAll ? "Historial de reembolsos" : "Mi historial de reembolsos"]].map(([k, l]) => <button key={k} className="filter-pill" onClick={() => changeStatus(k)} style={status === k ? {borderColor:C, background:"#FCE8F1", color:C} : undefined}>{l} ({countOf(k)})</button>)}
      </div>}
      <div style={isDesktop ? {display:"flex", gap:10, alignItems:"center", marginBottom:12} : {marginBottom:12}}>
        {canCreate && <button className="btn-primary" style={{background:C, ...(isDesktop ? {width:"auto", padding:"10px 20px", whiteSpace:"nowrap"} : {marginBottom:12})}} onClick={() => setForm({})}>{kind === "reimburse" ? "+ Nuevo reembolso" : "+ Nueva compra directa"}</button>}
        <div style={{display:"flex", gap:8, flexWrap:"wrap", flex:1, ...(isDesktop ? {justifyContent:"flex-end"} : {})}}>
          <div className="field" style={{flex:"1 1 140px", maxWidth:isDesktop ? 260 : "none", marginBottom:0}}><select aria-label="Proyecto o propiedad" value={dest} onChange={e => setDest(e.target.value)} style={selStyle}>
            <option value="">Todo proyecto / propiedad</option>{destOpts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select></div>
          {seesAll && <div className="field" style={{flex:"1 1 140px", maxWidth:isDesktop ? 220 : "none", marginBottom:0}}><select aria-label="Persona" value={person} onChange={e => setPerson(e.target.value)} style={selStyle}>
            <option value="">Todas las personas</option>{people.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select></div>}
        </div>
      </div>

      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", fontSize:13, color:"#666", marginBottom:10}}>
        <span>{list.length} compra{list.length === 1 ? "" : "s"} · <strong style={{color:"#1a1a1a"}}>{fmtMoney(sumAmounts(list))}</strong>{isRefund ? (history ? " reembolsado" : " por reembolsar") : ""}</span>
      </div>

      {list.length === 0 && <div style={{textAlign:"center", color:"#999", fontSize:13, padding:30}}>{ofKind.length ? "No hay compras con estos filtros." : history ? "Aún no hay reembolsos en el historial." : isRefund ? "No hay nada por reembolsar." : "Aún no hay compras directas."}</div>}

      {isDesktop && list.length > 0 && <table className="desk-table">
        <thead><tr><th>Recibo</th><th>Fecha</th><th>Producto</th><th>Propósito</th><th>Proyecto / propiedad</th><th>Compró</th>{isRefund && <th>Pago</th>}<th>{isRefund ? "Factura" : "Facturado a"}</th><th className="num">Monto</th>{isRefund && <th>{history ? "Reembolsado" : "Estado"}</th>}</tr></thead>
        <tbody>{list.map(x => <tr key={x.id} className="click" onClick={() => setSelId(x.id)}>
          <td>{x.photos?.[0] && <img src={x.photos[0].url} alt="" loading="lazy" style={{width:38, height:38, objectFit:"cover", borderRadius:6, display:"block"}}/>}</td>
          <td style={{whiteSpace:"nowrap"}}>{fmtDay(x.purchaseDate)}</td>
          <td style={{fontWeight:600}}>{x.product}</td>
          <td style={{color:"#666"}}>{x.purpose}</td>
          <td>{DEST_META[x.destType]?.icon} {x.destName}</td>
          <td>{x.createdBy}</td>
          {isRefund && <td>{x.paymentMethod}</td>}
          <td>{isRefund && !x.hasFactura ? "Sin factura" : x.companyCode || "—"}</td>
          <td className="num" style={{fontWeight:700, whiteSpace:"nowrap"}}>{fmtMoney(x.amount)}</td>
          {isRefund && <td>{history ? <><div style={{whiteSpace:"nowrap"}}>{fmtDateTime(x.paidAt)}</div><div style={{fontSize:11, color:"#888"}}>{x.paidBy}</div></> : <StatusChip meta={EXPENSE_STATUS.pending}/>}</td>}
        </tr>)}</tbody>
      </table>}

      {!isDesktop && list.map(x => <div key={x.id} className="task-item" onClick={() => setSelId(x.id)} style={{display:"flex", gap:12}}>
        {x.photos?.[0] && <img src={x.photos[0].url} alt="" loading="lazy" style={{width:52, height:52, objectFit:"cover", borderRadius:8, flexShrink:0}}/>}
        <div style={{flex:1, minWidth:0}}>
          <div style={{display:"flex", justifyContent:"space-between", gap:8}}><span style={{fontSize:14, fontWeight:600, minWidth:0, overflowWrap:"anywhere"}}>{x.product}</span><span style={{fontSize:14, fontWeight:700, whiteSpace:"nowrap"}}>{fmtMoney(x.amount)}</span></div>
          <div style={{fontSize:12, color:"#444", marginTop:2}}>{DEST_META[x.destType]?.icon} {x.destName}</div>
          <div style={{fontSize:12, color:"#888", marginTop:2}}>{fmtDay(x.purchaseDate)} · {seesAll ? `${x.createdBy} · ` : ""}{factura(x)}</div>
          {history ? <div style={{fontSize:12, color:"#137A5A", fontWeight:600, marginTop:4}}>✓ Reembolsado {fmtDateTime(x.paidAt)} · {x.paidBy}</div> : isRefund && <StatusChip meta={EXPENSE_STATUS.pending} style={{marginTop:6}}/>}
        </div>
      </div>)}

    {selected && !form && <ExpenseDetail db={db} currentUser={currentUser} expense={selected} onEdit={() => setForm({expense:selected})} onClose={() => setSelId(null)}/>}
    {form && <ExpenseForm db={db} storage={storage} currentUser={currentUser} kind={form.expense ? form.expense.kind : kind} expense={form.expense} projects={projects} properties={properties} onSaved={() => { setForm(null); setStatus("pending"); }} onClose={() => setForm(null)}/>}
  </div>;
}
