const grupForm = document.getElementById("grupForm");
const grupTableBody = document.getElementById("grupTableBody");
const grupMemberBody = document.getElementById("grupMemberBody");
const selectedGrupLabel = document.getElementById("selectedGrupLabel");

const assignGrupForm = document.getElementById("assignGrupForm");
const assignSearchInput = document.getElementById("assignSearchInput");
const assignKaryawanSelect = document.getElementById("assignKaryawanSelect");
const btnAssignGrup = document.getElementById("btnAssignGrup");

const periodeStartInput = document.getElementById("periodeStart");
const periodeEndInput = document.getElementById("periodeEnd");
const btnTerapkanPeriode = document.getElementById("btnTerapkanPeriode");
const shiftPeriodeInfo = document.getElementById("shiftPeriodeInfo");
const shiftMatrixHead = document.getElementById("shiftMatrixHead");
const shiftMatrixBody = document.getElementById("shiftMatrixBody");
const rekapLemburOtomatisList = document.getElementById("rekapLemburOtomatisList");

const shiftForm = document.getElementById("shiftForm");
const shiftTableBody = document.getElementById("shiftTableBody");
const shiftKaryawanSelect = document.getElementById("shiftKaryawan");
const shiftGrupSelect = document.getElementById("shiftGrup");

const HARI_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const ALLOWED_GROUPS = ["A", "B", "C", "D"];

// Urutan resmi 7 Departemen di dalam Grup Karyawan
const DEPT_ORDER = [
  "SPV. SHIFT / KORLAP",
  "BODY PREPARATION",
  "PRESS",
  "GLAZE PREPARATION",
  "GLAZING LINE",
  "KILN",
  "SORTIR PACKING"
];

// Titik awal sesuai gambar jadwal 16 November 2026
const SEED_START_DATE = "2026-11-16";
const SEED_PAIRS = {
  A: ["S1", "S1"],
  B: ["S3", "DO"],
  C: ["S2", "S3"],
  D: ["DO", "S2"]
};

// Aturan rumus Excel: (prev, curr) -> next
const NEXT_SHIFT_RULES = {
  "S3|DO": "S1",
  "DO|S1": "S1",
  "S1|S1": "DO",
  "S1|DO": "S2",
  "DO|S2": "S2",
  "S2|S2": "S3",
  "S2|S3": "S3",
  "S3|S3": "DO"
};

const generatedPatternCache = new Map();

let grupList = [];
let activeGrupName = "";
let jadwalRowsCache = [];

function toIsoDate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatIdSlashDate(isoStr) {
  const [y, m, d] = String(isoStr).split("-");
  if (!y || !m || !d) return isoStr;
  return `${d}/${m}/${y}`;
}

function addDaysIso(isoStr, deltaDays) {
  const dt = parseIsoDate(isoStr);
  dt.setDate(dt.getDate() + deltaDays);
  return toIsoDate(dt);
}

function parseIsoDate(isoStr) {
  const [y, m, d] = String(isoStr).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getDefaultPeriode() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  let startYear = year;
  let startMonth = month;
  if (day < 16) {
    startMonth = month - 1;
    if (startMonth < 0) {
      startMonth = 11;
      startYear -= 1;
    }
  }

  const startDate = new Date(startYear, startMonth, 16);
  const endDate = new Date(startYear, startMonth + 1, 15);
  return {
    start: toIsoDate(startDate),
    end: toIsoDate(endDate)
  };
}

function initPeriodeInputsIfEmpty() {
  if (!periodeStartInput || !periodeEndInput) return;
  if (!periodeStartInput.value || !periodeEndInput.value) {
    const def = getDefaultPeriode();
    periodeStartInput.value = def.start;
    periodeEndInput.value = def.end;
  }
  const shiftTgl = document.getElementById("shiftTanggal");
  if (shiftTgl && !shiftTgl.value) {
    shiftTgl.value = periodeStartInput.value;
  }
}

