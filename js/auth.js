/* App bootstrap */

// Shared logout used by both the sidebar profile menu (layout.js) and the
// mobile profile page (views/profile.js).
let _cachedSessionUnsub = null;

function doLogout() {
  if (_cachedSessionUnsub) { _cachedSessionUnsub(); _cachedSessionUnsub = null; }
  const username = currentSession && currentSession.username;
  window.FBAuth.logout().catch((err) => console.error("[Auth] logout error:", err));
  if (username) DataStore.stopSync(username);
  SessionStore.clear();
  currentSession = null;
  showLogin();
}

function hideAuthViews(keepSplash = false) {
  const splash = document.getElementById("splashView");
  const login = document.getElementById("loginView");
  if (splash && !keepSplash) {
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || splash.hidden) {
      splash.hidden = true;
    } else {
      splash.style.transition = "opacity var(--cf-dur-out, 150ms) var(--cf-ease, ease-out)";
      splash.style.opacity = "0";
      setTimeout(() => {
        splash.hidden = true;
        splash.style.opacity = "";
        splash.style.transition = "";
      }, 160);
    }
  }
  if (login) login.hidden = true;
}

function showSplash() {
  const shell = document.getElementById("appShell");
  const nav = document.getElementById("bottomNav");
  hideAuthViews();
  if (shell) shell.hidden = true;
  if (nav) nav.hidden = true;
  const view = document.getElementById("splashView");
  if (!view) return;
  view.classList.remove("exit");
  view.hidden = false;
  if (typeof LoadingScreen !== "undefined") {
    LoadingScreen.upgrade("#splashLoad", {
      label: "Memuat aplikasi",
      quote: "Selamat datang kembali di CashFlowZ! 🚀"
    });
    LoadingScreen.setProgress("#splashLoad", 6);
  }
}

// Visual progress values below mark completed startup milestones only.
// They are never advanced by a timer.
function setSplashProgress(value) {
  if (typeof LoadingScreen === "undefined") return;
  LoadingScreen.setProgress("#splashLoad", value);
}

function failSplash(message) {
  if (typeof LoadingScreen === "undefined") return;
  LoadingScreen.fail("#splashLoad", message);
}

function nextPaint(frames = 2) {
  return new Promise((resolve) => {
    const step = (remaining) => {
      if (remaining <= 0) {
        resolve();
        return;
      }
      requestAnimationFrame(() => step(remaining - 1));
    };
    step(frames);
  });
}

function scheduleDeferredAnalytics() {
  const run = () => {
    if (typeof window.initDeferredAnalytics === "function") {
      window.initDeferredAnalytics();
    }
  };
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(run, { timeout: 2500 });
  } else {
    setTimeout(run, 1500);
  }
}

function finishSplash() {
  const view = document.getElementById("splashView");
  scheduleDeferredAnalytics();
  if (!view || view.hidden || typeof LoadingScreen === "undefined") return;
  LoadingScreen.complete("#splashLoad");
  view.classList.add("exit");
  window.setTimeout(() => {
    view.hidden = true;
    view.classList.remove("exit");
  }, 260);
}

function trackInitialSplashResources() {
  const fontsReady = (document.fonts && document.fonts.ready) || Promise.resolve();
  const windowLoaded = new Promise((resolve) => {
    if (document.readyState === "complete") {
      resolve();
    } else {
      window.addEventListener("load", () => resolve(), { once: true });
    }
  });
  Promise.allSettled([fontsReady, windowLoaded]).then(() => {
    setSplashProgress(32);
  });
}

let _loginWired = false;
function ensureLoginWired() {
  if (_loginWired) return;
  _loginWired = true;
  wireLoginForm();
  wireResetPasswordModal();
}

function showLogin() {
  ensureLoginWired();
  const shell = document.getElementById("appShell");
  const nav = document.getElementById("bottomNav");
  hideAuthViews();
  if (shell) shell.hidden = true;
  if (nav) nav.hidden = true;
  const view = document.getElementById("loginView");
  if (!view) return;
  view.hidden = false;
  restartCardAnimation(view.querySelector(".auth-card"));
  applyTheme("light");
  refreshIcons();
  scheduleDeferredAnalytics();
  const form = document.getElementById("loginForm");
  const errorBox = document.getElementById("loginError");
  const rememberMe = document.getElementById("rememberMe");
  if (form) form.reset();
  if (rememberMe) rememberMe.checked = true;
  if (errorBox) errorBox.classList.remove("show");
}

