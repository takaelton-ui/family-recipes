// Fetches one recipe page or photo for a signed-in family member. Browsers cannot read other websites directly.
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const PAGE = 5_000_000, PHOTO = 12_000_000;

function privateIp(ip: string) {
  const v = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (v.includes(":")) return !/^[23][0-9a-f]{3}:/.test(v) || v.startsWith("2002:") || v.startsWith("2001:0:") || v.startsWith("2001::");
  const [a, b] = v.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
}
async function check(link: string) {
  const u = new URL(link);
  const h = u.hostname;
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password) throw new Error("address");
  if (!h.includes(".") && !h.startsWith("[")) throw new Error("address");
  if (/\.(local|internal|localhost|home|lan)\.?$/i.test(h)) throw new Error("address");
  if (/^[\d.]+$/.test(h) || h.startsWith("[")) { if (privateIp(h)) throw new Error("address"); return u; }
  for (const kind of ["A", "AAAA"] as const) {
    let ips: string[] = [];
    try { ips = await Deno.resolveDns(h, kind); } catch { /* no record of this kind */ }
    if (ips.some(privateIp)) throw new Error("address");
  }
  return u;
}
async function limited(r: Response, max: number) {
  const parts: Uint8Array[] = []; let n = 0;
  for await (const c of r.body!) { n += c.length; if (n > max) throw new Error("size"); parts.push(c); }
  const out = new Uint8Array(n); let at = 0;
  for (const c of parts) { out.set(c, at); at += c.length; }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "Use POST." });
  const who = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/members?select=user_id&limit=1", { headers: { Authorization: req.headers.get("Authorization") ?? "", apikey: req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "" } });
  if (!who.ok || !(await who.json()).length) return reply(403, { error: "Only family members can do this." });
  try {
    const { url } = await req.json();
    let u = await check(String(url)), r: Response;
    for (let hop = 0; ; hop++) {
      r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0 (compatible; FamilyRecipes/1.0)", Accept: "text/html,image/jpeg,image/png,image/webp;q=0.9,*/*;q=0.5", "Accept-Language": "en,nl;q=0.8" } });
      const to = r.headers.get("Location");
      if (r.status < 300 || r.status > 399 || !to) break;
      await r.body?.cancel();
      if (hop >= 5) throw new Error("address");
      u = await check(new URL(to, u).href);
    }
    if (!r.ok) return reply(200, { error: "The website did not allow the page to be read (" + r.status + "). Copy the text and use Paste text." });
    const type = (r.headers.get("Content-Type") ?? "").toLowerCase();
    if (/^image\/(jpeg|png|webp|gif|avif)/.test(type)) return new Response(await limited(r, PHOTO), { headers: { ...CORS, "Content-Type": "application/octet-stream" } });
    if (!/html/.test(type)) return reply(200, { error: "This link is not a web page." });
    const set = type.match(/charset=["']?([\w-]+)/)?.[1] ?? "utf-8";
    const bytes = await limited(r, PAGE);
    let html; try { html = new TextDecoder(set).decode(bytes); } catch { html = new TextDecoder().decode(bytes); }
    return reply(200, { url: u.href, html });
  } catch (e) {
    const m = (e as Error).message;
    return reply(200, { error: m === "size" ? "This page is too large to read." : m === "address" ? "Check the link and try again." : "The website could not be reached. Check the link and try again." });
  }
});
