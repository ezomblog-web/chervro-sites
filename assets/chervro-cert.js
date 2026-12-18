/* ============================================================
   Chervro Global Consult Ltd - certificate engine
   Shared by the issuing tool (/certificates/) and the public
   verification page (/verify/).

   CHANGE THE SIGNATORY NAMES IN CHERVRO_CFG BELOW.
   ============================================================ */

const CHERVRO_CFG = {
  org: "Chervro Global Consult Ltd",
  // Shown small under the logo. Left blank the line is omitted.
  // Put the real RC number here, e.g. "RC 1234567  \u2022  Abuja  \u2022  Port Harcourt".
  registration: "",

  // Signature blocks printed at the foot of every certificate.
  // A blank name prints an empty rule to sign over, which is normal.
  signatories: [
    { name: "Brandy Kome", role: "Managing Director" },
    { name: "", role: "Head of Training" }
  ],

  // ---------------------------------------------------------
  // THE PERMANENT ADDRESS PRINTED INTO EVERY QR CODE.
  // A certificate outlives the site it was issued from, so this
  // is fixed here rather than taken from the current page. Set it
  // once, before any real certificate is issued, and never change
  // it afterwards or every QR already in circulation breaks.
  // ---------------------------------------------------------
  publicSite: "https://chervro.com",

  programmes: [
    "HSE Level 1 & 2",
    "HSE Level 3",
    "NEBOSH",
    "Welding and Fabrication",
    "Coating Inspection and Corrosion Management",
    "Abrasive Blasting",
    "Hydro Blasting",
    "Industrial Painting and Coating",
    "NDT Inspection",
    "Basic Sea Survival Technique (BST)",
    "Fire Watch Training",
    "Emergency Response Rescue Operation (ERRO)",
    "Food Safety and Handling",
    "Crane Operator Training",
    "Swamp Buggy Operator Training",
    "Excavator Operator Training",
    "Scaffolding Training"
  ]
};

/* ---------- helpers ---------- */

function certOrigin(){
  return String(CHERVRO_CFG.publicSite || "").replace(/\/+$/, "");
}
function certVerifyUrl(id){
  return certOrigin() + "/verify/?id=" + encodeURIComponent(id);
}

/* ---------- API ----------
   Every read and write goes through the site's own API, which is
   backed by the register. The desk endpoints sit behind Cloudflare
   Access, so only signed-in staff reach them. ---------------- */

async function certApi(path, options){
  const res = await fetch(path, Object.assign({
    headers: { "content-type": "application/json" },
    credentials: "same-origin",
    cache: "no-store"
  }, options || {}));

  /* Access returns a redirect to its login page when the session
     has lapsed. fetch follows it and we end up with HTML. */
  const type = res.headers.get("content-type") || "";
  if (type.indexOf("application/json") === -1){
    if (res.status === 401 || res.status === 403 || res.redirected){
      const err = new Error("Your sign-in has expired. Reload the page to sign in again.");
      err.signedOut = true;
      throw err;
    }
    throw new Error("The server replied in an unexpected format.");
  }

  const body = await res.json();
  if (!res.ok){
    const err = new Error(body && body.message ? body.message : ("Request failed (" + res.status + ")"));
    err.code = body && body.error;
    throw err;
  }
  return body;
}

const CERT_MONTHS = ["January","February","March","April","May","June",
                     "July","August","September","October","November","December"];

function certFmtDate(iso){
  if (!iso) return "";
  const p = String(iso).split("-");
  if (p.length !== 3) return String(iso);
  const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  if (isNaN(d.getTime())) return String(iso);
  return d.getDate() + " " + CERT_MONTHS[d.getMonth()] + " " + d.getFullYear();
}
function certFmtShort(iso){
  if (!iso) return "";
  const p = String(iso).split("-");
  if (p.length !== 3) return String(iso);
  return p[2] + "/" + p[1] + "/" + p[0];
}

/* Certificate number: CHV-YYYY-NNNN-XXXX.
   The random block stops anyone guessing one record from another. */
