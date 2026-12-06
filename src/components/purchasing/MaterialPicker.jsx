import { useState } from "react";
import { searchMaterials } from "../../lib/purchasingHelpers";

/* Type-ahead over the material catalog: every word typed narrows the list. Picking a
   suggestion hands back the catalog material (so the unit can be pre-filled). When nothing
   matches, the user is pointed at the "+ Nuevo" button, pre-filled with what they typed. */
export function MaterialPicker({materials, value, onType, onPick, onAddNew, autoFocus}) {
  const [open, setOpen] = useState(false);
  const matches = searchMaterials(materials, value);
  const showList = open && value.trim().length > 0;

  return <div className="field" style={{marginBottom:12}}>
    <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:6}}>
      <label style={{margin:0}}>Material</label>
      <button type="button" onClick={() => onAddNew(value)} style={{background:"#E87A30", color:"#fff", border:"none", borderRadius:8, padding:"4px 10px", fontSize:12, fontWeight:700, cursor:"pointer"}}>+ Nuevo</button>
    </div>
    <input value={value} autoFocus={autoFocus} onChange={e => { onType(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Escribe para buscar… ej. cemento" autoComplete="off"/>
    {showList && <div style={{border:"1.5px solid #e8e8e8", borderTop:"none", borderRadius:"0 0 10px 10px", marginTop:-4, background:"#fff", overflow:"hidden"}}>
      {matches.map(m => (
        <div key={m.id} onClick={() => { onPick(m); setOpen(false); }} style={{padding:"10px 14px", borderTop:"0.5px solid #f0f0f0", cursor:"pointer", display:"flex", justifyContent:"space-between", gap:8}}>
          <span style={{fontSize:13, color:"#1a1a1a"}}>{m.name}</span>
          <span style={{fontSize:11, color:"#999", whiteSpace:"nowrap"}}>{m.unit}</span>
        </div>
      ))}
      {matches.length === 0 && <div style={{padding:"10px 14px", fontSize:12, color:"#888"}}>
        No está en el catálogo. <span onClick={() => onAddNew(value)} style={{color:"#E87A30", fontWeight:700, cursor:"pointer"}}>+ Agregar "{value.trim()}"</span>
      </div>}
    </div>}
  </div>;
}
