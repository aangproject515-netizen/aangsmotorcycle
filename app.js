let CURRENT_USER = null;
let CURRENT_TAB = "home";
let MASTER_ITEMS = [];
let SPAREPART_ITEMS = [];
let ALL_USERS = [];
let DRAFT_ITEMS = [];
let KASIR_WOS = [];
let LAST_BI_DATA = null;
let LAST_WA = { phone: "", msg: "" };
let PHOTOS = { before: "", after: {}, temuan: {} };

const $ = id => document.getElementById(id);
const rp = v => {
  const n = Number(v || 0);
  return (n < 0 ? "-" : "") + "Rp " + Math.abs(Math.round(n)).toLocaleString("id-ID");
};
const shortNum = v => {
  const n = Number(v || 0), a = Math.abs(n), s = n < 0 ? "-" : "";
  if (a >= 1e9) return s + (a / 1e9).toFixed(1) + "M";
  if (a >= 1e6) return s + (a / 1e6).toFixed(1) + "Jt";
  if (a >= 1e3) return s + Math.round(a / 1e3) + "rb";
  return s + Math.round(a);
};
const esc = s => String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const setLoad = on => $("loader").classList.toggle("hidden", !on);
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 2800);
}
function openWA(phone, msg) {
  const clean = String(phone || "").replace(/[^0-9]/g, "").replace(/^0/, "62");
  window.open(`https://wa.me/${clean}?text=${encodeURIComponent(msg)}`, "_blank");
}
function openPublicTrack() {
  const wo = $("publicWo").value.trim().toUpperCase();
  if (!wo) return toast("Masukkan nomor WO terlebih dahulu.");
  window.open(ApiService.buildTrackingUrl(wo), "_blank");
}

async function reqGet(params) {
  setLoad(true);
  try { return await ApiService.get(params); }
  catch (e) { toast("Koneksi gagal: " + e.message); return { ok: false }; }
  finally { setLoad(false); }
}
async function reqPost(payload, okMsg) {
  setLoad(true);
  try {
    const res = await ApiService.post(payload);
    if (res.ok && okMsg) toast(okMsg);
    else if (!res.ok) toast(res.error || "Proses gagal");
    return res;
  } catch (e) { toast("Gagal mengirim data"); return { ok: false }; }
  finally { setLoad(false); }
}

// ==================== INIT DEFAULT DATES ====================
(function initBiSelectors() {
  const now = new Date();
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, "0"), d = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0"), mm = String(now.getMinutes()).padStart(2, "0");
  $("biDay").value = `${y}-${m}-${d}`;
  $("biStartDt").value = `${y}-${m}-01T00:00`;
  $("biEndDt").value = `${y}-${m}-${d}T23:59`;
  $("poDt").value = `${y}-${m}-${d}T${hh}:${mm}`;

  const months = ["01 - Januari","02 - Februari","03 - Maret","04 - April","05 - Mei","06 - Juni","07 - Juli","08 - Agustus","09 - September","10 - Oktober","11 - November","12 - Desember"];
  const years = ["2024","2025","2026","2027","2028"];
  $("biMonth").innerHTML = months.map((lbl, i) => `<option value="${String(i+1).padStart(2,"0")}" ${i===now.getMonth()?"selected":""}>${lbl}</option>`).join("");
  const yrOpts = years.map(yr => `<option value="${yr}" ${yr===String(y)?"selected":""}>${yr}</option>`).join("");
  $("biMonthYear").innerHTML = yrOpts;
  $("biYear").innerHTML = yrOpts;
})();

window.addEventListener("resize", () => { if (CURRENT_TAB === "bi" && LAST_BI_DATA) renderBiCharts(LAST_BI_DATA); });

