import { StatusChip } from "./StatusChip";
import { itemStatus, ITEM_STATUS, fmtDay, fmtDateTime, fmtMoney, lineSubtotal, ocDocOf, partidaLabel } from "../../lib/purchasingHelpers";

const T = "#0D9DA7";

/* Computer version of the line cards in ComprasRequiSheet: one row per material, same
   fields and rules. All state and handlers live in ComprasRequiSheet. */
export function ComprasItemsTable({requi, items, get, setEdit, chooseProvider, backToAuto, sortedProviders, readOnly}) {
  return <table className="desk-table" style={{tableLayout:"fixed"}}>
    <colgroup>{[22, 9, 14, 8, 9, 11, 16, 11].map((w, i) => <col key={i} style={{width:w + "%"}}/>)}</colgroup>
    <thead><tr>
      <th>Material</th><th>Cant. / para</th><th>Proveedor</th><th className="num">Precio unit.</th><th className="num">Importe</th><th>OC</th><th>Comprado / llegada</th><th>Estado</th>
    </tr></thead>
    <tbody>{items.map(it => {
      const e = get(it);
      const doc = ocDocOf(requi, it.ocNumber);
      const fixed = readOnly || !!doc;
      const price = fixed ? it.unitPrice : e.unitPrice;
      return <tr key={it.id}>
        <td>
          <div style={{fontWeight:600}}>{it.name}</div>
          {it.notes && <div style={{fontSize:12, color:"#777"}}>{it.notes}</div>}
          {partidaLabel(it) && <div style={{fontSize:11, color:"#7A5C2E"}}>{partidaLabel(it)}</div>}
          {(it.deliveries || []).map((d, i) => <div key={i} style={{fontSize:11, color:d.status === "full" ? "#137A5A" : "#854F0B"}}>📦 {d.status === "full" ? "Completa" : "Parcial"} · {fmtDateTime(d.at)} · {d.by}{d.note ? ` — ${d.note}` : ""}</div>)}
        </td>
        <td><strong>{it.qty} {it.unit}</strong>{it.neededBy && <div style={{fontSize:11, color:"#B75A17", whiteSpace:"nowrap"}}>{fmtDay(it.neededBy)}</div>}</td>
        <td>{fixed ? (it.providerName || "—") : <select aria-label="Proveedor" value={e.providerId} onChange={ev => chooseProvider(it.id, ev.target.value)}>
          <option value="">Sin asignar</option>
          {sortedProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          {e.providerId && !sortedProviders.some(p => p.id === e.providerId) && <option value={e.providerId}>{e.providerName}</option>}
          <option value="__new">+ Nuevo proveedor…</option>
        </select>}</td>
        <td className="num">{fixed ? (it.unitPrice != null ? fmtMoney(it.unitPrice) : "—") : <input aria-label="Precio unitario" type="number" inputMode="decimal" min="0" step="any" value={e.unitPrice} onChange={ev => setEdit(it.id, {unitPrice:ev.target.value})} placeholder="0.00" style={{textAlign:"right"}}/>}</td>
        <td className="num" style={{fontWeight:600}}>{price != null && price !== "" ? fmtMoney(lineSubtotal({qty:it.qty, unitPrice:price})) : "—"}</td>
        <td>{fixed
          ? <div style={{fontWeight:700, color:T}}>{doc ? "🔒 " : ""}{it.ocNumber || "—"}{doc && <div style={{fontSize:11, fontWeight:500, color:"#5B9EA3"}}>Firmada · {doc.company.code}</div>}</div>
          : <>
              <input aria-label="Orden de compra" value={e.ocNumber} disabled={!e.providerId} placeholder={e.providerId ? "Automática" : "—"}
                onChange={ev => { const v = ev.target.value.toUpperCase(); setEdit(it.id, {ocNumber:v, ocManual:v.trim() !== ""}); }}
                style={e.ocManual ? {borderColor:"#F0B584", background:"#FFF8F2"} : undefined}/>
              {e.ocManual && <div onClick={() => backToAuto(it)} style={{fontSize:11, color:T, cursor:"pointer", marginTop:2}}>Manual · volver a auto.</div>}
            </>}</td>
        <td>{readOnly ? (it.eta ? fmtDay(it.eta) : "—") : <div style={{display:"flex", alignItems:"center", gap:6}}>
          <span title={doc ? "Comprado" : "Primero crea y firma la orden de compra"} onClick={() => { if (!doc) alert("Primero crea y firma la orden de compra de este material (a la derecha, en Órdenes de compra)."); }}>
            <input aria-label="Comprado" type="checkbox" checked={e.purchased} disabled={!doc} onChange={ev => setEdit(it.id, {purchased:ev.target.checked})} style={{width:18, height:18, display:"block", pointerEvents:doc ? "auto" : "none", WebkitAppearance:"checkbox"}}/>
          </span>
          <input aria-label="Llegada estimada" type="date" value={e.eta} onChange={ev => setEdit(it.id, {eta:ev.target.value})} style={{minWidth:0, fontSize:12, padding:"6px 4px"}}/>
        </div>}</td>
        <td><StatusChip meta={ITEM_STATUS[itemStatus({...it, ...e, unitPrice:undefined})]}/></td>
      </tr>;
    })}</tbody>
  </table>;
}
