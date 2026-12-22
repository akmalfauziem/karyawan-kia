/*!
 * KIA-KARYAWAN — Client Security Guard
 * Owner / Author: Akmal Fauzie Mustaqim
 * Scope: Internal Production Admin Support (PT Keramika Indonesia Assosiasi - KIA-WT)
 * Note: Client-side deterrence only; keep sensitive keys & RLS in Supabase.
 */
(function () {
  const OWNER = "Akmal Fauzie Mustaqim";
  const COPYRIGHT_TEXT =
    `© 2026 KIA-KARYAWAN — Milik & dikelola oleh ${OWNER} (Support Admin Produksi KIA-WT). ` +
    `Dilarang menyalin, menduplikasi, atau mendistribusikan tanpa izin.`;

  let toastTimer = null;

  function showGuardToast(message) {
    let toast = document.getElementById("kiaSecurityToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "kiaSecurityToast";
      toast.className = "print:hidden";
      toast.style.cssText = [
        "position:fixed",
        "right:16px",
        "bottom:16px",
        "z-index:99999",
        "max-width:380px",
        "padding:10px 14px",
        "border-radius:10px",
        "background:#0f172a",
        "color:#f8fafc",
        "border:1px solid #334155",
        "box-shadow:0 10px 25px rgba(0,0,0,0.25)",
        "font-size:12px",
        "line-height:1.45",
        "opacity:0",
        "transition:opacity 0.2s ease",
        "pointer-events:none"
      ].join(";");
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = "1";

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.opacity = "0";
    }, 3200);
  }

  function isEditableOrPrintable(target) {
    if (!target || !(target instanceof Element)) return false;
    if (target.closest("input, textarea, select, [contenteditable='true']")) return true;
    if (document.body.classList.contains("printing-spklo")) return true;
    return false;
  }

  // Blok klik kanan
  document.addEventListener("contextmenu", (e) => {
    if (isEditableOrPrintable(e.target)) return;
    e.preventDefault();
    showGuardToast(COPYRIGHT_TEXT);
  });

  // Blok copy & sisipkan teks copyright ke clipboard
  document.addEventListener("copy", (e) => {
    if (isEditableOrPrintable(e.target)) return;
    e.preventDefault();
    if (e.clipboardData) {
      e.clipboardData.setData("text/plain", COPYRIGHT_TEXT);
    }
    showGuardToast(COPYRIGHT_TEXT);
  });

  // Blok cut & drag teks/konten
  document.addEventListener("cut", (e) => {
    if (isEditableOrPrintable(e.target)) return;
    e.preventDefault();
    showGuardToast(COPYRIGHT_TEXT);
  });

  document.addEventListener("dragstart", (e) => {
    if (isEditableOrPrintable(e.target)) return;
    e.preventDefault();
  });

  // Blok shortcut umum DevTools / View Source / Save
  document.addEventListener("keydown", (e) => {
    const key = (e.key || "").toLowerCase();
    const ctrlOrCmd = e.ctrlKey || e.metaKey;

    const isDevToolsShortcut =
      e.key === "F12" ||
      (ctrlOrCmd && e.shiftKey && ["i", "j", "c", "k"].includes(key)) ||
      (ctrlOrCmd && ["u", "s"].includes(key));

    if (isDevToolsShortcut) {
      e.preventDefault();
      showGuardToast(COPYRIGHT_TEXT);
    }
  });

  // Peringatan di console jika DevTools sempat terbuka
  try {
    console.log(
      `%cKIA-KARYAWAN%c\n${COPYRIGHT_TEXT}`,
      "background:#0f172a;color:#38bdf8;font-weight:bold;padding:4px 8px;border-radius:4px;",
      "color:#cbd5e1;font-size:11px;"
    );
  } catch (_) {
    // Abaikan jika console dibatasi
  }
})();