function certMakeId(year, seq){
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
  let tok = "";
  const rnd = new Uint32Array(4);
  (window.crypto || window.msCrypto).getRandomValues(rnd);
  for (let i = 0; i < 4; i++) tok += abc[rnd[i] % abc.length];
  return "CHV-" + year + "-" + String(seq).padStart(4, "0") + "-" + tok;
}

/* ---------- engraved background ---------- */

function certGuilloche(){
  function rosette(cx, cy, R, r, d, turns, step){
    let p = "";
    for (let i = 0; i <= turns * 360; i += step){
      const t = i * Math.PI / 180;
      const k = (R - r) / r;
      const x = (R - r) * Math.cos(t) + d * Math.cos(k * t);
      const y = (R - r) * Math.sin(t) - d * Math.sin(k * t);
      p += (i === 0 ? "M" : "L") + (cx + x).toFixed(2) + " " + (cy + y).toFixed(2);
    }
    return p;
  }
  /* Two faint engine-turned rosettes, well off the reading area:
     one behind the seal, one in the upper left. Kept very light so
     they read as paper texture and never fight the text. */
  const left  = rosette(-30, 70, 170, 31, 108, 31, 5);
  const right = rosette(1153, 70, 170, 31, 108, 31, 5);
  const seal  = rosette(561, 611, 128, 27, 92, 27, 5);
  /* The diagonal field is drawn as real lines rather than an SVG
     <pattern>, because html2canvas cannot rasterise pattern fills
     and the PDF export would fail. */
  let field = "";
  for (let c = -800; c <= 1930; c += 10){
    field += "M" + (c - 794) + " 794L" + c + " 0";
  }
  return `
  <svg width="1123" height="794" viewBox="0 0 1123 794" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" aria-hidden="true">
    <path d="${field}" fill="none" stroke="#1E3CB4" stroke-opacity="0.04" stroke-width="0.45"/>
    <g fill="none" stroke="#1E3CB4" stroke-opacity="0.07" stroke-width="0.5">
      <path d="${left}"/>
      <path d="${right}"/>
      <path d="${seal}"/>
    </g>
  </svg>`;
}

/* ---------- seal ---------- */

function certSeal(){
  return `
  <svg width="160" height="160" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <path id="sealArcTop" d="M 80,80 m -58,0 a 58,58 0 1,1 116,0"
            transform="rotate(0 80 80)" fill="none"/>
      <path id="sealArcBot" d="M 80,80 m 58,0 a 58,58 0 1,1 -116,0" fill="none"/>
    </defs>
    <circle cx="80" cy="80" r="74" fill="none" stroke="#1E3CB4" stroke-width="2.4"/>
    <circle cx="80" cy="80" r="68" fill="none" stroke="#D42B27" stroke-width="1"/>
    <circle cx="80" cy="80" r="47" fill="none" stroke="#1E3CB4" stroke-width="1" stroke-dasharray="2 4"/>
    <g font-family="Sora,sans-serif" font-size="9.4" font-weight="700"
       letter-spacing="2.3" fill="#1E3CB4">
      <text><textPath href="#sealArcTop" startOffset="50%" text-anchor="middle">CHERVRO GLOBAL CONSULT LTD</textPath></text>
      <text><textPath href="#sealArcBot" startOffset="50%" text-anchor="middle">CERTIFIED TRAINING</textPath></text>
    </g>
    <g transform="translate(80,80)">
      <path d="M -17,-13 A 21,21 0 1,0 -17,13" fill="none" stroke="#1E3CB4" stroke-width="5" stroke-linecap="round"/>
      <path d="M -8,-19 A 25,25 0 0,1 16,-10"  fill="none" stroke="#D42B27" stroke-width="4" stroke-linecap="round"/>
      <circle cx="2" cy="0" r="12" fill="none" stroke="#2E9BDB" stroke-width="1.1"/>
      <path d="M -10,0 h 24 M 2,-12 v 24" stroke="#2E9BDB" stroke-width=".8"/>
      <path d="M -10,-6 Q 2,-10 14,-6 M -10,6 Q 2,10 14,6" fill="none" stroke="#2E9BDB" stroke-width=".8"/>
    </g>
    <text x="80" y="140" text-anchor="middle" font-family="IBM Plex Mono,monospace"
          font-size="7" letter-spacing="2.2" fill="#7A849E">AUTHENTIC</text>
  </svg>`;
}

