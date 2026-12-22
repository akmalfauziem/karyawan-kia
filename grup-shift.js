const grupForm = document.getElementById("grupForm");
const grupTableBody = document.getElementById("grupTableBody");
const grupMemberBody = document.getElementById("grupMemberBody");
const selectedGrupLabel = document.getElementById("selectedGrupLabel");

const assignGrupForm = document.getElementById("assignGrupForm");
const searchAssignKaryawanInput = document.getElementById("searchAssignKaryawanInput");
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

/**
- Mengembalikan:
- - lemburSet: Set tanggal (YYYY-MM-DD) yang masuk lembur otomatis
- - windows: array { startIso, endIso, seninShift, selasaShift } yang beririsan dengan periode aktif
 */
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
  const keyword = (searchAssignKaryawanInput?.value || "").trim().toLowerCase();
  const prevSelected = assignKaryawanSelect.value;

  const filtered = keyword
    ? rows.filter((r) => {
        const hay = [r.nama, r.nip, r.bagian, r.nama_grup]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(keyword);
      })
    : rows;

  assignKaryawanSelect.innerHTML =
    `<option value="">-- Pilih Karyawan (${filtered.length}) --</option>` +
    filtered
      .map((r) => {
        const infoGrup = r.nama_grup ? ` • Grup: ${r.nama_grup}` : "";
        const infoBag = r.bagian ? ` • ${r.bagian}` : "";
        const infoNip = r.nip ? ` • ${r.nip}` : "";
        return `<option value="${r.id}">${escapeHtml(r.nama)}${escapeHtml(infoNip)}${escapeHtml(infoBag)}${escapeHtml(infoGrup)}</option>`;
      })
      .join("");

  if (prevSelected && filtered.some((r) => String(r.id) === String(prevSelected))) {
    assignKaryawanSelect.value = prevSelected;
  } else if (keyword && filtered.length === 1) {
    assignKaryawanSelect.value = String(filtered[0].id);
  }

  const hasActiveGrup = Boolean(activeGrupName);
  if (searchAssignKaryawanInput) searchAssignKaryawanInput.disabled = !hasActiveGrup;
  assignKaryawanSelect.disabled = !hasActiveGrup;
  if (btnAssignGrup) {
    btnAssignGrup.disabled = !hasActiveGrup;
    btnAssignGrup.className = hasActiveGrup
      ? "px-4 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition whitespace-nowrap"
      : "px-4 py-2 text-sm font-medium bg-slate-300 text-slate-500 rounded-lg cursor-not-allowed whitespace-nowrap";
  }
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
    grupMemberBody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400">Belum ada karyawan di grup ini. Pilih karyawan di atas lalu klik "+ Masukkan ke Grup".</td></tr>`;
    return;
  }

  grupMemberBody.innerHTML = members
    .map(
      (m) => `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3 font-medium text-slate-900">${escapeHtml(m.nama)}</td>
        <td class="py-2.5 px-3">${escapeHtml(m.bagian || "-")}</td>
        <td class="py-2.5 px-3 text-xs font-semibold">${escapeHtml(m.status_karyawan || "-")}</td>
        <td class="py-2.5 px-3 text-center">
          <button type="button" onclick="handleRemoveMemberFromGrup(${m.id}, '${escapeHtml(m.nama)}')"
            class="px-2.5 py-1 text-xs bg-amber-100 hover:bg-amber-200 text-amber-800 rounded">
            Keluarkan
          </button>
        </td>
      </tr>
    `
    )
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
        <tr data-grup="${encodeURIComponent(g.nama_grup || "")}" class="grup-row cursor-pointer ${isSelected ? "bg-blue-50" : "hover:bg-slate-50"}">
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

  grupTableBody.querySelectorAll(".grup-row").forEach((tr) => {
    tr.addEventListener("click", () => {
      const raw = tr.getAttribute("data-grup") || "";
      window.selectGrup(decodeURIComponent(raw));
    });
  });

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

  if (assignKaryawanSelect) assignKaryawanSelect.value = "";
  if (searchAssignKaryawanInput) searchAssignKaryawanInput.value = "";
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
  if (typeof renderSpkloSummary === "function") {
    renderSpkloSummary(rekapItems);
  }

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