// Re-triggers the CSS fade+scale entrance animation each time a card is
// shown again (toggling `hidden` alone won't replay a CSS animation).
function restartCardAnimation(card) {
  if (!card) return;
  card.style.animation = "none";
  requestAnimationFrame(() => {
    card.style.animation = "";
  });
}

function showApp(session) {
  currentSession = session;
  Router.block();
  hideAuthViews(true);
  const shell = document.getElementById("appShell");
  if (shell) shell.hidden = false;
  initThemeFromStorage(session.username);
  Layout.renderChrome(session).then(() => {
    setSplashProgress(90);
    Router.unblock();
    let routeWork;
    try {
      routeWork = renderRoute();
    } catch (err) {
      console.error("[Auth] Gagal merender tampilan awal:", err);
      finishSplash();
      return;
    }
    Promise.resolve(routeWork)
      .then(() => nextPaint())
      .then(() => finishSplash(), (err) => {
        console.error("[Auth] Gagal menyelesaikan tampilan awal:", err);
        finishSplash();
      });
  }).catch((err) => {
    Router.unblock();
    console.error("[Auth] renderChrome error:", err);
    Toast.error("Gagal memuat tampilan. Coba refresh halaman.");
    failSplash("Gagal menyiapkan tampilan awal. Coba refresh halaman.");
  });
}

function wireResetPasswordModal() {
  const modal       = document.getElementById("resetPasswordModal");
  const closeBtn    = document.getElementById("resetModalClose");
  const cancelBtn   = document.getElementById("resetCancelBtn");
  const submitBtn   = document.getElementById("resetSubmitBtn");
  const emailInput  = document.getElementById("resetEmail");
  const errorBox    = document.getElementById("resetError");
  const btnLabel    = document.getElementById("resetBtnLabel");
  const btnSpinner  = document.getElementById("resetBtnSpinner");

  if (!submitBtn || !emailInput || !errorBox || !modal || !btnLabel || !btnSpinner) {
    console.error('[Auth] Reset password elements not found');
    return;
  }

  function openModal() {
    emailInput.value = "";
    errorBox.classList.remove("show");
    errorBox.textContent = "";
    modal.classList.add("open");
    setTimeout(() => emailInput.focus(), 80);
  }

  function closeModal() {
    modal.classList.remove("open");
    modal.classList.add("closing");
    setTimeout(() => {
      modal.classList.remove("closing");
    }, 150);
  }

  const fpBtn = document.getElementById("forgotPasswordBtn");
  if (fpBtn) fpBtn.addEventListener("click", openModal);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
  if (modal) modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

  submitBtn.addEventListener("click", async () => {
    const email = emailInput.value.trim();
    errorBox.classList.remove("show");
    errorBox.textContent = "";

    if (!email) {
      errorBox.textContent = "Email tidak boleh kosong.";
      errorBox.classList.add("show");
      if (typeof triggerShake === "function") { triggerShake(emailInput); triggerShake(errorBox); }
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errorBox.textContent = "Format email tidak valid.";
      errorBox.classList.add("show");
      if (typeof triggerShake === "function") { triggerShake(emailInput); triggerShake(errorBox); }
      return;
    }

    submitBtn.disabled = true;
    btnLabel.textContent = "Mengirim...";
    btnSpinner.hidden = false;

    try {
      await window.FBAuth.resetPassword(email);
      closeModal();
      Toast.success("Link reset password berhasil dikirim. Silakan cek Inbox atau folder Spam pada email Anda.");
    } catch (err) {
      console.error("[Auth] resetPassword error:", err);
      let msg = "Gagal mengirim email. Coba lagi.";
      if (err.code === "auth/user-not-found")         msg = "Email tidak ditemukan.";
      else if (err.code === "auth/invalid-email")     msg = "Format email tidak valid.";
      else if (err.code === "auth/network-request-failed") msg = "Terjadi kesalahan jaringan. Periksa koneksi Anda.";
      errorBox.textContent = msg;
      errorBox.classList.add("show");
      if (typeof triggerShake === "function") triggerShake(errorBox);
    } finally {
      submitBtn.disabled = false;
      btnLabel.textContent = "Kirim Link Reset";
      btnSpinner.hidden = true;
    }
  });
}

