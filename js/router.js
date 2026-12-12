const Router = (function () {
  let _blocked = false;
  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, "") || "dashboard";
    const [path, qs] = raw.split("?");
    return { path, params: new URLSearchParams(qs || "") };
  }
  function navigate(path, params) {
    let h = "#/" + path;
    if (params) {
      const qs = new URLSearchParams(params).toString();
      if (qs) h += "?" + qs;
    }
    if (location.hash === h) { window.dispatchEvent(new HashChangeEvent("hashchange")); }
    else location.hash = h;
  }
  function block() { _blocked = true; }
  function unblock() { _blocked = false; }
  function isBlocked() { return _blocked; }
  return { parseHash, navigate, block, unblock, isBlocked };
})();

let currentSession = null;
let _lastPath = null;
let _navSeq = 0;
let _exitTimer = null;

const TAB_ORDER = { dashboard: 0, transaction: 1, insight: 2 };

function getNavDirection(prevPath, nextPath) {
  if (!prevPath || prevPath === nextPath) return "fade";
  const a = TAB_ORDER[prevPath];
  const b = TAB_ORDER[nextPath];
  if (typeof a === "number" && typeof b === "number") {
    return b > a ? "forward" : "back";
  }
  return "fade";
}

const VIEW_SCRIPTS = {
  dashboard: { src: "js/views/dashboard.js", ready: () => typeof DashboardView !== "undefined" },
  transaction: { src: "js/views/transaction.js", ready: () => typeof TransactionView !== "undefined" },
  insight: { src: "js/views/insight.js", ready: () => typeof InsightView !== "undefined" },
  "insight-detail": { src: "js/views/insight-detail.js", ready: () => typeof InsightDetailView !== "undefined" },
  profile: { src: "js/views/profile.js", ready: () => typeof ProfileView !== "undefined" },
};

async function renderRoute() {
  if (!currentSession || Router.isBlocked()) return;
  const seq = ++_navSeq;
  if (_exitTimer) {
    clearTimeout(_exitTimer);
    _exitTimer = null;
  }

  const { path, params } = Router.parseHash();
  Layout.setActive(Layout.currentTopKey());
  const root = document.getElementById("viewRoot");
  const isNav = path !== _lastPath;
  const prevPath = _lastPath;
  const dir = getNavDirection(prevPath, path);
  _lastPath = path;
  if (prevPath === "profile") {
    window.dispatchEvent(new CustomEvent("profileViewCleanup"));
  }

  const entry = VIEW_SCRIPTS[path] || VIEW_SCRIPTS.dashboard;
  if (entry) {
    try {
      if (!entry.ready()) {
        await loadScript(entry.src);
      }
      if (path === "profile" && typeof SettingView === "undefined") {
        await loadScript("js/views/setting.js").catch(() => {});
      }
    } catch (e) {
      if (seq !== _navSeq) return;
      console.error("[Router] Gagal load view:", e);
      root.innerHTML = '<div class="empty-state"><div class="empty-illustration"><i data-lucide="alert-triangle"></i></div><h4>Gagal memuat halaman</h4><p>Coba refresh atau periksa koneksi.</p></div>';
      refreshIcons();
      return;
    }
  }
  if (seq !== _navSeq) return;

  if (root.innerHTML.trim() !== "" && isNav) {
    root.dataset.navDir = dir;
    root.classList.remove("view-root");
    root.classList.add("view-exit");

    _exitTimer = setTimeout(() => {
      _exitTimer = null;
      if (seq !== _navSeq) return;
      doRender(root, path, params, true, dir);
    }, 110);
  } else {
    doRender(root, path, params, isNav, dir);
  }
}

function doRender(root, path, params, hasAnim, dir) {
  destroyActiveCharts();
  root.classList.remove("view-exit");
  root.classList.remove("view-root");
  if (hasAnim) {
    root.dataset.navDir = dir || "fade";
    if (window.innerWidth <= 900 && window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
    requestAnimationFrame(() => {
      root.classList.add("view-root");
    });
  } else {
    delete root.dataset.navDir;
  }

  switch (path) {
    case "dashboard": DashboardView.render(root, currentSession); break;
    case "transaction": TransactionView.render(root, currentSession); break;
    case "insight": InsightView.render(root, currentSession); break;
    case "insight-detail": InsightDetailView.render(root, currentSession, params); break;
    case "profile": ProfileView.render(root, currentSession); break;
    default: DashboardView.render(root, currentSession); break;
  }
}

window.addEventListener("hashchange", renderRoute);

window.openAddTransaction = async function (defaultType, extraOpts) {
  const session = currentSession || SessionStore.get();
  if (!session) return;
  if (typeof TxModal === "undefined") {
    try {
      await loadScript("js/modals/transaction.js");
    } catch (e) {
      console.error("[Router] Gagal load modal transaksi:", e);
      Toast.error("Gagal membuka form transaksi.");
      return;
    }
  }
  try {
    const accounts = await DataStore.getAccounts(session.username);
    if (accounts.length === 0) {
      Toast.error("Tambahkan akun terlebih dahulu di Manajemen Akun (buka lewat menu profil).");
      try {
        if (typeof SettingView === "undefined") {
          await loadScript("js/views/setting.js");
        }
        SettingView.openAccountManager(session.username);
      } catch (e) {
        console.error("[Router] Gagal load setting:", e);
      }
      return;
    }
    TxModal.open(session.username, Object.assign({ defaultType }, extraOpts || {}));
  } catch (err) {
    console.error("[Router] getAccounts error:", err);
    Toast.error("Gagal memuat data akun.");
  }
};

window.openAddWithAI = async function () {
  const session = currentSession || SessionStore.get();
  if (!session) return;
  if (typeof AITxModal === "undefined") {
    try {
      await loadScript("js/modals/ai-transaction.js");
    } catch (e) {
      console.error("[Router] Gagal load modal AI:", e);
      Toast.error("Gagal membuka fitur AI.");
      return;
    }
  }
  try {
    const accounts = await DataStore.getAccounts(session.username);
    if (accounts.length === 0) {
      Toast.error("Tambahkan akun terlebih dahulu di Manajemen Akun (buka lewat menu profil).");
      return;
    }
    AITxModal.open(session.username);
  } catch (err) {
    console.error("[Router] getAccounts error:", err);
    Toast.error("Gagal memuat data akun.");
  }
};
