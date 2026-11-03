import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { iniciarApp } from "./ayudas.mjs";

const PUBLICA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

test("la web compilada declara la imagen Open Graph con URL absoluta y el servidor la entrega como PNG", { skip: !fs.existsSync(path.join(PUBLICA, "index.html")) && "no hay web compilada en public/" }, async () => {
  const h = await iniciarApp({ dirPublica: PUBLICA });
  try {
    const pagina = await h.pedir("/");
    assert.equal(pagina.status, 200);
    const imagen = /<meta property="og:image" content="([^"]+)"/.exec(pagina.texto)?.[1];
    assert.match(imagen, /^https:\/\/[^/]+\/og-image\.png$/, "og:image debe ser una URL absoluta");
    assert.match(pagina.texto, /<meta name="twitter:card" content="summary_large_image"/);
    assert.match(pagina.texto, /<meta property="og:image:width" content="1200"/);
    assert.ok(!pagina.texto.includes("%MARCA_"), "no quedan marcadores sin reemplazar");

    // Lo que pide el rastreador de la red social: la ruta de la imagen, sin pasar por la web de una sola página.
    const r = await fetch(`${h.url}${new URL(imagen).pathname}`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "image/png");
    const bytes = Buffer.from(await r.arrayBuffer());
    assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.ok(bytes.length < 300 * 1024, `la imagen pesa ${bytes.length} bytes`);
    assert.equal(bytes.readUInt32BE(16), 1200);
    assert.equal(bytes.readUInt32BE(20), 630);
    assert.match(r.headers.get("cache-control") || "", /./, "con política de caché");
  } finally {
    await h.cerrar();
  }
});
