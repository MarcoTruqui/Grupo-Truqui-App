import { useState } from "react";
import { StatusChip } from "./StatusChip";
import { arrivalRows, ITEM_STATUS, fmtDay, fmtDateTime, normalizeText, partidaLabel } from "../../lib/purchasingHelpers";
import { exportArrivalsPDF } from "../../lib/purchasingExportPDF";

const STATUS_FILTERS = [
  ["all", "Todos"],
  ["toBuy", "Por comprar"],
  ["purchased", "Comprado / por llegar"],
  ["partial", "Entrega parcial"],
  ["delivered", "Entregado"],
];
function matchesStatus(row, f) {
  if (f === "all") return true;
  if (f === "toBuy") return row.status === "pending" || row.status === "quoted";
  return row.status === f;
}

/* Every requi line (cancelled requis excluded), filterable by status, project, provider,
   expected-arrival date range and text, then exportable as a PDF grouped by arrival date.
   showProject: true in the Compras portal (all projects), false inside one construction project. */
export function ArrivalsReport({requis, projects = [], showProject}) {
  const [status, setStatus] = useState("all");
  const [projectId, setProjectId] = useState("");
  const [provider, setProvider] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");

  const all = arrivalRows(requis);
  const providerNames = [...new Set(all.map(r => r.providerName).filter(Boolean))].sort();
  const projectOpts = projects.length ? projects : [...new Map(all.map(r => [r.projectId, {id:r.projectId, name:r.projectName}])).values()];
  const words = normalizeText(q).split(/\s+/).filter(Boolean);
  const rows = all
    .filter(r => matchesStatus(r, status))
    .filter(r => !projectId || r.projectId === projectId)
    .filter(r => !provider || r.providerName === provider)
    .filter(r => (!from && !to) || (r.eta && (!from || r.eta >= from) && (!to || r.eta <= to)))
    .filter(r => !words.length || words.every(w => normalizeText(`${r.name} ${r.requiCode} ${r.ocNumber} ${r.notes} ${r.partida} ${r.subpartida}`).includes(w)))
    .sort((a, b) => (a.eta || "9999").localeCompare(b.eta || "9999") || a.name.localeCompare(b.name));

  function summary() {
    const parts = [];
    if (projectId) parts.push(projectOpts.find(p => p.id === projectId)?.name || "");
    else if (!showProject && all[0]) parts.push(all[0].projectName);
    if (status !== "all") parts.push(STATUS_FILTERS.find(([k]) => k === status)[1]);
    if (provider) parts.push(provider);
    if (from || to) parts.push(`Llegada ${from ? fmtDay(from) : "…"} — ${to ? fmtDay(to) : "…"}`);
    if (q.trim()) parts.push(`"${q.trim()}"`);
    return parts.filter(Boolean).join(" · ");
  }
  const anyFilter = status !== "all" || projectId || provider || from || to || q;

  return <div>
    <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10}}>
      <div style={{fontSize:16, fontWeight:700}}>📦 Reporte de llegadas</div>
      <button onClick={() => exportArrivalsPDF(rows, summary(), showProject && !projectId)} style={{background:"#E87A30", color:"#fff", border:"none", borderRadius:8, padding:"7px 12px", fontSize:12, fontWeight:700, cursor:"pointer"}}>📄 Exportar PDF</button>
    </div>

    <div className="filter-row">
      {STATUS_FILTERS.map(([k, l]) => <div key={k} className="filter-pill" onClick={() => setStatus(k)} style={status === k ? {borderColor:"#E87A30", background:"#FDEEE3", color:"#B75A17"} : undefined}>{l}</div>)}
    </div>
    <div style={{background:"#fff", borderRadius:12, padding:"12px 12px 0", marginBottom:14, border:"0.5px solid rgba(0,0,0,0.07)"}}>
      {showProject && <div className="field" style={{marginBottom:10}}><select value={projectId} onChange={e => setProjectId(e.target.value)} style={{padding:"9px 12px", fontSize:14}}>
        <option value="">Todos los proyectos</option>{projectOpts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select></div>}
      <div className="field" style={{marginBottom:10}}><select value={provider} onChange={e => setProvider(e.target.value)} style={{padding:"9px 12px", fontSize:14}}>
        <option value="">Todos los proveedores</option>{providerNames.map(p => <option key={p} value={p}>{p}</option>)}
      </select></div>
      <div style={{display:"flex", gap:8}}>
        <div className="field" style={{flex:1, marginBottom:10}}><label>Llegada desde</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} style={{padding:"8px 10px", fontSize:14}}/></div>
        <div className="field" style={{flex:1, marginBottom:10}}><label>Hasta</label><input type="date" value={to} onChange={e => setTo(e.target.value)} style={{padding:"8px 10px", fontSize:14}}/></div>
      </div>
      <div className="field" style={{marginBottom:10}}><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar material, REQ, OC o partida…" style={{padding:"9px 12px", fontSize:14}}/></div>
      {anyFilter && <div onClick={() => { setStatus("all"); setProjectId(""); setProvider(""); setFrom(""); setTo(""); setQ(""); }} style={{fontSize:12, color:"#E87A30", fontWeight:600, cursor:"pointer", paddingBottom:10}}>Quitar filtros</div>}
    </div>

    <div className="section-label">{rows.length} material{rows.length === 1 ? "" : "es"}</div>
    {rows.length === 0 && <div style={{textAlign:"center", color:"#aaa", fontSize:13, padding:20}}>Sin materiales con estos filtros.</div>}
    {rows.map(r => <div key={r.key} className="task-item" style={{cursor:"default", padding:12}}>
      <div style={{display:"flex", gap:10, justifyContent:"space-between", alignItems:"flex-start"}}>
        <div style={{flex:1, minWidth:0}}>
          <div style={{fontSize:13, fontWeight:600}}>{r.name}</div>
          <div style={{fontSize:12, color:"#333", marginTop:2}}><strong>{r.qty} {r.unit}</strong>{r.eta ? <span style={{color:"#1F6FB8"}}> · llega {fmtDay(r.eta)}</span> : <span style={{color:"#aaa"}}> · sin fecha estimada</span>}</div>
          <div style={{fontSize:11, color:"#888", marginTop:2}}>{[showProject ? r.projectName : "", r.requiCode, r.ocNumber, r.providerName].filter(Boolean).join(" · ")}</div>
          {partidaLabel(r) && <div style={{fontSize:11, color:"#7A5C2E", marginTop:2}}>📁 {partidaLabel(r)}</div>}
          {r.deliveries.map((d, i) => <div key={i} style={{fontSize:11, color:d.status === "full" ? "#137A5A" : "#854F0B", marginTop:2}}>📦 {d.status === "full" ? "Completa" : "Parcial"} · {fmtDateTime(d.at)} · {d.by}{d.note ? ` — ${d.note}` : ""}</div>)}
        </div>
        <StatusChip meta={ITEM_STATUS[r.status]}/>
      </div>
    </div>)}
  </div>;
}
