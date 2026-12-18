/* ============================================================
   Shared helpers for the Chervro certificate API.
   Runs on Cloudflare Pages Functions.
   ============================================================ */

export function json(data, status){
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

export function noDb(){
  return json({
    error: "database_not_bound",
    message: "The D1 database is not bound to this project. In the Cloudflare dashboard open Workers & Pages, pick this project, then Settings, Bindings, and add a D1 binding named DB."
  }, 500);
}

/* ---------- Cloudflare Access ----------
   Cloudflare Access is the real gate: it blocks unauthenticated
   requests at the edge before they ever reach this code. What
   follows is a second layer, so that a misconfigured or removed
   Access policy cannot silently leave the write endpoints open.

   Set ACCESS_TEAM_DOMAIN and ACCESS_AUD as environment variables
   and the token is verified properly. Without them the code only
   checks that Access put a token on the request at all, which is
   weaker, so the setup guide asks for both.
   ---------------------------------------------------------- */

let KEY_CACHE = { at: 0, keys: null };

/* Accepts the team domain written any of the ways it appears in the
   Cloudflare dashboard: "chervro", "chervro.cloudflareaccess.com",
   or the full "https://chervro.cloudflareaccess.com/". */
function normaliseTeamDomain(raw){
  let t = String(raw || "").trim().toLowerCase();
  t = t.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (!t) return "";
  if (!t.includes(".")) t = t + ".cloudflareaccess.com";
  return t;
}

async function accessKeys(teamDomain){
  const now = Date.now();
  if (KEY_CACHE.keys && (now - KEY_CACHE.at) < 3600000) return KEY_CACHE.keys;
  const url = "https://" + normaliseTeamDomain(teamDomain) + "/cdn-cgi/access/certs";
  const res = await fetch(url, { cf: { cacheTtl: 3600 } });
  if (!res.ok) throw new Error("could not fetch Access keys");
  const body = await res.json();
  KEY_CACHE = { at: now, keys: body.keys || [] };
  return KEY_CACHE.keys;
}

function b64urlToBytes(s){
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function verifyAccessJwt(token, teamDomain, aud){
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
  const sig = b64urlToBytes(parts[2]);
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) return null;
  if (payload.nbf && payload.nbf > now + 60) return null;
  if (payload.iss && payload.iss !== "https://" + normaliseTeamDomain(teamDomain)) return null;

  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (aud && auds.indexOf(aud) === -1) return null;

  const keys = await accessKeys(teamDomain);
  const jwk = keys.find(function(k){ return k.kid === header.kid; });
  if (!jwk) return null;

  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, signed);
  if (!ok) return null;
  return payload;
}

/* Returns the signed-in user's email, or null when the request is
   not authenticated. Callers must treat null as "refuse". */
export async function requireAccess(request, env){
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return null;

  const team = (env && env.ACCESS_TEAM_DOMAIN) || "";
  const aud  = (env && env.ACCESS_AUD) || "";

  if (!team || !aud){
    /* Not fully configured: fall back to trusting that Access put
       the token there, which is true whenever the Access policy is
       in place on this path. */
    try{
      const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(token.split(".")[1])));
      return payload.email || "unknown";
    } catch (e) { return null; }
  }

  try{
    const payload = await verifyAccessJwt(token, team, aud);
    return payload ? (payload.email || "unknown") : null;
  } catch (e){
    return null;
  }
}

export function denied(){
  return json({
    error: "not_signed_in",
    message: "This action needs a signed-in Chervro staff account."
  }, 403);
}

/* ---------- certificate numbers ---------- */

const ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1

export function makeToken(n){
  const bytes = new Uint8Array(n || 4);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  return out;
}

export function buildId(year, seq){
  return "CHV-" + year + "-" + String(seq).padStart(4, "0") + "-" + makeToken(4);
}

/* ---------- row shaping ---------- */

/* Public shape: never includes the participant's email address. */
export function publicRow(r){
  const o = {
    id: r.id,
    name: r.name,
    programme: r.programme,
    start: r.start_date || "",
    end: r.end_date || "",
    issued: r.issued || "",
    remarks: r.remarks || ""
  };
  if (r.revoked){
    o.revoked = true;
    if (r.revoked_reason) o.revokedReason = r.revoked_reason;
  }
  return o;
}

/* Staff shape: adds the email so the desk can send the message. */
export function adminRow(r){
  const o = publicRow(r);
  o.email = r.email || "";
  o.createdAt = r.created_at || "";
  return o;
}

export function clean(v, max){
  if (v === null || v === undefined) return "";
  return String(v).replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max || 200);
}

export function isDate(v){
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
}
