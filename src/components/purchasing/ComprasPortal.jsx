import { useState, useEffect } from "react";
import { StatusChip } from "./StatusChip";
import { ComprasRequiSheet } from "./ComprasRequiSheet";
import { ArrivalsReport } from "./ArrivalsReport";
import { ProviderSheet } from "./ProviderSheet";
import { ExpensesSection } from "../expenses/ExpensesSection";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { isAuthorized, ensurePurchasingSeed, requiStatus, REQUI_STATUS, comprasNeedsAttention, totalsOf, fmtMoney, fmtDateTime, removeProvider } from "../../lib/purchasingHelpers";

const T = "#0D9DA7";
const LIST_FILTERS = [
  ["active", "Activas"],
  ["new", "Nuevas / con cambios"],
  ["delivered", "Entregadas"],
  ["cancelled", "Canceladas"],
  ["all", "Todas"],
];
function matchesFilter(r, f) {
  const st = requiStatus(r);
  if (f === "active") return st !== "delivered" && st !== "cancelled";
  if (f === "new") return comprasNeedsAttention(r);
  if (f === "delivered") return st === "delivered";
  if (f === "cancelled") return st === "cancelled";
  return true;
}

/* Portal for the Compras (purchasing) role and admin: requis from every construction
   project, the arrivals report, the provider list, and purchases made outside the requis.
   fullAccess false (supervisors, construction supervisors, contador): only that last section —
   they must not see requis or prices. */