function wireLoginForm() {
  const form = document.getElementById("loginForm");
  const errorBox = document.getElementById("loginError");
  const emailInput = document.getElementById("email");
  const passInput = document.getElementById("password");
  const togglePass = document.getElementById("togglePass");

  if (!form || !errorBox || !emailInput || !passInput || !togglePass) {
    console.error('[Auth] Required login elements not found');
    return;
  }

  togglePass.addEventListener("click", () => {
    const isPass = passInput.type === "password";
    passInput.type = isPass ? "text" : "password";
    togglePass.innerHTML = `<i data-lucide="${isPass ? "eye-off" : "eye"}"></i>`;
    refreshIcons();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();
    const password = passInput.value;
    const remember = document.getElementById("rememberMe").checked;

    errorBox.classList.remove("show");
    Loading.show();

    // Firebase Authentication itself verifies the email/password pair --
    // this app never checks credentials on its own.
    window.FBAuth.login(email, password, remember)
      .then((user) => {
        SessionStore.set(user.uid, remember);
        Loading.setProgress(65);
        return DataStore.initUser(user.uid, user.email);
      })
      .then(() => {
        Loading.setProgress(100);
        Loading.hide();
        showApp(SessionStore.get());
      })
      .catch((err) => {
        console.error("[Auth] login error:", err);
        Loading.hide();
        if (err.code) {
          const wrongCredential = [
            "auth/wrong-password",
            "auth/user-not-found",
            "auth/invalid-credential",
            "auth/invalid-login-credentials",
          ].includes(err.code);
          if (wrongCredential) {
            errorBox.textContent = "Email atau password salah.";
          } else if (err.code.startsWith("auth/")) {
            errorBox.textContent = "Gagal terhubung ke server. Coba lagi.";
          } else {
            errorBox.textContent = "Gagal memuat data akun. Periksa koneksi internet Anda dan coba lagi.";
          }
        } else {
          errorBox.textContent = "Gagal memuat data akun. Periksa koneksi internet Anda dan coba lagi.";
        }
        errorBox.classList.add("show");
        if (typeof triggerShake === "function") {
          triggerShake(errorBox);
          triggerShake(passInput);
        }
      });
  });
}

document.addEventListener("keydown", (e) => {
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.key === "s") {
    e.preventDefault();
    const saveBtn = document.getElementById("txSaveBtn") || document.getElementById("txBatchSave") || document.getElementById("editProfileSave");
    if (saveBtn && !saveBtn.disabled) saveBtn.click();
  }
  if (ctrl && e.key === "f") {
    const search = document.getElementById("searchInput");
    if (search) { e.preventDefault(); search.focus(); search.select(); }
  }
});

document.addEventListener("DOMContentLoaded", () => {
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(ensureLoginWired, { timeout: 2000 });
  } else {
    setTimeout(ensureLoginWired, 50);
  }
  showSplash();
  trackInitialSplashResources();

  // 1) Jika ada cached session, langsung show app (offline-first).
  //    Firebase Auth tetap jalan di background — jika user beneran logout
  //    (bukan cuma offline), nanti redirect ke login.
  const cached = SessionStore.get();
  if (cached) {
    showApp(cached);
    // Tetap subscribe auth state listener untuk deteksi logout server-side saat online
    _cachedSessionUnsub = window.FBAuth.onChange((user) => {
      setSplashProgress(72);
      if (!user && currentSession && navigator.onLine) {
        if (_cachedSessionUnsub) { _cachedSessionUnsub(); _cachedSessionUnsub = null; }
        SessionStore.clear();
        DataStore.stopSync(currentSession.username);
        currentSession = null;
        showLogin();
        Toast.error("Sesi Anda telah berakhir. Silakan login ulang.");
      }
    });
    return;
  }

  const unsubscribe = window.FBAuth.onChange((user) => {
    unsubscribe();
    setSplashProgress(72);
    if (user) {
      SessionStore.set(user.uid, true);
      DataStore.initUser(user.uid, user.email).catch(() => {});
      setSplashProgress(92);
      showApp(SessionStore.get());
    } else {
      if (navigator.onLine) SessionStore.clear();
      finishSplash();
      showLogin();
    }
  });
});