// === TAMBAHAN SPKLO (TIDAK MENGUBAH LOGIKA DI ATAS) ===
const SPKLO_DEPT_ORDER = [
  "SPV SHIFT",
  "BODY PREP",
  "PRESS",
  "GLAZING LINE",
  "KILN",
  "SORTIR"
];

let spkloWindowsCache = [];

function normalizeSpkloDept(rawDept) {
  const clean = String(rawDept || "").trim().toUpperCase().replace(/\s+/g, " ");
  if (!clean) return "";
  if (clean.includes("SPV") || clean.includes("SUPERVISOR") || clean.includes("KORLAP")) return "SPV SHIFT";
  if (clean.includes("BODY")) return "BODY PREP";
  if (clean.includes("PRESS")) return "PRESS";
  if (clean.includes("GLAZING")) return "GLAZING LINE";
  if (clean.includes("KILN")) return "KILN";
  if (clean.includes("SORTIR") || clean.includes("PACKING")) return "SORTIR";
  return clean;
}

function isSpkloEligibleDept(rawDept) {
  return SPKLO_DEPT_ORDER.includes(normalizeSpkloDept(rawDept));
}

function formatShortMonDate(isoStr) {
  const dt = parseIsoDate(isoStr);
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
  return `${String(dt.getDate()).padStart(2, "0")}-${months[dt.getMonth()]}-${String(dt.getFullYear()).slice(-2)}`;
}

function buildSpkloRowsHtml(members, startIso, mulai, selesai, jam, ketText, startNo = 1) {
  if (!members.length) {
    return `<tr><td colspan="9" class="border border-slate-900 px-2 py-2 text-center text-slate-500">Tidak ada data karyawan pada kategori ini.</td></tr>`;
  }

  const ketCell = `<td rowspan="${members.length}" class="spklo-ket-cell border border-slate-900 px-2 py-2 text-center font-bold align-middle">${escapeHtml(ketText)}</td>`;

  return members
    .map((m, idx) => {
      const deptLabel = normalizeSpkloDept(m.dept) || "-";
      const namaAman = m.nama || "-";
      return `
        <tr>
          <td class="border border-slate-900 px-1.5 py-1 text-center">${startNo + idx}</td>
          <td class="border border-slate-900 px-1.5 py-1 text-center">${escapeHtml(formatIdSlashDate(startIso))}</td>
          <td title="${escapeHtml(namaAman)}" class="border border-slate-900 px-2 py-1">${escapeHtml(namaAman)}</td>
          <td class="border border-slate-900 px-1.5 py-1 text-center">${escapeHtml(m.nip || "-")}</td>
          <td class="border border-slate-900 px-2 py-1">${escapeHtml(deptLabel)}</td>
          <td class="border border-slate-900 px-1.5 py-1 text-center">${escapeHtml(mulai)}</td>
          <td class="border border-slate-900 px-1.5 py-1 text-center">${escapeHtml(selesai)}</td>
          <td class="border border-slate-900 px-1.5 py-1 text-center">${escapeHtml(String(jam))}</td>
          ${idx === 0 ? ketCell : ""}
        </tr>
      `;
    })
    .join("");
}

