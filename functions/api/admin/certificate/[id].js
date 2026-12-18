/* ============================================================
   /api/admin/certificate/<id>

   PATCH   revoke or restore a certificate (staff only)
   PUT     correct the details of a certificate (staff only)
   DELETE  remove a certificate entirely (staff only)

   Revoking is the right tool in almost every case. It keeps the
   number resolvable and tells whoever scans it that the
   certificate was withdrawn, which is what an employer needs to
   know. Deleting makes the number vanish, so a scan then reads
   "no record found", as though it had never been issued.
   ============================================================ */

import { json, noDb, denied, requireAccess, adminRow, clean, isDate } from "../../../_shared.js";

function idFrom(context){
  return String((context.params && context.params.id) || "").trim().toUpperCase();
}

export async function onRequestPatch(context){
  const { request, env } = context;
  if (!env || !env.DB) return noDb();
  if (!(await requireAccess(request, env))) return denied();

  const id = idFrom(context);
  if (!id) return json({ error: "id_required" }, 400);

  let body;
  try { body = await request.json(); }
  catch (e) { return json({ error: "bad_json" }, 400); }

  const revoked = body.revoked ? 1 : 0;
  const reason  = revoked ? clean(body.revokedReason, 200) : "";

  try{
    const res = await env.DB
      .prepare("UPDATE certificates SET revoked = ?, revoked_reason = ? WHERE id = ?")
      .bind(revoked, reason || null, id)
      .run();
    const changed = res && res.meta ? res.meta.changes : 1;
    if (!changed) return json({ error: "not_found" }, 404);
  } catch (e){
    return json({ error: "update_failed", message: String(e && e.message || e) }, 500);
  }

  return json({ ok: true, id: id, revoked: !!revoked });
}

export async function onRequestPut(context){
  const { request, env } = context;
  if (!env || !env.DB) return noDb();
  if (!(await requireAccess(request, env))) return denied();

  const id = idFrom(context);
  if (!id) return json({ error: "id_required" }, 400);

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

  if (!name)           return json({ error: "name_required",   message: "Enter the participant's name." }, 400);
  if (!programme)      return json({ error: "programme_required", message: "Choose or type the programme." }, 400);
  if (!isDate(end))    return json({ error: "end_required",    message: "Enter the date training ended." }, 400);
  if (!isDate(issued)) return json({ error: "issued_required", message: "Enter the certificate date." }, 400);
  if (start && !isDate(start)) return json({ error: "bad_start" }, 400);

  try{
    const res = await env.DB.prepare(
      "UPDATE certificates SET name = ?, email = ?, programme = ?, start_date = ?, end_date = ?, issued = ?, remarks = ? WHERE id = ?"
    ).bind(name, email, programme, start, end, issued, remarks, id).run();
    const changed = res && res.meta ? res.meta.changes : 1;
    if (!changed) return json({ error: "not_found" }, 404);
  } catch (e){
    return json({ error: "update_failed", message: String(e && e.message || e) }, 500);
  }

  const row = await env.DB.prepare("SELECT * FROM certificates WHERE id = ?").bind(id).first();
  return json({ certificate: adminRow(row) });
}

export async function onRequestDelete(context){
  const { request, env } = context;
  if (!env || !env.DB) return noDb();
  if (!(await requireAccess(request, env))) return denied();

  const id = idFrom(context);
  if (!id) return json({ error: "id_required" }, 400);

  try{
    const res = await env.DB.prepare("DELETE FROM certificates WHERE id = ?").bind(id).run();
    const changed = res && res.meta ? res.meta.changes : 1;
    if (!changed) return json({ error: "not_found" }, 404);
  } catch (e){
    return json({ error: "delete_failed", message: String(e && e.message || e) }, 500);
  }

  return json({ ok: true, id: id });
}

export async function onRequest(context){
  const m = context.request.method;
  if (m === "PATCH")  return onRequestPatch(context);
  if (m === "PUT")    return onRequestPut(context);
  if (m === "DELETE") return onRequestDelete(context);
  return json({ error: "method_not_allowed" }, 405);
}