function getDateRangeList() {
  initPeriodeInputsIfEmpty();
  const startStr = periodeStartInput?.value;
  const endStr = periodeEndInput?.value;
  if (!startStr || !endStr) return [];

  const start = parseIsoDate(startStr);
  const end = parseIsoDate(endStr);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return [];

  const list = [];
  const cur = new Date(start.getTime());
  let guard = 0;
  while (cur <= end && guard < 180) {
    list.push(toIsoDate(cur));
    cur.setDate(cur.getDate() + 1);
    guard += 1;
  }
  return list;
}

function normalizeShiftCode(code) {
  const c = String(code || "").trim().toUpperCase();
  if (c === "OFF") return "DO";
  return c;
}

function extractGroupLetter(name) {
  const clean = String(name || "").trim().toUpperCase().replace(/^GRUP\s*/i, "");
  return ALLOWED_GROUPS.includes(clean) ? clean : null;
}

function normalizeDeptLabel(rawDept) {
  const clean = String(rawDept || "").trim().toUpperCase().replace(/\s+/g, " ");
  if (!clean) return "";
  if (clean.includes("SPV") || clean.includes("SUPERVISOR") || clean.includes("KORLAP")) {
    return "SPV. SHIFT / KORLAP";
  }
  if (clean.includes("BODY")) return "BODY PREPARATION";
  if (clean.includes("PRESS")) return "PRESS";
  if (clean.includes("GLAZE PREP") || clean === "GLAZE") return "GLAZE PREPARATION";
  if (clean.includes("GLAZING")) return "GLAZING LINE";
  if (clean.includes("KILN")) return "KILN";
  if (clean.includes("SORTIR") || clean.includes("PACKING")) return "SORTIR PACKING";
  return clean;
}

function getDeptSortIndex(rawDept) {
  const norm = normalizeDeptLabel(rawDept);
  const idx = DEPT_ORDER.indexOf(norm);
  return idx === -1 ? DEPT_ORDER.length : idx;
}

function findPrevShiftCandidates(currVal, nextVal) {
  const res = [];
  Object.entries(NEXT_SHIFT_RULES).forEach(([pairKey, outVal]) => {
    const [p, c] = pairKey.split("|");
    if (c === currVal && outVal === nextVal) {
      res.push(p);
    }
  });
  return res;
}

function getAutoShiftForDate(letter, isoDateStr) {
  const seed = SEED_PAIRS[letter];
  if (!seed || seed.length < 2) return "";

  const baseMs = parseIsoDate(SEED_START_DATE).getTime();
  const curMs = parseIsoDate(isoDateStr).getTime();
  const offset = Math.round((curMs - baseMs) / 86400000);

  if (offset === 0) return seed[0];
  if (offset === 1) return seed[1];

  const cacheKey = `${letter}:${offset}`;
  if (generatedPatternCache.has(cacheKey)) {
    return generatedPatternCache.get(cacheKey);
  }

  let result = "";
  if (offset > 1) {
    const seq = [...seed];
    for (let i = 2; i <= offset; i += 1) {
      const prev = seq[i - 2];
      const curr = seq[i - 1];
      const next = NEXT_SHIFT_RULES[`${prev}|${curr}`] || "";
      seq.push(next);
    }
    result = seq[offset];
  } else {
    const offsetMap = new Map();
    offsetMap.set(0, seed[0]);
    offsetMap.set(1, seed[1]);

    for (let k = 0; k >= offset; k -= 1) {
      const currV = offsetMap.get(k);
      const nextV = offsetMap.get(k + 1);
      const cands = findPrevShiftCandidates(currV, nextV);
      let chosen = cands[0] || "";

      if (cands.length > 1 && offsetMap.has(k + 7)) {
        const cycleCand = offsetMap.get(k + 7);
        if (cands.includes(cycleCand)) {
          chosen = cycleCand;
        }
      }
      offsetMap.set(k - 1, chosen);
    }
    result = offsetMap.get(offset) || "";
  }

  generatedPatternCache.set(cacheKey, result);
  return result;
}

