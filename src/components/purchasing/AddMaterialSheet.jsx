import { useState } from "react";
import { PURCHASE_UNITS, PURCHASE_CATEGORIES } from "../../lib/purchasingData";
import { addMaterial } from "../../lib/purchasingHelpers";

/* Adds a material that has never been ordered before to the shared catalog, so next time it
   shows up in the search for everyone. If the name already exists (ignoring accents/case),
   the existing one is used instead of creating a duplicate. */
export function AddMaterialSheet({db, currentUser, materials, initialName, onAdded, onClose}) {
  const [name, setName] = useState((initialName || "").toUpperCase());
  const [unit, setUnit] = useState("PZA");
  const [category, setCategory] = useState("Otros");
  const [saving, setSaving] = useState(false);
  const valid = name.trim().length > 1;

  async function handleSave() {
    if (!valid || saving) return;
    setSaving(true);
    const m = await addMaterial(currentUser, db, materials, {name, unit, category});
    setSaving(false);
    if (m) onAdded(m);
  }

  return <div className="modal-overlay" onClick={onClose} style={{zIndex:10001}}>
    <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{height:"auto", maxHeight:"92vh", borderRadius:20}}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div className="modal-title">Nuevo material</div>
        <div className="modal-sub">Se agrega al catálogo para que aparezca en la búsqueda de todos.</div>
        <div className="field"><label>Nombre del material</label><input value={name} autoFocus onChange={e => setName(e.target.value.toUpperCase())} placeholder="ej. MORTERO"/></div>
        <div className="field"><label>Unidad en que se pide</label>
          <select value={unit} onChange={e => setUnit(e.target.value)}>{PURCHASE_UNITS.map(u => <option key={u} value={u}>{u}</option>)}</select>
        </div>
        <div className="field"><label>Categoría</label>
          <select value={category} onChange={e => setCategory(e.target.value)}>{PURCHASE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</select>
        </div>
      </div>
      <div className="modal-sheet-bottom">
        <div className="btn-row">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} style={{background:"#E87A30", opacity:valid ? 1 : 0.5}}>{saving ? "Guardando…" : "Agregar"}</button>
        </div>
      </div>
    </div>
  </div>;
}