/* ---------- QR ---------- */

function certQrDataUrl(text, size){
  const cv = document.createElement("canvas");
  /* global QRious */
  new QRious({
    element: cv,
    value: text,
    size: size || 460,
    level: "H",
    background: "#ffffff",
    foreground: "#0F1733",
    padding: 8
  });
  return cv.toDataURL("image/png");
}

/* ---------- render ---------- */

/* Every value below is written with textContent, never into an HTML
   string, so a name or remark can never inject markup. */
function certRender(rec, mountEl){
  mountEl.innerHTML = "";

  const wrap = document.createElement("div");
  wrap.className = "cert-wrap";

  const g = document.createElement("div");
  g.className = "cert-guilloche";
  g.innerHTML = certGuilloche();
  wrap.appendChild(g);

  const bo = document.createElement("div"); bo.className = "cert-border-outer"; wrap.appendChild(bo);
  const bi = document.createElement("div"); bi.className = "cert-border-inner"; wrap.appendChild(bi);
  ["tl","tr","bl","br"].forEach(function(c){
    const d = document.createElement("div");
    d.className = "cert-corner " + c;
    wrap.appendChild(d);
  });

  const inner = document.createElement("div");
  inner.className = "cert-inner";

  const logo = document.createElement("img");
  logo.className = "cert-logo";
  logo.src = (location.protocol === "file:" ? "../assets/" : "/assets/") + "chervro-logo.png";
  logo.alt = "";
  inner.appendChild(logo);

  if (CHERVRO_CFG.registration){
    const rc = document.createElement("div");
    rc.className = "cert-rc";
    rc.textContent = CHERVRO_CFG.registration;
    inner.appendChild(rc);
  }

  const title = document.createElement("div");
  title.className = "cert-title";
  title.textContent = "Certificate of Completion";
  inner.appendChild(title);

  const sub = document.createElement("div");
  sub.className = "cert-subtitle";
  sub.textContent = "Safety \u00b7 Engineering \u00b7 Industrial Training";
  inner.appendChild(sub);

  const div = document.createElement("div");
  div.className = "cert-divider";
  div.innerHTML = "<i></i><b></b><i></i>";
  inner.appendChild(div);

  const lead = document.createElement("div");
  lead.className = "cert-lead";
  lead.textContent = "This is to certify that";
  inner.appendChild(lead);

  const name = document.createElement("div");
  name.className = "cert-name";
  name.textContent = rec.name || "";
  inner.appendChild(name);

  const nline = document.createElement("div");
  nline.className = "cert-nameline";
  inner.appendChild(nline);

  const body = document.createElement("div");
  body.className = "cert-body";
  body.textContent = "has successfully completed the training programme in";
  inner.appendChild(body);

  const prog = document.createElement("div");
  prog.className = "cert-programme";
  prog.textContent = rec.programme || "";
  inner.appendChild(prog);

  const dates = document.createElement("div");
  dates.className = "cert-dates";
  if (rec.start && rec.end){
    dates.appendChild(document.createTextNode("Held from "));
    const s = document.createElement("span"); s.textContent = certFmtDate(rec.start); dates.appendChild(s);
    dates.appendChild(document.createTextNode(" to "));
    const e = document.createElement("span"); e.textContent = certFmtDate(rec.end); dates.appendChild(e);
  } else if (rec.end){
    dates.appendChild(document.createTextNode("Completed "));
    const e2 = document.createElement("span"); e2.textContent = certFmtDate(rec.end); dates.appendChild(e2);
  }
  inner.appendChild(dates);

  if (rec.remarks){
    const rem = document.createElement("div");
    rem.className = "cert-remarks";
    rem.textContent = rec.remarks;
    inner.appendChild(rem);
  }

  /* ---- footer ---- */
  const foot = document.createElement("div");
  foot.className = "cert-foot";

  const meta = document.createElement("div");
  meta.className = "cert-meta";
  [["Certificate No.", rec.id || ""], ["Date of Issue", certFmtDate(rec.issued)]]
    .forEach(function(pair){
      const row = document.createElement("div"); row.className = "row";
      const k = document.createElement("div"); k.className = "k"; k.textContent = pair[0];
      const v = document.createElement("div"); v.className = "v"; v.textContent = pair[1];
      row.appendChild(k); row.appendChild(v); meta.appendChild(row);
    });
  foot.appendChild(meta);

  const seal = document.createElement("div");
  seal.className = "cert-seal";
  seal.innerHTML = certSeal();
  foot.appendChild(seal);

  const qrBox = document.createElement("div");
  qrBox.className = "cert-qr";
  const qimg = document.createElement("img");
  try { qimg.src = certQrDataUrl(certVerifyUrl(rec.id), 460); }
  catch (err) { qimg.alt = ""; }
  qrBox.appendChild(qimg);
  const cap = document.createElement("div");
  cap.className = "cap";
  cap.textContent = "Scan to verify";
  qrBox.appendChild(cap);
  foot.appendChild(qrBox);

  inner.appendChild(foot);

  const sigs = document.createElement("div");
  sigs.className = "cert-sigs";
  CHERVRO_CFG.signatories.forEach(function(s){
    const box = document.createElement("div");
    box.className = "cert-sig";
    if (s.image){
      const im = document.createElement("img");
      im.className = "sigimg"; im.src = s.image; im.alt = "";
      box.appendChild(im);
    }
    const ln = document.createElement("div"); ln.className = "line"; box.appendChild(ln);
    const who = document.createElement("div"); who.className = "who";
    who.textContent = s.name || "\u00a0";
    box.appendChild(who);
    const role = document.createElement("div"); role.className = "role"; role.textContent = s.role; box.appendChild(role);
    sigs.appendChild(box);
  });
  inner.appendChild(sigs);

  wrap.appendChild(inner);

  if (rec.revoked){
    const v = document.createElement("div");
    v.className = "cert-void";
    const sp = document.createElement("span");
    sp.textContent = "Revoked";
    v.appendChild(sp);
    wrap.appendChild(v);
  }

  mountEl.appendChild(wrap);
  return wrap;
}