function evaluateLemburMingguan(letter, dateList, overrideShiftMap) {
  const lemburSet = new Set();
  const windows = [];
  if (!dateList || dateList.length === 0) return { lemburSet, windows };

  const getShiftAt = (tgl) => {
    if (overrideShiftMap && overrideShiftMap.has(tgl)) {
      return normalizeShiftCode(overrideShiftMap.get(tgl));
    }
    return normalizeShiftCode(getAutoShiftForDate(letter, tgl));
  };

  const rangeStart = dateList[0];
  const rangeEnd = dateList[dateList.length - 1];
  const scanStart = addDaysIso(rangeStart, -7);

  let cur = parseIsoDate(scanStart);
  const endDt = parseIsoDate(rangeEnd);

  while (cur <= endDt) {
    const tgl = toIsoDate(cur);
    if (cur.getDay() === 1) {
      const seninShift = getShiftAt(tgl);
      const selasaShift = getShiftAt(addDaysIso(tgl, 1));

      const isValidSeninSelasaLembur =
        (seninShift === "S1" && selasaShift === "S1") ||
        (seninShift === "S2" && selasaShift === "S2");

      if (isValidSeninSelasaLembur) {
        const weekEnd = addDaysIso(tgl, 6);
        let hasOverlap = false;

        for (let offset = 0; offset < 7; offset += 1) {
          const dayInWeek = addDaysIso(tgl, offset);
          if (dayInWeek >= rangeStart && dayInWeek <= rangeEnd) {
            lemburSet.add(dayInWeek);
            hasOverlap = true;
          }
        }

        if (hasOverlap) {
          windows.push({
            startIso: tgl,
            endIso: weekEnd,
            seninShift,
            selasaShift
          });
        }
      }
    }
    cur.setDate(cur.getDate() + 1);
  }

  return { lemburSet, windows };
}

function syncAssignGrupDropdown() {
  if (!assignKaryawanSelect) return;
  const rows = typeof getAllKaryawanRows === "function" ? getAllKaryawanRows() : [];
  const keyword = (assignSearchInput?.value || "").trim().toLowerCase();

  const filteredRows = keyword
    ? rows.filter((r) => {
        const nama = (r.nama || "").toLowerCase();
        const nip = (r.nip || "").toLowerCase();
        const dept = (r.dept || "").toLowerCase();
        const bagian = (r.bagian || "").toLowerCase();
        const grup = (r.nama_grup || "").toLowerCase();
        return (
          nama.includes(keyword) ||
          nip.includes(keyword) ||
          dept.includes(keyword) ||
          bagian.includes(keyword) ||
          grup.includes(keyword)
        );
      })
    : rows;

  const placeholderText = keyword
    ? `-- Pilih Karyawan (${filteredRows.length} cocok) --`
    : "-- Pilih Karyawan --";

  assignKaryawanSelect.innerHTML =
    `<option value="">${placeholderText}</option>` +
    filteredRows
      .map((r) => {
        const infoDept = r.dept ? ` • ${normalizeDeptLabel(r.dept)}` : "";
        const infoGrup = r.nama_grup ? ` • Grup: ${r.nama_grup}` : "";
        return `<option value="${r.id}">${escapeHtml(r.nama)}${escapeHtml(infoDept)}${escapeHtml(infoGrup)}</option>`;
      })
      .join("");

  // Jika hasil pencarian hanya 1 orang, otomatis pilih orang tersebut
  if (keyword && filteredRows.length === 1) {
    assignKaryawanSelect.value = String(filteredRows[0].id);
  }

  const hasActiveGrup = Boolean(activeGrupName);
  if (assignSearchInput) assignSearchInput.disabled = !hasActiveGrup;
  assignKaryawanSelect.disabled = !hasActiveGrup;
  if (btnAssignGrup) {
    btnAssignGrup.disabled = !hasActiveGrup;
    btnAssignGrup.className = hasActiveGrup
      ? "px-4 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition whitespace-nowrap"
      : "px-4 py-2 text-sm font-medium bg-slate-300 text-slate-500 rounded-lg cursor-not-allowed whitespace-nowrap";
  }
}

