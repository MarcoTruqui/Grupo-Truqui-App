import { useState, useEffect } from "react";
import { StatusChip } from "./StatusChip";
import { ProviderSheet } from "./ProviderSheet";
import { CreateOcSheet } from "./CreateOcSheet";
import { SignatureStamp } from "./SignatureBox";
import { ComprasItemsTable } from "./ComprasItemsTable";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { requiStatus, itemStatus, REQUI_STATUS, ITEM_STATUS, fmtDay, fmtDateTime, fmtMoney, lineSubtotal, totalsOf, ocGroups, saveComprasRequi, markRequiSeen, comprasNeedsAttention, ocDocOf, cancelOcDoc, partidaLabel } from "../../lib/purchasingHelpers";
import { exportRequiPDF } from "../../lib/purchasingExportPDF";

const T = "#0D9DA7";

function editFrom(it) {
  return {providerId:it.providerId || "", providerName:it.providerName || "", unitPrice:it.unitPrice == null ? "" : String(it.unitPrice), purchased:!!it.purchased, eta:it.eta || "", ocNumber:it.ocNumber || "", ocManual:!!it.ocManual};
}
function cleanOc(v) { return (v || "").toUpperCase().replace(/\s+/g, "").trim(); }

/* Compras' view of one requi: who sent it, from which project and when; then per line pick
   the provider and the price per unit. Saving gives each provider its own OC number
   automatically; Compras can type a different OC on any line to override it (clearing the
   field goes back to automatic). Then each OC is created: choose the buying company + sign
   (CreateOcSheet), which locks its lines. Only then can its lines be ticked "Comprado"
   (+ expected arrival date). Delivery reports from the site show up
   live on each line. */
