/* Shown in Agregar/Editar empleado when the role is Construcción: the person is either
   "Construcción 1" (creates requis) or "Supervisor de obra" for specific projects (creates
   requis and authorizes them for those projects, before they go to Compras). */
const CONSTRUCTION_SUBROLES = {
  worker: {label:"Construcción 1",     sub:"Crea requis"},
  super:  {label:"Supervisor de obra", sub:"Crea y autoriza requis de sus proyectos"},
};

export function ConstructionSubroleField({subrole, superProjectIds, projects, onChange}) {
  const current = subrole === "super" ? "super" : "worker";
  const ids = superProjectIds || [];
  const sorted = [...(projects || [])].sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  return <div className="field" style={{background:"#FFF8F2", border:"1.5px solid #F0B584", borderRadius:12, padding:12}}>
    <label>Puesto en construcción</label>
    <div style={{display:"flex", gap:8}}>
      {Object.entries(CONSTRUCTION_SUBROLES).map(([k, m]) => {
        const active = current === k;
        return <div key={k} onClick={() => onChange({constructionSubrole:k, superProjectIds:k === "super" ? ids : []})} style={{flex:1, padding:"9px 10px", borderRadius:10, cursor:"pointer", textAlign:"center", border:`1.5px solid ${active ? "#E87A30" : "#e0e0e0"}`, background:active ? "#FDEEE3" : "#fff"}}>
          <div style={{fontSize:13, fontWeight:700, color:active ? "#B75A17" : "#555"}}>{m.label}</div>
          <div style={{fontSize:10, color:"#888", marginTop:2}}>{m.sub}</div>
        </div>;
      })}
    </div>
    {current === "super" && <>
      <div style={{fontSize:11, fontWeight:700, color:"#666", textTransform:"uppercase", letterSpacing:"0.05em", margin:"12px 0 6px"}}>Supervisa los proyectos</div>
      {sorted.length === 0 && <div style={{fontSize:12, color:"#999"}}>Aún no hay proyectos de construcción.</div>}
      <div style={{display:"flex", flexWrap:"wrap", gap:8}}>
        {sorted.map(p => {
          const sel = ids.includes(p.id);
          return <button key={p.id} type="button" onClick={() => onChange({constructionSubrole:"super", superProjectIds:sel ? ids.filter(x => x !== p.id) : [...ids, p.id]})} style={{padding:"7px 12px", borderRadius:10, border:sel ? "2px solid #E87A30" : "1.5px solid #e0e0e0", background:sel ? "#FDEEE3" : "#fafafa", color:sel ? "#B75A17" : "#666", fontSize:13, cursor:"pointer", fontWeight:sel ? 700 : 400}}>{sel ? "✓ " : ""}{p.name}</button>;
        })}
      </div>
      {ids.length === 0 && sorted.length > 0 && <div style={{fontSize:11, color:"#B45309", marginTop:6}}>Elige al menos un proyecto para que pueda autorizar.</div>}
    </>}
  </div>;
}
