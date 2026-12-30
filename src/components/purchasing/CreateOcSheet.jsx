import { useState } from "react";
import { SignatureBox } from "./SignatureBox";
import { useIsDesktop } from "../../lib/useIsDesktop";
import { BUYER_COMPANIES } from "../../lib/purchasingData";
import { createOcDoc, fmtMoney } from "../../lib/purchasingHelpers";

const T = "#0D9DA7";

/* "Crear orden de compra": pick the company buying (its RFC / razón social go on the OC) and
   sign. The first time, the person draws their signature; it's saved on their profile and
   reused afterwards ("Cambiar firma" re-draws it). Creating locks the OC's lines. */
export function CreateOcSheet({db, storage, currentUser, requi, group, onClose}) {
  const [company, setCompany] = useState("");
  const [signatureUrl, setSignatureUrl] = useState(currentUser.signatureUrl || "");
  const [creating, setCreating] = useState(false);
  const isDesktop = useIsDesktop();
  const missingPrice = group.items.some(it => it.unitPrice == null);
  const valid = company && signatureUrl && !missingPrice;

  async function handleCreate() {
    if (!valid || creating) return;
    setCreating(true);
    const c = BUYER_COMPANIES.find(x => x.code === company);
    const ok = await createOcDoc(currentUser, db, requi.id, group.ocNumber, c, signatureUrl);
    setCreating(false);
    if (ok) onClose(true);
  }

  return <div className="modal-overlay" onClick={() => onClose(false)} style={{zIndex:10001}}>
    <div className="modal-sheet wide-sheet mid" onClick={e => e.stopPropagation()}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div className="modal-title">Crear orden de compra {group.ocNumber}</div>
        <div className="modal-sub" style={{marginBottom:12}}>{group.providerName} · {group.items.length} material{group.items.length === 1 ? "" : "es"} · {fmtMoney(group.total)} con IVA</div>
        {missingPrice && <div style={{fontSize:12, color:"#A32D2D", background:"#FCEBEB", borderRadius:10, padding:"8px 12px", marginBottom:12}}>Hay materiales sin precio en esta orden. Captura los precios y guarda antes de crearla.</div>}

        <div style={isDesktop ? {display:"grid", gridTemplateColumns:"1fr 1fr", gap:20} : undefined}>
        <div>
        <div className="section-label">Empresa que compra</div>
        {BUYER_COMPANIES.map(c => {
          const sel = company === c.code;
          return <div key={c.code} onClick={() => setCompany(c.code)} style={{display:"flex", gap:12, alignItems:"center", padding:"10px 12px", borderRadius:12, marginBottom:8, cursor:"pointer", border:`1.5px solid ${sel ? T : "#e8e8e8"}`, background:sel ? "#E6F7F8" : "#fff"}}>
            <div style={{width:46, textAlign:"center", fontSize:15, fontWeight:800, color:sel ? T : "#555"}}>{c.code}</div>
            <div style={{flex:1, minWidth:0}}>
              <div style={{fontSize:13, fontWeight:600}}>{c.name}</div>
              <div style={{fontSize:11, color:"#888"}}>RFC {c.rfc}</div>
            </div>
            {sel && <span style={{color:T, fontSize:18}}>✓</span>}
          </div>;
        })}

        </div>
        <div>
        <div className="section-label" style={{marginTop:isDesktop ? 4 : 16}}>Firma</div>
        <SignatureBox db={db} storage={storage} currentUser={currentUser} signatureUrl={signatureUrl} setSignatureUrl={setSignatureUrl} color={T}/>
        </div>
        </div>
      </div>
      <div className="modal-sheet-bottom">
        <div className="btn-row">
          <button className="btn-secondary" onClick={() => onClose(false)}>Cancelar</button>
          <button className="btn-primary" style={{background:T, opacity:valid ? 1 : 0.5}} onClick={handleCreate}>{creating ? "Creando…" : "✍️ Firmar y crear"}</button>
        </div>
      </div>
    </div>
  </div>;
}
