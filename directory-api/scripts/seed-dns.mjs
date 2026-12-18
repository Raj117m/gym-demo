// Same as seed.mjs, for a laptop whose own DNS cannot find the new database host yet: it looks the host up through Google DNS.
import { Resolver } from "node:dns";
import { neonConfig } from "@neondatabase/serverless";
const r = new Resolver();
r.setServers(["8.8.8.8", "1.1.1.1"]);
const orig = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = new URL(typeof url === "string" ? url : url.url);
  const ip = await new Promise((res, rej) => r.resolve4(u.hostname, (e, a) => (e ? rej(e) : res(a[0]))));
  const { request } = await import("node:https");
  return await new Promise((resolve, reject) => {
    const req = request({ host: ip, servername: u.hostname, path: u.pathname + u.search, method: init?.method ?? "GET", headers: { ...Object.fromEntries(new Headers(init?.headers)), host: u.hostname } }, (resp) => {
      const chunks = [];
      resp.on("data", (c) => chunks.push(c));
      resp.on("end", () => resolve(new Response(Buffer.concat(chunks), { status: resp.statusCode, headers: resp.headers })));
    });
    req.on("error", reject);
    if (init?.body) req.write(init.body);
    req.end();
  });
};
void orig; void neonConfig;
await import("./seed.mjs");