export function ComprasPortal({db, storage, currentUser, projects, requis:allRequis, providers, properties, expenses, fullAccess, pendingRefunds, onSwitch}) {
  // Compras only sees requis the project supervisor (or admin) has authorized.
  const requis = allRequis.filter(isAuthorized);
  const [tab, setTab] = useState(fullAccess ? "requis" : "expenses");
  const [filter, setFilter] = useState("active");
  const [projectId, setProjectId] = useState("");
  const [selId, setSelId] = useState(null);
  const [providerSheet, setProviderSheet] = useState(null);
  const isDesktop = useIsDesktop();

  useEffect(() => { if (fullAccess) ensurePurchasingSeed(db, currentUser); }, [db, currentUser, fullAccess]);

  const attention = requis.filter(comprasNeedsAttention).length;
  const list = requis
    .filter(r => matchesFilter(r, filter))
    .filter(r => !projectId || r.projectId === projectId)
    .sort((a, b) => (comprasNeedsAttention(b) - comprasNeedsAttention(a)) || (b.createdAt || "").localeCompare(a.createdAt || ""));
  const selected = requis.find(r => r.id === selId);
  const projectOpts = [...projects].sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  const TABS = [["requis", "🧾 Requis", attention], ["arrivals", "📦 Llegadas", 0], ["providers", "🏪 Proveedores", 0], ["expenses", "💵 Directas y reembolsos", pendingRefunds]];

  return <div style={{height:"100%", display:"flex", flexDirection:"column", background:"#f5f5f7"}}>
    <div style={{background:"#fff", padding:"16px 16px 12px", paddingTop:"calc(16px + env(safe-area-inset-top))", borderBottom:"0.5px solid rgba(0,0,0,0.08)", flexShrink:0}}>
      <div style={{display:"flex", alignItems:"center", justifyContent:"space-between"}}>
        <div>
          <div style={{fontSize:20, fontWeight:700, color:T, letterSpacing:"-0.02em"}}>Grupo Truqui Compras</div>
          <div style={{fontSize:12, color:"#888", marginTop:1}}>Hola, {currentUser.name.split(" ")[0]}</div>
        </div>
        {onSwitch && <button onClick={onSwitch} style={{fontSize:11, padding:"6px 14px", borderRadius:8, border:"0.5px solid rgba(0,0,0,0.12)", background:"#f5f5f5", color:"#555", cursor:"pointer", fontWeight:500}}>⊞ Portales</button>}
      </div>
      {fullAccess ? <div style={{display:"flex", gap:6, marginTop:12, ...(isDesktop ? {maxWidth:800} : {})}}>
        {TABS.map(([k, l, badge]) => <div key={k} onClick={() => setTab(k)} style={{flex:1, textAlign:"center", padding:"8px 4px", borderRadius:10, fontSize:12, fontWeight:700, cursor:"pointer", background:tab === k ? "#E6F7F8" : "#f5f5f5", color:tab === k ? T : "#888", border:`1.5px solid ${tab === k ? "#9ED8DC" : "transparent"}`, position:"relative"}}>
          {l}{badge > 0 && <span style={{marginLeft:5, background:"#E87A30", color:"#fff", fontSize:10, padding:"0 6px", borderRadius:20, lineHeight:"16px", display:"inline-block"}}>{badge}</span>}
        </div>)}
      </div> : <div style={{fontSize:14, fontWeight:700, marginTop:10}}>💵 Compras directas y reembolsos</div>}
    </div>

    <div style={{flex:1, overflowY:"auto", padding:"14px 14px 32px", WebkitOverflowScrolling:"touch"}}>
      {tab === "requis" && <>
        <div style={isDesktop ? {display:"flex", justifyContent:"space-between", alignItems:"center", gap:16, marginBottom:12} : undefined}>
        <div className="filter-row" style={isDesktop ? {marginBottom:0} : undefined}>
          {LIST_FILTERS.map(([k, l]) => <div key={k} className="filter-pill" onClick={() => setFilter(k)} style={filter === k ? {borderColor:T, background:"#E6F7F8", color:T} : undefined}>
            {l}{k === "new" && attention > 0 ? ` (${attention})` : ""}
          </div>)}
        </div>
        <div className="field" style={isDesktop ? {marginBottom:0, width:280} : {marginBottom:12}}>
          <select value={projectId} onChange={e => setProjectId(e.target.value)} style={{padding:"9px 12px", fontSize:14}}>
            <option value="">Todos los proyectos</option>
            {projectOpts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        </div>
        {list.length === 0 && <div style={{textAlign:"center", color:"#aaa", fontSize:13, padding:30}}>No hay requis aquí.</div>}
        {isDesktop && list.length > 0 && <table className="desk-table">
          <thead><tr><th>Requi</th><th>Proyecto</th><th>Enviada por</th><th>Fecha</th><th className="num">Materiales</th><th>Órdenes de compra</th><th className="num">Total con IVA</th><th>Estado</th></tr></thead>
          <tbody>{list.map(r => {
            const items = r.items || [];
            const news = comprasNeedsAttention(r);
            return <tr key={r.id} className="click" onClick={() => setSelId(r.id)}>
              <td style={news ? {boxShadow:"inset 4px 0 #E87A30"} : undefined}><strong>{r.code}</strong>{news && <span style={{marginLeft:8, background:"#E87A30", color:"#fff", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:20}}>{!r.comprasSeenAt && !r.cancelled ? "NUEVA" : "CAMBIOS"}</span>}</td>
              <td style={{fontWeight:600}}>{r.projectName}</td>
              <td>{r.createdBy}</td>
              <td style={{whiteSpace:"nowrap"}}>{fmtDateTime(r.createdAt)}</td>
              <td className="num">{items.length}</td>
              <td>{[...new Set(items.map(it => it.ocNumber).filter(Boolean))].join(", ") || "—"}</td>
              <td className="num" style={{fontWeight:700, color:T}}>{items.some(it => it.unitPrice != null) ? fmtMoney(totalsOf(items).total) : "—"}</td>
              <td><StatusChip meta={REQUI_STATUS[requiStatus(r)]}/></td>
            </tr>;
          })}</tbody>
        </table>}
        {!isDesktop && list.map(r => {
          const st = requiStatus(r);
          const items = r.items || [];
          const priced = items.some(it => it.unitPrice != null);
          const isNew = !r.comprasSeenAt && !r.cancelled;
          const news = comprasNeedsAttention(r);
          return <div key={r.id} className="task-item" onClick={() => setSelId(r.id)} style={news ? {borderLeft:"4px solid #E87A30"} : undefined}>
            <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:8}}>
              <div style={{display:"flex", alignItems:"center", gap:8, minWidth:0}}>
                <span style={{fontSize:15, fontWeight:800}}>{r.code}</span>
                {news && <span style={{background:"#E87A30", color:"#fff", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:20, whiteSpace:"nowrap"}}>{isNew ? "NUEVA" : "CAMBIOS"}</span>}
              </div>
              <StatusChip meta={REQUI_STATUS[st]}/>
            </div>
            <div style={{fontSize:13, fontWeight:600, color:"#333", marginTop:4}}>{r.projectName}</div>
            <div style={{fontSize:12, color:"#888", marginTop:2}}>{r.createdBy} · {fmtDateTime(r.createdAt)} · {items.length} material{items.length === 1 ? "" : "es"}</div>
            {priced && <div style={{fontSize:12, color:T, fontWeight:700, marginTop:4}}>{fmtMoney(totalsOf(items).total)} <span style={{fontWeight:400, color:"#999"}}>con IVA</span></div>}
          </div>;
        })}
      </>}

      {tab === "expenses" && <ExpensesSection db={db} storage={storage} currentUser={currentUser} expenses={expenses} projects={projects} properties={properties}/>}

      {tab === "arrivals" && <ArrivalsReport requis={requis} projects={projectOpts} showProject={true}/>}

      {tab === "providers" && <>
        <button className="btn-primary" style={{background:T, marginBottom:14, ...(isDesktop ? {width:"auto", padding:"10px 20px"} : {})}} onClick={() => setProviderSheet({})}>+ Nuevo proveedor</button>
        {providers.length === 0 && <div style={{textAlign:"center", color:"#aaa", fontSize:13, padding:20}}>Sin proveedores aún.</div>}
        <div className={isDesktop ? "desk-cards" : undefined}>
        {[...providers].sort((a, b) => a.name.localeCompare(b.name)).map(p => <div key={p.id} className="task-item" style={{cursor:"default"}}>
          <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:8}}>
            <div style={{minWidth:0}}>
              <div className="task-title" style={{marginBottom:2}}>{p.name}</div>
              <div style={{fontSize:12, color:"#888"}}>{[p.contact, p.phone].filter(Boolean).join(" · ") || "Sin contacto"}</div>
            </div>
            <div style={{display:"flex", gap:6}}>
              <button onClick={() => setProviderSheet({provider:p})} style={{background:"#f5f5f5", border:"none", borderRadius:8, padding:"6px 10px", fontSize:12, cursor:"pointer"}}>Editar</button>
              <button onClick={() => { if (confirm(`¿Eliminar a ${p.name}? Las requis y OCs que ya lo usan no cambian.`)) removeProvider(db, p.id); }} style={{background:"none", border:"none", color:"#C0392B", fontSize:16, cursor:"pointer"}}>✕</button>
            </div>
          </div>
        </div>)}
        </div>
      </>}
    </div>

    {selected && <ComprasRequiSheet key={selected.id} db={db} storage={storage} currentUser={currentUser} requi={selected} providers={providers} allRequis={requis} onClose={() => setSelId(null)}/>}
    {providerSheet && <ProviderSheet db={db} currentUser={currentUser} provider={providerSheet.provider} providers={providers} onClose={() => setProviderSheet(null)}/>}
  </div>;
}
