import { useState, useEffect } from "react";
import { RequiLineForm } from "../purchasing/RequiLineForm";
import { StatusChip } from "../purchasing/StatusChip";
import { DeliveryForm } from "../purchasing/DeliveryForm";
import { SignConfirmSheet, SignatureStamp } from "../purchasing/SignatureBox";
import { requiStatus, itemStatus, REQUI_STATUS, ITEM_STATUS, fmtDay, fmtDateTime, updateRequiItems, cancelRequi, recordDelivery, markRequiSeen, constructionNeedsAttention, newItemId, isAuthorized, canAuthorizeRequi, authorizeRequi, partidaLabel } from "../../lib/purchasingHelpers";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { exportRequiPDF } from "../../lib/purchasingExportPDF";

/* Construction's view of one requi. No prices (those are Compras'). While Compras hasn't
   saved anything ("locked" false) the requi can be edited or cancelled; once lines are
   purchased, each one can be reported as fully or partly delivered with a note. */
export function RequiDetailSheet({db, storage, currentUser, requi, materials, onClose}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState([]);
  const [editLineId, setEditLineId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deliveringId, setDeliveringId] = useState(null);
  const [authorizing, setAuthorizing] = useState(false);
  const isDesktop = useIsDesktop();

  useEffect(() => {
    if (constructionNeedsAttention(requi)) markRequiSeen(db, requi.id, "construction");
  }, [db, requi]);

  const st = requiStatus(requi);
  const canEdit = !requi.locked && !requi.cancelled;
  const authorized = isAuthorized(requi);
  const canAuthorize = !requi.cancelled && !authorized && canAuthorizeRequi(currentUser, requi.projectId);
  const items = editing ? draft : (requi.items || []);

  function startEdit() { setDraft((requi.items || []).map(it => ({...it}))); setEditing(true); }
  async function saveEdit() {
    if (requi.authStatus === "authorized" && !confirm("Esta requi ya está autorizada. Si la modificas, el supervisor tendrá que autorizarla de nuevo antes de que Compras la vea. ¿Continuar?")) return;
    if (!draft.length) { alert("La requi debe tener al menos un material. Si ya no se necesita, cancélala."); return; }
    setSaving(true);
    const ok = await updateRequiItems(currentUser, db, requi.id, draft);
    setSaving(false);
    if (ok) { setEditing(false); setEditLineId(null); setAdding(false); }
  }
  async function handleCancelRequi() {
    if (!confirm(`¿Cancelar ${requi.code}? Compras la verá como cancelada y ya no se podrá trabajar.`)) return;
    if (await cancelRequi(currentUser, db, requi.id)) onClose();
  }

  return <div className="modal-overlay" onClick={onClose}>
    <div className="modal-sheet wide-sheet" onClick={e => e.stopPropagation()}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
          <div className="modal-title">{requi.code}</div>
          <StatusChip meta={REQUI_STATUS[st]}/>
        </div>
        <div className="modal-sub" style={{marginBottom:10}}>{requi.projectName} · Creada {fmtDateTime(requi.createdAt)} por {requi.createdBy}</div>
        {requi.cancelled && <div style={{fontSize:12, color:"#A32D2D", background:"#FCEBEB", borderRadius:10, padding:"8px 12px", marginBottom:12}}>Cancelada por {requi.cancelledBy} · {fmtDateTime(requi.cancelledAt)}</div>}
        <div className={isDesktop ? "desk-split" : undefined}>
        <div className={isDesktop ? "desk-side" : undefined} style={isDesktop ? {order:2} : undefined}>
        {requi.authStatus && <div style={{display:"flex", gap:8, marginBottom:12}}>
          <SignatureStamp label="Elaboró" name={requi.createdBy} at={fmtDateTime(requi.createdAt)} url={requi.createdSignatureUrl}/>
          <SignatureStamp label="Autorizó" name={requi.authorizedBy} at={fmtDateTime(requi.authorizedAt)} url={requi.authSignatureUrl} pending={!authorized}/>
        </div>}
        {!requi.cancelled && !authorized && <div style={{fontSize:12, color:"#8A6100", background:"#FFF4D6", borderRadius:10, padding:"8px 12px", marginBottom:10}}>
          {canAuthorize ? "Revisa los materiales y autoriza con tu firma para enviarla a Compras." : "Pendiente de autorización del supervisor de obra. Compras la verá cuando esté autorizada."}
        </div>}
        {!requi.cancelled && <div style={{fontSize:12, color:canEdit ? "#555" : "#534AB7", background:canEdit ? "#f6f6f6" : "#EEEDFE", borderRadius:10, padding:"8px 12px", marginBottom:14}}>
          {canEdit ? "Compras aún no la trabaja: todavía puedes modificarla o cancelarla." : "Compras ya está trabajando esta requi; ya no se puede modificar."}
        </div>}
        </div>
        <div style={{minWidth:0}}>
        {isDesktop && <table className="desk-table">
          <thead><tr><th>Material</th><th className="num">Cantidad</th><th>Se necesita</th><th>¿Para qué?</th><th>Partida</th><th>Llegada / entregas</th><th>Estado</th><th/></tr></thead>
          <tbody>{items.map(it => editing && editLineId === it.id
            ? <tr key={it.id}><td colSpan={8} style={{background:"#FFF8F2", padding:12}}>
                <RequiLineForm db={db} currentUser={currentUser} materials={materials} initial={it} submitLabel="Listo" wide
                  onSubmit={line => { setDraft(d => d.map(x => x.id === it.id ? {...x, ...line} : x)); setEditLineId(null); }} onCancel={() => setEditLineId(null)}/>
              </td></tr>
            : <tr key={it.id}>
                <td style={{fontWeight:600}}>{it.name}</td>
                <td className="num" style={{whiteSpace:"nowrap"}}><strong>{it.qty}</strong> {it.unit}</td>
                <td style={{whiteSpace:"nowrap", color:"#B75A17"}}>{it.neededBy ? fmtDay(it.neededBy) : "—"}</td>
                <td style={{color:"#777"}}>{it.notes || "—"}</td>
                <td style={{fontSize:11, color:"#7A5C2E"}}>{partidaLabel(it) || "—"}</td>
                <td style={{fontSize:12}}>
                  {it.purchased && <div style={{color:"#1F6FB8"}}>{it.eta ? `Llega aprox. ${fmtDay(it.eta)}` : "Comprado"}</div>}
                  {(it.deliveries || []).map((d, i) => <div key={i} style={{fontSize:11, color:d.status === "full" ? "#137A5A" : "#854F0B"}}>📦 {d.status === "full" ? "Completa" : "Parcial"} · {fmtDateTime(d.at)} · {d.by}{d.note ? ` — ${d.note}` : ""}</div>)}
                  {!editing && deliveringId === it.id && <DeliveryForm onCancel={() => setDeliveringId(null)}
                    onSave={async (status, note) => { if (await recordDelivery(currentUser, db, requi.id, it.id, status, note)) setDeliveringId(null); }}/>}
                </td>
                <td><StatusChip meta={ITEM_STATUS[itemStatus(it)]}/></td>
                <td style={{whiteSpace:"nowrap", textAlign:"right"}}>
                  {editing && <>
                    <button onClick={() => { setAdding(false); setEditLineId(it.id); }} style={{background:"#f5f5f5", border:"none", borderRadius:8, padding:"6px 10px", fontSize:12, cursor:"pointer"}}>Editar</button>
                    <button aria-label="Quitar" onClick={() => setDraft(d => d.filter(x => x.id !== it.id))} style={{background:"none", border:"none", color:"#C0392B", fontSize:16, cursor:"pointer"}}>✕</button>
                  </>}
                  {!editing && it.purchased && it.deliveryStatus !== "full" && deliveringId !== it.id && <button onClick={() => setDeliveringId(it.id)} style={{background:"#E1F5EE", color:"#137A5A", border:"1.5px solid #A0D9C5", borderRadius:8, padding:"6px 10px", fontSize:12, fontWeight:700, cursor:"pointer"}}>📦 Entrega</button>}
                </td>
              </tr>)}</tbody>
        </table>}
        {!isDesktop && items.map(it => {
          if (editing && editLineId === it.id) return <div key={it.id} style={{border:"1.5px solid #F0B584", borderRadius:12, padding:12, marginBottom:10}}>
            <RequiLineForm db={db} currentUser={currentUser} materials={materials} initial={it} submitLabel="Listo"
              onSubmit={line => { setDraft(d => d.map(x => x.id === it.id ? {...x, ...line} : x)); setEditLineId(null); }} onCancel={() => setEditLineId(null)}/>
          </div>;
          const ist = itemStatus(it);
          return <div key={it.id} style={{borderBottom:"0.5px solid #eee", padding:"12px 0"}}>
            <div style={{display:"flex", gap:10, alignItems:"flex-start"}}>
              <div style={{flex:1, minWidth:0}}>
                <div style={{fontSize:14, fontWeight:600, color:"#1a1a1a"}}>{it.name}</div>
                <div style={{fontSize:13, color:"#333", marginTop:2}}><strong>{it.qty} {it.unit}</strong>{it.neededBy ? <span style={{color:"#B75A17"}}> · se necesita {fmtDay(it.neededBy)}</span> : ""}</div>
                {it.notes && <div style={{fontSize:12, color:"#888", marginTop:2}}>{it.notes}</div>}
                {partidaLabel(it) && <div style={{fontSize:11, color:"#7A5C2E", marginTop:3}}>📁 {partidaLabel(it)}</div>}
                {!editing && it.purchased && <div style={{fontSize:12, color:"#1F6FB8", marginTop:4}}>🛒 Comprado{it.eta ? ` · llega aprox. ${fmtDay(it.eta)}` : ""}</div>}
                {!editing && (it.deliveries || []).map((d, i) => <div key={i} style={{fontSize:11, color:d.status === "full" ? "#137A5A" : "#854F0B", marginTop:3}}>
                  📦 {d.status === "full" ? "Entrega completa" : "Entrega parcial"} · {fmtDateTime(d.at)} · {d.by}{d.note ? ` — ${d.note}` : ""}
                </div>)}
              </div>
              {editing
                ? <div style={{display:"flex", gap:4}}>
                    <button onClick={() => { setAdding(false); setEditLineId(it.id); }} style={{background:"#f5f5f5", border:"none", borderRadius:8, padding:"6px 10px", fontSize:12, cursor:"pointer"}}>Editar</button>
                    <button onClick={() => setDraft(d => d.filter(x => x.id !== it.id))} style={{background:"none", border:"none", color:"#C0392B", fontSize:18, cursor:"pointer"}}>✕</button>
                  </div>
                : <StatusChip meta={ITEM_STATUS[ist]}/>}
            </div>
            {!editing && it.purchased && it.deliveryStatus !== "full" && deliveringId !== it.id && <button onClick={() => setDeliveringId(it.id)} style={{marginTop:8, background:"#E1F5EE", color:"#137A5A", border:"1.5px solid #A0D9C5", borderRadius:8, padding:"7px 12px", fontSize:12, fontWeight:700, cursor:"pointer"}}>📦 Registrar entrega</button>}
            {!editing && deliveringId === it.id && <DeliveryForm onCancel={() => setDeliveringId(null)}
              onSave={async (status, note) => { if (await recordDelivery(currentUser, db, requi.id, it.id, status, note)) setDeliveringId(null); }}/>}
          </div>;
        })}

        {editing && !adding && <button onClick={() => { setEditLineId(null); setAdding(true); }} style={{marginTop:12, width:"100%", padding:11, borderRadius:10, border:"1.5px dashed #F0B584", background:"#FFF8F2", color:"#B75A17", fontWeight:700, fontSize:13, cursor:"pointer"}}>+ Agregar material</button>}
        {editing && adding && <div style={{border:"1.5px solid #F0B584", borderRadius:12, padding:12, marginTop:12}}>
          <RequiLineForm db={db} currentUser={currentUser} materials={materials} submitLabel="Agregar" wide={isDesktop}
            onSubmit={line => { setDraft(d => [...d, {...line, id:newItemId()}]); setAdding(false); }} onCancel={() => setAdding(false)}/>
        </div>}
        </div>
        </div>
      </div>
      <div className="modal-sheet-bottom">
        {editing
          ? <div className="btn-row">
              <button className="btn-secondary" onClick={() => { setEditing(false); setEditLineId(null); setAdding(false); }}>Descartar</button>
              <button className="btn-primary" style={{background:"#E87A30"}} onClick={saveEdit}>{saving ? "Guardando…" : "Guardar cambios"}</button>
            </div>
          : <div style={isDesktop ? {display:"flex", justifyContent:"flex-end", gap:10} : undefined}>
              {canAuthorize && <button className="btn-primary" style={{background:"#8A6100", marginBottom:isDesktop ? 0 : 10}} onClick={() => setAuthorizing(true)}>✍️ Autorizar y enviar a Compras</button>}
              {canEdit && <div className="btn-row" style={{marginBottom:isDesktop ? 0 : 10}}>
                <button className="btn-red" style={{padding:11, fontSize:14}} onClick={handleCancelRequi}>Cancelar requi</button>
                <button className="btn-secondary" style={{padding:11, fontSize:14}} onClick={startEdit}>✏️ Modificar</button>
              </div>}
              <div className="btn-row">
                <button className="btn-secondary" onClick={onClose}>Cerrar</button>
                <button className="btn-primary" style={{background:"#E87A30"}} onClick={() => exportRequiPDF(requi, {mode:"construction"})}>📄 PDF</button>
              </div>
            </div>}
      </div>
    </div>
    {authorizing && <SignConfirmSheet db={db} storage={storage} currentUser={currentUser} color="#8A6100"
      title={`Autorizar ${requi.code}`} subtitle={`${requi.projectName} · creada por ${requi.createdBy}`}
      confirmLabel="✍️ Autorizar y enviar a Compras" onConfirm={url => authorizeRequi(currentUser, db, requi.id, url)} onClose={() => setAuthorizing(false)}>
      <div style={{fontSize:12, color:"#666"}}>Al firmar autorizas {(requi.items || []).length === 1 ? "el material" : `los ${(requi.items || []).length} materiales`} de esta requi.</div>
    </SignConfirmSheet>}
  </div>;
}
