// Prueba de humo de carga. Uso: node herramientas/seguridad/carga_humo.mjs http://localhost:3056 100 60

// Solo contra una copia LOCAL de la app. Contra otro servidor exige --permitir-remoto: estas pruebas mandan muchas
// solicitudes y, en producción, agotarían el cupo de los visitantes (el límite por IP es el mismo para todos).
{
  const destino = new URL(process.argv[2] || "http://localhost:3056");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(destino.hostname);
  if (!local && !process.argv.includes("--permitir-remoto")) {
    console.error(`No se corre contra ${destino.hostname}: no es local. Usa --permitir-remoto solo si sabes lo que haces.`);
    process.exit(2);
  }
}
const B = process.argv[2] || "http://localhost:3056";
const N = Number(process.argv[3] || 100), S = Number(process.argv[4] || 60);
const rutas = [
  ["lista", "/v1/proyectos?pagina=1&tamanoPagina=20", 5],
  ["busqueda", "/v1/proyectos?q=reforma", 3],
  ["comisiones", "/v1/comisiones", 2],
  ["resumen", "/v1/resumen-diario", 1],
  ["noticias", "/v1/noticias?tamanoPagina=25", 2],
  ["estado", "/v1/estado-datos", 1],
  ["web", "/", 2],
];
const bolsa = rutas.flatMap(([n, u, w]) => Array(w).fill([n, u]));
const lat = {}, cod = {};
let id0 = null;
{ const r = await (await fetch(B + "/v1/proyectos?tamanoPagina=1")).json(); id0 = r.data?.[0]?.id; }
if (id0) bolsa.push(...Array(3).fill(["detalle", `/v1/proyectos/${id0}`]), ...Array(2).fill(["hitos", `/v1/proyectos/${id0}/hitos`]));
const fin = Date.now() + S * 1000;
const mem0 = process.memoryUsage().rss;
async function usuario() {
  while (Date.now() < fin) {
    const [n, u] = bolsa[Math.floor(Math.random() * bolsa.length)];
    const t = performance.now();
    let c;
    try { const r = await fetch(B + u); await r.arrayBuffer(); c = r.status; } catch (e) { c = "red:" + (e.cause?.code || e.name); }
    (lat[n] ||= []).push(performance.now() - t);
    cod[c] = (cod[c] || 0) + 1;
    await new Promise((r) => setTimeout(r, 200 + Math.random() * 800)); // pausa de lectura de una persona
  }
}
await Promise.all(Array.from({ length: N }, usuario));
const pct = (a, p) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(0);
const total = Object.values(lat).reduce((s, a) => s + a.length, 0);
console.log(`${N} usuarios, ${S} s, ${total} solicitudes (${(total / S).toFixed(0)}/s). Códigos:`, JSON.stringify(cod));
console.log("ruta       n     p50   p95   p99   max (ms)");
for (const [n, a] of Object.entries(lat)) console.log(n.padEnd(10), String(a.length).padStart(5), pct(a, 0.5).padStart(6), pct(a, 0.95).padStart(5), pct(a, 0.99).padStart(5), Math.max(...a).toFixed(0).padStart(5));
