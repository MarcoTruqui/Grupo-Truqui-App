/* Static data for the purchasing (Compras / Requis) module: the unit list, IVA rate, and the
   starting material catalog that gets written to Firestore the first time
   the module is opened (see ensurePurchasingSeed in purchasingHelpers.js). After that the
   Firestore collections are the source of truth — editing this file won't change anything
   already seeded. */

export const IVA_RATE = 0.16;

/* Units commonly used to order construction material in Mexico. The value is what gets
   stored and printed; keep them short so they fit next to a quantity. */
export const PURCHASE_UNITS = [
  "PZA", "m", "m²", "m³", "ml", "cm", "mm",
  "kg", "g", "TON", "lt", "GAL",
  "BULTO", "SACO", "COSTAL", "CAJA", "PAQUETE", "BOLSA", "CUBETA", "TAMBO", "ROLLO",
  "TRAMO", "HOJA", "TABLA", "PLACA", "PAR", "JUEGO", "KIT", "CBTA",
  "VIAJE", "LOTE", "SERVICIO", "HORA", "DÍA", "SEMANA", "MES",
];

/* Starting catalog, from the "Materiales y provedores" Google Sheet (tab Materiales).
   The sheet's Unidades column didn't line up with the items, so each item's default unit
   here is a best guess — users can change the unit on any requi line, and the catalog
   default can be adjusted later. [category, name, unit] */
const C1 = "Materiales de Construcción y Obra Negra";
const C2 = "Maderas, Cimbras y Apuntalamiento";
const C3 = "Aceros y Perfiles";
const C4 = "Herramientas Eléctricas, Maquinaria y Consumibles";
const C5 = "Herramientas Manuales";
const C6 = "Seguridad y Protección Personal (EPP)";
const C7 = "Plomería, Tubería y Conexiones";
const C8 = "Electricidad";
const C9 = "Ferretería General, Tornillería y Fijación";
const C10 = "Combustibles y Aceites";
const C11 = "Limpieza, Oficina y Varios";

export const PURCHASE_CATEGORIES = [C1, C2, C3, C4, C5, C6, C7, C8, C9, C10, C11, "Otros"];

