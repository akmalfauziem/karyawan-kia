const loginScreen = document.getElementById("loginScreen");
const appScreen = document.getElementById("appScreen");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const userEmailLabel = document.getElementById("userEmailLabel");

function showLogin() {
  if (typeof resetKaryawanState === "function") {
    resetKaryawanState();
  }
  appScreen.classList.add("hidden");
  appScreen.classList.remove("md:flex");
  loginScreen.classList.remove("hidden");
}

async function showApp(session) {
  loginScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");
  appScreen.classList.add("md:flex");
  userEmailLabel.textContent = session.user && session.user.email ? session.user.email : "-";
  if (typeof loadKaryawan === "function") {
    await loadKaryawan();
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  loginError.classList.add("hidden");

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const btnLogin = document.getElementById("btnLogin");

  btnLogin.disabled = true;
  btnLogin.textContent = "Memproses...";

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

    if (error) {
      loginError.textContent = "Login gagal: " + error.message;
      loginError.classList.remove("hidden");
      return;
    }

    if (data && data.session) {
      await showApp(data.session);
      if (typeof switchMenu === "function") {
        await switchMenu("rekap");
      }
    } else {
      loginError.textContent = "Login berhasil, tetapi sesi tidak terbentuk.";
      loginError.classList.remove("hidden");
    }
  } catch (err) {
    loginError.textContent = "Terjadi kesalahan koneksi: " + (err && err.message ? err.message : err);
    loginError.classList.remove("hidden");
  } finally {
    btnLogin.disabled = false;
    btnLogin.textContent = "Masuk";
  }
}

async function handleLogoutClick() {
  await supabaseClient.auth.signOut();
  showLogin();
}
