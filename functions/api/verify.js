/* ============================================================
   GET /api/verify?id=CHV-2026-0001-7K3M

   Public. Anyone scanning a QR code reaches this. It returns one
   certificate and nothing else, so the full register can never be
   downloaded and the participant list stays private. The email
   address is never returned here.
   ============================================================ */

import { json, noDb, publicRow } from "../_shared.js";

export async function onRequestGet(context){
  const { request, env } = context;

  if (!env || !env.DB) return noDb();

  const url = new URL(request.url);
  const raw = (url.searchParams.get("id") || "").trim().toUpperCase();

  /* Shape check first: it costs nothing and keeps rubbish away
     from the database. */
  if (!/^CHV-\d{4}-\d{4}-[A-Z0-9]{4}$/.test(raw)){
    return json({ found: false, reason: "malformed" }, 200);
  }

  let row;
  try{
    row = await env.DB
      .prepare("SELECT id, name, programme, start_date, end_date, issued, remarks, revoked, revoked_reason FROM certificates WHERE id = ?")
      .bind(raw)
      .first();
  } catch (e){
    return json({ error: "lookup_failed", message: "The register could not be reached." }, 500);
  }

  if (!row) return json({ found: false }, 200);

  return json({ found: true, certificate: publicRow(row) });
}

export async function onRequest(context){
  if (context.request.method !== "GET"){
    return json({ error: "method_not_allowed" }, 405);
  }
  return onRequestGet(context);
}
