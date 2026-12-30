import { useState } from "react";
import { PURCHASE_UNITS, PARTIDAS } from "../../lib/purchasingData";
import { MaterialPicker } from "./MaterialPicker";
import { AddMaterialSheet } from "./AddMaterialSheet";

const EMPTY = {materialId:"", name:"", unit:"PZA", qty:"", notes:"", neededBy:"", partida:"", subpartida:""};

/* One requi line: material (type-ahead), quantity, unit (pre-filled from the catalog but
   changeable), partida + subpartida (both required; kept for the next line, since a batch of
   materials usually belongs to the same work area),
   what it's for, and the date it's needed by. Used for the shopping list and
   when editing a requi that Compras hasn't touched yet. */
export function RequiLineForm({db, currentUser, materials, initial, submitLabel, onSubmit, onCancel, wide = false}) {
  const [line, setLine] = useState({...EMPTY, ...(initial || {}), qty:initial?.qty ?? ""});
  const [addingMaterial, setAddingMaterial] = useState(null);
  const [saving, setSaving] = useState(false);

  /* The typed text only counts as a material once it matches a catalog entry — picked from
     the list, or typed out exactly. Otherwise the line could carry a misspelled one-off. */
  const exact = materials.find(m => m.name.toLowerCase() === line.name.trim().toLowerCase());
  const materialOk = !!(line.materialId || exact);
  const valid = materialOk && Number(line.qty) > 0 && line.unit && line.partida && line.subpartida;
  const subs = (PARTIDAS.find(p => p.partida === line.partida) || {subs:[]}).subs;
  const missing = [!materialOk && "material", !(Number(line.qty) > 0) && "cantidad", !line.partida && "partida", line.partida && !line.subpartida && "subpartida"].filter(Boolean);
  const units = PURCHASE_UNITS.includes(line.unit) || !line.unit ? PURCHASE_UNITS : [line.unit, ...PURCHASE_UNITS];

  function pick(m) { setLine(l => ({...l, materialId:m.id, name:m.name, unit:m.unit || l.unit})); }

  async function handleSubmit() {
    if (!valid || saving) return;
    const final = line.materialId ? line : {...line, materialId:exact.id, name:exact.name};
    setSaving(true);
    await onSubmit(final);
    setSaving(false);
    if (!initial) setLine(l => ({...EMPTY, partida:l.partida, subpartida:l.subpartida}));
  }

  return <div>
    <div style={wide ? {display:"grid", gridTemplateColumns:"1fr 1fr 1fr", columnGap:12, alignItems:"end"} : undefined}>
    <div style={wide ? {gridColumn:"span 2", alignSelf:"start"} : undefined}>
    <MaterialPicker materials={materials} value={line.name} autoFocus={!!initial}
      onType={t => setLine(l => ({...l, name:t, materialId:""}))}
      onPick={pick} onAddNew={text => setAddingMaterial(text)}/>
    {line.name.trim() && !materialOk && <div style={{fontSize:11, color:"#B45309", marginTop:-6, marginBottom:10}}>Elige un material de la lista o agrégalo con "+ Nuevo".</div>}
    </div>
    <div style={{display:"flex", gap:10, ...(wide ? {alignSelf:"start", paddingTop:8} : {})}}>
      <div className="field" style={{flex:1, marginBottom:12}}><label>Cantidad</label>
        <input type="number" inputMode="decimal" min="0" step="any" value={line.qty} onChange={e => setLine(l => ({...l, qty:e.target.value}))} placeholder="0"/>
      </div>
      <div className="field" style={{flex:1, marginBottom:12}}><label>Unidad</label>
        <select value={line.unit} onChange={e => setLine(l => ({...l, unit:e.target.value}))}>{units.map(u => <option key={u} value={u}>{u}</option>)}</select>
      </div>
    </div>
    <div className="field" style={{marginBottom:12}}><label>Partida</label>
      <select value={line.partida} onChange={e => { const v = e.target.value; const opts = (PARTIDAS.find(p => p.partida === v) || {subs:[]}).subs; setLine(l => ({...l, partida:v, subpartida:opts.length === 1 ? opts[0] : ""})); }}>
        <option value="">Elegir partida…</option>
        {PARTIDAS.map(p => <option key={p.partida} value={p.partida}>{p.partida}</option>)}
        {line.partida && !PARTIDAS.some(p => p.partida === line.partida) && <option value={line.partida}>{line.partida}</option>}
      </select>
    </div>
    <div className="field" style={{marginBottom:12}}><label>Subpartida</label>
      <select value={line.subpartida} disabled={!line.partida} onChange={e => setLine(l => ({...l, subpartida:e.target.value}))}>
        <option value="">{line.partida ? "Elegir subpartida…" : "Elige la partida primero"}</option>
        {subs.map((sp, i) => <option key={sp + i} value={sp}>{sp}</option>)}
        {line.subpartida && !subs.includes(line.subpartida) && <option value={line.subpartida}>{line.subpartida}</option>}
      </select>
    </div>
    <div className="field" style={{marginBottom:12}}><label>¿Para qué se usa?</label>
      <input value={line.notes} onChange={e => setLine(l => ({...l, notes:e.target.value}))} placeholder="ej. Losa del 2º nivel, medida 3/8"/>
    </div>
    <div className="field" style={{marginBottom:14}}><label>Se necesita para</label>
      <input type="date" value={line.neededBy} onChange={e => setLine(l => ({...l, neededBy:e.target.value}))}/>
    </div>
    </div>
    <div className="btn-row">
      {onCancel && <button className="btn-secondary" style={{padding:11, fontSize:14}} onClick={onCancel}>Cancelar</button>}
      <button className="btn-primary" style={{padding:11, fontSize:14, background:"#E87A30", opacity:valid ? 1 : 0.5}} onClick={handleSubmit}>{saving ? "Guardando…" : submitLabel}</button>
    </div>
    {line.name.trim() && missing.length > 0 && <div style={{fontSize:11, color:"#999", marginTop:6, textAlign:"center"}}>Falta: {missing.join(", ")}</div>}

    {addingMaterial !== null && <AddMaterialSheet db={db} currentUser={currentUser} materials={materials} initialName={addingMaterial}
      onAdded={m => { pick(m); setAddingMaterial(null); }} onClose={() => setAddingMaterial(null)}/>}
  </div>;
}