export const SEED_MATERIALS = [
  [C1, "APLANADO GRIS", "BULTO"],
  [C1, "BLOCK (Ligero / Pesado / Hueco)", "PZA"],
  [C1, "CASETON", "PZA"],
  [C1, "CEMENTO GRIS", "BULTO"],
  [C1, "CEMPANEL (Paneles de cemento)", "HOJA"],
  [C1, "ESPACIADOR ESTRUCTURAL", "PZA"],
  [C1, "GROUT (Bulto / Costal)", "BULTO"],
  [C1, "RESINA / ANCHORFIX (Anclaje Químico)", "PZA"],
  [C1, "SELLADOR", "CUBETA"],
  [C1, "SEPARADORES DE CONCRETO / MOÑOS / SILLETAS", "PZA"],
  [C1, "TABICÓN", "PZA"],
  [C1, "VARILLA CORRUGADA (Varias medidas)", "TRAMO"],
  [C1, "YESO", "BULTO"],
  [C2, "ANDAMIOS Y ACCESORIOS (Coples / Tijeras / Crucetas)", "PZA"],
  [C2, "BARROTE DE MADERA", "PZA"],
  [C2, "CIMBRA / CIMBRAPLAY (Fenólica / Tradicional)", "HOJA"],
  [C2, "PIE DERECHO TELESCÓPICO", "PZA"],
  [C2, "POLÍN DE MADERA", "PZA"],
  [C2, "PUNTAL METÁLICO", "PZA"],
  [C2, "TABLÓN DE MADERA", "PZA"],
  [C3, "ALAMBRE RECOCIDO", "kg"],
  [C3, "ALAMBRÓN", "kg"],
  [C3, "CADENA GALVANIZADA", "m"],
  [C3, "MALLA (Autoadherible / Mosquitero)", "ROLLO"],
  [C3, "MARCO METÁLICO", "PZA"],
  [C3, "PERFIL ESTRUCTURAL (HSS / PTR / Tubular)", "TRAMO"],
  [C4, "APISONADORA / BAILARINA COMPACTADORA", "DÍA"],
  [C4, "ASPERSOR", "PZA"],
  [C4, "BOMBA SUMERGIBLE", "PZA"],
  [C4, "BROCA (Concreto / Madera / SDS)", "PZA"],
  [C4, "CARBONES / ESCOBILLAS PARA MOTOR", "PAR"],
  [C4, "COPA PARA DESBASTE", "PZA"],
  [C4, "DISCO PARA CORTE / DESBASTE (Metal / Diamante / Madera / Abrasivo)", "PZA"],
  [C4, "GENERADOR ELÉCTRICO (Venta o renta)", "PZA"],
  [C4, "HIDROLAVADORA / HIDROJET", "PZA"],
  [C4, "ROTOMARTILLO / ROMPEDOR (Incluye variaciones con accesorios, brocas y puntas)", "PZA"],
  [C4, "SEGUETA BIMETÁLICA", "PZA"],
  [C4, "SIERRA PARA MADERA", "PZA"],
  [C4, "VIBRADOR PARA CONCRETO", "PZA"],
  [C5, "FLEXÓMETRO", "PZA"],
  [C5, "JUEGO DE MATRACA", "JUEGO"],
  [C5, "LLANA / FLOTA", "PZA"],
  [C5, "LLAVE ANGULAR", "PZA"],
  [C5, "PISTOLA CALAFATEADORA / APLICADOR", "PZA"],
  [C5, "RASTRILLO JARDINERO", "PZA"],
  [C5, "TIRALÍNEAS / GIS", "PZA"],
  [C6, "ARNÉS DE SEGURIDAD CON LÍNEA DE VIDA", "PZA"],
  [C6, "BOTAS DE TRABAJO / SEGURIDAD", "PAR"],
  [C6, "CASCO DE SEGURIDAD", "PZA"],
  [C6, "CHALECO DE SEGURIDAD (Consolida todos los colores, cierres y reflejantes)", "PZA"],
  [C6, "GUANTES DE TRABAJO (Consolida carnaza, látex, nitrilo y nylon)", "PAR"],
  [C6, "LENTES DE SEGURIDAD", "PZA"],
  [C7, "ADAPTADOR PARA TUBERÍA", "PZA"],
  [C7, "ARQUETA RECTANGULAR", "PZA"],
  [C7, "BRIDA FLEXIBLE", "PZA"],
  [C7, "CODO (PVC / CPVC / Sanitario)", "PZA"],
  [C7, "COLADERA (Consolida de rejilla, inserto, lineal, pretil y rebosadero)", "PZA"],
  [C7, "DESNATADOR PARA HIDROMASAJE", "PZA"],
  [C7, "MANGUERA", "m"],
  [C7, "TEE (PVC / CPVC)", "PZA"],
  [C7, "TUBO (PVC / CPVC / Sanitario)", "TRAMO"],
  [C8, "CABLE USO RUDO / EXTENSIÓN", "m"],
  [C8, "CLAVIJA ELÉCTRICA", "PZA"],
  [C8, "CONDULET", "PZA"],
  [C8, "CONECTOR USO RUDO", "PZA"],
  [C8, "CONTACTO / PLACA DUPLEX", "PZA"],
  [C8, "MULTICONTACTOS", "PZA"],
  [C9, "ABRAZADERA", "PZA"],
  [C9, "CANDADO", "PZA"],
  [C9, "CINTA (Consolida masking tape, cinta aislante, ducto y precaución)", "ROLLO"],
  [C9, "CLAVO (Madera / Concreto)", "kg"],
  [C9, "PLÁSTICO NEGRO (Protección en rollo)", "ROLLO"],
  [C9, "RAFIA", "ROLLO"],
  [C9, "TACHUELAS", "CAJA"],
  [C10, "ACEITE PARA MOTOR (2T)", "lt"],
  [C10, "CARBÓN (Combustible)", "BOLSA"],
  [C10, "DIÉSEL", "lt"],
  [C10, "GASOLINA", "lt"],
  [C11, "ABSORBENTE PARA DERRAMES", "BOLSA"],
  [C11, "BOLSA DE BASURA (Negra / Ecológica)", "PAQUETE"],
  [C11, "BOLSAS MEZCLADORAS PARA BOQUILLA", "PZA"],
  [C11, "BOLÍGRAFO / PLUMA", "CAJA"],
  [C11, "BOTE DE BASURA", "PZA"],
  [C11, "CLORO (Líquido / Pastilla)", "GAL"],
  [C11, "CUADERNOS Y LIBRETAS", "PZA"],
  [C11, "CUBETA (Plástico / Asfalcreto)", "PZA"],
  [C11, "ESCOBA (Vinilo / Suave)", "PZA"],
  [C11, "ESPONJA", "PZA"],
  [C11, "EXTINTOR", "PZA"],
  [C11, "LIMPIADOR MULTIUSOS", "GAL"],
  [C11, "MICROFIBRA / REMOVEDOR DE POLVO", "PZA"],
  [C11, "PAPEL HIGIÉNICO", "PAQUETE"],
  [C11, "PILA / BATERÍA", "PZA"],
  [C11, "RECOGEDOR", "PZA"],
  [C11, "SERVICIO DE INTERNET (Starlink Mini)", "MES"],
  [C11, "SILLA PLEGABLE", "PZA"],
  [C11, "SUERO HIDRATANTE", "PZA"],
  [C11, "TAMBO DE ALMACENAJE", "PZA"],
  [C11, "TINTAS DE PLOTTER", "JUEGO"],
  [C11, "TOALLAS DE PAPEL (Rollo / Interdoblada)", "PAQUETE"],
];


