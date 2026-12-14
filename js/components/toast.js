const Toast = (function () {
  const ICONS = { success: "check-circle-2", error: "alert-circle", info: "info" };
  const MAX_TOASTS = 5;

  function show(message, type) {
    type = type || "info";
    const stack = document.getElementById("toastStack");
    if (!stack) return;

    const existing = stack.querySelectorAll('.toast');
    if (existing.length >= MAX_TOASTS) {
      existing[0].remove();
    }

    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `
      <div class="toast-icon"><i data-lucide="${ICONS[type] || "info"}"></i></div>
      <div class="toast-msg">${escapeHtml(message)}</div>
      <button class="toast-close" type="button" aria-label="Close"><i data-lucide="x"></i></button>`;
    stack.appendChild(el);
    refreshIcons();

    const closeBtn = el.querySelector('.toast-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        el.classList.add("hide");
        setTimeout(() => el.remove(), 150);
      });
    }

    const duration = type === 'error' ? 5000 : 3500;
    setTimeout(() => {
      el.classList.add("hide");
      setTimeout(() => el.remove(), 150);
    }, duration);
  }

  return { success: (m) => show(m, "success"), error: (m) => show(m, "error"), info: (m) => show(m, "info") };
})();

let overlayApi = null;

function overlayRoot() {
  const overlay = document.getElementById("loadingOverlay");
  if (!overlay || typeof LoadingScreen === "undefined") return null;
  return overlay.querySelector("[data-loading-screen]");
}

const Loading = {
  show(message) {
    const overlay = document.getElementById("loadingOverlay");
    if (!overlay) return;
    overlay.classList.add("open");
    overlayApi = LoadingScreen.reset(overlayRoot(), { quote: message });
  },
  setProgress(value) {
    if (!overlayApi) return;
    overlayApi.setProgress(value);
  },
  fail(message) {
    if (!overlayApi) return;
    overlayApi.fail(message);
  },
  hide() {
    const overlay = document.getElementById("loadingOverlay");
    if (overlay) overlay.classList.remove("open");
    overlayApi = null;
  },
};