if (assignSearchInput) {
  assignSearchInput.addEventListener("input", () => {
    syncAssignGrupDropdown();
  });
}

function syncShiftDropdowns() {
  const rows = typeof getAllKaryawanRows === "function" ? getAllKaryawanRows() : [];
  if (shiftKaryawanSelect) {
    shiftKaryawanSelect.innerHTML =
      `<option value="">-- Semua di Grup --</option>` +
      rows.map((r) => `<option value="${r.id}">${escapeHtml(r.nama)}${r.nip ? ` (${escapeHtml(r.nip)})` : ""}</option>`).join("");
  }

  if (shiftGrupSelect) {
    const filteredGroups = grupList.filter((g) => extractGroupLetter(g.nama_grup) !== null);
    const optionsSource = filteredGroups.length > 0 ? filteredGroups.map((g) => g.nama_grup) : ALLOWED_GROUPS.map((l) => `GRUP ${l}`);
    shiftGrupSelect.innerHTML =
      `<option value="">-- Pilih Grup --</option>` +
      optionsSource.map((gName) => `<option value="${escapeHtml(gName)}">${escapeHtml(gName)}</option>`).join("");
  }

  syncAssignGrupDropdown();
}

function renderAnggotaGrup(namaGrup) {
  activeGrupName = namaGrup || "";
  syncAssignGrupDropdown();

  if (!grupMemberBody || !selectedGrupLabel) return;

  if (!activeGrupName) {
    selectedGrupLabel.textContent = "Pilih grup dulu";
    grupMemberBody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400">Klik salah satu grup di sebelah kiri untuk melihat dan menambah anggota.</td></tr>`;
    return;
  }

  selectedGrupLabel.textContent = activeGrupName;
  const rows = typeof getAllKaryawanRows === "function" ? getAllKaryawanRows() : [];
  const members = rows.filter(
    (r) => (r.nama_grup || "").trim().toUpperCase() === activeGrupName.trim().toUpperCase()
  );

  if (members.length === 0) {
    grupMemberBody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400">Belum ada karyawan di grup ini. Cari nama di atas lalu klik "+ Masukkan ke Grup".</td></tr>`;
    return;
  }

  // Urutkan anggota berdasarkan urutan 6 Departemen resmi, lalu nama abjad
  const sortedMembers = [...members].sort((a, b) => {
    const dA = getDeptSortIndex(a.dept);
    const dB = getDeptSortIndex(b.dept);
    if (dA !== dB) return dA - dB;
    return (a.nama || "").localeCompare(b.nama || "");
  });

// Kelompokkan per Departemen sesuai susunan 1-7
  const groupedSections = [];
  DEPT_ORDER.forEach((deptName, idx) => {
    const listInDept = sortedMembers.filter((m) => normalizeDeptLabel(m.dept) === deptName);
    if (listInDept.length > 0) {
      const labelHeader =
        deptName === "SPV. SHIFT / KORLAP"
          ? `${idx + 1}. SPV. SHIFT / KORLAP (${activeGrupName.toUpperCase()})`
          : `${idx + 1}. ${deptName}`;

      groupedSections.push({
        title: labelHeader,
        items: listInDept
      });
    }
  });

  // Departemen lain di luar 6 daftar utama (jika ada)
  const otherItems = sortedMembers.filter((m) => !DEPT_ORDER.includes(normalizeDeptLabel(m.dept)));
  if (otherItems.length > 0) {
    groupedSections.push({
      title: "DEPARTEMEN LAINNYA / BELUM DIISI",
      items: otherItems
    });
  }

  grupMemberBody.innerHTML = groupedSections
    .map((sec) => {
      const headerRow = `
        <tr class="bg-blue-50/80 border-t border-b border-blue-100">
          <td colspan="4" class="py-2 px-3 text-xs font-bold text-blue-900 tracking-wide">
            ${escapeHtml(sec.title)} (${sec.items.length} orang)
          </td>
        </tr>
      `;

      const itemRows = sec.items
        .map((m) => {
          const displayDept = normalizeDeptLabel(m.dept) || "-";
          return `
            <tr class="hover:bg-slate-50">
              <td class="py-2.5 px-3 font-medium text-slate-900">${escapeHtml(m.nama)}</td>
              <td class="py-2.5 px-3 text-xs font-semibold text-slate-700">${escapeHtml(displayDept)}</td>
              <td class="py-2.5 px-3 text-xs font-semibold">${escapeHtml(m.status_karyawan || "-")}</td>
              <td class="py-2.5 px-3 text-center">
                <button type="button" onclick="handleRemoveMemberFromGrup(${m.id}, '${escapeHtml(m.nama)}')"
                  class="px-2.5 py-1 text-xs bg-amber-100 hover:bg-amber-200 text-amber-800 rounded">
                  Keluarkan
                </button>
              </td>
            </tr>
          `;
        })
        .join("");

      return headerRow + itemRows;
    })
    .join("");
}