/* Companies Compras can buy under. The one chosen when an OC is created (and signed) is
   printed on that OC as the billing info for the provider. A copy is stored on the OC, so
   editing this list later doesn't change OCs already issued. */
// Same billing email for all four companies (user, 2026-11-19).
export const BILLING_EMAIL = "facturacion@truqui.com / facturas@truqui.com";
export const BUYER_COMPANIES = [
  {code:"GT",  name:"GRUPO TRUQUI",                rfc:"GTR041214R96", email:BILLING_EMAIL},
  {code:"TCH", name:"TC HOME DEVELOPMENT",         rfc:"THD0610175R3", email:BILLING_EMAIL},
  {code:"RHE", name:"RESIDENCIAS HIGH END TC",     rfc:"RHE0610178A0", email:BILLING_EMAIL},
  {code:"DDP", name:"DESARROLLADORA DE PUNTA MTC", rfc:"DDP0610109H5", email:BILLING_EMAIL},
];

/* Partidas / subpartidas (budget structure), from "Materiales y provedores" → tab
   "Partidas y Subpartidas" (A = partida, B = subpartida). Every requi line is assigned one. */
const STD_SUBS = code => [`${code}.010 - MANO DE OBRA`, `${code}.020 - MATERIALES`, `${code}.030 - SUBCONTRATOS`, `${code}.040 - HERRAMIENTA Y EQUIPO`];
export const PARTIDAS = [
  {partida:"000 - FUERA DE CONTRATO", subs:["000.010 - MANO DE OBRA", "000.020 - MATERIALES", "000.030 - SUBCONTRATOS", "000.040 - HERRAMIENTA Y EQUIPO", "000.020 - INFRAESTRUCTURA", "000.030 - ELEVADORES"]},
  {partida:"001 - CUARTO MUESTRA", subs:STD_SUBS("001")},
  {partida:"002 - PROYECTO", subs:["002.010- PROYECTO"]},
  {partida:"003 - TRAMITES", subs:["003.010- TRAMITES"]},
  {partida:"010 - TRABAJOS PRELIMINARES", subs:STD_SUBS("010")},
  {partida:"020 - MOVIMIENTOS DE TIERRA", subs:STD_SUBS("020")},
  {partida:"030 - CIMENTACION", subs:STD_SUBS("030")},
  {partida:"040 - ESTRUCTURA", subs:STD_SUBS("040")},
  {partida:"045 - ALBAÑILERIA", subs:STD_SUBS("045")},
  {partida:"050 - ACABADOS", subs:STD_SUBS("050")},
  {partida:"060 - ALBERCA", subs:STD_SUBS("060")},
  {partida:"070 - ESTRUCTURA DECORATIVA", subs:STD_SUBS("070")},
  {partida:"080 - CARPINTERIA", subs:STD_SUBS("080")},
  {partida:"090 - ACC Y MUEBLES DE BAÑO", subs:STD_SUBS("090")},
  {partida:"100 - CANCELERIA Y VIDRIO", subs:STD_SUBS("100")},
  {partida:"110 - INST HIDRAULICA, SANITARIA Y GAS", subs:STD_SUBS("110")},
  {partida:"120 - INST ELECTRICA", subs:STD_SUBS("120")},
  {partida:"130 - INST ESPECIALES, VOZ Y DATOS", subs:STD_SUBS("130")},
  {partida:"140 - AIRE ACONDICIONADO", subs:STD_SUBS("140")},
  {partida:"150 - CUARTO DE MAQUINAS Y EQUIPOS", subs:STD_SUBS("150")},
  {partida:"160 - EQUIPAMIENTO ELEVADORES", subs:["160.030 - SUBCONTRATOS", "160.040 - HERRAMIENTA Y EQUIPO"]},
  {partida:"170 - EQUIPOS DE COCINA", subs:["170.040 - HERRAMIENTA Y EQUIPO"]},
  {partida:"180 - EQUIPAMIENTO VOZ Y DATOS", subs:["180.030 - SUBCONTRATOS"]},
  {partida:"190 - JARDINERIA", subs:STD_SUBS("190")},
  {partida:"200 - GASTOS ADMIN", subs:["200.00 PREDIAL", "200.001 NOMINA", "200.002 IMPUESTOS", "200.003 HONORARIOS", "200.004 IMSS & INFO", "200.005 SERVICIOS", "200.006 MANTENIMIENTO", "200.007 PAPELERIA", "200.008 MISCELANEO"]},
  {partida:"201 - ADM MAQ Y EQU", subs:["201.001 MANTENIMIENTO", "201.002 GASOLINA"]},
  {partida:"202 - EQUIPAMIENTO", subs:["202.001 - MUEBLERIA"]},
];