export function ComprasRequiSheet({db, storage, currentUser, requi, providers, allRequis = [], onClose}) {
  const [edits, setEdits] = useState(() => Object.fromEntries((requi.items || []).map(it => [it.id, editFrom(it)])));
  const [saving, setSaving] = useState(false);
  const [newProviderFor, setNewProviderFor] = useState(null);
  const [bulkProvider, setBulkProvider] = useState("");
  const [resync, setResync] = useState(false);
  const [creatingOc, setCreatingOc] = useState(null);
  const isDesktop = useIsDesktop();

  useEffect(() => {
    if (comprasNeedsAttention(requi)) markRequiSeen(db, requi.id, "compras");
  }, [db, requi]);

  /* After a save, reload the form from what was stored, so the OC numbers that were just
     assigned automatically appear in their boxes. */
  useEffect(() => {
    /* Wait for the saved version to arrive (its comprasUpdatedAt differs from the one before
       saving) — reloading from the not-yet-updated requi would wipe what was just typed. */
    if (!resync || (requi.comprasUpdatedAt || "") === resync.prev) return;
    setEdits(Object.fromEntries((requi.items || []).map(it => [it.id, editFrom(it)])));
    setResync(false);
  }, [requi, resync]);

  const items = requi.items || [];
  const st = requiStatus(requi);
  const readOnly = !!requi.cancelled;
  const get = it => edits[it.id] || editFrom(it);
  const priceOf = v => v === "" || v == null ? null : Number(v);
  const sameEdit = (a, b) => a.providerId === b.providerId && a.purchased === b.purchased && a.eta === b.eta && priceOf(a.unitPrice) === priceOf(b.unitPrice) && a.ocManual === b.ocManual && (!a.ocManual || cleanOc(a.ocNumber) === cleanOc(b.ocNumber));
  const dirty = items.some(it => !sameEdit(get(it), editFrom(it)));
  const previewItems = items.map(it => ({...it, unitPrice:get(it).unitPrice === "" ? null : Number(get(it).unitPrice)}));
  const totals = totalsOf(previewItems);
  const sortedProviders = [...providers].sort((a, b) => a.name.localeCompare(b.name));

  function setEdit(id, patch) { setEdits(e => ({...e, [id]:{...(e[id] || editFrom(items.find(i => i.id === id))), ...patch}})); }
  function chooseProvider(id, providerId) {
    if (providerId === "__new") { setNewProviderFor(id); return; }
    const p = providers.find(x => x.id === providerId);
    const cur = get(items.find(i => i.id === id));
    setEdit(id, {providerId:providerId, providerName:p ? p.name : "", ...(providerId ? {} : {purchased:false}), ...(cur.ocManual ? {} : {ocNumber:""})});
  }
  function backToAuto(it) {
    setEdit(it.id, {ocManual:false, ocNumber:get(it).providerId === it.providerId && !it.ocManual ? (it.ocNumber || "") : ""});
  }
  function applyBulk(providerId) {
    if (providerId === "__new") { setNewProviderFor("__bulk"); return; }
    const p = providers.find(x => x.id === providerId);
    if (p) applyBulkWith(p);
    setBulkProvider("");
  }
  function applyBulkWith(p) {
    setEdits(e => {
      const next = {...e};
      items.forEach(it => { if (!get(it).providerId && !ocDocOf(requi, it.ocNumber)) next[it.id] = {...get(it), providerId:p.id, providerName:p.name}; });
      return next;
    });
  }

  async function handleSave() {
    /* A manual OC that another provider already uses (in this requi or another requi of the
       same project) is almost always a typo — warn, but let Compras keep it. */
    const clashes = [];
    items.forEach(it => {
      const e = get(it);
      if (!e.ocManual || !cleanOc(e.ocNumber)) return;
      const oc = cleanOc(e.ocNumber);
      const sameReq = items.find(o => o.id !== it.id && get(o).providerId && get(o).providerId !== e.providerId && cleanOc(get(o).ocManual ? get(o).ocNumber : o.ocNumber) === oc);
      const other = allRequis.find(r => r.id !== requi.id && r.projectId === requi.projectId && (r.items || []).some(o => o.ocNumber === oc && o.providerId !== e.providerId));
      if (sameReq || other) clashes.push(`${oc} (${other ? other.code : requi.code})`);
    });
    if (clashes.length && !confirm(`Estas órdenes de compra ya se usan con otro proveedor: ${[...new Set(clashes)].join(", ")}. ¿Guardar así?`)) return;
    const missingPrice = items.filter(it => get(it).providerId && get(it).unitPrice === "");
    if (missingPrice.length && !confirm(`${missingPrice.length} material${missingPrice.length === 1 ? " tiene" : "es tienen"} proveedor pero sin precio. ¿Guardar así?`)) return;
    setSaving(true);
    const ok = await saveComprasRequi(currentUser, db, requi.id, edits);
    setSaving(false);
    if (ok) setResync({prev:requi.comprasUpdatedAt || ""});
    return ok;
  }
  function startCreateOc(g) {
    if (dirty) { alert("Primero guarda los cambios."); return; }
    setCreatingOc(g.ocNumber);
  }
  async function handleCancelOc(g) {
    if (!confirm(`¿Cancelar la orden ${g.ocNumber}? Sus materiales se desbloquean para corregirlos y los que estaban marcados como comprados vuelven a pendientes. Después la puedes crear y firmar de nuevo.`)) return;
    if (await cancelOcDoc(currentUser, db, requi.id, g.ocNumber)) setResync({prev:requi.comprasUpdatedAt || ""});
  }
  function handleClose() {
    if (dirty && !confirm("Tienes cambios sin guardar. ¿Salir sin guardar?")) return;
    onClose();
  }

  /* The same blocks are used on both layouts: stacked on phones, table + side column on computers. */
  const stampsBlock = requi.authStatus && <div style={{display:"flex", gap:8, marginBottom:12}}>
          <SignatureStamp label="Elaboró" name={requi.createdBy} at={fmtDateTime(requi.createdAt)} url={requi.createdSignatureUrl}/>
          <SignatureStamp label="Autorizó" name={requi.authorizedBy} at={fmtDateTime(requi.authorizedAt)} url={requi.authSignatureUrl}/>
        </div>;
  const cancelledNote = readOnly && <div style={{fontSize:12, color:"#A32D2D", background:"#FCEBEB", borderRadius:10, padding:"8px 12px", marginBottom:12}}>Cancelada por {requi.cancelledBy} · {fmtDateTime(requi.cancelledAt)}</div>;
  const bulkBlock = !readOnly && items.some(it => !get(it).providerId) && <div className="field" style={isDesktop ? {marginBottom:10, display:"flex", alignItems:"center", gap:10} : {marginBottom:12}}>
          <label style={isDesktop ? {margin:0, whiteSpace:"nowrap"} : undefined}>Asignar proveedor a los que no tienen</label>
          <select value={bulkProvider} onChange={e => applyBulk(e.target.value)} style={isDesktop ? {width:260, padding:"7px 10px", fontSize:13} : undefined}>
            <option value="">Elegir…</option>
            {sortedProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="__new">+ Nuevo proveedor…</option>
          </select>
        </div>;
  const totalsBlock = <div style={{background:"#E6F7F8", borderRadius:12, padding:"10px 14px", fontSize:13, marginTop:6}}>
          <div style={{display:"flex", justifyContent:"space-between"}}><span style={{color:"#555"}}>Subtotal</span><span>{fmtMoney(totals.subtotal)}</span></div>
          <div style={{display:"flex", justifyContent:"space-between"}}><span style={{color:"#555"}}>IVA 16%</span><span>{fmtMoney(totals.iva)}</span></div>
          <div style={{display:"flex", justifyContent:"space-between", fontWeight:800, fontSize:15, marginTop:4, borderTop:"1px solid #BFE3E6", paddingTop:4}}><span>Total</span><span>{fmtMoney(totals.total)}</span></div>
        </div>;
  const ocBlock = ocGroups(requi).filter(g => g.ocNumber).length > 0 && <div style={{marginTop:16}}>
          <div className="section-label">Órdenes de compra</div>
          {ocGroups(requi).filter(g => g.ocNumber).map(g => {
            const doc = ocDocOf(requi, g.ocNumber);
            const smallBtn = {background:"#f5f5f5", border:"0.5px solid rgba(0,0,0,0.12)", borderRadius:8, padding:"6px 10px", fontSize:12, cursor:"pointer", whiteSpace:"nowrap"};
            return <div key={g.key} style={{padding:"10px 12px", border:`${doc ? 1.5 : 0.5}px solid ${doc ? "#9ED8DC" : "rgba(0,0,0,0.1)"}`, borderRadius:10, marginBottom:8, background:doc ? "#F4FBFB" : "#fff"}}>
              <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", gap:8}}>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:13, fontWeight:800, color:T}}>{g.ocNumber} {doc
                    ? <span style={{fontSize:10, fontWeight:700, background:"#E1F5EE", color:"#137A5A", padding:"2px 7px", borderRadius:20, marginLeft:4}}>✓ Firmada · {doc.company.code}</span>
                    : <span style={{fontSize:10, fontWeight:700, background:"#F1F1F4", color:"#666", padding:"2px 7px", borderRadius:20, marginLeft:4}}>Borrador</span>}</div>
                  <div style={{fontSize:12, color:"#555"}}>{g.providerName} · {g.items.length} material{g.items.length === 1 ? "" : "es"} · {fmtMoney(g.total)}</div>
                  {doc && <div style={{fontSize:11, color:"#888", marginTop:2}}>Firmó {doc.signedBy} · {fmtDateTime(doc.signedAt)}</div>}
                </div>
                <button onClick={() => exportRequiPDF(requi, {mode:"compras", providers, ocKey:g.key})} style={smallBtn}>📄 PDF</button>
              </div>
              {!readOnly && <div style={{display:"flex", gap:8, marginTop:8}}>
                {!doc && <button onClick={() => startCreateOc(g)} style={{flex:1, background:T, color:"#fff", border:"none", borderRadius:8, padding:"8px 10px", fontSize:13, fontWeight:700, cursor:"pointer"}}>✍️ Crear orden de compra</button>}
                {doc && <button onClick={() => handleCancelOc(g)} style={{...smallBtn, color:"#A32D2D", background:"#FCEBEB", border:"1px solid #F09595"}}>Cancelar OC</button>}
              </div>}
            </div>;
          })}
          {dirty && <div style={{fontSize:11, color:"#B45309"}}>Guarda los cambios para actualizar las órdenes de compra.</div>}
        </div>;

  return <div className="modal-overlay" onClick={handleClose}>
    <div className="modal-sheet wide-sheet" onClick={e => e.stopPropagation()}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
          {isDesktop
            ? <div style={{display:"flex", alignItems:"baseline", gap:14, flexWrap:"wrap"}}>
                <div className="modal-title" style={{marginBottom:0}}>{requi.code} · {requi.projectName}</div>
                <div style={{fontSize:12, color:"#777"}}>
                  Enviada por {requi.createdBy} · {fmtDateTime(requi.createdAt)}
                  {requi.editedAt && <span style={{color:"#B75A17"}}> · Modificada por {requi.editedBy} {fmtDateTime(requi.editedAt)}</span>}
                  {requi.comprasUpdatedAt && ` · Guardado por ${requi.comprasUpdatedBy} ${fmtDateTime(requi.comprasUpdatedAt)}`}
                </div>
              </div>
            : <div className="modal-title">{requi.code}</div>}
          <StatusChip meta={REQUI_STATUS[st]}/>
        </div>
        {isDesktop ? <div className="desk-split" style={{marginTop:10}}>
          <div style={{minWidth:0}}>
            {cancelledNote}
            {bulkBlock}
            <ComprasItemsTable requi={requi} items={items} get={get} setEdit={setEdit} chooseProvider={chooseProvider} backToAuto={backToAuto} sortedProviders={sortedProviders} readOnly={readOnly}/>
          </div>
          <div className="desk-side">
            {totalsBlock}
            {ocBlock}
            {stampsBlock && <div style={{marginTop:16}}>{stampsBlock}</div>}
          </div>
        </div> : <>
        <div style={{background:"#f6f6f6", borderRadius:12, padding:"10px 12px", margin:"8px 0 14px", fontSize:13, lineHeight:1.6}}>
          <div><span style={{color:"#888"}}>Proyecto:</span> <strong>{requi.projectName}</strong></div>
          <div><span style={{color:"#888"}}>Enviada por:</span> {requi.createdBy}</div>
          <div><span style={{color:"#888"}}>Fecha:</span> {fmtDateTime(requi.createdAt)}</div>
          {requi.editedAt && <div style={{fontSize:11, color:"#B75A17"}}>Modificada por {requi.editedBy} · {fmtDateTime(requi.editedAt)}</div>}
          {requi.comprasUpdatedAt && <div style={{fontSize:11, color:"#888"}}>Último guardado de Compras: {requi.comprasUpdatedBy} · {fmtDateTime(requi.comprasUpdatedAt)}</div>}
        </div>
        {stampsBlock}
        {cancelledNote}

        {bulkBlock}

        {items.map(it => {
          const e = get(it);
          const doc = ocDocOf(requi, it.ocNumber);
          const ist = itemStatus({...it, ...e, unitPrice:undefined});
          return <div key={it.id} style={{border:"0.5px solid rgba(0,0,0,0.1)", borderRadius:12, padding:12, marginBottom:10, background:"#fff"}}>
            <div style={{display:"flex", gap:8, justifyContent:"space-between", alignItems:"flex-start"}}>
              <div style={{flex:1, minWidth:0}}>
                <div style={{fontSize:14, fontWeight:600}}>{it.name}</div>
                <div style={{fontSize:13, marginTop:2}}><strong>{it.qty} {it.unit}</strong>{it.neededBy ? <span style={{color:"#B75A17"}}> · se necesita {fmtDay(it.neededBy)}</span> : ""}</div>
                {it.notes && <div style={{fontSize:12, color:"#888", marginTop:2}}>{it.notes}</div>}
                {partidaLabel(it) && <div style={{fontSize:11, color:"#7A5C2E", marginTop:3}}>📁 {partidaLabel(it)}</div>}
              </div>
              <div style={{textAlign:"right"}}>
                <StatusChip meta={ITEM_STATUS[ist]}/>
                {it.ocNumber && <div style={{fontSize:11, fontWeight:800, color:T, marginTop:4}}>{it.ocNumber}</div>}
              </div>
            </div>

            {!readOnly && doc && <div style={{fontSize:12, color:T, background:"#E6F7F8", borderRadius:8, padding:"7px 10px", marginTop:10}}>
              🔒 <strong>{it.ocNumber}</strong> firmada · {doc.company.code} · {it.providerName} · {fmtMoney(it.unitPrice)} c/u
              <div style={{fontSize:11, color:"#5B9EA3", marginTop:2}}>Para cambiar proveedor o precio, cancela la orden de compra abajo.</div>
            </div>}
            {!readOnly && <>
              {!doc && <>
              <div style={{display:"flex", gap:8, marginTop:10}}>
                <div className="field" style={{flex:3, marginBottom:8}}><label>Proveedor</label>
                  <select value={e.providerId} onChange={ev => chooseProvider(it.id, ev.target.value)} style={{padding:"9px 10px", fontSize:14}}>
                    <option value="">Sin asignar</option>
                    {sortedProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    {e.providerId && !providers.some(p => p.id === e.providerId) && <option value={e.providerId}>{e.providerName}</option>}
                    <option value="__new">+ Nuevo proveedor…</option>
                  </select>
                </div>
                <div className="field" style={{flex:2, marginBottom:8}}><label>Precio unit.</label>
                  <input type="number" inputMode="decimal" min="0" step="any" value={e.unitPrice} onChange={ev => setEdit(it.id, {unitPrice:ev.target.value})} placeholder="$0.00" style={{padding:"9px 10px", fontSize:14}}/>
                </div>
              </div>
              <div className="field" style={{marginBottom:8}}>
                <label style={{display:"flex", justifyContent:"space-between"}}>
                  <span>Orden de compra {e.ocManual ? <span style={{color:"#B75A17", textTransform:"none", letterSpacing:0}}>· manual</span> : <span style={{color:"#aaa", textTransform:"none", letterSpacing:0}}>· automática</span>}</span>
                  {e.ocManual && <span onClick={() => backToAuto(it)} style={{color:T, cursor:"pointer", textTransform:"none", letterSpacing:0}}>Volver a automática</span>}
                </label>
                <input value={e.ocNumber} disabled={!e.providerId} onChange={ev => { const v = ev.target.value.toUpperCase(); setEdit(it.id, {ocNumber:v, ocManual:v.trim() !== ""}); }}
                  placeholder={e.providerId ? "Automática (se asigna al guardar)" : "Asigna proveedor primero"} style={{padding:"9px 10px", fontSize:14, ...(e.ocManual ? {borderColor:"#F0B584", background:"#FFF8F2"} : {})}}/>
              </div>
              {e.unitPrice !== "" && <div style={{fontSize:12, color:"#555", marginBottom:8}}>Importe: <strong>{fmtMoney(lineSubtotal({qty:it.qty, unitPrice:e.unitPrice}))}</strong> <span style={{color:"#aaa"}}>+ IVA</span></div>}
              </>}
              <div style={{display:"flex", gap:8, alignItems:"flex-end", marginTop:doc ? 8 : 0}}>
                <label onClick={() => { if (!doc) alert("Primero crea y firma la orden de compra de este material (abajo, en Órdenes de compra)."); }} style={{flex:1, display:"flex", alignItems:"center", gap:8, padding:"9px 10px", borderRadius:10, border:`1.5px solid ${e.purchased ? "#8FC0EE" : "#e8e8e8"}`, background:e.purchased ? "#E6F1FB" : "#fafafa", cursor:"pointer", fontSize:13, fontWeight:600, color:e.purchased ? "#1F6FB8" : doc ? "#666" : "#bbb"}}>
                  <input type="checkbox" checked={e.purchased} disabled={!doc} onChange={ev => setEdit(it.id, {purchased:ev.target.checked})} style={{width:18, height:18}}/>
                  Comprado{doc ? ` (${doc.company.code})` : ""}
                </label>
                <div className="field" style={{flex:1, marginBottom:0}}><label>Llegada estimada</label>
                  <input type="date" value={e.eta} onChange={ev => setEdit(it.id, {eta:ev.target.value})} style={{padding:"8px 10px", fontSize:14}}/>
                </div>
              </div>
            </>}
            {readOnly && it.providerName && <div style={{fontSize:12, color:"#555", marginTop:6}}>{it.providerName}{it.unitPrice != null ? ` · ${fmtMoney(it.unitPrice)} c/u` : ""}</div>}

            {(it.deliveries || []).map((d, i) => <div key={i} style={{fontSize:12, marginTop:8, padding:"6px 10px", borderRadius:8, background:d.status === "full" ? "#E1F5EE" : "#FAEEDA", color:d.status === "full" ? "#137A5A" : "#854F0B"}}>
              📦 <strong>{d.status === "full" ? "Entrega completa" : "Entrega parcial"}</strong> · {fmtDateTime(d.at)} · {d.by}{d.note ? <div style={{marginTop:2}}>{d.note}</div> : ""}
            </div>)}
          </div>;
        })}

        {totalsBlock}

        {ocBlock}
        </>}
      </div>
      <div className="modal-sheet-bottom">
        <div className="btn-row">
          <button className="btn-secondary" onClick={() => { if (dirty) alert("Guarda los cambios primero para que el PDF los incluya."); else exportRequiPDF(requi, {mode:"compras", providers}); }}>📄 PDF</button>
          {!readOnly
            ? <button className="btn-primary" style={{background:T, opacity:dirty ? 1 : 0.6}} onClick={handleSave}>{saving ? "Guardando…" : dirty ? "Guardar" : "Guardado ✓"}</button>
            : <button className="btn-primary" style={{background:T}} onClick={onClose}>Cerrar</button>}
        </div>
      </div>
    </div>

    {creatingOc && (() => {
      const g = ocGroups(requi).find(x => x.ocNumber === creatingOc);
      return g ? <CreateOcSheet db={db} storage={storage} currentUser={currentUser} requi={requi} group={g}
        onClose={created => { setCreatingOc(null); if (created) setResync({prev:requi.comprasUpdatedAt || ""}); }}/> : null;
    })()}
    {newProviderFor && <ProviderSheet db={db} currentUser={currentUser} providers={providers}
      onSaved={p => { if (newProviderFor === "__bulk") applyBulkWith(p); else setEdit(newProviderFor, {providerId:p.id, providerName:p.name}); setNewProviderFor(null); }}
      onClose={() => setNewProviderFor(null)}/>}
  </div>;
}
