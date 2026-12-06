import { useState } from "react";
import { SignaturePad } from "../shared/SignaturePad";
import { saveUserSignature } from "../../lib/purchasingHelpers";

/* The person's saved signature (from their profile), or a prompt to draw it once. Drawing a
   new one saves it to the profile so it's reused next time. Controlled: the parent holds
   signatureUrl (start it from currentUser.signatureUrl). */
export function SignatureBox({db, storage, currentUser, signatureUrl, setSignatureUrl, color = "#0D9DA7"}) {
  const [drawing, setDrawing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSignature(dataUrl) {
    setDrawing(false);
    setSaving(true);
    const url = await saveUserSignature(storage, db, currentUser, dataUrl);
    setSaving(false);
    if (url) setSignatureUrl(url);
  }

  return <>
    {saving && <div style={{fontSize:13, color:"#888", padding:10}}>Guardando firma…</div>}
    {!saving && signatureUrl && <div style={{border:"1.5px solid #e8e8e8", borderRadius:12, padding:10, textAlign:"center", background:"#fff"}}>
      <img src={signatureUrl} alt="Firma" style={{maxWidth:"100%", height:90, objectFit:"contain"}}/>
      <div style={{fontSize:12, color:"#555", marginTop:4}}>{currentUser.name}</div>
      <div onClick={() => setDrawing(true)} style={{fontSize:12, color, fontWeight:600, cursor:"pointer", marginTop:6}}>Cambiar firma</div>
    </div>}
    {!saving && !signatureUrl && <div style={{border:`1.5px dashed ${color}`, borderRadius:12, padding:14, textAlign:"center", background:"#fff"}}>
      <div style={{fontSize:12, color:"#666", marginBottom:8}}>Aún no tienes una firma guardada. Dibújala una vez y se usará cada vez que firmes.</div>
      <button type="button" onClick={() => setDrawing(true)} style={{background:color, color:"#fff", border:"none", borderRadius:8, padding:"8px 14px", fontSize:13, fontWeight:700, cursor:"pointer"}}>✍️ Dibujar firma</button>
    </div>}
    {/* Wrapper lifts the pad above whatever sheet this box sits in (both are full-screen overlays). */}
    {drawing && <div style={{position:"relative", zIndex:10002}} onClick={e => e.stopPropagation()}>
      <SignaturePad label={currentUser.name} onSave={handleSignature} onCancel={() => setDrawing(false)}/>
    </div>}
  </>;
}

/* Generic "review, sign and confirm" sheet: used to create a requi (creator signs) and to
   authorize one (supervisor/admin signs). onConfirm(signatureUrl) → true closes the sheet. */
export function SignConfirmSheet({db, storage, currentUser, title, subtitle, children, confirmLabel, color = "#E87A30", onConfirm, onClose}) {
  const [signatureUrl, setSignatureUrl] = useState(currentUser.signatureUrl || "");
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    if (!signatureUrl || busy) return;
    setBusy(true);
    const ok = await onConfirm(signatureUrl);
    setBusy(false);
    if (ok) onClose();
  }

  return <div className="modal-overlay" onClick={onClose} style={{zIndex:10001}}>
    <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{height:"auto", maxHeight:"92vh"}}>
      <div className="modal-handle"/>
      <div className="modal-sheet-scroll" style={{paddingBottom:20}}>
        <div className="modal-title">{title}</div>
        {subtitle && <div className="modal-sub">{subtitle}</div>}
        {children}
        <div className="section-label" style={{marginTop:14}}>Tu firma</div>
        <SignatureBox db={db} storage={storage} currentUser={currentUser} signatureUrl={signatureUrl} setSignatureUrl={setSignatureUrl} color={color}/>
      </div>
      <div className="modal-sheet-bottom">
        <div className="btn-row">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" style={{background:color, opacity:signatureUrl ? 1 : 0.5}} onClick={handleConfirm}>{busy ? "Guardando…" : confirmLabel}</button>
        </div>
      </div>
    </div>
  </div>;
}

/* Small read-only stamp: who signed, when, and the signature image. */
export function SignatureStamp({label, name, at, url, pending}) {
  return <div style={{flex:1, minWidth:0, border:`1px ${pending ? "dashed" : "solid"} ${pending ? "#E8C76A" : "#e5e5e5"}`, borderRadius:10, padding:"8px 10px", background:pending ? "#FFFBEF" : "#fff", textAlign:"center"}}>
    <div style={{fontSize:10, fontWeight:700, color:"#888", textTransform:"uppercase", letterSpacing:"0.05em"}}>{label}</div>
    {pending
      ? <div style={{fontSize:12, color:"#8A6100", padding:"14px 0"}}>Pendiente</div>
      : <>
          {url ? <img src={url} alt="" style={{height:44, maxWidth:"100%", objectFit:"contain", display:"block", margin:"4px auto 0"}}/> : <div style={{height:44}}/>}
          <div style={{fontSize:12, fontWeight:600, borderTop:"1px solid #ddd", paddingTop:3}}>{name}</div>
          <div style={{fontSize:10, color:"#999"}}>{at}</div>
        </>}
  </div>;
}
