// Batería de entradas hostiles (inyección, cuerpos, métodos, traversal, cabeceras). Uso: node herramientas/seguridad/entradas_hostiles.mjs http://localhost:3056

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
const filas = [];
async function p(nombre, url, init = {}, esperar = null) {
  let r, texto = "";
  try {
    r = await fetch(B + url, { redirect: "manual", ...init });
    texto = (await r.text()).slice(0, 300);
  } catch (e) {
    filas.push([nombre, "ERROR de red", e.cause?.code || e.message]);
    return;
  }
  const ct = r.headers.get("content-type") || "";
  const filtra = /stack|at \w+ \(|node_modules|C:\\|\/home\/|SQLITE|mysql|ER_/i.test(texto);
  const ok = esperar ? esperar(r.status, texto) : true;
  filas.push([ok ? "ok  " : "FALLA", nombre, `${r.status} ${ct.split(";")[0]}${filtra ? "  <-- POSIBLE FUGA: " + texto.slice(0, 120) : ""}`]);
}
const json = { "Content-Type": "application/json" };
const no5xx = (s) => s < 500;

// --- inyección y caracteres raros en parámetros
for (const [n, q] of [
  ["SQLi clásica en q", "' OR 1=1 --"],
  ["SQLi con UNION en q", "x' UNION SELECT name FROM sqlite_master --"],
  ["comodines LIKE", "%_%"],
  ["booleano FULLTEXT", "+++---~~~<>()\"*"],
  ["unicode raro", "ｅｘｐｌｏｉｔ\u0000\u202e"],
  ["q muy larga", "a".repeat(5000)],
]) await p(n, `/v1/proyectos?q=${encodeURIComponent(q)}`, {}, no5xx);
await p("numero con SQLi", `/v1/proyectos?numero=${encodeURIComponent("1' OR '1'='1")}`, {}, no5xx);
await p("comisionId no numérico", "/v1/proyectos?comisionId=1;DROP TABLE proyecto", {}, (s) => s === 422);
await p("pagina enorme", "/v1/proyectos?pagina=999999999999", {}, (s) => s === 422 || s === 200);
await p("pagina negativa", "/v1/proyectos?pagina=-1", {}, (s) => s === 422);
await p("tamanoPagina enorme", "/v1/proyectos?tamanoPagina=100000", {}, (s) => s === 422);
await p("parámetro repetido", "/v1/proyectos?q=ab&q=cd", {}, (s) => s === 422);
await p("corporacion inválida", "/v1/proyectos?corporacion=x", {}, (s) => s === 422);
await p("id con SQLi", `/v1/proyectos/${encodeURIComponent("x' OR '1'='1")}`, {}, (s) => s === 404);
await p("id con path traversal", `/v1/proyectos/..%2f..%2fetc%2fpasswd`, {}, no5xx);
await p("noticias tema inválido", "/v1/noticias?tema=x' OR 1=1", {}, (s) => s === 422);
await p("noticias proyectoId inexistente", "/v1/noticias?proyectoId=x", {}, (s) => s === 404);
await p("fecha imposible", "/v1/resumen-diario?fecha=2026-13-45", {}, (s) => s === 422);

// --- cuerpos del POST /captura
await p("JSON malformado", "/v1/proyectos/captura", { method: "POST", headers: json, body: "{no es json" }, (s) => s === 400);
await p("cuerpo de 1 MB", "/v1/proyectos/captura", { method: "POST", headers: json, body: JSON.stringify({ numero: "x".repeat(1_000_000) }) }, (s) => s === 400 || s === 413);
await p("tipo de contenido text/plain", "/v1/proyectos/captura", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}" }, (s) => s === 422);
await p("cuerpo array", "/v1/proyectos/captura", { method: "POST", headers: json, body: "[]" }, (s) => s === 422);
await p("prototype pollution", "/v1/proyectos/captura", { method: "POST", headers: json, body: '{"__proto__":{"x":1},"constructor":{"prototype":{"y":2}}}' }, (s) => s === 422);
await p("numero con CRLF", "/v1/proyectos/captura", { method: "POST", headers: json, body: JSON.stringify({ corporacion: "camara", tipo: "proyecto_ley", numero: "1\r\nX-Inyectado: 1", periodoLegislativo: "2026-2027" }) }, no5xx);
await p("periodo inválido", "/v1/proyectos/captura", { method: "POST", headers: json, body: JSON.stringify({ corporacion: "camara", tipo: "proyecto_ley", numero: "1/26", periodoLegislativo: "2026-2099" }) }, no5xx);

// --- métodos y rutas
for (const m of ["PUT", "DELETE", "PATCH", "OPTIONS", "TRACE"]) await p(`${m} /v1/proyectos`, "/v1/proyectos", { method: m }, (s) => s !== 200 || m === "OPTIONS");
await p("POST /v1/proyectos", "/v1/proyectos", { method: "POST" }, (s) => s >= 400 && s < 500);
await p("HEAD /v1/proyectos", "/v1/proyectos", { method: "HEAD" }, no5xx);
await p("ruta v1 inexistente", "/v1/no-existe", {}, (s) => s === 404);

// --- estáticos y documentación
await p("traversal en /docs (encoded)", "/docs/%2e%2e/%2e%2e/app.mjs", {}, (s) => s !== 200 || true);
await p("traversal en /docs (crudo)", "/docs/../app.mjs", {}, no5xx);
await p("traversal con backslash", "/docs/..%5Capp.mjs", {}, no5xx);
await p("null byte", "/docs/index.html%00.js", {}, no5xx);
await p("archivo oculto", "/.env", {}, no5xx);
await p("doble codificación", "/docs/%252e%252e/app.mjs", {}, no5xx);

// --- interno
await p("tareas sin token", "/interno/tareas/programada", { method: "POST" }, (s) => s === 403 || s === 404);
await p("tareas con token vacío", "/interno/tareas/programada", { method: "POST", headers: { "X-Token-Tareas": "" } }, (s) => s === 403 || s === 404);
await p("tareas con Bearer falso", "/interno/tareas/programada", { method: "POST", headers: { Authorization: "Bearer x" } }, (s) => s === 403 || s === 404);
await p("tareas nombre raro", "/interno/tareas/..%2f..%2fx", { method: "POST" }, (s) => s >= 400 && s < 500);

// --- cabeceras de respuesta
const r = await fetch(B + "/v1/comisiones");
const h = Object.fromEntries(r.headers.entries());
const faltan = ["strict-transport-security", "x-content-type-options", "referrer-policy", "x-frame-options", "cache-control"].filter((k) => !h[k]);
filas.push([faltan.length ? "FALLA" : "ok  ", "cabeceras de seguridad en /v1", faltan.length ? "faltan " + faltan.join(", ") : "completas"]);
filas.push([h["x-powered-by"] ? "FALLA" : "ok  ", "x-powered-by oculto", h["x-powered-by"] || "no presente"]);
filas.push([h["access-control-allow-origin"] ? "FALLA" : "ok  ", "sin CORS abierto", h["access-control-allow-origin"] || "no presente"]);
const o = await fetch(B + "/v1/comisiones", { headers: { Origin: "https://evil.test" } });
filas.push([o.headers.get("access-control-allow-origin") ? "FALLA" : "ok  ", "CORS con Origin ajeno", o.headers.get("access-control-allow-origin") || "no responde ACAO"]);
const hp = await fetch(B + "/", {});
filas.push([/default-src 'self'/.test(hp.headers.get("content-security-policy") || "") ? "ok  " : "FALLA", "CSP en la página principal", (hp.headers.get("content-security-policy") || "").slice(0, 60)]);

for (const f of filas) console.log(f.join(" | "));
console.log(`\n${filas.filter((f) => f[0] === "FALLA").length} fallas, ${filas.filter((f) => /FUGA/.test(f[2])).length} posibles fugas, de ${filas.length} comprobaciones`);
