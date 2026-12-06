import { useState } from "react";

/* Report a delivery on one requi line: complete or partial, with an optional note
   (e.g. "llegaron 50 de 100 bultos"). */
export function DeliveryForm({onSave, onCancel}) {
  const [status, setStatus] = useState("full");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const valid = true;

  async function handleSave() {
    if (!valid || saving) return;
    setSaving(true);
    await onSave(status, note);
    setSaving(false);
  }

  const opt = (key, label, color, bg) => <div onClick={() => setStatus(key)} style={{flex:1, textAlign:"center", padding:"9px 0", borderRadius:10, fontSize:13, fontWeight:700, cursor:"pointer", border:`1.5px solid ${status === key ? color : "#e0e0e0"}`, background:status === key ? bg : "#fafafa", color:status === key ? color : "#888"}}>{label}</div>;

  return <div style={{marginTop:10, background:"#fafafa", borderRadius:12, padding:12}}>
    <div style={{display:"flex", gap:8, marginBottom:10}}>
      {opt("full", "✓ Completa", "#137A5A", "#E1F5EE")}
      {opt("partial", "◐ Parcial", "#854F0B", "#FAEEDA")}
    </div>
    <div className="field" style={{marginBottom:10}}>
      <textarea value={note} onChange={e => setNote(e.target.value)} placeholder={status === "partial" ? "Nota (opcional) — ej. llegaron 50 de 100 bultos" : "Nota (opcional)"} style={{minHeight:60}}/>
    </div>
    <div className="btn-row">
      <button className="btn-secondary" style={{padding:10, fontSize:13}} onClick={onCancel}>Cancelar</button>
      <button className="btn-green" style={{padding:10, fontSize:13, opacity:valid ? 1 : 0.5}} onClick={handleSave}>{saving ? "Guardando…" : "Guardar entrega"}</button>
    </div>
  </div>;
}
