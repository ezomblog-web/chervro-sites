/* ============================================================
   /api/admin/certificates

   GET   list every certificate (staff only)
   POST  issue a new certificate (staff only)

   This path must be covered by a Cloudflare Access policy. Access
   blocks unauthenticated callers at the edge; requireAccess is a
   second check in case that policy is ever removed.
   ============================================================ */

import { json, noDb, denied, requireAccess, adminRow, buildId, clean, isDate } from "../../_shared.js";

export async function onRequestGet(context){
  const { request, env } = context;
  if (!env || !env.DB) return noDb();
  const who = await requireAccess(request, env);
  if (!who) return denied();

  let rows;
  try{
    rows = await env.DB
      .prepare("SELECT * FROM certificates ORDER BY created_at DESC LIMIT 5000")
      .all();
  } catch (e){
    return json({ error: "list_failed", message: String(e && e.message || e) }, 500);
  }

  return json({ signedInAs: who, certificates: (rows.results || []).map(adminRow) });
}

export async function onRequestPost(context){
  const { request, env } = context;
  if (!env || !env.DB) return noDb();

  const who = await requireAccess(request, env);
  if (!who) return denied();

  let body;
  try { body = await request.json(); }
  catch (e) { return json({ error: "bad_json" }, 400); }

  const name      = clean(body.name, 120);
  const programme = clean(body.programme, 160);
  const email     = clean(body.email, 160);
  const remarks   = clean(body.remarks, 400);
  const start     = clean(body.start, 10);
  const end       = clean(body.end, 10);
  const issued    = clean(body.issued, 10);

  if (!name)      return json({ error: "name_required",      message: "Enter the participant's name." }, 400);
  if (!programme) return json({ error: "programme_required", message: "Choose or type the programme." }, 400);
  if (!isDate(end))    return json({ error: "end_required",   message: "Enter the date training ended." }, 400);
  if (!isDate(issued)) return json({ error: "issued_required", message: "Enter the certificate date." }, 400);
  if (start && !isDate(start)) return json({ error: "bad_start" }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
    return json({ error: "bad_email", message: "That email address does not look right." }, 400);
  }

  const year = issued.slice(0, 4);

  /* Work out the next number in the year, then make sure the
     generated id is free. The random block makes a clash very
     unlikely, but a retry costs nothing and removes the risk. */
  let id = null;
  try{
    const row = await env.DB
      .prepare("SELECT id FROM certificates WHERE id LIKE ? ORDER BY id DESC LIMIT 1")
      .bind("CHV-" + year + "-%")
      .first();

    let seq = 1;
    if (row && row.id){
      const m = String(row.id).match(/^CHV-\d{4}-(\d{4})/);
      if (m) seq = Number(m[1]) + 1;
    }

    for (let attempt = 0; attempt < 6; attempt++){
      const candidate = buildId(year, seq);
      const clash = await env.DB
        .prepare("SELECT 1 AS x FROM certificates WHERE id = ?")
        .bind(candidate).first();
      if (!clash){ id = candidate; break; }
      seq++;
    }
  } catch (e){
    return json({ error: "numbering_failed", message: String(e && e.message || e) }, 500);
  }

  if (!id) return json({ error: "numbering_failed", message: "Could not allocate a certificate number." }, 500);

  const createdAt = new Date().toISOString();

  try{
    await env.DB.prepare(
      "INSERT INTO certificates (id, name, email, programme, start_date, end_date, issued, remarks, revoked, revoked_reason, created_at, issued_by) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)"
    ).bind(id, name, email, programme, start, end, issued, remarks, createdAt, who).run();
  } catch (e){
    return json({ error: "save_failed", message: String(e && e.message || e) }, 500);
  }

  return json({
    certificate: adminRow({
      id: id, name: name, email: email, programme: programme,
      start_date: start, end_date: end, issued: issued,
      remarks: remarks, revoked: 0, created_at: createdAt
    })
  }, 201);
}

export async function onRequest(context){
  const m = context.request.method;
  if (m === "GET")  return onRequestGet(context);
  if (m === "POST") return onRequestPost(context);
  return json({ error: "method_not_allowed" }, 405);
}
