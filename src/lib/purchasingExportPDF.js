import { openReportPage } from "./constructionExportPDF";
import { todayISO } from "./dateHelpers";
import { BUYER_COMPANIES } from "./purchasingData";
import { fmtMoney, fmtDay, fmtDateTime, ocGroups, totalsOf, lineSubtotal, itemStatus, ITEM_STATUS, REQUI_STATUS, requiStatus, ocDocOf, partidaLabel } from "./purchasingHelpers";

/* PDFs for the purchasing module. They reuse the construction report page (same Imprimir /
   Compartir PDF buttons); every element meant for the PDF carries class="blk". User-typed text
   (material names, notes, provider names) is escaped since it's dropped into raw HTML. */

function esc(s) {
  return (s == null ? "" : String(s)).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function slug(s) {
  return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
function chip(meta) {
  return `<span style="display:inline-block;font-size:10px;font-weight:600;padding:2px 8px;border-radius:20px;background:${meta.bg};color:${meta.color};white-space:nowrap">${meta.label}</span>`;
}
function header(title, subtitle, rightTop, rightBottom) {
  return `<div class="blk"><div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:8px">
    <div>
      <div style="font-size:24px;font-weight:700;color:#E87A30">Grupo Truqui</div>
      <div style="font-size:15px;font-weight:700;margin-top:2px">${title}</div>
      <div style="font-size:13px;color:#888">${subtitle}</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:15px;font-weight:700">${rightTop}</div>
      <div style="font-size:11px;color:#888;margin-top:2px;line-height:1.5">${rightBottom}</div>
    </div>
  </div>
  <div style="height:3px;background:#E87A30;border-radius:2px"></div></div><div style="height:18px"></div>`;
}
function totalsBlock(t, big) {
  const fs = big ? 15 : 13;
  return `<div class="blk" style="display:flex;justify-content:flex-end;margin:6px 0 4px">
    <div style="min-width:220px;font-size:12px">
      <div style="display:flex;justify-content:space-between;padding:2px 0"><span style="color:#888">Subtotal</span><span>${fmtMoney(t.subtotal)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:2px 0"><span style="color:#888">IVA 16%</span><span>${fmtMoney(t.iva)}</span></div>
      <div style="display:flex;justify-content:space-between;padding:4px 0 0;border-top:1px solid #ddd;margin-top:3px;font-size:${fs}px;font-weight:700"><span>Total</span><span>${fmtMoney(t.total)}</span></div>
    </div>
  </div>`;
}

/* Billing block for the company that issued (signed) the OC — what the provider invoices to. */
function companyBlock(doc) {
  if (!doc) return `<div class="blk" style="border:1.5px dashed #ddd;border-radius:8px;padding:8px 12px;margin:6px 0;font-size:12px;color:#999">BORRADOR — orden de compra aún no creada ni firmada</div>`;
  const c = {...doc.company, email:doc.company.email || (BUYER_COMPANIES.find(x => x.code === doc.company.code) || {}).email || ""};
  return `<div class="blk" style="border:1px solid #eee;border-radius:8px;padding:8px 12px;margin:6px 0;font-size:12px;line-height:1.6">
    <div style="font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.05em">Facturar a</div>
    <div><strong>${esc(c.name)}</strong> <span style="color:#888">(${esc(c.code)})</span></div>
    <div>RFC: <strong>${esc(c.rfc)}</strong></div>
    ${c.email ? `<div>Correo: ${esc(c.email)}</div>` : ""}
  </div>`;
}
function signatureBlock(doc) {
  if (!doc) return "";
  return `<div class="blk" style="display:flex;justify-content:flex-end;margin-top:10px">
    <div style="width:240px;text-align:center">
      ${doc.signatureUrl ? `<img src="${esc(doc.signatureUrl)}" style="height:70px;max-width:100%;object-fit:contain"/>` : ""}
      <div style="border-top:1px solid #333;padding-top:4px;font-size:12px;font-weight:600">${esc(doc.signedBy)}</div>
      <div style="font-size:10px;color:#888">Compras · ${fmtDateTime(doc.signedAt)}</div>
    </div>
  </div>`;
}

/* "Elaboró" + "Autorizó" signature stamps of the requi itself. */
function requiStampsBlock(requi) {
  if (!requi.authStatus) return "";
  const stamp = (label, name, at, url) => `<div style="flex:1;border:1px ${name ? "solid #e5e5e5" : "dashed #E8C76A"};border-radius:8px;padding:6px 10px;text-align:center">
    <div style="font-size:9px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:.05em">${label}</div>
    ${name
      ? `${url ? `<img src="${esc(url)}" style="height:46px;max-width:100%;object-fit:contain;display:block;margin:2px auto 0"/>` : '<div style="height:46px"></div>'}
         <div style="border-top:1px solid #ccc;font-size:11px;font-weight:600;padding-top:2px">${esc(name)}</div>
         <div style="font-size:9px;color:#999">${fmtDateTime(at)}</div>`
      : '<div style="font-size:11px;color:#8A6100;padding:18px 0">Pendiente de autorización</div>'}
  </div>`;
  return `<div class="blk" style="display:flex;gap:10px;margin-bottom:14px">
    ${stamp("Elaboró", requi.createdBy, requi.createdAt, requi.createdSignatureUrl)}
    ${stamp("Autorizó", requi.authStatus === "authorized" ? requi.authorizedBy : "", requi.authorizedAt, requi.authSignatureUrl)}
  </div>`;
}

/* One requi line, construction view (no prices). */
function plainRow(it, i) {
  const st = itemStatus(it);
  return `<div class="blk" style="display:flex;gap:10px;padding:9px 0;border-bottom:1px solid #eee;font-size:12px">
    <div style="width:20px;color:#aaa">${i + 1}</div>
    <div style="flex:1;min-width:0">
      <div style="font-weight:600;font-size:13px">${esc(it.name)}</div>
      ${it.notes ? `<div style="color:#666;margin-top:2px">${esc(it.notes)}</div>` : ""}
      ${partidaLabel(it) ? `<div style="color:#7A5C2E;font-size:11px;margin-top:2px">${esc(partidaLabel(it))}</div>` : ""}
      ${it.neededBy ? `<div style="color:#B75A17;margin-top:2px">Se necesita: ${fmtDay(it.neededBy)}</div>` : ""}
      ${it.purchased && it.eta ? `<div style="color:#1F6FB8;margin-top:2px">Llegada estimada: ${fmtDay(it.eta)}</div>` : ""}
    </div>
    <div style="width:90px;text-align:right;font-weight:700;font-size:13px">${esc(it.qty)} <span style="font-weight:500;color:#666">${esc(it.unit)}</span></div>
    <div style="width:96px;text-align:right">${chip(ITEM_STATUS[st])}</div>
  </div>`;
}

/* One requi line, Compras view (with price). */
function pricedRow(it) {
  const st = itemStatus(it);
  return `<div class="blk" style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #eee;font-size:12px">
    <div style="flex:1;min-width:0">
      <div style="font-weight:600;font-size:13px">${esc(it.name)}</div>
      ${it.notes ? `<div style="color:#666;margin-top:2px">${esc(it.notes)}</div>` : ""}
      ${partidaLabel(it) ? `<div style="color:#7A5C2E;font-size:11px;margin-top:2px">${esc(partidaLabel(it))}</div>` : ""}
      <div style="color:#888;margin-top:3px">${it.neededBy ? `Se necesita: ${fmtDay(it.neededBy)}` : ""}${it.neededBy && it.eta ? " · " : ""}${it.eta ? `<span style="color:#1F6FB8">Llegada est.: ${fmtDay(it.eta)}</span>` : ""}</div>
    </div>
    <div style="width:80px;text-align:right">${esc(it.qty)} ${esc(it.unit)}</div>
    <div style="width:84px;text-align:right">${it.unitPrice != null ? fmtMoney(it.unitPrice) : "—"}</div>
    <div style="width:92px;text-align:right;font-weight:700">${it.unitPrice != null ? fmtMoney(lineSubtotal(it)) : "—"}</div>
    <div style="width:92px;text-align:right">${chip(ITEM_STATUS[st])}</div>
  </div>`;
}
const PRICED_HEAD = `<div class="blk" style="display:flex;gap:10px;padding:4px 0;border-bottom:2px solid #eee;font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.04em">
  <div style="flex:1">Material</div><div style="width:80px;text-align:right">Cantidad</div><div style="width:84px;text-align:right">P. unitario</div><div style="width:92px;text-align:right">Importe</div><div style="width:92px;text-align:right">Estado</div>
</div>`;

/* mode "construction" → list without prices. mode "compras" → grouped by OC with prices,
   IVA and totals. ocKey (compras only) → just that one purchase order, e.g. to send to the provider. */
export function exportRequiPDF(requi, {mode = "construction", providers = [], ocKey = null} = {}) {
  const st = REQUI_STATUS[requiStatus(requi)];
  const rightBottom = `Creada ${fmtDateTime(requi.createdAt)}<br/>por ${esc(requi.createdBy)}`;
  let title, body, filename;

  if (mode === "construction") {
    title = `${requi.code} — ${requi.projectName}`;
    filename = `${slug(requi.code)}_${slug(requi.projectName)}.pdf`;
    body = header("Requisición de materiales", esc(requi.projectName), `${esc(requi.code)} ${chip(st)}`, rightBottom)
      + requiStampsBlock(requi)
      + (requi.items || []).map(plainRow).join("");
  } else {
    let groups = ocGroups(requi);
    if (ocKey) groups = groups.filter(g => g.key === ocKey);
    const single = ocKey && groups[0];
    const items = groups.flatMap(g => g.items);
    title = single ? `${single.ocNumber || "Sin OC"} — ${single.providerName || "Sin proveedor"}` : `${requi.code} — ${requi.projectName} (Compras)`;
    filename = single ? `${slug(requi.projectName)}_${slug(single.ocNumber || "SinOC")}_${slug(single.providerName)}.pdf` : `${slug(requi.code)}_${slug(requi.projectName)}_Compras.pdf`;
    const hdr = single
      ? header(`Orden de compra ${esc(single.ocNumber)}`, `${esc(requi.projectName)} · ${esc(requi.code)}`, esc(single.providerName || "Sin proveedor"), `Generada ${fmtDateTime(new Date().toISOString())}`)
      : header("Requisición — Compras", esc(requi.projectName), `${esc(requi.code)} ${chip(st)}`, rightBottom) + requiStampsBlock(requi);
    body = hdr + groups.map(g => {
      const doc = ocDocOf(requi, g.ocNumber);
      const prov = providers.find(p => p.id === g.providerId);
      const provLine = prov && (prov.contact || prov.phone) ? `<div style="font-size:11px;color:#888;margin-top:2px">${esc([prov.contact, prov.phone].filter(Boolean).join(" · "))}</div>` : "";
      return `<div style="margin-bottom:22px">
        <div class="blk keep-next" style="background:#FDEEE3;border-radius:8px;padding:8px 12px;margin-bottom:4px">
          <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700"><span>${g.ocNumber ? esc(g.ocNumber) : "Sin orden de compra"}</span><span style="color:#B75A17">${esc(g.providerName || "Proveedor por asignar")}</span></div>
          ${provLine}
        </div>
        ${g.ocNumber ? companyBlock(doc) : ""}
        ${PRICED_HEAD}
        ${g.items.map(pricedRow).join("")}
        ${totalsBlock(g)}
        ${signatureBlock(doc)}
      </div>`;
    }).join("")
      + (!single && groups.length > 1 ? `<div class="blk" style="font-size:12px;font-weight:700;color:#888;text-transform:uppercase;margin-top:8px">Total de la requi</div>${totalsBlock(totalsOf(items), true)}` : "");
  }
  openReportPage(title, filename, body);
}

/* Arrivals report: rows from arrivalRows() after the screen's filters, grouped by expected
   arrival date (lines with no date yet go last). */
export function exportArrivalsPDF(rows, filterSummary, showProject) {
  const groups = {};
  rows.forEach(r => { const k = r.eta || "~"; (groups[k] = groups[k] || []).push(r); });
  const keys = Object.keys(groups).sort();
  const body = header("Reporte de llegadas a obra", esc(filterSummary || "Todas las requis"), `${rows.length} material${rows.length === 1 ? "" : "es"}`, `Generado ${fmtDateTime(new Date().toISOString())}`)
    + (rows.length ? keys.map(k => `<div style="margin-bottom:18px">
        <div class="blk keep-next" style="font-size:14px;font-weight:700;padding:4px 0 6px;border-bottom:2px solid #f0f0f0">${k === "~" ? "Sin fecha estimada" : fmtDay(k)}</div>
        ${groups[k].map(r => `<div class="blk" style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #eee;font-size:12px">
          <div style="flex:1;min-width:0">
            <div style="font-weight:600;font-size:13px">${esc(r.name)}</div>
            <div style="color:#888;margin-top:2px">${[showProject ? esc(r.projectName) : "", esc(r.requiCode), r.ocNumber ? esc(r.ocNumber) : "", esc(r.providerName)].filter(Boolean).join(" · ")}</div>
            ${r.notes ? `<div style="color:#666;margin-top:2px">${esc(r.notes)}</div>` : ""}
            ${partidaLabel(r) ? `<div style="color:#7A5C2E;font-size:11px;margin-top:2px">${esc(partidaLabel(r))}</div>` : ""}
            ${r.deliveries.length ? `<div style="color:#137A5A;margin-top:2px">${r.deliveries.map(d => `${d.status === "full" ? "Completa" : "Parcial"} ${fmtDateTime(d.at)}${d.note ? " — " + esc(d.note) : ""}`).join("<br/>")}</div>` : ""}
          </div>
          <div style="width:90px;text-align:right;font-weight:700;font-size:13px">${esc(r.qty)} <span style="font-weight:500;color:#666">${esc(r.unit)}</span></div>
          <div style="width:100px;text-align:right">${chip(ITEM_STATUS[r.status])}</div>
        </div>`).join("")}
      </div>`).join("")
      : `<div class="blk" style="text-align:center;color:#aaa;padding:30px">Sin materiales con estos filtros.</div>`);
  openReportPage("Reporte de llegadas", `Llegadas_${todayISO()}.pdf`, body);
}
