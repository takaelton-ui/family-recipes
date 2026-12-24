// Talks to the Bosch oven through Home Connect. For signed-in family members only.
// Secrets: HOMECONNECT_CLIENT_ID and HOMECONNECT_CLIENT_SECRET. The keys Home Connect gives us stay in the table oven_link.
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const HC = "https://api.home-connect.com", SDK = "application/vnd.bsh.sdk.v1+json";
const PROGRAMS: Record<string, string> = { hot: "Cooking.Oven.Program.HeatingMode.HotAir", both: "Cooking.Oven.Program.HeatingMode.TopBottomHeating" };
class Say extends Error {} // a message that may be shown in the app

// ---------- our own table, with the server key ----------
function serverKey() {
  try { const all = JSON.parse(env("SUPABASE_SECRET_KEYS")); const k = all.default ?? Object.values(all)[0]; if (typeof k === "string") return k; } catch { /* older projects have one key */ }
  return env("SUPABASE_SERVICE_ROLE_KEY");
}
async function table(method: string, query = "", body?: unknown) {
  const k = serverKey(), h: Record<string, string> = { apikey: k, "Content-Type": "application/json", Prefer: "return=representation,resolution=merge-duplicates" };
  if (k.startsWith("eyJ")) h.Authorization = "Bearer " + k; // the new keys go in apikey alone
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/oven_link" + query, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { console.error("table", r.status, (await r.text()).slice(0, 300)); throw new Say("The database needs the oven update from Claude first (the SQL file in the chat)."); }
  return await r.json();
}
type Link = { refresh_token: string; access_token: string; expires_at: string; ha_id: string; name: string; linked_at: string };
const link = async (): Promise<Link | null> => (await table("GET", "?id=eq.1&select=*"))[0] ?? null;

// ---------- signing in to Home Connect ----------
async function oauth(path: string, form: Record<string, string>) {
  const r = await fetch(HC + "/security/oauth/" + path, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form), signal: AbortSignal.timeout(15000) });
  return { ok: r.ok, status: r.status, d: await r.json().catch(() => ({})) };
}
const secret = () => env("HOMECONNECT_CLIENT_SECRET") ? { client_secret: env("HOMECONNECT_CLIENT_SECRET") } : {};
const keep = (d: Record<string, unknown>, more = {}) => table("POST", "", { id: 1, access_token: d.access_token, refresh_token: d.refresh_token, expires_at: new Date(Date.now() + Number(d.expires_in ?? 86400) * 1000).toISOString(), ...more });
async function token(l: Link, force = false): Promise<string> {
  if (!force && l.access_token && Date.parse(l.expires_at) - Date.now() > 300_000) return l.access_token;
  const { ok, status, d } = await oauth("token", { grant_type: "refresh_token", refresh_token: l.refresh_token, client_id: env("HOMECONNECT_CLIENT_ID"), ...secret() });
  if (ok && d.access_token) { await keep({ refresh_token: l.refresh_token, ...d }); return d.access_token; }
  const now = await link(); // the other phone may have just renewed it
  if (now && now.refresh_token !== l.refresh_token) return now.access_token;
  console.error("refresh", status, d.error, d.error_description);
  if (d.error === "invalid_grant") { await table("DELETE", "?id=eq.1"); throw new Say("The link with Home Connect has ended. Connect the oven again."); }
  throw new Say("Home Connect did not answer. Try again in a minute.");
}

// While you approve in Home Connect, the row keeps the code (in ha_id, with an empty refresh_token), so any phone or browser can finish.
const pending = (l: Link | null) => !!l && !l.refresh_token;
async function finish(device: string): Promise<{ linked?: true; slower?: boolean }> {
  const { ok, d } = await oauth("token", { grant_type: "device_code", device_code: device, client_id: env("HOMECONNECT_CLIENT_ID"), ...secret() });
  if (ok && d.access_token) { await keep(d, { ha_id: "", name: "", linked_at: new Date().toISOString() }); return { linked: true }; }
  if (d.error === "authorization_pending" || d.error === "slow_down") return { slower: d.error === "slow_down" };
  const now = await link(); if (now?.refresh_token && Date.now() - Date.parse(now.linked_at) < 600_000) return { linked: true }; // another screen was just ahead of us
  console.error("poll", d.error, d.error_description);
  if (pending(now) && now!.ha_id === device) await table("DELETE", "?id=eq.1");
  throw new Say(d.error === "access_denied" ? "The sign-in was refused." : d.error === "expired_token" ? "The code has expired. Start again." : "Home Connect did not finish the sign-in: " + String(d.error_description ?? d.error ?? "unknown").slice(0, 160));
}