function renderSpkloSummary(rekapItems = []) {
  const selectEl = document.getElementById("spkloWindowSelect");
  const startEl = document.getElementById("spkloPeriodeStart");
  const endEl = document.getElementById("spkloPeriodeEnd");
  const badgeEl = document.getElementById("spkloGrupBadge");
  const tetapBody = document.getElementById("spkloTetapPkwtBody");
  const osBody = document.getElementById("spkloOutsourcingBody");
  if (!tetapBody || !osBody) return;

  spkloWindowsCache = rekapItems;

  if (selectEl) {
    const prevVal = selectEl.value;
    selectEl.innerHTML = rekapItems.length
      ? rekapItems
          .map((w, idx) => `<option value="${idx}">${escapeHtml(`${w.groupLabel} (${formatIdSlashDate(w.startIso)} - ${formatIdSlashDate(w.endIso)})`)}</option>`)
          .join("")
      : `<option value="">Tidak ada lembur otomatis di periode ini</option>`;
    if (prevVal && Number(prevVal) < rekapItems.length) {
      selectEl.value = prevVal;
    }
  }

  const activeIdx = selectEl ? Number(selectEl.value || 0) : 0;
  const activeWin = rekapItems[activeIdx];

  if (!activeWin) {
    if (startEl) startEl.textContent = "-";
    if (endEl) endEl.textContent = "-";
    if (badgeEl) badgeEl.textContent = "TIDAK ADA LEMBUR";
    tetapBody.innerHTML = `<tr><td colspan="9" class="border border-slate-900 px-2 py-2 text-center text-slate-500">Belum ada grup yang mendapat lembur otomatis pada periode ini.</td></tr>`;
    osBody.innerHTML = `<tr><td colspan="9" class="border border-slate-900 px-2 py-2 text-center text-slate-500">Belum ada grup yang mendapat lembur otomatis pada periode ini.</td></tr>`;
    return;
  }

  if (startEl) startEl.textContent = formatShortMonDate(activeWin.startIso);
  if (endEl) endEl.textContent = formatShortMonDate(activeWin.endIso);
  if (badgeEl) badgeEl.textContent = `${activeWin.groupLabel} LEMBUR OTOMATIS`;

  const allKaryawan = typeof getAllKaryawanRows === "function" ? getAllKaryawanRows() : [];
  const groupMembers = allKaryawan
    .filter((r) => (r.nama_grup || "").trim().toUpperCase() === activeWin.groupLabel.trim().toUpperCase())
    .filter((r) => isSpkloEligibleDept(r.dept))
    .sort((a, b) => {
      const idxA = SPKLO_DEPT_ORDER.indexOf(normalizeSpkloDept(a.dept));
      const idxB = SPKLO_DEPT_ORDER.indexOf(normalizeSpkloDept(b.dept));
      return idxA - idxB || (a.nama || "").localeCompare(b.nama || "");
    });

  const tetapPkwt = groupMembers.filter((r) => {
    const st = String(r.status_karyawan || "").trim().toUpperCase();
    return st === "TETAP" || st === "PKWT";
  });

  const outsourcing = groupMembers.filter((r) => {
    const st = String(r.status_karyawan || "").trim().toUpperCase();
    return st.includes("OUTSOURC") || st === "OS" || st.includes(" OS");
  });

  const mulai = document.getElementById("spkloMulai")?.value || "16.00";
  const selesai = document.getElementById("spkloSelesai")?.value || "00.00";
  const jam = document.getElementById("spkloJam")?.value || "8";

  tetapBody.innerHTML = buildSpkloRowsHtml(
    tetapPkwt,
    activeWin.endIso,
    mulai,
    selesai,
    jam,
    `LEMBUR OTOMATIS (${activeWin.groupLabel})`,
    1
  );

  osBody.innerHTML = buildSpkloRowsHtml(
    outsourcing,
    activeWin.endIso,
    mulai,
    selesai,
    jam,
    `LEMBUR OTOMATIS ${activeWin.groupLabel}\nPERSONIL OS PLANT KIA WT`,
    tetapPkwt.length + 1
  );
}

if (searchAssignKaryawanInput) {
  searchAssignKaryawanInput.addEventListener("input", () => {
    syncAssignGrupDropdown();
  });

  searchAssignKaryawanInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && assignKaryawanSelect?.value && assignGrupForm) {
      e.preventDefault();
      assignGrupForm.requestSubmit();
    }
  });
}

["spkloWindowSelect", "spkloMulai", "spkloSelesai", "spkloJam"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("change", () => renderSpkloSummary(spkloWindowsCache));
    el.addEventListener("input", () => renderSpkloSummary(spkloWindowsCache));
  }
});

window.handlePrintSpklo = function () {
  document.body.classList.add("printing-spklo");
  const cleanup = () => {
    document.body.classList.remove("printing-spklo");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
};