window.selectGrup = function (namaGrup) {
  renderAnggotaGrup(namaGrup);
  renderGrupTable();
};

function renderGrupTable() {
  if (!grupTableBody) return;
  const karyawanRows = typeof getAllKaryawanRows === "function" ? getAllKaryawanRows() : [];

  if (grupList.length === 0) {
    grupTableBody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada grup karyawan.</td></tr>`;
    renderAnggotaGrup("");
    return;
  }

  grupTableBody.innerHTML = grupList
    .map((g, i) => {
      const countMember = karyawanRows.filter(
        (r) => (r.nama_grup || "").trim().toUpperCase() === (g.nama_grup || "").trim().toUpperCase()
      ).length;
      const isSelected = activeGrupName && activeGrupName.toUpperCase() === (g.nama_grup || "").toUpperCase();
      const safeName = escapeHtml(g.nama_grup);

      return `
        <tr onclick="selectGrup('${safeName}')" class="cursor-pointer ${isSelected ? "bg-blue-50" : "hover:bg-slate-50"}">
          <td class="py-2.5 px-3">${i + 1}</td>
          <td class="py-2.5 px-3 font-medium text-slate-900">${safeName}</td>
          <td class="py-2.5 px-3 font-semibold text-blue-700">${countMember}</td>
          <td class="py-2.5 px-3">${escapeHtml(g.keterangan || "-")}</td>
          <td class="py-2.5 px-3 text-center" onclick="event.stopPropagation()">
            <button type="button" onclick="handleDeleteGrup(${g.id})" class="px-2.5 py-1 text-xs bg-red-100 hover:bg-red-200 text-red-700 rounded">
              Hapus
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  if (activeGrupName) {
    renderAnggotaGrup(activeGrupName);
  }
}

async function loadGrupKaryawan() {
  const { data, error } = await supabaseClient
    .from("grup_karyawan")
    .select("*")
    .order("id", { ascending: true });

  if (error) {
    if (grupTableBody) {
      grupTableBody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-red-600">${escapeHtml(error.message)}</td></tr>`;
    }
    return;
  }

  grupList = data || [];
  if (!activeGrupName && grupList.length > 0) {
    activeGrupName = grupList[0].nama_grup;
  }

  syncShiftDropdowns();
  renderGrupTable();
  renderShiftMatrixAndLog();
}

async function handleAssignGrupSubmit(e) {
  e.preventDefault();
  if (!activeGrupName) {
    alert("Silakan pilih grup terlebih dahulu.");
    return;
  }

  const karyawanId = Number(assignKaryawanSelect?.value);
  if (!karyawanId) {
    alert("Silakan pilih karyawan yang ingin dimasukkan ke grup.");
    return;
  }

  const { error } = await supabaseClient
    .from(TABLE_NAME)
    .update({ nama_grup: activeGrupName })
    .eq("id", karyawanId);

  if (error) {
    alert("Gagal memasukkan karyawan ke grup: " + error.message);
    return;
  }

  if (assignSearchInput) assignSearchInput.value = "";
  if (assignKaryawanSelect) assignKaryawanSelect.value = "";
  if (typeof loadKaryawan === "function") {
    await loadKaryawan();
  }
  renderGrupTable();
}

window.handleRemoveMemberFromGrup = async function (karyawanId, namaKaryawan) {
  if (!confirm(`Keluarkan "${namaKaryawan}" dari grup "${activeGrupName}"?`)) return;

  const { error } = await supabaseClient
    .from(TABLE_NAME)
    .update({ nama_grup: null })
    .eq("id", karyawanId);

  if (error) {
    alert("Gagal mengeluarkan karyawan dari grup: " + error.message);
    return;
  }

  if (typeof loadKaryawan === "function") {
    await loadKaryawan();
  }
  renderGrupTable();
};

window.handleDeleteGrup = async function (id) {
  if (!confirm("Hapus grup ini?")) return;
  const { error } = await supabaseClient.from("grup_karyawan").delete().eq("id", id);
  if (error) {
    alert("Gagal menghapus grup: " + error.message);
    return;
  }
  if (activeGrupName) activeGrupName = "";
  await loadGrupKaryawan();
};

async function handleGrupSubmit(e) {
  e.preventDefault();
  const nama_grup = document.getElementById("namaGrup").value.trim();
  const keterangan = document.getElementById("ketGrup").value.trim() || null;
  if (!nama_grup) return;

  const { error } = await supabaseClient.from("grup_karyawan").insert([{ nama_grup, keterangan }]);
  if (error) {
    alert("Gagal menambah grup: " + error.message);
    return;
  }

  activeGrupName = nama_grup;
  if (grupForm) grupForm.reset();
  await loadGrupKaryawan();
}

function getActiveABCDGroups() {
  const mapByLetter = new Map();
  grupList.forEach((g) => {
    const letter = extractGroupLetter(g.nama_grup);
    if (letter && !mapByLetter.has(letter)) {
      mapByLetter.set(letter, { letter, label: g.nama_grup.trim() });
    }
  });

  return ALLOWED_GROUPS.map((letter) => ({
    letter,
    label: mapByLetter.get(letter)?.label || `GRUP ${letter}`
  }));
}

function renderRekapLemburOtomatis(rekapItems) {
  if (!rekapLemburOtomatisList) return;

  if (!rekapItems || rekapItems.length === 0) {
    rekapLemburOtomatisList.innerHTML = `<p class="text-slate-400 font-normal">Belum ada grup yang memenuhi syarat lembur otomatis pada periode ini.</p>`;
    return;
  }

  rekapLemburOtomatisList.innerHTML = rekapItems
    .map((item) => {
      const textLine = `${item.groupLabel} LEMBUR OTOMATIS PERIODE ${formatIdSlashDate(item.startIso)} - ${formatIdSlashDate(item.endIso)}`;
      return `<div class="flex items-center justify-between gap-2 py-1 border-b border-emerald-200/70 last:border-b-0">
        <span>${escapeHtml(textLine)}</span>
        <span class="text-xs font-medium px-2 py-0.5 rounded bg-emerald-600 text-white shrink-0">${escapeHtml(item.seninShift)}–${escapeHtml(item.selasaShift)}</span>
      </div>`;
    })
    .join("");
}

window.handlePrintJadwalShift = function () {
  window.print();
};

function renderShiftMatrixAndLog() {
  const dateList = getDateRangeList();
  if (shiftPeriodeInfo) {
    shiftPeriodeInfo.textContent =
      dateList.length > 0
        ? `Periode: ${dateList[0]} s/d ${dateList[dateList.length - 1]} (${dateList.length} hari)`
        : "Atur tanggal mulai & akhir periode";
  }

  const abcdGroups = getActiveABCDGroups();

  if (shiftMatrixHead) {
    if (dateList.length === 0) {
      shiftMatrixHead.innerHTML = `<tr><th class="py-3 px-3 text-left">Grup</th><th class="py-3 px-3">Periode tidak valid</th></tr>`;
    } else {
      shiftMatrixHead.innerHTML = `
        <tr>
          <th class="py-3 px-3 text-left sticky left-0 bg-slate-50 z-10 border-r border-slate-200">Grup</th>
          ${dateList
            .map((tgl) => {
              const dt = parseIsoDate(tgl);
              const dayIdx = dt.getDay();
              const hariLabel = HARI_ID[dayIdx];
              const tglShort = tgl.slice(8, 10);
              const dayColor = dayIdx === 0 ? "text-red-600 font-bold" : dayIdx === 1 ? "text-blue-700 font-bold" : "text-slate-500";
              return `
                <th class="py-2 px-2 min-w-[46px] border-r border-slate-100">
                  <div class="text-slate-800 font-semibold">${tglShort}</div>
                  <div class="text-[10px] ${dayColor}">${hariLabel}</div>
                </th>
              `;
            })
            .join("")}
        </tr>
      `;
    }
  }

  const lemburLookupByLetter = new Map();
  const rekapItems = [];

  if (shiftMatrixBody) {
    if (dateList.length === 0) {
      shiftMatrixBody.innerHTML = `<tr><td colspan="2" class="py-6 px-3 text-slate-400">Periode tidak valid.</td></tr>`;
    } else {
      shiftMatrixBody.innerHTML = abcdGroups
        .map((grp) => {
          const overrideShiftMap = new Map();
          jadwalRowsCache.forEach((row) => {
            const rowLetter = extractGroupLetter(row.nama_grup);
            if (rowLetter === grp.letter && row.tanggal) {
              overrideShiftMap.set(row.tanggal, normalizeShiftCode(row.shift_code));
            }
          });

          const shiftByDate = new Map();
          dateList.forEach((tgl) => {
            shiftByDate.set(
              tgl,
              overrideShiftMap.has(tgl) ? overrideShiftMap.get(tgl) : normalizeShiftCode(getAutoShiftForDate(grp.letter, tgl))
            );
          });

          const { lemburSet, windows } = evaluateLemburMingguan(grp.letter, dateList, overrideShiftMap);
          lemburLookupByLetter.set(grp.letter, lemburSet);

          const groupLabelUpper = grp.label.toUpperCase();
          windows.forEach((w) => {
            rekapItems.push({
              groupLabel: groupLabelUpper,
              startIso: w.startIso,
              endIso: w.endIso,
              seninShift: w.seninShift,
              selasaShift: w.selasaShift
            });
          });

          return `
            <tr>
              <td class="py-2.5 px-3 text-left font-bold text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-200 whitespace-nowrap">
                ${escapeHtml(grp.label)}
              </td>
              ${dateList
                .map((tgl) => {
                  const code = shiftByDate.get(tgl) || "-";
                  const isLembur = lemburSet.has(tgl);

                  let cellCls = "text-slate-400";
                  if (isLembur) {
                    cellCls = "bg-emerald-500 text-white font-bold";
                  } else if (code === "DO") {
                    cellCls = "bg-red-50 text-red-600 font-bold";
                  } else if (code === "S1" || code === "S2" || code === "S3") {
                    cellCls = "text-slate-800 font-semibold";
                  }

                  const titleText = isLembur
                    ? `${grp.label} | ${tgl} | ${code} (LEMBUR OTOMATIS SEN-MIN)`
                    : `${grp.label} | ${tgl} | ${code}`;

                  return `
                    <td title="${escapeHtml(titleText)}" class="py-2 px-1.5 border-r border-slate-100 ${cellCls}">
                      <div>${escapeHtml(code)}</div>
                    </td>
                  `;
                })
                .join("")}
            </tr>
          `;
        })
        .join("");
    }
  }

  rekapItems.sort((a, b) => a.startIso.localeCompare(b.startIso) || a.groupLabel.localeCompare(b.groupLabel));
  renderRekapLemburOtomatis(rekapItems);

  if (shiftTableBody) {
    const filteredLog = jadwalRowsCache.filter((r) => extractGroupLetter(r.nama_grup) !== null);

    if (filteredLog.length === 0) {
      shiftTableBody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-slate-400">Belum ada perubahan/input jadwal manual tersimpan untuk Grup A–D (matriks di atas sudah terisi otomatis).</td></tr>`;
      return;
    }

    shiftTableBody.innerHTML = filteredLog
      .map((r) => {
        const letter = extractGroupLetter(r.nama_grup);
        const namaKar = r.db_karyawan ? r.db_karyawan.nama : "Semua di Grup";
        const code = normalizeShiftCode(r.shift_code);
        const dt = r.tanggal ? parseIsoDate(r.tanggal) : null;
        const hariName = dt && !isNaN(dt.getTime()) ? HARI_ID[dt.getDay()] : "-";
        const isLembur = Boolean(letter && r.tanggal && lemburLookupByLetter.get(letter)?.has(r.tanggal));

        return `
        <tr class="hover:bg-slate-50">
          <td class="py-2.5 px-3 whitespace-nowrap">${escapeHtml(r.tanggal)}</td>
          <td class="py-2.5 px-3">${escapeHtml(hariName)}</td>
          <td class="py-2.5 px-3 font-medium text-slate-900">${escapeHtml(r.nama_grup || "-")}</td>
          <td class="py-2.5 px-3">${escapeHtml(namaKar)}</td>
          <td class="py-2.5 px-3 font-semibold">${escapeHtml(code)}</td>
          <td class="py-2.5 px-3">
            ${
              isLembur
                ? `<span class="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">Lembur Otomatis (Sen–Min)</span>`
                : `<span class="text-xs text-slate-400">-</span>`
            }
          </td>
          <td class="py-2.5 px-3 text-center">
            <button type="button" onclick="handleDeleteShift(${r.id})" class="px-2.5 py-1 text-xs bg-red-100 hover:bg-red-200 text-red-700 rounded">
              Hapus
            </button>
          </td>
        </tr>
      `;
      })
      .join("");
  }
}

async function loadJadwalShift() {
  initPeriodeInputsIfEmpty();
  syncShiftDropdowns();

  const { data, error } = await supabaseClient
    .from("jadwal_shift")
    .select("*, db_karyawan(nama, nip)")
    .order("tanggal", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    if (shiftTableBody) {
      shiftTableBody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-red-600">${escapeHtml(error.message)}</td></tr>`;
    }
    return;
  }

  jadwalRowsCache = data || [];
  renderShiftMatrixAndLog();
}

window.handleDeleteShift = async function (id) {
  if (!confirm("Hapus jadwal shift ini?")) return;
  const { error } = await supabaseClient.from("jadwal_shift").delete().eq("id", id);
  if (error) {
    alert("Gagal menghapus jadwal shift: " + error.message);
    return;
  }
  await loadJadwalShift();
};

async function handleShiftSubmit(e) {
  e.preventDefault();
  const tanggal = document.getElementById("shiftTanggal").value;
  const karyawanIdRaw = document.getElementById("shiftKaryawan").value;
  const nama_grup = document.getElementById("shiftGrup").value || null;
  const shift_code = normalizeShiftCode(document.getElementById("shiftCode").value);

  const payload = {
    tanggal,
    karyawan_id: karyawanIdRaw ? Number(karyawanIdRaw) : null,
    nama_grup,
    shift_code
  };

  const { error } = await supabaseClient.from("jadwal_shift").insert([payload]);
  if (error) {
    alert("Gagal menyimpan shift: " + error.message);
    return;
  }

  await loadJadwalShift();
}
