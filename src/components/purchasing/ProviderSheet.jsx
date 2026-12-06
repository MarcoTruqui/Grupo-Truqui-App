import { useState } from "react";
import { addProvider, updateProvider } from "../../lib/purchasingHelpers";

/* Add a new provider, or edit one when `provider` is passed. */
export function ProviderSheet({db, currentUser, provider, providers, onSaved, onClose}) {
  const [name, setName] = useState(provider?.name || "");
  const [contact, setContact] = useState(provider?.contact || "");
  const [phone, setPhone] = useState(provider?.phone || "");
  const [saving, setSaving] = useState(false);
  const valid = name.trim().length > 1;

  async function handleSave() {
    if (!valid || saving) return;
    const dup = providers.find(p => p.id !== provider?.id && p.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (dup) { alert(`Ya existe un proveedor llamado "${dup.name}".`); return; }
    setSaving(true);
    let saved;
    if (provider) { await updateProvider(db, provider.id, {name:name.trim(), contact:contact.trim(), phone:phone.trim()}); saved = {...provider, name:name.trim()}; }
    else saved = await addProvider(currentUser, db, {name, contact, phone});
    setSaving(false);
    if (saved) (onSaved || onClose)(saved);
  }

  return <div className="modal-overlay" onClick={onClose} style={{zIndex:10001}}>
    <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{height:"auto", maxHeight:"92vh", borderRadius:20}}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div className="modal-title">{provider ? "Editar proveedor" : "Nuevo proveedor"}</div>
        <div className="field"><label>Nombre / empresa</label><input value={name} autoFocus onChange={e => setName(e.target.value)} placeholder="ej. Materiales del Pacífico"/></div>
        <div className="field"><label>Contacto (opcional)</label><input value={contact} onChange={e => setContact(e.target.value)} placeholder="Nombre de la persona"/></div>
        <div className="field"><label>Teléfono (opcional)</label><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="322 000 0000"/></div>
      </div>
      <div className="modal-sheet-bottom">
        <div className="btn-row">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} style={{background:"#0D9DA7", opacity:valid ? 1 : 0.5}}>{saving ? "Guardando…" : "Guardar"}</button>
        </div>
      </div>
    </div>
  </div>;
}
