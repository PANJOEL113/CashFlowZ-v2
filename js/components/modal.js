const Modal = (function () {
  let _swapIn = false;

  function open(innerHtml, opts) {
    opts = opts || {};
    const ov = document.getElementById("modalOverlay");
    if (!ov) return;
    const box = document.getElementById("modalBox");
    if (!box) return;
    ov.classList.toggle("modal-sm", !!opts.small);
    ov.classList.remove("closing", "swapping");
    box.classList.remove("is-swap-in");
    if (_swapIn) {
      ov.classList.add("is-swapped");
    } else {
      ov.classList.remove("is-swapped");
    }
    box.innerHTML = innerHtml;
    box.scrollTop = 0;
    ov.classList.add("open");
    if (_swapIn) {
      _swapIn = false;
      void box.offsetWidth;
      box.classList.add("is-swap-in");
    }
    refreshIcons();
    if (window.CFSelect && window.innerWidth <= 900) {
      CFSelect.enhanceAll(box);
    }
    document.body.style.overflow = "hidden";
  }
  function swap(nextFn) {
    const ov = document.getElementById("modalOverlay");
    if (!ov || !ov.classList.contains("open")) {
      if (typeof nextFn === "function") nextFn();
      return;
    }
    ov.classList.add("swapping");
    setTimeout(() => {
      _swapIn = true;
      if (typeof nextFn === "function") nextFn();
    }, 170);
  }
  function close(cb) {
    const ov = document.getElementById("modalOverlay");
    const box = document.getElementById("modalBox");
    const callback = typeof cb === "function" ? cb : null;
    if (!ov || !ov.classList.contains("open")) {
      callback && callback();
      return;
    }
    ov.classList.remove("open", "is-swapped");
    ov.classList.add("closing");
    setTimeout(() => {
      ov.classList.remove("closing");
      if (box) box.innerHTML = "";
      document.body.style.overflow = "";
      callback && callback();
    }, 150);
  }
  function confirmDialog({ title, message, confirmLabel, onConfirm, danger }) {
    const html = `
      <div class="modal-body">
        <div class="confirm-icon"><i data-lucide="${danger === false ? "help-circle" : "trash-2"}"></i></div>
        <h3 class="confirm-text">${escapeHtml(title)}</h3>
        <p class="confirm-sub">${escapeHtml(message)}</p>
      </div>
      <div class="modal-foot">
        <button class="btn btn-outline" id="confirmCancelBtn">Batal</button>
        <button class="btn ${danger === false ? "btn-primary" : "btn-danger"}" id="confirmOkBtn">${escapeHtml(confirmLabel || "Hapus")}</button>
      </div>`;
    open(html, { small: true });
    document.getElementById("confirmCancelBtn").onclick = close;
    document.getElementById("confirmOkBtn").onclick = () => { close(() => { onConfirm && onConfirm(); }); };
  }
  document.getElementById("modalOverlay").addEventListener("click", (e) => {
    if (e.target.id === "modalOverlay") close();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  return { open, close, swap, confirmDialog };
})();