// ==================== WATERMARK FOTO OTOMATIS ====================
function handlePhoto(input, key, woId) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const barH = Math.max(36, Math.min(64, canvas.height * 0.1));
      ctx.fillStyle = "rgba(0,0,0,0.62)";
      ctx.fillRect(0, canvas.height - barH, canvas.width, barH);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `bold ${Math.round(barH * 0.42)}px sans-serif`;
      ctx.fillText("AANG'S MOTORCYCLE • " + new Date().toLocaleString("id-ID"), 12, canvas.height - barH * 0.32);

      const b64 = canvas.toDataURL("image/jpeg", 0.78);
      if (key === "before") {
        PHOTOS.before = b64;
        $("prevBefore").src = b64;
        $("prevBefore").classList.remove("hidden");
        toast("Foto Before ber-watermark siap!");
      } else if (key === "after") {
        PHOTOS.after[woId] = b64;
        toast("Foto After siap dikirim ke QC!");
      } else if (key === "temuan") {
        PHOTOS.temuan[woId] = b64;
        toast("Foto Bukti Temuan siap!");
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// ==================== AUTH & CIRCLE-SQUARE HOME HUB ====================
async function doLogin() {
  const username = $("loginUser").value.trim();
  const pin = $("loginPin").value.trim();
  if (!username || !pin) return toast("Lengkapi username dan PIN.");
  const res = await reqGet({ action: "login", username, pin });
  if (!res.ok) return toast(res.error || "Login gagal.");

  CURRENT_USER = res.user;
  $("hdrUser").textContent = `${CURRENT_USER.Nama_Lengkap} • ${CURRENT_USER.Role}`;
  $("heroGreeting").textContent = `Halo, ${CURRENT_USER.Nama_Lengkap}`;
  $("heroRole").textContent = `${String(CURRENT_USER.Role).toUpperCase()} ACCESS`;

  $("loginScreen").classList.add("hidden");
  $("mainApp").classList.remove("hidden");
  await loadMasterAndUsers();
  buildCircleSquareMenu(CURRENT_USER.Role);
  showHomeMenu();
}

function logout() {
  CURRENT_USER = null;
  $("mainApp").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");
}

function buildCircleSquareMenu(role) {
  const allTiles = {
    dashboard: { id:"dashboard", t:"Dashboard", s:"Antrean & Bay Live", i:"📊", g1:"#1E3A8A", g2:"#10204A", br:"#3B82F6", bg:"#2563EB" },
    wo:        { id:"wo",        t:"Buat WO", s:"Check-in Plat Nomor", i:"📝", g1:"#78350F", g2:"#3B1A08", br:"#F59E0B", bg:"#D97706" },
    mekanik:   { id:"mekanik",   t:role==="Mekanik"?"Antrean Saya":"Papan Mekanik", s:"Proses & Upselling", i:"🔧", g1:"#115E59", g2:"#083331", br:"#14B8A6", bg:"#0D9488" },
    qc:        { id:"qc",        t:"Quality Control", s:"Inspeksi & Serah Terima", i:"✅", g1:"#065F46", g2:"#043326", br:"#10B981", bg:"#059669" },
    master:    { id:"master",    t:"Master & Stok", s:"Jasa, Part & Mutasi", i:"📦", g1:"#4C1D95", g2:"#25104D", br:"#8B5CF6", bg:"#7C3AED" },
    kasir:     { id:"kasir",     t:"Kasir & Servis", s:"Billing, Nota & Jadwal", i:"💳", g1:"#881337", g2:"#450A1E", br:"#F43F5E", bg:"#E11D48" },
    bi:        { id:"bi",        t:"BI & Pembelian", s:"Grafik Jual & Beli", i:"📉", g1:"#0C4A6E", g2:"#082F49", br:"#38BDF8", bg:"#0284C7" },
    laporan:   { id:"laporan",   t:"Laporan & User", s:"Omzet, Laba & RBAC", i:"📈", g1:"#312E81", g2:"#181747", br:"#6366F1", bg:"#4F46E5" }
  };
  const byRole = {
    Owner: ["dashboard","wo","mekanik","qc","master","kasir","bi","laporan"],
    SA: ["dashboard","wo","mekanik","master","kasir","bi"],
    Mekanik: ["mekanik"],
    QC: ["dashboard","mekanik","qc"]
  };
  const ids = byRole[role] || ["dashboard"];
  $("menuGrid").innerHTML = ids.map(k => {
    const x = allTiles[k];
    return `<div class="tile" style="background:linear-gradient(145deg,${x.g1},${x.g2});border:2.5px solid ${x.br}" onclick="openMenu('${x.id}','${esc(x.t)}')">
      <div class="tile-ico" style="background:${x.bg}">${x.i}</div>
      <div class="tile-title">${x.t}</div>
      <div class="tile-sub">${x.s}</div>
    </div>`;
  }).join("");
}

function showHomeMenu() {
  CURRENT_TAB = "home";
  document.querySelectorAll(".tab-sec").forEach(s => s.classList.add("hidden"));
  $("sec-home").classList.remove("hidden");
  $("btnBack").classList.add("hidden");
  $("hdrTitle").textContent = "Aang's Motorcycle";
  window.scrollTo(0, 0);
}

function openMenu(id, title) {
  CURRENT_TAB = id;
  document.querySelectorAll(".tab-sec").forEach(s => s.classList.add("hidden"));
  $("sec-" + id).classList.remove("hidden");
  $("btnBack").classList.remove("hidden");
  $("hdrTitle").textContent = title;
  window.scrollTo(0, 0);
  refreshCurrentTab();
}

function refreshCurrentTab() {
  if (CURRENT_TAB === "home") loadMasterAndUsers().then(() => toast("Data disegarkan"));
  else if (CURRENT_TAB === "dashboard") loadDashboard();
  else if (CURRENT_TAB === "mekanik") loadMekanikBoard();
  else if (CURRENT_TAB === "qc") loadQcBoard();
  else if (CURRENT_TAB === "master") loadMasterTab();
  else if (CURRENT_TAB === "kasir") loadKasirTab();
  else if (CURRENT_TAB === "bi") loadBiAnalytics();
  else if (CURRENT_TAB === "laporan") loadReports();
}

async function loadMasterAndUsers() {
  const [rM, rU] = await Promise.all([reqGet({ action: "getMasterItems" }), reqGet({ action: "getUsers" })]);
  MASTER_ITEMS = rM.data || [];
  SPAREPART_ITEMS = MASTER_ITEMS.filter(x => String(x.Kategori).toLowerCase() === "sparepart");
  ALL_USERS = rU.data || [];

  $("woItemSel").innerHTML = MASTER_ITEMS.map(it =>
    `<option value="${esc(it.Kode_Item)}">${esc(it.Nama_Item)} (${esc(it.Kategori)} • ${rp(it.Harga_Jual)} • Stok:${it.Stok_Saat_Ini})</option>`
  ).join("");

  const poRef = SPAREPART_ITEMS.length ? SPAREPART_ITEMS : MASTER_ITEMS;
  $("poItem").innerHTML = poRef.map(it =>
    `<option value="${esc(it.Kode_Item)}">${esc(it.Kode_Item)} - ${esc(it.Nama_Item)} (Stok:${it.Stok_Saat_Ini})</option>`
  ).join("");
  autoFillPoPrice();
}

// ==================== MENU 1: DASHBOARD ====================
async function loadDashboard() {
  const res = await reqGet({ action: "getDashboard" });
  if (!res.ok) return;
  const d = res.data || {}, c = d.counts || {};
  $("stAntre").textContent = c.ANTRE || 0;
  $("stKerja").textContent = c.DIKERJAKAN || 0;
  $("stQc").textContent = c.QC || 0;
  $("stSiap").textContent = c.SIAP_AMBIL || 0;
  $("stOmzet").textContent = `${rp(d.omzetHariIni)} (${c.SELESAI_HARI_INI || 0} selesai)`;

  $("dashBays").innerHTML = (d.bays || []).map(b => `
    <div class="card ${b.wo && b.wo.isOverdue ? "danger" : ""}" style="margin:0">
      <div style="font-weight:800;color:${b.occupied ? "var(--blue-l)" : "var(--green)"}">${esc(b.bay)} — ${b.occupied ? "TERISI" : "KOSONG"}</div>
      <div class="muted" style="margin-top:4px">${b.wo ? `<b>${esc(b.wo.Plat_Nomor)}</b> (${esc(b.wo.Merek_Tipe)}) • Mekanik: ${esc(b.wo.Mekanik_Nama || "-")}` : "Siap menerima unit"}</div>
    </div>`).join("");

  $("dashActive").innerHTML = (d.activeUnits || []).length ? d.activeUnits.map(w => `
    <div class="card ${w.isOverdue ? "danger" : ""}">
      <div class="row" style="justify-content:space-between">
        <b style="color:${w.isOverdue ? "var(--rose)" : "var(--gold-l)"}">${esc(w.No_WO)} • ${esc(w.Plat_Nomor)}</b>
        <span class="badge ${w.isOverdue ? "b-rose" : "b-blue"}">${w.isOverdue ? "OVERDUE • " : ""}${esc(w.Status)}</span>
      </div>
      <div class="muted" style="margin-top:4px">${esc(w.Merek_Tipe)} | Estimasi: ${esc(w.Estimasi_Selesai || "-")} | Mekanik: ${esc(w.Mekanik_Nama || "-")}</div>
    </div>`).join("") : `<div class="muted">Belum ada unit aktif hari ini.</div>`;

  $("dashLowStock").innerHTML = (d.lowStock || []).length ? d.lowStock.map(it => `
    <div class="card danger" style="padding:12px 16px">
      <b style="color:var(--rose)">${esc(it.Nama_Item)} (${esc(it.Kode_Item)})</b> — Sisa <b>${it.Stok_Saat_Ini}</b> (Minimum ${it.Stok_Minimum})
    </div>`).join("") : `<div style="color:var(--green);font-size:13px;font-weight:700">Semua stok sparepart aman.</div>`;
}

// ==================== MENU 2: BUAT WORK ORDER ====================
async function searchPlate() {
  const plat = $("woPlat").value.trim().toUpperCase();
  if (!plat) return toast("Ketik plat nomor dulu.");
  const res = await reqGet({ action: "searchPlate", plat });
  if (!res.ok) return;
  const d = res.data || {}, box = $("platHistory");
  box.classList.remove("hidden");
  if (d.found && d.vehicle) {
    const v = d.vehicle;
    $("woNama").value = v.Nama_Pemilik || "";
    $("woWa").value = v.No_WA || "";
    $("woTipe").value = v.Merek_Tipe || "";
    $("woTahun").value = v.Tahun || "";
    $("woWarna").value = v.Warna || "";
    $("woKm").value = v.KM_Terakhir || "";
    const h = (d.history || []).slice(0, 3).map(x => `• ${esc(x.Tanggal_Selesai)} (${x.KM_Servis} KM): ${esc(x.Ringkasan_Pekerjaan)}`).join("<br>");
    box.innerHTML = `<b>Kendaraan Terdaftar!</b> KM Terakhir: ${v.KM_Terakhir || 0}<br>${h || "Belum ada riwayat servis sebelumnya."}`;
  } else {
    box.innerHTML = "Plat nomor baru — silakan lengkapi data pemilik &amp; kendaraan.";
  }
}

function addDraftItem() {
  const kode = $("woItemSel").value;
  const qty = Math.max(1, Number($("woItemQty").value || 1));
  const item = MASTER_ITEMS.find(x => x.Kode_Item === kode);
  if (!item) return;
  DRAFT_ITEMS.push({
    kode_item: item.Kode_Item, nama_item: item.Nama_Item, kategori: item.Kategori,
    qty, harga_beli_hpp: Number(item.Harga_Beli_HPP || 0), harga_jual: Number(item.Harga_Jual || 0)
  });
  renderDrafts();
}

function renderDrafts() {
  let total = 0;
  $("draftList").innerHTML = DRAFT_ITEMS.map((it, idx) => {
    const sub = it.qty * it.harga_jual;
    total += sub;
    return `<div class="item-line"><span>${esc(it.nama_item)} (x${it.qty}) — <b>${rp(sub)}</b></span><button class="btn btn-sm btn-rose" onclick="DRAFT_ITEMS.splice(${idx},1);renderDrafts()">Hapus</button></div>`;
  }).join("");
  $("draftTotal").textContent = rp(total);
}

async function submitWO() {
  const plat = $("woPlat").value.trim().toUpperCase();
  if (!plat) return toast("Plat nomor wajib diisi.");
  const payload = {
    action: "createWO", plat_nomor: plat, nama_pemilik: $("woNama").value.trim(),
    no_wa: $("woWa").value.trim(), merek_tipe: $("woTipe").value.trim(),
    tahun: $("woTahun").value, warna: $("woWarna").value.trim(), km_masuk: $("woKm").value,
    estimasi_selesai: $("woEst").value.replace("T", " "), bay_stall: $("woBay").value,
    keluhan: $("woKeluhan").value.trim(), foto_before_base64: PHOTOS.before,
    items: DRAFT_ITEMS, created_by: CURRENT_USER.Nama_Lengkap
  };
  const res = await reqPost(payload, "Work Order berhasil dibuat!");
  if (!res.ok) return;
  const url = res.track_url || ApiService.buildTrackingUrl(res.no_wo);
  LAST_WA = {
    phone: payload.no_wa,
    msg: `Halo Kak ${payload.nama_pemilik}, kendaraan ${plat} (${payload.merek_tipe}) sudah masuk antrean Aang's Motorcycle dengan No. WO: *${res.no_wo}*.\n\nPantau progres live di sini:\n${url}`
  };
  $("woResult").classList.remove("hidden");
  $("woResult").innerHTML = `<b>WO Berhasil: ${esc(res.no_wo)}</b><div style="word-break:break-all;margin:6px 0">${esc(url)}</div>
    <div class="row"><button class="btn btn-sm btn-green" onclick="openWA(LAST_WA.phone,LAST_WA.msg)">Kirim Link Tracking ke WA</button>
    <a class="btn btn-sm btn-blue" style="text-decoration:none" href="${esc(url)}" target="_blank">Buka Portal Tracking</a></div>`;
  DRAFT_ITEMS = []; PHOTOS.before = ""; renderDrafts();
  $("prevBefore").classList.add("hidden");
}

// ==================== MENU 3: PAPAN MEKANIK ====================
async function loadMekanikBoard() {
  const params = { action: "getWorkOrders" };
  if (CURRENT_USER.Role === "Mekanik") params.mekanik_id = CURRENT_USER.UserID;
  const res = await reqGet(params);
  const wos = (res.data || []).filter(w => w.Status === "ANTRE" || w.Status === "DIKERJAKAN");
  const canAssign = ["Owner", "SA", "QC"].includes(CURRENT_USER.Role);
  const mechs = ALL_USERS.filter(u => u.Role === "Mekanik" && u.Status_Aktif === "Aktif");

  $("mekanikList").innerHTML = wos.length ? wos.map(w => {
    const itemsHtml = (w.items || []).map(it => `
      <div class="item-line">
        <span>• ${esc(it.Nama_Item)} (x${it.Qty})
          ${it.Is_Temuan_Tambahan === "YA" ? `<span class="badge b-gold">Temuan:${esc(it.Status_Approval_Pelanggan)}</span>` : ""}
          ${it.Status_Stok === "TERPOTONG" ? `<span class="badge b-green">Stok Potong</span>` : ""}
        </span>
        <div class="row">
          ${canAssign && it.Status_Approval_Pelanggan === "PENDING" ? `
            <button class="btn btn-sm btn-green" onclick="approveItem('${esc(it.Item_Line_ID)}')">ACC</button>
            <button class="btn btn-sm btn-gold" onclick="waTemuan('${esc(w.No_WA)}','${esc(w.Plat_Nomor)}','${esc(it.Nama_Item)}',${Number(it.Subtotal||0)})">WA</button>` : ""}
          ${canAssign ? `<button class="btn btn-sm btn-rose" onclick="cancelItem('${esc(it.Item_Line_ID)}')">Batal</button>` : ""}
        </div>
      </div>`).join("");

    const assignHtml = canAssign && mechs.length ? `<div class="row" style="margin:10px 0">
      <select id="assign-${esc(w.No_WO)}" class="grow">${mechs.map(m => `<option value="${esc(m.UserID)}|${esc(m.Nama_Lengkap)}" ${m.UserID===w.Mekanik_ID?"selected":""}>${esc(m.Nama_Lengkap)}</option>`).join("")}</select>
      <button class="btn btn-sm btn-blue" onclick="assignMech('${esc(w.No_WO)}')">Assign</button></div>` : "";

    const actionHtml = w.Status === "ANTRE"
      ? `<button class="btn btn-blue btn-block" onclick="startWork('${esc(w.No_WO)}')">Mulai Kerjakan (Potong Stok Otomatis)</button>`
      : `<div class="info-box" style="margin:10px 0">
          <div style="font-weight:800;color:var(--gold-l);margin-bottom:6px">Temuan Tambahan (Upselling)</div>
          <div class="row"><select id="tsel-${esc(w.No_WO)}" class="grow">${MASTER_ITEMS.map(i => `<option value="${esc(i.Kode_Item)}">${esc(i.Nama_Item)} (${rp(i.Harga_Jual)})</option>`).join("")}</select>
          <input id="tqty-${esc(w.No_WO)}" type="number" value="1" min="1" style="width:66px"></div>
          <input type="file" accept="image/*" style="margin:8px 0" onchange="handlePhoto(this,'temuan','${esc(w.No_WO)}')">
          <button class="btn btn-sm btn-gold" onclick="submitTemuan('${esc(w.No_WO)}')">Ajukan Temuan ke SA</button>
        </div>
        <label>Upload Foto Hasil (After + Watermark)</label>
        <input type="file" accept="image/*" onchange="handlePhoto(this,'after','${esc(w.No_WO)}')">
        <button class="btn btn-green btn-block" style="margin-top:8px" onclick="finishWork('${esc(w.No_WO)}')">Selesai &amp; Kirim ke QC</button>`;

    const delHtml = CURRENT_USER.Role === "Owner" ? `<button class="btn btn-rose btn-block" style="margin-top:8px" onclick="deleteWO('${esc(w.No_WO)}')">Hapus WO (Owner — Rollback Stok)</button>` : "";

    return `<div class="card ${w.isOverdue ? "danger" : ""}">
      <div class="row" style="justify-content:space-between">
        <b style="color:var(--gold-l)">${esc(w.No_WO)} • ${esc(w.Plat_Nomor)} (${esc(w.Merek_Tipe)})</b>
        <span class="badge ${w.Status==="DIKERJAKAN"?"b-blue":"b-gold"}">${esc(w.Status)}</span>
      </div>
      <div class="muted" style="margin:4px 0 8px">Keluhan: ${esc(w.Keluhan||"-")} | ${esc(w.Bay_Stall)} | Mekanik: <b>${esc(w.Mekanik_Nama||"Belum")}</b></div>
      ${w.Catatan_QC ? `<div class="card danger" style="padding:8px 12px;margin-bottom:8px"><b>Catatan Revisi QC:</b> ${esc(w.Catatan_QC)}</div>` : ""}
      ${itemsHtml}${assignHtml}${actionHtml}${delHtml}
    </div>`;
  }).join("") : `<div class="muted">Tidak ada antrean pekerjaan saat ini.</div>`;
}

async function assignMech(noWo) {
  const [id, nama] = $("assign-" + noWo).value.split("|");
  const r = await reqPost({ action: "assignMechanic", no_wo: noWo, mekanik_id: id, mekanik_nama: nama }, "Mekanik ditugaskan!");
  if (r.ok) loadMekanikBoard();
}
async function startWork(noWo) {
  const r = await reqPost({ action: "startWork", no_wo: noWo, mekanik_id: CURRENT_USER.UserID, mekanik_nama: CURRENT_USER.Nama_Lengkap, user: CURRENT_USER.Nama_Lengkap }, "DIKERJAKAN & stok terpotong!");
  if (r.ok) loadMekanikBoard();
}
async function submitTemuan(noWo) {
  const kode = $("tsel-" + noWo).value, qty = Number($("tqty-" + noWo).value || 1);
  const it = MASTER_ITEMS.find(x => x.Kode_Item === kode);
  if (!it) return;
  const r = await reqPost({
    action: "addWOItem", no_wo: noWo, kode_item: it.Kode_Item, nama_item: it.Nama_Item, kategori: it.Kategori,
    qty, harga_beli_hpp: it.Harga_Beli_HPP, harga_jual: it.Harga_Jual, is_temuan: true,
    foto_temuan_base64: PHOTOS.temuan[noWo] || "", user: CURRENT_USER.Nama_Lengkap
  }, "Temuan dikirim ke SA!");
  if (r.ok) loadMekanikBoard();
}
function waTemuan(wa, plat, nama, sub) {
  openWA(wa, `Halo Kak, saat pengerjaan unit ${plat} mekanik menemukan kebutuhan tambahan: *${nama}* (${rp(sub)}). Apakah boleh kami lanjutkan?`);
}
async function approveItem(lid) {
  const r = await reqPost({ action: "approveFinding", item_line_id: lid, approve: true, user: CURRENT_USER.Nama_Lengkap }, "Temuan disetujui & stok terpotong!");
  if (r.ok) loadMekanikBoard();
}
async function cancelItem(lid) {
  if (!confirm("Batalkan item ini? Stok sparepart akan di-rollback otomatis.")) return;
  const r = await reqPost({ action: "cancelWOItem", item_line_id: lid, user: CURRENT_USER.Nama_Lengkap }, "Item dibatalkan & stok kembali!");
  if (r.ok) loadMekanikBoard();
}
async function finishWork(noWo) {
  const r = await reqPost({ action: "finishWork", no_wo: noWo, foto_after_base64: PHOTOS.after[noWo] || "" }, "Unit dikirim ke QC!");
  if (r.ok) loadMekanikBoard();
}
async function deleteWO(noWo) {
  if (!confirm(`Hapus permanen WO ${noWo} & rollback semua stok?`)) return;
  const r = await reqPost({ action: "deleteWO", no_wo: noWo, user: CURRENT_USER.Nama_Lengkap }, "WO dihapus!");
  if (r.ok) loadMekanikBoard();
}

// ==================== MENU 4: QUALITY CONTROL ====================
async function loadQcBoard() {
  const res = await reqGet({ action: "getWorkOrders", status: "QC" });
  const wos = res.data || [];
  $("qcList").innerHTML = wos.length ? wos.map(w => `
    <div class="card">
      <b style="color:var(--gold-l)">${esc(w.No_WO)} • ${esc(w.Plat_Nomor)} (${esc(w.Merek_Tipe)})</b>
      <div class="muted" style="margin:4px 0 8px">Mekanik: ${esc(w.Mekanik_Nama)} • Durasi: ${w.Durasi_Menit || 0} menit</div>
      <div class="grid2">
        ${w.Foto_Before_URL ? `<div><div class="muted">Before</div><a href="${esc(w.Foto_Before_URL)}" target="_blank"><img src="${esc(w.Foto_Before_URL)}" class="preview-img"></a></div>` : ""}
        ${w.Foto_After_URL ? `<div><div class="muted">After</div><a href="${esc(w.Foto_After_URL)}" target="_blank"><img src="${esc(w.Foto_After_URL)}" class="preview-img"></a></div>` : ""}
      </div>
      <label class="chk-row"><input type="checkbox"> Baut kencang &amp; tidak ada kebocoran</label>
      <label class="chk-row"><input type="checkbox"> Hasil detailing / coating rata &amp; bersih</label>
      <input id="qcnote-${esc(w.No_WO)}" placeholder="Catatan inspeksi / revisi QC..." style="margin:8px 0">
      <div class="row">
        <button class="btn btn-rose grow" onclick="submitQC('${esc(w.No_WO)}',false,'${esc(w.No_WA)}','${esc(w.Plat_Nomor)}')">Tolak / Revisi</button>
        <button class="btn btn-green grow" onclick="submitQC('${esc(w.No_WO)}',true,'${esc(w.No_WA)}','${esc(w.Plat_Nomor)}')">Lulus QC (Siap Ambil)</button>
      </div>
    </div>`).join("") : `<div class="muted">Tidak ada unit menunggu QC.</div>`;
}

async function submitQC(noWo, lulus, wa, plat) {
  const r = await reqPost({ action: "qcDecision", no_wo: noWo, lulus, catatan_qc: $("qcnote-" + noWo).value.trim() }, lulus ? "Lulus QC! Status SIAP AMBIL." : "Dikembalikan ke mekanik.");
  if (r.ok) {
    if (lulus && confirm("Kirim notifikasi WA ke pelanggan bahwa unit SIAP DIAMBIL?")) {
      openWA(wa, `Halo Kak, kendaraan *${plat}* (WO: ${noWo}) telah lulus QC di Aang's Motorcycle dan *SIAP DIAMBIL*. Terima kasih!`);
    }
    loadQcBoard();
  }
}

// ==================== MENU 5: MASTER & STOK ====================
async function loadMasterTab() {
  await loadMasterAndUsers();
  const rL = await reqGet({ action: "getStockLogs" });
  $("masterList").innerHTML = MASTER_ITEMS.map(it => `
    <div class="card" style="cursor:pointer" onclick="editMaster('${esc(it.Kode_Item)}')">
      <b style="color:var(--gold-l)">${esc(it.Kode_Item)} • ${esc(it.Nama_Item)} (${esc(it.Kategori)})</b>
      <div style="font-size:12.5px;margin-top:4px">HPP: ${rp(it.Harga_Beli_HPP)} | Jual: ${rp(it.Harga_Jual)} | Stok: <b>${it.Stok_Saat_Ini} ${esc(it.Satuan)}</b></div>
    </div>`).join("");
  $("stockLogs").innerHTML = (rL.data || []).slice(0, 25).map(l => `
    <div class="card" style="padding:12px 16px">
      <b>${esc(l.Nama_Item)}</b> <span class="badge b-blue">${esc(l.Tipe_Mutasi)} : ${l.Qty_Perubahan}</span>
      <div class="muted" style="margin-top:4px">${esc(l.Tanggal)} • Ref: ${esc(l.Referensi_WO)} (${l.Stok_Sebelum} → ${l.Stok_Sesudah})</div>
    </div>`).join("") || `<div class="muted">Belum ada mutasi stok.</div>`;
}

function editMaster(kode) {
  const it = MASTER_ITEMS.find(x => x.Kode_Item === kode);
  if (!it) return;
  $("mKode").value = it.Kode_Item; $("mNama").value = it.Nama_Item; $("mKat").value = it.Kategori;
  $("mSatuan").value = it.Satuan; $("mHpp").value = it.Harga_Beli_HPP; $("mJual").value = it.Harga_Jual;
  $("mStok").value = it.Stok_Saat_Ini; $("mMin").value = it.Stok_Minimum;
  window.scrollTo({ top: 0, behavior: "smooth" });
  toast("Dimuat ke form edit");
}
function resetMaster() { ["mKode","mNama"].forEach(i => $(i).value = ""); $("mHpp").value = 0; $("mJual").value = 0; $("mStok").value = 0; $("mMin").value = 3; $("mSatuan").value = "Pcs"; }
async function saveMaster() {
  const kode = $("mKode").value.trim(), nama = $("mNama").value.trim();
  if (!kode || !nama) return toast("Kode & Nama wajib diisi.");
  const r = await reqPost({
    action: "saveMasterItem", kode_item: kode, nama_item: nama, kategori: $("mKat").value, satuan: $("mSatuan").value.trim(),
    harga_beli_hpp: $("mHpp").value, harga_jual: $("mJual").value, stok_saat_ini: $("mStok").value, stok_minimum: $("mMin").value, user: CURRENT_USER.Nama_Lengkap
  }, "Master item tersimpan!");
  if (r.ok) { resetMaster(); loadMasterTab(); }
}

// ==================== MENU 6: KASIR & SERVIS ====================
async function loadKasirTab() {
  const [rW, rR] = await Promise.all([reqGet({ action: "getWorkOrders", status: "SIAP AMBIL" }), reqGet({ action: "getServiceReminders" })]);
  KASIR_WOS = rW.data || [];
  $("kasirList").innerHTML = KASIR_WOS.length ? KASIR_WOS.map(w => `
    <div class="card">
      <b style="color:var(--gold-l)">${esc(w.No_WO)} • ${esc(w.Plat_Nomor)} (${esc(w.Nama_Pemilik)})</b>
      <div style="font-size:12.5px;margin:6px 0">Jasa: ${rp(w.Subtotal_Jasa)} | Sparepart: ${rp(w.Subtotal_Sparepart)} | <b>Total Awal: ${rp(w.Grand_Total)}</b></div>
      <div class="grid2">
        <div><label>Diskon (Rp)</label><input id="disc-${esc(w.No_WO)}" type="number" value="0"></div>
        <div><label>Pajak (Rp)</label><input id="tax-${esc(w.No_WO)}" type="number" value="0"></div>
      </div>
      <label>Metode Pembayaran</label>
      <select id="pay-${esc(w.No_WO)}"><option>Tunai</option><option>QRIS</option><option>Transfer</option></select>
      <button class="btn btn-green btn-block" style="margin-top:10px" onclick="checkoutWO('${esc(w.No_WO)}')">Bayar Lunas &amp; Cetak Nota PDF</button>
    </div>`).join("") : `<div class="muted">Belum ada unit berstatus SIAP AMBIL.</div>`;

  const rems = (rR.data || []).filter(v => v.Jadwal_Servis_Berikutnya);
  $("reminderList").innerHTML = rems.length ? rems.map(v => `
    <div class="card" style="padding:14px 16px">
      <div class="row" style="justify-content:space-between">
        <div><b style="color:var(--gold-l)">${esc(v.Plat_Nomor)} • ${esc(v.Nama_Pemilik)}</b>
          <div class="muted">Jadwal: ${esc(v.Jadwal_Servis_Berikutnya)} | Target: ${v.Target_KM_Berikutnya} KM</div></div>
        <button class="btn btn-sm btn-green" onclick="openWA('${esc(v.No_WA)}','Halo Kak ${esc(v.Nama_Pemilik)}, waktunya servis berkala untuk ${esc(v.Plat_Nomor)} (${esc(v.Merek_Tipe)}) di Aang\\'s Motorcycle!')">Follow-Up WA</button>
      </div>
    </div>`).join("") : `<div class="muted">Belum ada jadwal pengingat servis.</div>`;
}

async function checkoutWO(noWo) {
  const w = KASIR_WOS.find(x => x.No_WO === noWo);
  if (!w) return;
  const diskon = Number($("disc-" + noWo).value || 0), pajak = Number($("tax-" + noWo).value || 0), metode_bayar = $("pay-" + noWo).value;
  const res = await reqPost({ action: "checkoutPayment", no_wo: noWo, diskon, pajak, metode_bayar }, "Pembayaran Lunas! Menyiapkan Nota PDF...");
  if (!res.ok) return;

  const rows = (w.items || []).map(i => `<tr><td>${esc(i.Nama_Item)}</td><td align="center">${i.Qty}</td><td align="right">${rp(i.Subtotal)}</td></tr>`).join("");
  const win = window.open("", "_blank");
  win.document.write(`<html><head><title>Nota ${esc(w.No_WO)}</title></head><body style="font-family:sans-serif;padding:24px;max-width:680px;margin:0 auto">
    <h2>AANG'S MOTORCYCLE — NOTA SERVIS</h2>
    <p>No. WO: <b>${esc(w.No_WO)}</b> | Plat: <b>${esc(w.Plat_Nomor)}</b> (${esc(w.Merek_Tipe)})<br>Pemilik: ${esc(w.Nama_Pemilik)} | Metode: ${esc(metode_bayar)}</p>
    <table width="100%" border="1" cellspacing="0" cellpadding="8" style="border-collapse:collapse">
      <tr><th align="left">Item</th><th>Qty</th><th align="right">Subtotal</th></tr>${rows}
    </table>
    <p>Diskon: ${rp(diskon)} | Pajak: ${rp(pajak)}<br><b style="font-size:18px">GRAND TOTAL: ${rp(res.grand_total)}</b></p>
    <p style="font-size:12px">Servis Berkala Berikutnya: <b>${esc(res.next_service_date)}</b> atau <b>${res.next_km} KM</b>.</p>
    <script>window.onload=()=>window.print();<\/script></body></html>`);
  win.document.close();
  loadKasirTab();
}

// ==================== MENU 7: POWER BI ANALITIK & PEMBELIAN ====================
function toggleBiFilterInputs() {
  const m = $("biMode").value;
  $("biBoxDay").classList.toggle("hidden", m !== "DAY");
  $("biBoxRange").classList.toggle("hidden", m !== "RANGE");
  $("biBoxMonth").classList.toggle("hidden", m !== "MONTH");
  $("biBoxYear").classList.toggle("hidden", m !== "YEAR");
}

function togglePoForm() {
  const hidden = $("poFormCard").classList.toggle("hidden");
  $("btnTogglePo").textContent = hidden ? "+ Catat Pembelian Sparepart (Restock)" : "− Tutup Form Pembelian";
}

function autoFillPoPrice() {
  const kode = $("poItem").value;
  const it = MASTER_ITEMS.find(x => x.Kode_Item === kode);
  if (it && Number(it.Harga_Beli_HPP) > 0) $("poHarga").value = it.Harga_Beli_HPP;
}

async function savePurchase() {
  const kode = $("poItem").value, qty = Number($("poQty").value || 0), harga = Number($("poHarga").value || 0);
  if (!kode || qty <= 0 || harga <= 0) return toast("Sparepart, Qty, dan Harga Beli harus valid.");
  const it = MASTER_ITEMS.find(x => x.Kode_Item === kode);
  const r = await reqPost({
    action: "createPurchase", kode_item: kode, nama_item: it ? it.Nama_Item : kode, qty, harga_beli: harga,
    supplier: $("poSupplier").value.trim() || "Supplier Umum",
    tanggal: $("poDt").value.replace("T", " "), metode_bayar: $("poMetode").value,
    catatan: $("poCatatan").value.trim(), user: CURRENT_USER.Nama_Lengkap
  }, "Pembelian tersimpan & stok bertambah!");
  if (r.ok) {
    $("poQty").value = ""; $("poCatatan").value = "";
    $("poFormCard").classList.add("hidden");
    $("btnTogglePo").textContent = "+ Catat Pembelian Sparepart (Restock)";
    await loadMasterAndUsers();
    loadBiAnalytics();
  }
}

async function loadBiAnalytics() {
  const mode = $("biMode").value;
  const params = { action: "getAnalytics", mode };
  let label = "Semua Periode";
  if (mode === "DAY") { params.date = $("biDay").value; label = `Harian (${params.date})`; }
  else if (mode === "RANGE") {
    params.start_dt = $("biStartDt").value.replace("T", " ");
    params.end_dt = $("biEndDt").value.replace("T", " ");
    label = `${params.start_dt} s/d ${params.end_dt}`;
  } else if (mode === "MONTH") {
    params.month = `${$("biMonthYear").value}-${$("biMonth").value}`;
    label = `Bulanan (${params.month})`;
  } else if (mode === "YEAR") {
    params.year = $("biYear").value;
    label = `Tahunan (${params.year})`;
  }

  const res = await reqGet(params);
  if (!res.ok) return;
  LAST_BI_DATA = res.data || {};
  $("biPeriodPill").textContent = "PERIODE: " + label.toUpperCase();
  renderBiCharts(LAST_BI_DATA);

  const pos = LAST_BI_DATA.recent_purchases || [];
  $("poHistory").innerHTML = pos.length ? pos.map(po => `
    <div class="card">
      <b style="color:var(--gold-l)">${esc(po.No_PO)} • ${esc(po.Nama_Item)} (x${po.Qty})</b>
      <div style="color:var(--rose);font-weight:700;font-size:12.5px;margin:4px 0">Total: ${rp(po.Total_Beli)} (@${rp(po.Harga_Beli)}) • ${esc(po.Metode_Bayar)}</div>
      <div class="muted">${esc(po.Tanggal)} • Supplier: ${esc(po.Supplier)}</div>
    </div>`).join("") : `<div class="muted">Belum ada data pembelian pada periode ini.</div>`;
}

function prepCanvas(canvas, cssH) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(260, canvas.parentElement.clientWidth - 36);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(cssH * dpr);
  canvas.style.width = w + "px"; canvas.style.height = cssH + "px";
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h: cssH };
}

