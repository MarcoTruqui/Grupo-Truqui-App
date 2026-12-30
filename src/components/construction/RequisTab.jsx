import { useState, useEffect } from "react";
import { RequiLineForm } from "../purchasing/RequiLineForm";
import { StatusChip } from "../purchasing/StatusChip";
import { RequiDetailSheet } from "./RequiDetailSheet";
import { ArrivalsReport } from "../purchasing/ArrivalsReport";
import { SignConfirmSheet } from "../purchasing/SignatureBox";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { ensurePurchasingSeed, addDraftItem, updateDraftItem, removeDraftItem, createRequi, requiStatus, REQUI_STATUS, constructionNeedsAttention, fmtDay, fmtDateTime, canAuthorizeRequi, authorizeRequi, partidaLabel } from "../../lib/purchasingHelpers";

/* Construction side of purchasing, per project:
   1. "Lista de materiales": a shared shopping list everyone on the project adds to.
   2. "Crear Requi": the creator signs, the list becomes REQ-00N "Por autorizar"; the project's
      supervisor (or admin) authorizes it with their signature, and only then Compras sees it.
   3. The project's requis below, each opening its detail (status, edit/cancel, deliveries). */
export function RequisTab({db, storage, currentUser, project, materials, draftItems, requis}) {
  const [editingId, setEditingId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [selId, setSelId] = useState(null);
  const [view, setView] = useState("list");
  const [justCreated, setJustCreated] = useState(null);
  const [signing, setSigning] = useState(false);
  const [authorizingId, setAuthorizingId] = useState(null);
  const isDesktop = useIsDesktop();
  const canAuthorize = canAuthorizeRequi(currentUser, project.id);

  useEffect(() => { ensurePurchasingSeed(db, currentUser); }, [db, currentUser]);

  const drafts = [...draftItems].sort((a, b) => (a.addedAt || "").localeCompare(b.addedAt || ""));
  const sortedRequis = [...requis].sort((a, b) => (b.number || 0) - (a.number || 0));
  const selected = requis.find(r => r.id === selId);

  function handleCreate() {
    if (!drafts.length || creating) return;
    const noPartida = drafts.filter(d => !d.partida || !d.subpartida);
    if (noPartida.length) { alert(`Falta partida/subpartida en: ${noPartida.map(d => d.name).join(", ")}. Tócalos en la lista para completarlos.`); return; }
    setSigning(true);
  }
  async function confirmCreate(signatureUrl) {
    setCreating(true);
    const res = await createRequi(currentUser, db, project, drafts, signatureUrl);
    setCreating(false);
    if (res) { setEditingId(null); setJustCreated(res); }
    return !!res;
  }
  const authorizing = requis.find(r => r.id === authorizingId);

  if (view === "arrivals") return <div>
    <button onClick={() => setView("list")} style={{background:"none", border:"none", color:"#E87A30", fontSize:13, cursor:"pointer", padding:0, marginBottom:12}}>‹ Volver a Requis</button>
    <ArrivalsReport requis={requis} showProject={false}/>
  </div>;

  return <div>
    {justCreated && <div style={{background:"#E1F5EE", border:"1.5px solid #A0D9C5", color:"#137A5A", borderRadius:12, padding:"10px 14px", fontSize:13, fontWeight:600, marginBottom:14}}>
      <div style={{display:"flex", justifyContent:"space-between", gap:8}}><span>✓ {justCreated.code} creada y firmada</span><span onClick={() => setJustCreated(null)} style={{cursor:"pointer", color:"#999"}}>✕</span></div>
      <div style={{fontWeight:400, fontSize:12, marginTop:2}}>{canAuthorize ? "Falta tu autorización para que llegue a Compras." : "Queda pendiente de autorización del supervisor de obra; después llega a Compras."}</div>
      {canAuthorize && requis.some(r => r.id === justCreated.id && r.authStatus === "pending") && <button onClick={() => setAuthorizingId(justCreated.id)} style={{marginTop:8, background:"#8A6100", color:"#fff", border:"none", borderRadius:8, padding:"7px 12px", fontSize:12, fontWeight:700, cursor:"pointer"}}>✍️ Autorizar ahora</button>}
    </div>}

    <div style={isDesktop ? {display:"grid", gridTemplateColumns:"340px minmax(0,1fr)", gap:18, alignItems:"start"} : undefined}>
    <div style={{background:"#fff", borderRadius:14, padding:16, marginBottom:16, border:"0.5px solid rgba(0,0,0,0.07)"}}>
      <div className="section-label" style={{marginTop:0}}>Agregar a la lista</div>
      <RequiLineForm db={db} currentUser={currentUser} materials={materials} submitLabel="+ Agregar a la lista"
        onSubmit={line => addDraftItem(currentUser, db, project.id, line)}/>
    </div>

    <div>
    <div style={{display:"flex", alignItems:"center", justifyContent:"space-between"}}>
      <div className="section-label">Lista de materiales ({drafts.length})</div>
    </div>
    {drafts.length === 0 && <div style={{textAlign:"center", color:"#aaa", fontSize:13, padding:"14px 10px 20px"}}>La lista está vacía. Agrega materiales arriba y luego crea la requi.</div>}
    {isDesktop && drafts.length > 0 && <table className="desk-table" style={{marginBottom:12}}>
      <thead><tr><th>Material</th><th className="num">Cantidad</th><th>Se necesita</th><th>¿Para qué?</th><th>Partida</th><th>Agregó</th><th/></tr></thead>
      <tbody>{drafts.map(d => editingId === d.id
        ? <tr key={d.id}><td colSpan={7} style={{background:"#FFF8F2", padding:12}}>
            <RequiLineForm db={db} currentUser={currentUser} materials={materials} initial={d} submitLabel="Guardar" wide
              onSubmit={async line => { await updateDraftItem(db, d.id, line); setEditingId(null); }} onCancel={() => setEditingId(null)}/>
          </td></tr>
        : <tr key={d.id} className="click" onClick={() => setEditingId(d.id)} title="Clic para editar">
            <td style={{fontWeight:600}}>{d.name}</td>
            <td className="num" style={{whiteSpace:"nowrap"}}><strong>{d.qty}</strong> {d.unit}</td>
            <td style={{whiteSpace:"nowrap", color:"#B75A17"}}>{d.neededBy ? fmtDay(d.neededBy) : "—"}</td>
            <td style={{color:"#777"}}>{d.notes || "—"}</td>
            <td style={{fontSize:11, color:"#7A5C2E"}}>{partidaLabel(d) || "—"}</td>
            <td style={{fontSize:12, color:"#888"}}>{d.addedBy}</td>
            <td><button aria-label="Quitar" onClick={e => { e.stopPropagation(); if (confirm(`¿Quitar ${d.name} de la lista?`)) removeDraftItem(db, d.id); }} style={{background:"none", border:"none", color:"#C0392B", fontSize:16, cursor:"pointer"}}>✕</button></td>
          </tr>)}</tbody>
    </table>}
    {!isDesktop && drafts.map(d => editingId === d.id
      ? <div key={d.id} style={{background:"#fff", borderRadius:12, padding:14, marginBottom:10, border:"1.5px solid #F0B584"}}>
          <RequiLineForm key={d.id} db={db} currentUser={currentUser} materials={materials} initial={d} submitLabel="Guardar"
            onSubmit={async line => { await updateDraftItem(db, d.id, line); setEditingId(null); }} onCancel={() => setEditingId(null)}/>
        </div>
      : <div key={d.id} className="task-item" style={{cursor:"default", padding:12}}>
          <div style={{display:"flex", gap:10, alignItems:"flex-start"}}>
            <div style={{flex:1, minWidth:0}} onClick={() => setEditingId(d.id)}>
              <div className="task-title" style={{marginBottom:2, fontSize:13}}>{d.name}</div>
              <div style={{fontSize:12, color:"#555"}}><strong>{d.qty} {d.unit}</strong>{d.neededBy ? <span style={{color:"#B75A17"}}> · para {fmtDay(d.neededBy)}</span> : ""}</div>
              {d.notes && <div style={{fontSize:12, color:"#888", marginTop:2}}>{d.notes}</div>}
              {partidaLabel(d) && <div style={{fontSize:11, color:"#7A5C2E", marginTop:3}}>📁 {partidaLabel(d)}</div>}
              <div style={{fontSize:10, color:"#bbb", marginTop:4}}>Agregó {d.addedBy} · toca para editar</div>
            </div>
            <button onClick={() => { if (confirm(`¿Quitar ${d.name} de la lista?`)) removeDraftItem(db, d.id); }} style={{background:"none", border:"none", color:"#C0392B", fontSize:18, cursor:"pointer", padding:"0 4px"}}>✕</button>
          </div>
        </div>)}
    {drafts.length > 0 && <button className="btn-primary" style={{background:"#E87A30", marginBottom:22, ...(isDesktop ? {width:"auto", padding:"10px 22px", display:"block", marginLeft:"auto"} : {})}} onClick={handleCreate}>{creating ? "Creando…" : `✍️ Crear Requi (${drafts.length})`}</button>}

    <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:8}}>
      <div className="section-label">Requis del proyecto</div>
      <button onClick={() => setView("arrivals")} style={{background:"#fff", border:"1.5px solid #F0B584", color:"#B75A17", borderRadius:8, padding:"5px 10px", fontSize:11, fontWeight:700, cursor:"pointer", marginBottom:10}}>📦 Reporte de llegadas</button>
    </div>
    {sortedRequis.length === 0 && <div style={{textAlign:"center", color:"#aaa", fontSize:13, padding:20}}>Aún no hay requis en este proyecto.</div>}
    {isDesktop && sortedRequis.length > 0 && <table className="desk-table">
      <thead><tr><th>Requi</th><th>Creada por</th><th>Fecha</th><th className="num">Materiales</th><th className="num">Comprados</th><th className="num">Entregados</th><th>Estado</th></tr></thead>
      <tbody>{sortedRequis.map(r => {
        const st = requiStatus(r);
        const items = r.items || [];
        return <tr key={r.id} className="click" onClick={() => setSelId(r.id)}>
          <td><strong>{r.code}</strong>
            {canAuthorize && st === "pendingAuth" && <span style={{marginLeft:8, background:"#8A6100", color:"#fff", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:20}}>AUTORIZAR</span>}
            {constructionNeedsAttention(r) && <span style={{marginLeft:8, background:"#E87A30", color:"#fff", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:20}}>ACTUALIZADA</span>}</td>
          <td>{r.createdBy}</td>
          <td style={{whiteSpace:"nowrap"}}>{fmtDateTime(r.createdAt)}</td>
          <td className="num">{items.length}</td>
          <td className="num">{items.filter(it => it.purchased).length}/{items.length}</td>
          <td className="num">{items.filter(it => it.deliveryStatus === "full").length}/{items.length}</td>
          <td><StatusChip meta={REQUI_STATUS[st]}/></td>
        </tr>;
      })}</tbody>
    </table>}
    {!isDesktop && sortedRequis.map(r => {
      const st = requiStatus(r);
      const items = r.items || [];
      const bought = items.filter(it => it.purchased).length;
      const delivered = items.filter(it => it.deliveryStatus === "full").length;
      return <div key={r.id} className="task-item" onClick={() => setSelId(r.id)}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", gap:8}}>
          <div style={{display:"flex", alignItems:"center", gap:8}}>
            <span style={{fontSize:15, fontWeight:800, color:"#1a1a1a"}}>{r.code}</span>
            {canAuthorize && st === "pendingAuth" && <span style={{background:"#8A6100", color:"#fff", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:20}}>AUTORIZAR</span>}
            {constructionNeedsAttention(r) && <span style={{background:"#E87A30", color:"#fff", fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:20}}>ACTUALIZADA</span>}
          </div>
          <StatusChip meta={REQUI_STATUS[st]}/>
        </div>
        <div style={{fontSize:12, color:"#888", marginTop:4}}>{items.length} material{items.length === 1 ? "" : "es"} · {fmtDateTime(r.createdAt)} · {r.createdBy}</div>
        {st !== "cancelled" && items.length > 0 && <div style={{fontSize:11, color:"#666", marginTop:4}}>Comprados {bought}/{items.length} · Entregados {delivered}/{items.length}</div>}
      </div>;
    })}

    </div>
    </div>

    {signing && <SignConfirmSheet db={db} storage={storage} currentUser={currentUser}
      title="Firmar y crear requi" subtitle={`${project.name} · ${drafts.length} material${drafts.length === 1 ? "" : "es"}`}
      confirmLabel="✍️ Firmar y crear" onConfirm={confirmCreate} onClose={() => setSigning(false)}>
      <div style={{background:"#f6f6f6", borderRadius:10, padding:"8px 12px", fontSize:12, lineHeight:1.6}}>
        {drafts.map(d => <div key={d.id}>• {d.qty} {d.unit} — {d.name}</div>)}
      </div>
      <div style={{fontSize:12, color:"#8A6100", marginTop:8}}>Después de crearla, el supervisor de obra la autoriza con su firma y entonces llega a Compras.</div>
    </SignConfirmSheet>}
    {authorizing && <SignConfirmSheet db={db} storage={storage} currentUser={currentUser} color="#8A6100"
      title={`Autorizar ${authorizing.code}`} subtitle={`${authorizing.projectName} · creada por ${authorizing.createdBy}`}
      confirmLabel="✍️ Autorizar y enviar a Compras" onConfirm={url => authorizeRequi(currentUser, db, authorizing.id, url)} onClose={() => { setAuthorizingId(null); setJustCreated(null); }}>
      <div style={{background:"#f6f6f6", borderRadius:10, padding:"8px 12px", fontSize:12, lineHeight:1.6}}>
        {(authorizing.items || []).map(it => <div key={it.id}>• {it.qty} {it.unit} — {it.name}{it.notes ? <span style={{color:"#888"}}> ({it.notes})</span> : ""}</div>)}
      </div>
    </SignConfirmSheet>}
    {selected && <RequiDetailSheet db={db} storage={storage} currentUser={currentUser} requi={selected} materials={materials} onClose={() => setSelId(null)}/>}
  </div>;
}
