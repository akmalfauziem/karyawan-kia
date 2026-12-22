let allRows = [];

const tableBody = document.getElementById("tableBody");
const searchInput = document.getElementById("searchInput");
const deptFilter = document.getElementById("deptFilter");
const statusFilter = document.getElementById("statusFilter");
const statusBadge = document.getElementById("statusBadge");
const deptBanner = document.getElementById("deptBanner");
const inputFormTitle = document.getElementById("inputFormTitle");
const karyawanForm = document.getElementById("karyawanForm");
const bagianSuggestions = document.getElementById("bagianSuggestions");

const dashTotalKaryawan = document.getElementById("dashTotalKaryawan");
const dashCountOutsourcing = document.getElementById("dashCountOutsourcing");
const dashCountPkwt = document.getElementById("dashCountPkwt");
const dashCountTetap = document.getElementById("dashCountTetap");
const dashBagianList = document.getElementById("dashBagianList");

function resetKaryawanState() {
  allRows = [];
}

function getAllKaryawanRows() {
  return allRows;
}

function getNextAutoNumber() {
  return allRows.length + 1;
}

function formatDeptLabel(deptValue) {
  const clean = (deptValue || "").trim();
  if (!clean) return "";
  return `KIA - Operator ${clean} WT`;
}

function updateDeptBanner() {
  if (!deptBanner || !deptFilter) return;
  const selectedDept = (deptFilter.value || "").trim();
  if (!selectedDept) {
    deptBanner.classList.add("hidden");
    deptBanner.textContent = "-";
    return;
  }

  deptBanner.textContent = formatDeptLabel(selectedDept);
  deptBanner.classList.remove("hidden");
}

function renderStatusBadge(status) {
  const val = (status || "").trim().toUpperCase();
  if (!val) return `<span class="text-slate-400">-</span>`;

  let cls = "bg-slate-100 text-slate-700";
  if (val === "TETAP") cls = "bg-emerald-100 text-emerald-800";
  else if (val === "PKWT") cls = "bg-amber-100 text-amber-800";
  else if (val === "OUTSOURCING") cls = "bg-purple-100 text-purple-800";

  return `<span class="px-2 py-0.5 text-[11px] font-semibold rounded-full ${cls}">${escapeHtml(val)}</span>`;
}

function prepareInputPage(row = null) {
  if (!karyawanForm) return;
  karyawanForm.reset();

  const noInput = document.getElementById("no");
  document.getElementById("recordId").value = row ? row.id : "";

  if (inputFormTitle) {
    inputFormTitle.textContent = row ? `Edit Data Karyawan (#${row.no ?? row.id})` : "INPUT DATA KARYAWAN";
  }

  if (row) {
    if (noInput) noInput.value = row.no ?? "";
    document.getElementById("nip").value = row.nip ?? "";
    document.getElementById("nama").value = row.nama ?? "";
    document.getElementById("dept").value = row.dept ?? "";
    document.getElementById("bagian").value = row.bagian ?? "";
    document.getElementById("status_karyawan").value = (row.status_karyawan || "").toUpperCase();
    document.getElementById("nik").value = row.nik ?? "";
    document.getElementById("no_hp").value = row.no_hp ?? "";
    document.getElementById("contract_start").value = row.contract_start ?? "";
    document.getElementById("contract_end").value = row.contract_end ?? "";
    document.getElementById("keterangan").value = row.keterangan ?? "";
  } else {
    if (noInput) noInput.value = getNextAutoNumber();
    if (deptFilter && deptFilter.value) {
      document.getElementById("dept").value = deptFilter.value;
    }
  }
}

function populateFilterAndSuggestions(rows) {
  if (deptFilter) {
    const currentDept = deptFilter.value;
    const depts = [...new Set(rows.map((r) => (r.dept || "").trim()).filter(Boolean))].sort();
    deptFilter.innerHTML =
      `<option value="">Semua Dept</option>` +
      depts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join("");
    if (depts.includes(currentDept)) {
      deptFilter.value = currentDept;
    }
  }

  if (bagianSuggestions) {
    const bagians = [...new Set(rows.map((r) => (r.bagian || "").trim()).filter(Boolean))].sort();
    bagianSuggestions.innerHTML = bagians.map((b) => `<option value="${escapeHtml(b)}"></option>`).join("");
  }
}