/* ---------- fit to screen ---------- */

function certFit(stageEl, tries){
  if (!stageEl) return;
  const scaler = stageEl.querySelector(".cert-scaler");
  if (!scaler) return;
  const avail = stageEl.clientWidth;
  /* The stage can still be hidden when this first runs (a tab or a
     panel that has not been shown yet). Width 0 would scale the
     certificate away, so wait for a frame and try again. */
  if (!avail){
    const n = (tries || 0) + 1;
    if (n > 20) return;
    requestAnimationFrame(function(){ certFit(stageEl, n); });
    return;
  }
  const scale = Math.min(1, avail / 1123);
  scaler.style.transform = "scale(" + scale + ")";
  stageEl.style.height = (794 * scale) + "px";
}

/* ---------- save as PDF ----------
   The browser's own print engine is used rather than a canvas
   library: it keeps the text as vectors, uses the embedded fonts
   and lays the page out at exactly A4 landscape. The viewer picks
   "Save as PDF" (or "Print to PDF") as the destination. ---------- */

async function certPrint(){
  if (document.fonts && document.fonts.ready){
    try { await document.fonts.ready; } catch (e) {}
  }
  const s = document.querySelector(".cert-scaler");
  const keep = s ? s.style.transform : null;
  if (s) s.style.transform = "none";
  window.print();
  setTimeout(function(){ if (s && keep !== null) s.style.transform = keep; }, 800);
}
