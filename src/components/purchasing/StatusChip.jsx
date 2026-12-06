export function StatusChip({meta, style}) {
  return <span style={{display:"inline-block", fontSize:10, fontWeight:700, padding:"3px 9px", borderRadius:20, background:meta.bg, color:meta.color, whiteSpace:"nowrap", ...style}}>{meta.label}</span>;
}