function getFilteredRows() {
  const q = (searchInput?.value || "").trim().toLowerCase();
  const selectedDept = deptFilter?.value || "";
  const selectedStatus = statusFilter?.value || "";

  return allRows.filter((row) => {
    const matchDept = !selectedDept || (row.dept || "").trim() === selectedDept;
    if (!matchDept) return false;

    const matchStatus = !selectedStatus || (row.status_karyawan || "").trim().toUpperCase() === selectedStatus;
    if (!matchStatus) return false;

    if (!q) return true;

    const haystack = [
      row.no,
      row.nip,
      row.nama,
      row.dept,
      formatDeptLabel(row.dept),
      row.bagian,
      row.status_karyawan,
      row.nik,
      row.no_hp,
      row.contract_start,
      row.contract_end,
      row.keterangan
    ]
      .filter((v) => v !== null && v !== undefined)
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });
}

function renderRekapDashboard() {
  const rows = getFilteredRows();

  let countOutsourcing = 0;
  let countPkwt = 0;
  let countTetap = 0;
  const bagianMap = new Map();

  rows.forEach((r) => {
    const st = (r.status_karyawan || "").trim().toUpperCase();
    if (st === "OUTSOURCING") countOutsourcing += 1;
    else if (st === "PKWT") countPkwt += 1;
    else if (st === "TETAP") countTetap += 1;

    const bag = (r.bagian || "").trim() || "Belum Diisi";
    bagianMap.set(bag, (bagianMap.get(bag) || 0) + 1);
  });

  if (dashTotalKaryawan) dashTotalKaryawan.textContent = rows.length;
  if (dashCountOutsourcing) dashCountOutsourcing.textContent = countOutsourcing;
  if (dashCountPkwt) dashCountPkwt.textContent = countPkwt;
  if (dashCountTetap) dashCountTetap.textContent = countTetap;

  if (!dashBagianList) return;

  if (rows.length === 0) {
    dashBagianList.innerHTML = `<span class="text-xs text-slate-400">Tidak ada data pada filter saat ini.</span>`;
    return;
  }

  const sortedBagian = [...bagianMap.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  dashBagianList.innerHTML = sortedBagian
    .map(([namaBagian, jumlah]) => {
      const safeAttr = escapeHtml(namaBagian);
      return `
        <button type="button" onclick="filterByBagian('${safeAttr}')"
          class="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs flex items-center gap-2 transition">
          <span class="font-medium text-slate-700">${safeAttr}</span>
          <span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-bold">${jumlah}</span>
        </button>
      `;
    })
    .join("");
}

window.filterByBagian = function (namaBagian) {
  if (!searchInput) return;
  searchInput.value = namaBagian === "Belum Diisi" ? "" : namaBagian;
  renderTable();
};

function resetRekapFilters() {
  if (searchInput) searchInput.value = "";
  if (deptFilter) deptFilter.value = "";
  if (statusFilter) statusFilter.value = "";
  renderTable();
}

function renderTable() {
  renderRekapDashboard();
  updateDeptBanner();

  if (!tableBody) return;
  const rows = getFilteredRows();
  const selectedDept = (deptFilter?.value || "").trim();
  if (statusBadge) {
    statusBadge.textContent = `Menampilkan ${rows.length} dari ${allRows.length} data`;
  }

  if (rows.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="12" class="py-8 text-center text-slate-400">Tidak ada data karyawan yang cocok.</td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = rows
    .map((row, idx) => {
      const deptDisplay = selectedDept ? formatDeptLabel(row.dept) : (row.dept || "");
      return `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3">${escapeHtml(row.no ?? idx + 1)}</td>
        <td class="py-2.5 px-3 font-mono text-xs">${escapeHtml(row.nip)}</td>
        <td class="py-2.5 px-3 font-medium text-slate-900">${escapeHtml(row.nama)}</td>
        <td class="py-2.5 px-3 whitespace-nowrap">${escapeHtml(deptDisplay)}</td>
        <td class="py-2.5 px-3">${escapeHtml(row.bagian)}</td>
        <td class="py-2.5 px-3 whitespace-nowrap">${renderStatusBadge(row.status_karyawan)}</td>
        <td class="py-2.5 px-3 font-mono text-xs">${escapeHtml(row.nik)}</td>
        <td class="py-2.5 px-3">${escapeHtml(row.no_hp)}</td>
        <td class="py-2.5 px-3 whitespace-nowrap">${escapeHtml(row.contract_start)}</td>
        <td class="py-2.5 px-3 whitespace-nowrap">${escapeHtml(row.contract_end)}</td>
        <td class="py-2.5 px-3 max-w-xs truncate" title="${escapeHtml(row.keterangan)}">${escapeHtml(row.keterangan)}</td>
        <td class="py-2.5 px-3 text-center whitespace-nowrap">
          <button type="button" onclick="handleEdit(${row.id})" class="px-2.5 py-1 text-xs bg-amber-100 hover:bg-amber-200 text-amber-800 rounded mr-1">
            Edit
          </button>
          <button type="button" onclick="handleDelete(${row.id}, '${escapeHtml(row.nama)}')" class="px-2.5 py-1 text-xs bg-red-100 hover:bg-red-200 text-red-700 rounded">
            Hapus
          </button>
        </td>
      </tr>
    `;
    })
    .join("");
}

async function reindexAndReload() {
  const { error: rpcError } = await supabaseClient.rpc("reindex_karyawan_no");
  if (rpcError) {
    alert("Data tersimpan, namun gagal merapikan nomor otomatis: " + rpcError.message);
  }
  await loadKaryawan();
}

async function loadKaryawan() {
  if (statusBadge) statusBadge.textContent = "Memuat data...";
  const { data, error } = await supabaseClient
    .from(TABLE_NAME)
    .select("*")
    .order("no", { ascending: true, nullsFirst: false })
    .order("id", { ascending: true });

  if (error) {
    if (statusBadge) statusBadge.textContent = "Gagal memuat data";
    if (tableBody) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="12" class="py-8 text-center text-red-600">
            Error: ${escapeHtml(error.message)}<br/>
            <span class="text-xs text-slate-500">Cek SUPABASE_URL, kolom tabel db_karyawan, dan policy RLS untuk authenticated.</span>
          </td>
        </tr>
      `;
    }
    return;
  }

  allRows = data || [];
  populateFilterAndSuggestions(allRows);
  renderTable();

  if (typeof syncShiftDropdowns === "function") {
    syncShiftDropdowns();
  }
}

window.handleEdit = async function (id) {
  const target = allRows.find((r) => r.id === id);
  if (!target) return;
  if (typeof switchMenu === "function") {
    await switchMenu("input");
  }
  prepareInputPage(target);
};

window.handleDelete = async function (id, nama) {
  const yakin = confirm(`Hapus data karyawan "${nama}"? Nomor urut sisa karyawan akan otomatis disesuaikan.`);
  if (!yakin) return;

  const { error } = await supabaseClient.from(TABLE_NAME).delete().eq("id", id);
  if (error) {
    alert("Gagal menghapus data: " + error.message);
    return;
  }
  await reindexAndReload();
};

async function handleFormSubmit(e) {
  e.preventDefault();

  const idVal = document.getElementById("recordId").value;
  const startRaw = document.getElementById("contract_start").value;
  const endRaw = document.getElementById("contract_end").value;
  const statusVal = document.getElementById("status_karyawan").value;

  const payload = {
    nip: document.getElementById("nip").value.trim() || null,
    nama: document.getElementById("nama").value.trim(),
    dept: document.getElementById("dept").value.trim() || null,
    bagian: document.getElementById("bagian").value.trim() || null,
    status_karyawan: statusVal || null,
    nik: document.getElementById("nik").value.trim() || null,
    no_hp: document.getElementById("no_hp").value.trim() || null,
    contract_start: startRaw || null,
    contract_end: endRaw || null,
    keterangan: document.getElementById("keterangan").value.trim() || null
  };

  if (!idVal) {
    payload.no = getNextAutoNumber();
  }

  const btnSave = document.getElementById("btnSave");
  if (btnSave) {
    btnSave.disabled = true;
    btnSave.textContent = "Menyimpan...";
  }

  let error = null;
  if (idVal) {
    ({ error } = await supabaseClient.from(TABLE_NAME).update(payload).eq("id", Number(idVal)));
  } else {
    ({ error } = await supabaseClient.from(TABLE_NAME).insert([payload]));
  }

  if (btnSave) {
    btnSave.disabled = false;
    btnSave.textContent = "Simpan Data";
  }

  if (error) {
    alert("Gagal menyimpan data: " + error.message);
    return;
  }

  prepareInputPage(null);
  await reindexAndReload();
  if (typeof switchMenu === "function") {
    await switchMenu("rekap");
  }
}

function handleExportCsv() {
  const rows = getFilteredRows();
  const selectedDept = (deptFilter?.value || "").trim();
  const headers = ["No", "NIP", "Nama", "Dept", "Bagian", "Status", "NIK", "No HP", "Contract Start", "Contract End", "Keterangan"];
  const csvLines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.no ?? "",
        r.nip ?? "",
        r.nama ?? "",
        selectedDept ? formatDeptLabel(r.dept) : (r.dept ?? ""),
        r.bagian ?? "",
        r.status_karyawan ?? "",
        r.nik ?? "",
        r.no_hp ?? "",
        r.contract_start ?? "",
        r.contract_end ?? "",
        r.keterangan ?? ""
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",")
    )
  ];

  const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `db_karyawan_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
