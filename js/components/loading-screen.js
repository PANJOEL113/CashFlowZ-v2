/* Minimal reusable loading screen.
   The bar only moves when the caller reports a completed loading milestone;
   this file never invents progress with a timer. */

const LoadingScreen = (() => {
  const COMPLETE_TRANSITION_MS = 260;
  const QUOTES = [
    "Selamat datang kembali di CashFlowZ! 🚀",
    "Arus kas rapi, hidup lebih tenang. 🌱",
    "Pantau pemasukan dan pengeluaran dalam satu tempat. 📊",
    "Langkah kecil hari ini untuk target besar esok hari. 🎯"
  ];

  function clamp(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.min(100, Math.max(0, number));
  }

  function pickQuote() {
    return QUOTES[Math.floor(Math.random() * QUOTES.length)];
  }

  function asElement(root) {
    return typeof root === "string" ? document.querySelector(root) : root;
  }

  function markup() {
    return `
      <div class="mini-load" data-loading-screen data-progress="0">
        <img class="mini-load-logo" src="asset/logo/wordmark.png" alt="CashFlowZ" width="1000" height="228" loading="eager" decoding="async">
        <div class="mini-load-top">
          <span class="mini-load-dot" aria-hidden="true"></span>
          <span class="mini-load-percent" data-mini-percent aria-live="polite">0%</span>
        </div>
        <div class="mini-load-track" role="progressbar" aria-label="Memuat" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-mini-track>
          <div class="mini-load-fill" data-mini-fill></div>
          <span class="mini-load-knob" data-mini-knob aria-hidden="true"></span>
        </div>
        <p class="mini-load-quote" data-mini-quote></p>
      </div>
    `;
  }

  function parts(root) {
    if (!root) return null;
    const label = root.querySelector("[data-mini-percent]");
    const track = root.querySelector("[data-mini-track]");
    const fill = root.querySelector("[data-mini-fill]");
    const knob = root.querySelector("[data-mini-knob]");
    const quote = root.querySelector("[data-mini-quote]");
    if (!label || !track || !fill || !knob || !quote) return null;
    return { root, label, track, fill, knob, quote };
  }

  function paint(rootOrSelector, value) {
    const root = asElement(rootOrSelector);
    const found = parts(root);
    if (!found) return 0;
    const next = clamp(value);
    const decimal = next / 100;
    root.dataset.progress = String(next);
    root.style.setProperty("--mini-progress", `${next}%`);
    found.label.textContent = `${Math.round(next)}%`;
    found.track.setAttribute("aria-valuenow", String(Math.round(next)));
    found.knob.style.left = `calc(9px + (100% - 18px) * ${decimal})`;
    return next;
  }

  function setProgress(rootOrSelector, value) {
    const root = asElement(rootOrSelector);
    if (!root) return 0;
    const current = clamp(root.dataset.progress || 0);
    const next = clamp(value);
    if (next < current) return current;
    return paint(root, next);
  }

  function setQuote(root, quote) {
    const found = parts(root);
    if (!found) return;
    found.quote.textContent = quote || pickQuote();
  }

  function reset(rootOrSelector, { quote, label } = {}) {
    const root = asElement(rootOrSelector);
    if (!root) return null;
    delete root.dataset.state;
    if (label) {
      const track = root.querySelector("[data-mini-track]");
      if (track) track.setAttribute("aria-label", label);
    }
    setQuote(root, quote);
    paint(root, 0);
    return api(root);
  }

  function complete(rootOrSelector, done) {
    paint(rootOrSelector, 100);
    if (typeof done !== "function") return;
    window.setTimeout(done, COMPLETE_TRANSITION_MS);
  }

  function fail(rootOrSelector, message) {
    const found = parts(asElement(rootOrSelector));
    if (!found) return;
    found.root.dataset.state = "failed";
    found.quote.textContent = message || "Gagal memuat. Periksa koneksi, lalu coba lagi.";
  }

  function api(root) {
    return {
      element: root,
      setProgress: (value) => setProgress(root, value),
      setQuote: (quote) => setQuote(root, quote),
      reset: (options) => reset(root, options),
      complete: (done) => complete(root, done),
      fail: (message) => fail(root, message)
    };
  }

  function mount(container, options = {}) {
    if (!container) return null;
    container.innerHTML = markup();
    return reset(container.querySelector("[data-loading-screen]"), options);
  }

  function upgrade(root, options = {}) {
    const element = typeof root === "string" ? document.querySelector(root) : root;
    if (!element) return null;
    if (!element.querySelector("[data-mini-percent]")) {
      return mount(element, options);
    }
    return reset(element, options);
  }

  return {
    QUOTES,
    markup,
    mount,
    upgrade,
    setProgress,
    setQuote,
    reset,
    complete,
    fail
  };
})();

window.LoadingScreen = LoadingScreen;