// ---------- the oven ----------
const WHY: [RegExp, string][] = [
  [/RemoteControlNotActive|RemoteControlActive/i, "Remote control is off on the oven. Turn it on in the oven's Home Connect menu."],
  [/RemoteStart|RemoteControlStart/i, "Remote start is not allowed. Turn it on at the oven, then try again. The oven turns it off by itself after about a day."],
  [/LocalControl/i, "Someone is using the oven's own buttons. Wait a moment and try again."],
  [/Door/i, "The oven door is open. Close it and try again."],
  [/WrongOperationState|OperationState|ActiveProgramNotSet/i, "The oven is busy or off. Check its display."],
  [/HomeAppliance.*(Offline|connection)|Connection.*Initialized/i, "The oven is not online. Check that it is on and connected to Wi-Fi."],
  [/UnsupportedProgram|ProgramNotSupported|UnsupportedOption|InvalidUIDValue|OptionValue|SetpointTemperature/i, "Your oven does not accept these settings. Try another heating type or temperature."],
];
async function hc(l: Link, method: string, path: string, body?: unknown, again = false): Promise<any> {
  const t = await token(l, again);
  const r = await fetch(HC + "/api/homeappliances" + path, { method, headers: { Authorization: "Bearer " + t, Accept: SDK, "Accept-Language": "en-GB", ...(body ? { "Content-Type": SDK } : {}) }, body: body ? JSON.stringify({ data: body }) : undefined, signal: AbortSignal.timeout(20000) });
  if (r.status === 401 && !again) { await r.body?.cancel(); return hc((await link()) ?? l, method, path, body, true); }
  if (r.status === 204) return null;
  const d = await r.json().catch(() => ({}));
  if (r.ok) return d.data;
  const key = String(d.error?.key ?? "") + " " + String(d.error?.description ?? ""); console.error(method, path.replace(/^\/[^/]+/, "/…"), r.status, key.slice(0, 300));
  if (r.status === 404 && /NoProgram/i.test(key)) return null;
  if (r.status === 429) throw new Say("Too many requests to the oven. Wait a few minutes.");
  if (r.status === 403 && /scope/i.test(key)) throw new Say("Home Connect did not give permission to control the oven. Connect it again and allow everything it asks.");
  throw new Say(WHY.find(([re]) => re.test(key))?.[1] ?? "The oven did not accept this" + (d.error?.description ? ": " + String(d.error.description).slice(0, 160) : ". Try again."));
}
async function findOven(l: Link) {
  const all = (await hc(l, "GET", ""))?.homeappliances ?? [], o = all.find((x: any) => x.haId === l.ha_id) ?? all.find((x: any) => x.type === "Oven");
  if (!o) throw new Say("No oven was found in this Home Connect account. Add the oven in the Home Connect app first.");
  if (o.haId !== l.ha_id) await table("PATCH", "?id=eq.1", { ha_id: o.haId, name: String(o.name ?? "Oven").slice(0, 80) });
  return o;
}
const last = (v: unknown) => String(v ?? "").split(".").pop() ?? "";
async function state(l: Link) {
  const o = await findOven(l); if (!o.connected) return { linked: true, name: o.name, online: false };
  const at = "/" + encodeURIComponent(o.haId), s: Record<string, unknown> = {};
  for (const x of (await hc(l, "GET", at + "/status"))?.status ?? []) s[x.key] = x.value;
  const run = /Run|Pause|DelayedStart/.test(last(s["BSH.Common.Status.OperationState"])), p = run ? await hc(l, "GET", at + "/programs/active") : null;
  const opt = (k: string) => p?.options?.find((x: any) => x.key === k)?.value;
  return { linked: true, name: o.name, online: true, remote: s["BSH.Common.Status.RemoteControlActive"] !== false, start: s["BSH.Common.Status.RemoteControlStartAllowed"] === true, busy: s["BSH.Common.Status.LocalControlActive"] === true, door: last(s["BSH.Common.Status.DoorState"]), is: last(s["BSH.Common.Status.OperationState"]),
    now: s["Cooking.Oven.Status.CurrentCavityTemperature"] ?? null, running: p ? { heat: Object.keys(PROGRAMS).find((k) => PROGRAMS[k] === p.key) ?? last(p.key), temp: opt("Cooking.Oven.Option.SetpointTemperature") ?? null, left: opt("BSH.Common.Option.RemainingProgramTime") ?? null } : null };
}
async function send(l: Link, b: Record<string, unknown>) {
  const key = PROGRAMS[String(b.heat)], temp = Number(b.temp), min = b.minutes == null || b.minutes === "" ? 0 : Number(b.minutes), start = b.start === true;
  if (!key || !Number.isInteger(temp) || temp < 30 || temp > 275 || !Number.isInteger(min) || min < 0 || min > 720) throw new Say("Choose a temperature from 30 to 275 °C and a time up to 12 hours.");
  const o = await findOven(l); if (!o.connected) throw new Say("The oven is not online. Check that it is on and connected to Wi-Fi.");
  const at = "/" + encodeURIComponent(o.haId), options = [{ key: "Cooking.Oven.Option.SetpointTemperature", value: temp, unit: "°C" }];
  const time = min ? [{ key: "BSH.Common.Option.Duration", value: min * 60, unit: "seconds" }] : [];
  let timed = min > 0;
  if (start) await hc(l, "PUT", at + "/programs/active", { key, options: [...options, ...time] });
  else try { await hc(l, "PUT", at + "/programs/selected", { key, options: [...options, ...time] }); }
    catch (e) { if (!min || !/does not accept these/.test((e as Error).message)) throw e; await hc(l, "PUT", at + "/programs/selected", { key, options }); timed = false; } // some ovens take a time only when they start
  return { sent: true, started: start, timed };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "Use POST." });
  const who = await fetch(env("SUPABASE_URL") + "/rest/v1/members?select=user_id&limit=1", { headers: { Authorization: req.headers.get("Authorization") ?? "", apikey: req.headers.get("apikey") ?? env("SUPABASE_ANON_KEY") } });
  if (!who.ok || !(await who.json()).length) return reply(403, { error: "Only family members can do this." });
  try {
    const b = await req.json(), id = env("HOMECONNECT_CLIENT_ID");
    if (!id) return reply(200, { error: "Home Connect is not set up yet. Save HOMECONNECT_CLIENT_ID and HOMECONNECT_CLIENT_SECRET in Supabase." });
    if (b.do === "connect") {
      const { ok, status, d } = await oauth("device_authorization", { client_id: id, scope: "IdentifyAppliance Oven-Monitor Oven-Control" });
      if (!ok || !d.device_code) { console.error("device", status, d.error, d.error_description); throw new Say(/client/i.test(String(d.error)) ? "Home Connect does not know this client ID yet. Check it in Supabase, and that the application uses Device Flow. A new application can take 15 minutes." : "Home Connect did not start the sign-in. Try again in a few minutes."); }
      const secs = Number(d.expires_in) || 300;
      if (!(await link())?.refresh_token) await table("POST", "", { id: 1, refresh_token: "", access_token: "", ha_id: String(d.device_code), name: "", expires_at: new Date(Date.now() + secs * 1000).toISOString() });
      return reply(200, { code: d.user_code, url: d.verification_uri_complete ?? d.verification_uri, device: d.device_code, wait: Math.max(5, Number(d.interval) || 5), seconds: secs });
    }
    if (b.do === "poll") {
      const f = await finish(String(b.device ?? "").slice(0, 2000));
      return reply(200, f.linked ? { linked: true } : { waiting: true, slower: f.slower });
    }
    let l = await link();
    if (pending(l)) {
      if (Date.parse(l!.expires_at) < Date.now()) { await table("DELETE", "?id=eq.1"); l = null; }
      else if (b.do === "state") { if (!(await finish(l!.ha_id)).linked) return reply(200, { linked: false, pending: true }); l = await link(); }
      else if (b.do !== "forget") l = null;
    }
    if (!l) return reply(200, { linked: false });
    if (b.do === "state") return reply(200, await state(l));
    if (b.do === "send") return reply(200, await send(l, b));
    if (b.do === "stop") { const o = await findOven(l); await hc(l, "DELETE", "/" + encodeURIComponent(o.haId) + "/programs/active"); return reply(200, { stopped: true }); }
    if (b.do === "forget") { await table("DELETE", "?id=eq.1"); return reply(200, { linked: false }); }
    return reply(400, { error: "Unknown request." });
  } catch (e) {
    if (!(e instanceof Say)) console.error(e);
    return reply(200, { error: e instanceof Say ? e.message : "The oven could not be reached. Try again." });
  }
});
