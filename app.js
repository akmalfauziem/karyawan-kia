async function switchMenu(menuName) {
  document.querySelectorAll(".page-section").forEach((sec) => sec.classList.add("hidden"));
  const targetSec = document.getElementById(`page-${menuName}`);
  if (targetSec) targetSec.classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const isActive = btn.dataset.menu === menuName;
    btn.className = isActive
      ? "nav-btn w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium bg-blue-600 text-white transition"
      : "nav-btn w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 transition";
  });

  if (menuName === "input" && typeof prepareInputPage === "function") {
    const currentId = document.getElementById("recordId")?.value;
    if (!currentId) {
      prepareInputPage(null);
    }
  } else if (menuName === "grup") {
    if (typeof loadKaryawan === "function") {
      await loadKaryawan();
    }
    if (typeof loadGrupKaryawan === "function") {
      await loadGrupKaryawan();
    }
  } else if (menuName === "shift") {
    if (typeof loadKaryawan === "function") {
      await loadKaryawan();
    }
    if (typeof loadGrupKaryawan === "function") {
      await loadGrupKaryawan();
    }
    if (typeof loadJadwalShift === "function") {
      await loadJadwalShift();
    }
  } else if (menuName === "rekap" && typeof loadKaryawan === "function") {
    await loadKaryawan();
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  if (typeof loginForm !== "undefined" && loginForm && typeof handleLoginSubmit === "function") {
    loginForm.addEventListener("submit", handleLoginSubmit);
  }

  const btnLogout = document.getElementById("btnLogout");
  if (btnLogout && typeof handleLogoutClick === "function") {
    btnLogout.addEventListener("click", handleLogoutClick);
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchMenu(btn.dataset.menu));
  });

  const btnResetRekapFilter = document.getElementById("btnResetRekapFilter");
  if (btnResetRekapFilter && typeof resetRekapFilters === "function") {
    btnResetRekapFilter.addEventListener("click", resetRekapFilters);
  }

  const btnTerapkanPeriode = document.getElementById("btnTerapkanPeriode");
  if (btnTerapkanPeriode && typeof renderShiftMatrixAndLog === "function") {
    btnTerapkanPeriode.addEventListener("click", renderShiftMatrixAndLog);
  }

  const btnGoInput = document.getElementById("btnGoInput");
  if (btnGoInput) {
    btnGoInput.addEventListener("click", async () => {
      if (typeof prepareInputPage === "function") prepareInputPage(null);
      await switchMenu("input");
    });
  }

  const btnExportCsv = document.getElementById("btnExportCsv");
  if (btnExportCsv && typeof handleExportCsv === "function") {
    btnExportCsv.addEventListener("click", handleExportCsv);
  }

  const btnResetForm = document.getElementById("btnResetForm");
  if (btnResetForm && typeof prepareInputPage === "function") {
    btnResetForm.addEventListener("click", () => prepareInputPage(null));
  }

  if (typeof karyawanForm !== "undefined" && karyawanForm && typeof handleFormSubmit === "function") {
    karyawanForm.addEventListener("submit", handleFormSubmit);
  }

  if (typeof grupForm !== "undefined" && grupForm && typeof handleGrupSubmit === "function") {
    grupForm.addEventListener("submit", handleGrupSubmit);
  }

  if (typeof assignGrupForm !== "undefined" && assignGrupForm && typeof handleAssignGrupSubmit === "function") {
    assignGrupForm.addEventListener("submit", handleAssignGrupSubmit);
  }

  if (typeof shiftForm !== "undefined" && shiftForm && typeof handleShiftSubmit === "function") {
    shiftForm.addEventListener("submit", handleShiftSubmit);
  }

  if (typeof searchInput !== "undefined" && searchInput && typeof renderTable === "function") {
    searchInput.addEventListener("input", renderTable);
  }
  if (typeof deptFilter !== "undefined" && deptFilter && typeof renderTable === "function") {
    deptFilter.addEventListener("change", renderTable);
  }
  if (typeof statusFilter !== "undefined" && statusFilter && typeof renderTable === "function") {
    statusFilter.addEventListener("change", renderTable);
  }

  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    if (typeof showApp === "function") await showApp(session);
    await switchMenu("rekap");
  } else if (typeof showLogin === "function") {
    showLogin();
  }
});