function renderBiCharts(data) {
  const k = data.kpi || {}, series = data.series || [], pay = data.payment_breakdown || [], top = data.top_items || [];
  $("kSales").textContent = rp(k.total_penjualan); $("kSalesSub").textContent = `${k.jumlah_wo || 0} WO Selesai`;
  $("kBuy").textContent = rp(k.total_pembelian); $("kBuySub").textContent = `${k.jumlah_po || 0} PO Restock`;
  $("kProfit").textContent = rp(k.laba_kotor); $("kProfitSub").textContent = `Margin ${k.margin_persen || 0}%`;
  $("kNet").textContent = rp(k.net_cashflow);

  // 1. Grouped Bar Chart
  const bc = $("barChart");
  if (!series.length) {
    const o = prepCanvas(bc, 140); o.ctx.fillStyle = "#94A3B8"; o.ctx.font = "13px sans-serif"; o.ctx.textAlign = "center";
    o.ctx.fillText("Belum ada data penjualan/pembelian di periode ini.", o.w / 2, o.h / 2);
  } else {
    const { ctx, w, h } = prepCanvas(bc, 230);
    const padL = 48, padR = 14, padT = 16, padB = 34, cw = w - padL - padR, ch = h - padT - padB;
    const maxV = Math.max(1000, ...series.map(d => Math.max(Number(d.penjualan||0), Number(d.pembelian||0)))) * 1.18;
    ctx.font = "10.5px sans-serif"; ctx.textAlign = "right";
    for (let g = 0; g <= 4; g++) {
      const y = padT + ch - (ch * g) / 4;
      ctx.strokeStyle = "rgba(148,163,184,0.16)"; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillStyle = "#94A3B8"; ctx.fillText(shortNum(maxV * g / 4), padL - 6, y + 3);
    }
    const gw = cw / series.length, bw = Math.max(8, Math.min(26, gw * 0.34)), step = series.length > 8 ? Math.ceil(series.length / 7) : 1;
    series.forEach((d, i) => {
      const cx = padL + gw * i + gw / 2;
      const hs = (Number(d.penjualan||0) / maxV) * ch, hb = (Number(d.pembelian||0) / maxV) * ch;
      const gs = ctx.createLinearGradient(0, padT + ch - hs, 0, padT + ch); gs.addColorStop(0, "#38BDF8"); gs.addColorStop(1, "#1D4ED8");
      ctx.fillStyle = gs; ctx.fillRect(cx - bw - 2, padT + ch - hs, bw, hs);
      const gb = ctx.createLinearGradient(0, padT + ch - hb, 0, padT + ch); gb.addColorStop(0, "#FB7185"); gb.addColorStop(1, "#BE123C");
      ctx.fillStyle = gb; ctx.fillRect(cx + 2, padT + ch - hb, bw, hb);
      if (i % step === 0 || i === series.length - 1) {
        ctx.fillStyle = "#CBD5E1"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(String(d.label || "").slice(-7), cx, h - 10);
      }
    });
  }

  // 2. Area & Line Trend
  const lc = $("lineChart");
  if (!series.length) {
    const o = prepCanvas(lc, 140); o.ctx.fillStyle = "#94A3B8"; o.ctx.font = "13px sans-serif"; o.ctx.textAlign = "center";
    o.ctx.fillText("Belum ada data tren untuk periode ini.", o.w / 2, o.h / 2);
  } else {
    const { ctx, w, h } = prepCanvas(lc, 210);
    const padL = 48, padR = 16, padT = 16, padB = 30, cw = w - padL - padR, ch = h - padT - padB;
    let minV = Math.min(0, ...series.map(d => Number(d.net||0))) * 1.18;
    let maxV = Math.max(1000, ...series.map(d => Math.max(Number(d.penjualan||0), Number(d.net||0)))) * 1.18;
    const range = (maxV - minV) || 1;
    const yP = v => padT + ch - ((v - minV) / range) * ch;
    const xP = i => series.length === 1 ? padL + cw / 2 : padL + (cw * i / (series.length - 1));
    ctx.font = "10.5px sans-serif"; ctx.textAlign = "right";
    for (let g = 0; g <= 4; g++) {
      const val = minV + range * g / 4, y = yP(val);
      ctx.strokeStyle = "rgba(148,163,184,0.16)"; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillStyle = "#94A3B8"; ctx.fillText(shortNum(val), padL - 6, y + 3);
    }
    const ag = ctx.createLinearGradient(0, padT, 0, padT + ch); ag.addColorStop(0, "rgba(56,189,248,.34)"); ag.addColorStop(1, "rgba(56,189,248,.02)");
    ctx.beginPath(); ctx.moveTo(xP(0), yP(0)); series.forEach((d, i) => ctx.lineTo(xP(i), yP(Number(d.penjualan||0)))); ctx.lineTo(xP(series.length - 1), yP(0)); ctx.closePath(); ctx.fillStyle = ag; ctx.fill();
    ctx.beginPath(); series.forEach((d, i) => i ? ctx.lineTo(xP(i), yP(Number(d.penjualan||0))) : ctx.moveTo(xP(i), yP(Number(d.penjualan||0)))); ctx.strokeStyle = "#38BDF8"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.beginPath(); series.forEach((d, i) => i ? ctx.lineTo(xP(i), yP(Number(d.net||0))) : ctx.moveTo(xP(i), yP(Number(d.net||0)))); ctx.strokeStyle = "#F59E0B"; ctx.lineWidth = 2.2; ctx.stroke();
    const step = series.length > 8 ? Math.ceil(series.length / 7) : 1;
    series.forEach((d, i) => {
      const x = xP(i);
      ctx.fillStyle = "#38BDF8"; ctx.beginPath(); ctx.arc(x, yP(Number(d.penjualan||0)), 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#F59E0B"; ctx.beginPath(); ctx.arc(x, yP(Number(d.net||0)), 3.2, 0, Math.PI * 2); ctx.fill();
      if (i % step === 0 || i === series.length - 1) {
        ctx.fillStyle = "#CBD5E1"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(String(d.label || "").slice(-7), x, h - 8);
      }
    });
  }

  // 3 & 4. Donut Charts
  drawDonut("donutCat", "legCat", [{ label: "Jasa", value: Number(k.total_jasa||0) }, { label: "Sparepart", value: Number(k.total_sparepart||0) }], ["#38BDF8", "#F59E0B"]);
  drawDonut("donutPay", "legPay", pay, ["#10B981", "#8B5CF6", "#F43F5E", "#38BDF8"]);

  // 5. Top 5 Ranking
  if (!top.length) $("topItemsBox").innerHTML = `<div class="muted" style="text-align:center;padding:16px">Belum ada transaksi selesai pada periode ini.</div>`;
  else {
    const maxO = Number(top[0].omzet || 1);
    $("topItemsBox").innerHTML = top.map((it, i) => `
      <div class="hbar-row">
        <div class="hbar-head"><span><b>#${i+1} ${esc(it.nama)}</b> (${it.qty}x)</span><span style="color:var(--gold-l);font-weight:800">${rp(it.omzet)}</span></div>
        <div class="hbar-track"><div class="hbar-fill" style="width:${Math.max(6, Math.round(Number(it.omzet||0)/maxO*100))}%"></div></div>
      </div>`).join("");
  }
}

function drawDonut(canvasId, legId, items, colors) {
  const c = $(canvasId), dpr = window.devicePixelRatio || 1, size = 148;
  c.width = size * dpr; c.height = size * dpr; c.style.width = size + "px"; c.style.height = size + "px";
  const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const total = items.reduce((a, x) => a + Number(x.value || 0), 0), cx = size / 2, cy = size / 2, rad = 60, thick = 22;
  if (total <= 0) {
    ctx.strokeStyle = "#24334D"; ctx.lineWidth = thick; ctx.beginPath(); ctx.arc(cx, cy, rad - thick / 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#94A3B8"; ctx.font = "11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("Kosong", cx, cy + 4);
    $(legId).innerHTML = `<div class="muted" style="text-align:center">Belum ada data</div>`;
    return;
  }
  let start = -Math.PI / 2, html = "";
  items.forEach((it, i) => {
    const val = Number(it.value || 0); if (val <= 0) return;
    const ang = (val / total) * Math.PI * 2, col = colors[i % colors.length];
    ctx.strokeStyle = col; ctx.lineWidth = thick; ctx.beginPath(); ctx.arc(cx, cy, rad - thick / 2, start, start + ang); ctx.stroke();
    start += ang;
    html += `<div style="margin-bottom:4px"><span class="dot" style="background:${col}"></span>${esc(it.label)}: <b>${Math.round(val/total*100)}%</b> (${rp(val)})</div>`;
  });
  ctx.fillStyle = "#F8FAFC"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText(shortNum(total), cx, cy + 4);
  $(legId).innerHTML = html;
}

// ==================== MENU 8: LAPORAN & USER ====================
async function loadReports() {
  const [rRep, rU] = await Promise.all([reqGet({ action: "getReports", bulan: $("repBulan").value }), reqGet({ action: "getUsers" })]);
  const r = rRep.data || {};
  $("repSummary").innerHTML = `
    <div class="kpi sales"><div class="kpi-lbl">Total Omzet</div><div class="kpi-val" style="color:#38BDF8">${rp(r.total_omzet)}</div></div>
    <div class="kpi"><div class="kpi-lbl">Pendapatan Jasa</div><div class="kpi-val">${rp(r.total_jasa)}</div></div>
    <div class="kpi"><div class="kpi-lbl">Pendapatan Sparepart</div><div class="kpi-val">${rp(r.total_sparepart)}</div></div>
    <div class="kpi profit"><div class="kpi-lbl">Laba Kotor (Jual - HPP)</div><div class="kpi-val" style="color:#34D399">${rp(r.laba_kotor)}</div></div>`;

  $("mechReport").innerHTML = (r.performa_mekanik || []).length ? r.performa_mekanik.map(m => `
    <div class="card">
      <b style="color:var(--gold-l)">${esc(m.nama)}</b>
      <div style="font-size:12.5px;margin-top:4px">WO Selesai: <b>${m.total_wo}</b> | Rata Durasi: ${m.rata_durasi} mnt | Komisi (${m.komisi_persen}%): <b style="color:var(--green)">${rp(m.total_komisi)}</b></div>
    </div>`).join("") : `<div class="muted">Belum ada data performa mekanik.</div>`;

  ALL_USERS = rU.data || [];
  $("userList").innerHTML = ALL_USERS.map(u => `
    <div class="card" style="cursor:pointer" onclick="editUser('${esc(u.UserID)}')">
      <b style="color:var(--gold-l)">${esc(u.Nama_Lengkap)} (@${esc(u.Username)})</b>
      <div class="muted" style="margin-top:4px">Role: ${esc(u.Role)} | Status: ${esc(u.Status_Aktif)} | Komisi: ${u.Komisi_Persen}%</div>
    </div>`).join("");
}

function editUser(uid) {
  const u = ALL_USERS.find(x => x.UserID === uid);
  if (!u) return;
  $("uId").value = u.UserID; $("uUser").value = u.Username; $("uPin").value = u.PIN;
  $("uNama").value = u.Nama_Lengkap; $("uRole").value = u.Role; $("uKomisi").value = u.Komisi_Persen; $("uStatus").value = u.Status_Aktif;
  toast("Edit user: " + u.Username);
}
function resetUser() { ["uId","uUser","uPin","uNama"].forEach(i => $(i).value = ""); $("uRole").value = "Mekanik"; $("uKomisi").value = 0; $("uStatus").value = "Aktif"; }
async function saveUser() {
  const username = $("uUser").value.trim(), pin = $("uPin").value.trim();
  if (!username || !pin) return toast("Username & PIN wajib diisi.");
  const r = await reqPost({
    action: "saveUser", user_id: $("uId").value, username, pin, nama_lengkap: $("uNama").value.trim(),
    role: $("uRole").value, komisi_persen: $("uKomisi").value, status_aktif: $("uStatus").value
  }, "Data user tersimpan!");
  if (r.ok) { resetUser(); loadReports(); }
}
