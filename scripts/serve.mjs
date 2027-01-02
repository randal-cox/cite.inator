import {normalizeImportLimits} from '../src/import-limits.mjs';
import {localImportExamples} from './local-import-examples.mjs';
import { importDemoRequest } from "./import-demo-service.mjs";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseDirectives } from "../src/compiler.mjs";
import { createCrossrefResolver } from "../src/crossref.mjs";
import { compileDemoStyles } from "./demo-styles.mjs";
import { createOpenLibraryResolver } from "../src/openlibrary.mjs";
import { canonicalIdentifierKey, makeCache, normalizeIdentifier, readCache } from "../src/records.mjs";

const root = new URL("../", import.meta.url);
const seedCache = readCache(JSON.parse(await readFile(new URL("dist/citations.json", root), "utf8")));
const cacheDirectory = process.env.CITATION_CACHE_DIR
  ? pathToFileURL(resolve(process.env.CITATION_CACHE_DIR) + "/")
  : new URL(".citation-cache/", root);
const filename = key => new URL(createHash("sha256").update(key).digest("hex") + ".json", cacheDirectory);
const store = {
  async get(key) {
    try {
      return JSON.parse(await readFile(filename(key), "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  },
  async set(key, value) {
    await mkdir(cacheDirectory, { recursive: true, mode: 0o700 });
    const temporary = new URL(randomUUID() + ".tmp", cacheDirectory);
    try {
      await writeFile(temporary, JSON.stringify(value, null, 2) + "\n", { mode: 0o600, flag: "wx" });
      await rename(temporary, filename(key));
    } finally {
      await rm(temporary, { force: true });
    }
  }
};
const live = createCrossrefResolver({ store, mailto: process.env.CROSSREF_MAILTO || "" });
const books = createOpenLibraryResolver({ store, mailto: process.env.OPENLIBRARY_MAILTO || "" });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function fromInput(input) {
  const value = input.trim();
  if (!value.startsWith("{")) return normalizeIdentifier(value);
  const tokens = parseDirectives(value);
  if (tokens.length !== 1 || tokens[0].type !== "citation" || tokens[0].items.length !== 1) return null;
  return tokens[0].items[0].identifier;
}

async function resolution(url) {
  const input = url.searchParams.get("identifier") || "";
  const mode = url.searchParams.get("mode") || "live";
  const identifier = input.length <= 2048 && fromInput(input);
  if (!identifier || !["live", "offline", "partial", "slow"].includes(mode)) {
    return { mode, state: "error", message: "Enter a valid identifier or a single citation directive.", record: null, ageSeconds: null };
  }
  const key = canonicalIdentifierKey(identifier);
  const seed = identifier.scheme === "local" ? seedCache.byId.get(identifier.value) : seedCache.byIdentifier.get(key);
  let data;
  if (mode === "live") {
    const force = url.searchParams.get("force") === "true";
    if (seed && (identifier.scheme === "local" || identifier.scheme === "isbn" && !force)) {
      data = { record: seed, state: "cached", message: "Showing a curated local record.", freshness: "unknown", ageSeconds: null };
    } else data = await (identifier.scheme === "isbn" ? books : live).resolve(key, { seed, force });
  } else if (mode === "slow") {
    await delay(2200);
    data = { state: seed ? "cached" : "unresolved", record: seed ?? null, message: seed ? "Slow response finished. Showing editorial metadata." : "This identifier has no editorial cache entry.", freshness: "unknown", ageSeconds: null };
  } else if (identifier.scheme !== "doi") {
    data = { record: seed ?? null, state: "error", message: "Choose a DOI to simulate a Crossref refresh.", freshness: "unknown", ageSeconds: null };
  } else {
    const simulatedTime = Math.max(Date.now(), (Date.parse(seed?.retrievedAt) || 0) + 48 * 60 * 60 * 1000);
    const simulated = createCrossrefResolver({
      now: () => simulatedTime,
      fetch: async () => mode === "offline"
        ? new Response("Synthetic provider outage", { status: 503 })
        : Response.json({ message: { DOI: identifier.value, title: [seed?.title || "Synthetic partial DOI record"] } })
    });
    data = await simulated.resolve(key, { seed, force: true });
    if (data.attempt) data.attempt = { ...data.attempt, simulated: true };
    if (mode === "partial" && !seed) {
      // This example title is synthetic. Keep it out of the reader's evidence.
      data = { ...data, record: null, message: "Crossref supplied partial metadata in the simulation. No editorial record is cached.", freshness: "unknown", ageSeconds: null };
    }
  }
  if (data.record && !data.record.abstract && seed?.abstract) {
    data.record = { ...data.record, abstract: seed.abstract };
  }
  const use = identifier.scheme === "local" ? identifier.value : key;
  const escaped = use.replace(/[\\{};|"]/g, "\\$&");
  const compiled = compileDemoStyles(`Inspect the current citation {cite ${escaped}}.\n\n{cite evidence} · {cite credit}\n\n{cite endnote}`, makeCache(data.record ? [data.record] : []), "live");
  return { ...data, mode, ...compiled };
}

const types = new Map([
  [".html", "text/html; charset=utf-8"], [".css", "text/css; charset=utf-8"], [".mjs", "text/javascript; charset=utf-8"], [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"], [".md", "text/plain; charset=utf-8"], [".txt", "text/plain; charset=utf-8"], [".svg", "image/svg+xml"], [".zip", "application/zip"],
  [".pdf", "application/pdf"], [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"], [".odt", "application/vnd.oasis.opendocument.text"]
]);
types.set('.wasm','application/wasm');
const serverImportLimits=normalizeImportLimits(JSON.parse(process.env.CITATION_IMPORT_LIMITS || '{}'));
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const files = /^\/(?:dist|docs|site(?:\/(?:assets|examples|import|documents|reference|tools|host))?|demos\/(?:static|dynamic|drop-in|import|sources))\/[\w.-]+\.(html|css|mjs|js|json|md|txt|svg|zip|pdf|docx|odt|wasm)$/;
const sourceFixtures = /^\/fixtures\/csl\/(?:synthetic\.csl|en-US\.xml)$/;
const directories = /^\/(?:site(?:\/(?:import|host))?|demos\/(?:static|dynamic|drop-in|import|sources))\/?$/;
const server = createServer(async (request, response) => {
  const send = (status, type, content) => {
    const policy = /^\/demos\/sources\/formatted\.html(?:\?|$)/.test(request.url)
      ? csp.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")
      : /^\/(?:demos|site)\/import\//.test(request.url) ? csp.replace("connect-src 'self'", "connect-src 'self' https://api.crossref.org https://openlibrary.org; worker-src 'self'") : csp;
    response.writeHead(status, { "Content-Type": type, "Content-Security-Policy": policy, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" });
    response.end(content);
  };
  const plain = types.get(".txt");
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    if (![`127.0.0.1:${server.address().port}`, `localhost:${server.address().port}`].includes(request.headers.host)) return send(400, plain, "Use the loopback demo address.");
    const url = new URL(request.url, origin);
    if (url.pathname === "/demos/import/review") {
      if (request.method !== 'POST' || !/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '') ||
          request.headers.origin && request.headers.origin !== `http://${request.headers.host}` ||
          request.headers['sec-fetch-site'] && !['same-origin','none'].includes(request.headers['sec-fetch-site'])) {
        return send(403,plain,'Use this demo from its local page.');
      }
      let size=0;const chunks=[];
      for await (const chunk of request) {
        size+=chunk.length;
        if(size>serverImportLimits.requestBytes)return send(413,plain,'The demo request is too large.');
        chunks.push(chunk);
      }
      try {
        const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const requestedLimits=normalizeImportLimits(input.limits);
        input.limits=Object.fromEntries(Object.entries(requestedLimits).map(([key,value])=>[key,Math.min(value,serverImportLimits[key])]));
        const result=importDemoRequest(input);
        return send(200,types.get('.json'),JSON.stringify(result));
      } catch(error) { return send(400,types.get('.json'),JSON.stringify({error:error.message})); }
    }
    if(url.pathname==='/demos/import/examples'||url.pathname.startsWith('/demos/import/examples/')){
      if(request.method!=='GET'||request.headers.origin&&request.headers.origin!==`http://${request.headers.host}`||request.headers['sec-fetch-site']&&!['same-origin','none'].includes(request.headers['sec-fetch-site']))return send(403,plain,'Use local examples from the demo.');
      const examples=await localImportExamples(process.env.CITATION_IMPORT_EXAMPLES_DIR,{limits:serverImportLimits});
      if(url.pathname==='/demos/import/examples')return send(200,types.get('.json'),JSON.stringify(examples.map(({id,label})=>({id,label}))));
      const selected=examples.find(item=>item.id===url.pathname.slice('/demos/import/examples/'.length));if(!selected)return send(404,plain,'Example not found.');
      try{return send(200,types.get('.json'),JSON.stringify({source:await selected.read()}));}catch{return send(400,types.get('.json'),JSON.stringify({error:'This local example cannot be read within the current import limits.'}));}
    }
    if (request.method !== "GET") return send(405, plain, "GET only.");
    if (url.pathname === "/") {
      response.writeHead(302, { Location: "/demos/static/" }).end();
      return;
    }
    if (url.pathname === "/demos/dynamic/resolve") {
      if (request.headers["sec-fetch-site"] && !["same-origin", "none"].includes(request.headers["sec-fetch-site"])) {
        return send(403, plain, "Use the resolution form on this demo.");
      }
      const result = await resolution(url);
      return send(200, types.get(".json"), JSON.stringify(result));
    }
    let { pathname } = url;
    if (directories.test(pathname)) {
      if (!pathname.endsWith("/")) {
        response.writeHead(302, { Location: pathname + "/" }).end();
        return;
      }
      pathname += "index.html";
    }
    const match = files.exec(pathname);
    if (!match && !sourceFixtures.test(pathname)) return send(404, plain, "Page not found.");
    const file = await readFile(new URL("." + pathname, root));
    return send(200, match ? types.get("." + match[1]) : "application/xml", file);
  } catch (error) {
    if (error.code === "ENOENT") return send(404, plain, "Page not found. Run npm run build first.");
    console.error(error);
    return send(500, plain, "Resolution or cache error.");
  }
});

const port = Number(process.env.CITATION_PORT || 4187);
server.listen(port, "127.0.0.1", () => {
  console.log(`cite.inator on http://127.0.0.1:${server.address().port}/`);
});
