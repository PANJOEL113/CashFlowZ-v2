const Layout = (function () {
  const NAV_ITEMS = [
    { key: "dashboard", label: "Beranda", icon: "grid_view" },
    { key: "transaction", label: "Transaksi", icon: "swap_horiz" },
    { key: "insight", label: "Evaluasi", icon: "pie_chart" },
    { key: "profile", label: "Profil", icon: "person" },
  ];
  const SIDEBAR_MONTHS = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGU", "SEP", "OKT", "NOV", "DES"];

  function renderChrome(session) {
    renderSidebar({ name: "User" });
    renderBottomNav();
    wireProfileTriggers(session.username);
    wireSidebarCatatDock();
    setActive(currentTopKey());
    refreshIcons();
    Promise.all([
      DataStore.getProfile(session.username).catch(() => null),
      DataStore.getAccounts(session.username).catch(() => null),
    ]).then(([profile, accounts]) => {
      if (profile) {
        const sideName = document.querySelector(".cf-side-profile-name");
        if (sideName) sideName.textContent = profile.name || "User";
        const avatarEl = document.querySelector(".cf-side-avatar");
        if (avatarEl) {
          if (profile.photo) {
            avatarEl.innerHTML = `<img src="${escapeHtml(profile.photo)}" alt="${escapeHtml(profile.name || "User")}">`;
          } else {
            avatarEl.textContent = (profile.name || "U").charAt(0).toUpperCase();
          }
        }
      }
      if (Array.isArray(accounts)) {
        const accCountEl = document.getElementById("sidebarAccountCount");
        if (accCountEl) accCountEl.textContent = `${accounts.length} AKUN AKTIF`;
      }
    }).catch((err) => {
      console.error("[Layout] renderChrome profile error:", err);
    });
    return Promise.resolve();
  }

  function currentTopKey() {
    const path = Router.parseHash().path;
    return path.startsWith("insight") && path !== "profile" ? "insight" : (path === "profile" ? "profile" : path);
  }

  function setActive(activeKey) {
    document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.key === activeKey));
    document.querySelectorAll(".cf-side-item[data-key]").forEach((el) => {
      const isCurrent = el.dataset.key === activeKey;
      el.classList.toggle("active", isCurrent);
      if (isCurrent) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    document.querySelectorAll(".cf-item[data-key]").forEach((el) => {
      const isCurrent = el.dataset.key === activeKey;
      el.classList.toggle("active", isCurrent);
      if (isCurrent) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
  }

  function renderSidebar(profile) {
    const root = document.getElementById("sidebar");
    if (!root) return;
    const now = new Date();
    const monYear = `${SIDEBAR_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
    const navHtml = NAV_ITEMS.map((item) => `
      <a class="cf-side-item" href="#/${item.key}" data-key="${item.key}">
        <span class="material-symbols-outlined" aria-hidden="true">${item.icon}</span>
        <span>${item.label}</span>
      </a>`).join("");
    root.innerHTML = `
      <div class="cf-side-top">
        <a href="#/dashboard" class="cf-side-brand">
          <div class="cf-side-logo-box">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path d="M14 38 C13 24 23 18 34 18 C46 18 55 25 54 38 C53 48 44 54 34 54 C22 54 15 49 14 38 Z" fill="#FFB7C6" stroke="#1F201D" stroke-width="2.4" stroke-linejoin="round"></path>
              <path d="M32 20 C32 13 37 10 41 12 C42 16 41 21 38 23 Z" fill="#F48EA8" stroke="#1F201D" stroke-width="2.2" stroke-linejoin="round"></path>
              <path d="M50 32 C55 30 60 33 60 38 C60 42 55 44 50 42 Z" fill="#FFA3B6" stroke="#1F201D" stroke-width="2.2" stroke-linejoin="round"></path>
              <path d="M14 36 C9 34 8 39 11 40 C9 43 13 44 15 42" fill="none" stroke="#1F201D" stroke-width="2.2" stroke-linecap="round"></path>
              <path d="M22 23 Q28 20.5 34 22" stroke="#5A2A3A" stroke-width="3" stroke-linecap="round" fill="none"></path>
              <circle cx="44" cy="31" r="2.2" fill="#1F201D"></circle>
              <circle cx="44.7" cy="30.3" r="0.7" fill="#FFFFFF"></circle>
              <ellipse cx="40" cy="38" rx="3.4" ry="2" fill="#FF7F9A" opacity="0.8"></ellipse>
              <circle cx="30" cy="13" r="4.5" fill="#F5C542" stroke="#1F201D" stroke-width="1.8"></circle>
            </svg>
          </div>
          <div class="cf-side-brand-text">
            <span class="cf-side-brand-name">CashFlowZ</span>
            <span class="cf-side-brand-sub">CFLOWZ · ${monYear}</span>
          </div>
        </a>

        <nav aria-label="Navigasi utama" class="cf-side-nav">
          <p class="cf-side-section-label">MENU UTAMA</p>
          ${navHtml}
        </nav>
      </div>

      <div class="cf-side-bottom">
        <div id="catat-dock" class="cf-catat-dock">
          <button id="catat-pig" type="button" class="cf-catat-sticker" aria-label="Catat transaksi baru">
            <svg viewBox="0 0 80 80" aria-hidden="true">
              <defs>
                <path id="sb-pg-legL" d="M23 60 C22 67 23 72 28 72 C32 72 34 68 33 61 Z"></path>
                <path id="sb-pg-legR" d="M47 61 C46 68 48 72 52 72 C57 72 58 67 57 60 Z"></path>
                <path id="sb-pg-body" d="M13 47 C12 31 25 23 40 23 C56 23 67 32 66 47 C65 60 54 67 40 67 C25 67 14 61 13 47 Z"></path>
                <path id="sb-pg-ear" d="M38 26 C38 18 43 14 48 16 C50 21 49 27 46 30 Z"></path>
                <path id="sb-pg-snout" d="M61 40 C67 37 74 41 74 47 C74 52 68 55 62 52 C59 49 59 43 61 40 Z"></path>
                <path id="sb-pg-tail" d="M14 45 C8 42 6 48 10 49 C8 53 13 55 15 52"></path>
                <g id="sb-pg-sil">
                  <use href="#sb-pg-legL"></use><use href="#sb-pg-legR"></use><use href="#sb-pg-body"></use>
                  <use href="#sb-pg-ear"></use><use href="#sb-pg-snout"></use><use href="#sb-pg-tail"></use>
                </g>
                <radialGradient id="sb-cf-st-coin" cx="0.35" cy="0.3" r="0.8">
                  <stop offset="0%" stop-color="#FFE9A0"></stop>
                  <stop offset="60%" stop-color="#F5C542"></stop>
                  <stop offset="100%" stop-color="#B8860B"></stop>
                </radialGradient>
                <linearGradient id="sb-cf-st-bill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#9BE3BC"></stop>
                  <stop offset="100%" stop-color="#4FA97A"></stop>
                </linearGradient>
                <g id="sb-pg-bill">
                  <rect x="-8.5" y="-5" width="17" height="10" rx="1.6" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="3.2" stroke-linejoin="round"></rect>
                  <rect x="-8" y="-4.5" width="17" height="10" rx="1.4" fill="url(#sb-cf-st-bill)"></rect>
                  <rect x="-8.5" y="-5" width="17" height="10" rx="1.4" fill="none" stroke="#1F201D" stroke-width="1.5" stroke-linejoin="round"></rect>
                  <ellipse cx="0" cy="0" rx="2.8" ry="2.2" fill="#E8F7EE" stroke="#2E7D5B" stroke-width="0.9"></ellipse>
                </g>
              </defs>
              <g transform="rotate(4 40 70)">
                <g class="cf-sway">
                  <g class="cf-press">
                    <use class="cf-shadow" href="#sb-pg-sil" fill="#1F201D" stroke="#1F201D" stroke-width="9" stroke-linejoin="round"></use>
                    <use href="#sb-pg-sil" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="8" stroke-linejoin="round"></use>
                    <g class="cf-pig">
                      <g transform="translate(1.3 1)"><use href="#sb-pg-legL" fill="#F59DB3"></use><use href="#sb-pg-legR" fill="#F59DB3"></use></g>
                      <g fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><use href="#sb-pg-legL"></use><use href="#sb-pg-legR"></use></g>
                      <g class="cf-tail"><use href="#sb-pg-tail" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"></use></g>
                      <g transform="translate(1.3 1)"><use href="#sb-pg-body" fill="#FFB7C6"></use></g>
                      <use href="#sb-pg-body" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round"></use>
                      <path d="M21 39 C22 34 26 31 31 30" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.85"></path>
                      <path d="M21 29 Q28 26 35 27.5" stroke="#5A2A3A" stroke-width="3.6" stroke-linecap="round" fill="none"></path>
                      <g class="cf-ear">
                        <g transform="translate(1.3 1)"><use href="#sb-pg-ear" fill="#F48EA8"></use></g>
                        <use href="#sb-pg-ear" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round"></use>
                      </g>
                      <g transform="translate(1.3 1)"><use href="#sb-pg-snout" fill="#FFA3B6"></use></g>
                      <use href="#sb-pg-snout" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round"></use>
                      <circle cx="70" cy="46" r="1.1" fill="#1F201D"></circle>
                      <circle cx="66.5" cy="45.3" r="1.1" fill="#1F201D"></circle>
                      <ellipse cx="50" cy="48" rx="4.2" ry="2.6" fill="#FF7F9A" opacity="0.75"></ellipse>
                      <g class="cf-eye">
                        <circle cx="55" cy="38.5" r="2.3" fill="#1F201D"></circle>
                        <circle cx="55.7" cy="37.8" r="0.7" fill="#fff"></circle>
                      </g>
                    </g>
                    <g transform="translate(17 56)">
                      <g class="cf-badge">
                        <circle r="9.5" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="2"></circle>
                        <circle r="8.2" fill="#E4572E" stroke="#1F201D" stroke-width="1.6"></circle>
                        <g class="cf-badge-plus">
                          <path d="M-3.5 0 h7 M0 -3.5 v7" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round"></path>
                        </g>
                      </g>
                    </g>
                    <g transform="translate(28 7)">
                      <g class="cf-coin-fall">
                        <g class="cf-coin-flip">
                          <circle r="7.4" fill="#fff"></circle>
                          <circle r="5.8" fill="url(#sb-cf-st-coin)" stroke="#1F201D" stroke-width="1.7"></circle>
                          <circle r="3" fill="none" stroke="#B8860B" stroke-width="1.1"></circle>
                        </g>
                      </g>
                      <g class="cf-bill-fall">
                        <g class="cf-bill-sway"><use href="#sb-pg-bill"></use></g>
                      </g>
                    </g>
                    <g transform="translate(28 24)">
                      <g class="cf-in-coin" style="--dx:-8px; --d:0.52s; --delay:0s;"><circle r="5.4" fill="url(#sb-cf-st-coin)" stroke="#1F201D" stroke-width="1.5"></circle></g>
                      <g class="cf-in-bill" style="--dx:10px; --d:0.64s; --delay:0.14s; --r0:16deg; --r1:-10deg; --r2:6deg;"><use href="#sb-pg-bill" transform="scale(0.8)"></use></g>
                      <g class="cf-in-coin" style="--dx:2px; --d:0.58s; --delay:0.28s;"><circle r="5.6" fill="url(#sb-cf-st-coin)" stroke="#1F201D" stroke-width="1.5"></circle></g>
                      <g class="cf-in-bill" style="--dx:-10px; --d:0.68s; --delay:0.42s; --r0:-18deg; --r1:12deg; --r2:-6deg;"><use href="#sb-pg-bill" transform="scale(0.78)"></use></g>
                    </g>
                    <g transform="translate(36 22)">
                      <rect class="cf-bit" style="--dx:-18px; --dy:-20px; --rot:190deg;" x="-2" y="-1.5" width="4" height="3" rx="0.6" fill="#F5C542" stroke="#1F201D" stroke-width="0.9"></rect>
                      <rect class="cf-bit" style="--dx:18px; --dy:-18px; --rot:-170deg; --delay:0.04s;" x="-2" y="-1.5" width="4" height="3" rx="0.6" fill="#4FA97A" stroke="#1F201D" stroke-width="0.9"></rect>
                      <circle class="cf-bit" style="--dx:0px; --dy:-24px; --delay:0.07s;" r="2.2" fill="#FFB7C6" stroke="#1F201D" stroke-width="0.9"></circle>
                    </g>
                  </g>
                </g>
              </g>
            </svg>
          </button>

          <span class="cf-catat-badge">
            <span class="cf-catat-badge-dot"></span>
            CATAT CEPAT
          </span>
          <p class="cf-catat-prompt">Ada transaksi <em>baru?</em></p>

          <button id="catat-btn" type="button" class="cf-catat-btn" style="justify-content:center;">
            <span>Catat Baru</span>
          </button>
        </div>

        <div class="cf-side-profile-wrap">
          <a href="#/profile" id="sidebarProfileTrigger" class="cf-side-profile">
            <div class="cf-side-profile-left">
              <span class="cf-side-avatar">${profile.photo ? `<img src="${escapeHtml(profile.photo)}" alt="${escapeHtml(profile.name || "User")}">` : escapeHtml((profile.name || "U").charAt(0).toUpperCase())}</span>
              <div class="cf-side-profile-meta">
                <p class="cf-side-profile-name">${escapeHtml(profile.name || "User")}</p>
                <p class="cf-side-profile-sub" id="sidebarAccountCount">${navigator.onLine ? "AKTIF" : "OFFLINE"}</p>
              </div>
            </div>
            <span class="material-symbols-outlined cf-side-profile-icon" aria-hidden="true">settings</span>
          </a>
        </div>
      </div>`;
  }

  function renderBottomNav() {
    const root = document.getElementById("bottomNav");
    if (!root) return;
    root.hidden = false;
    if (root.querySelector(".cf-items")) return;
    root.className = "bottom-nav cf-nav";
    root.setAttribute("aria-label", "Navigasi utama");
    root.innerHTML = `
      <div class="cf-items">
        <a class="cf-item" href="#/dashboard" data-key="dashboard">
          <span class="material-symbols-outlined" aria-hidden="true">grid_view</span>Beranda
        </a>
        <a class="cf-item" href="#/transaction" data-key="transaction">
          <span class="material-symbols-outlined" aria-hidden="true">swap_horiz</span>Transaksi
        </a>
        <a class="cf-item" href="#/insight" data-key="insight">
          <span class="material-symbols-outlined" aria-hidden="true">pie_chart</span>Evaluasi
        </a>
        <button class="cf-add" id="bnFabBtn" type="button" aria-label="Catat transaksi">
          <svg class="cf-sticker" viewBox="0 0 80 80" aria-hidden="true">
            <defs>
              <path id="pg-legL" d="M23 60 C22 67 23 72 28 72 C32 72 34 68 33 61 Z"></path>
              <path id="pg-legR" d="M47 61 C46 68 48 72 52 72 C57 72 58 67 57 60 Z"></path>
              <path id="pg-body" d="M13 47 C12 31 25 23 40 23 C56 23 67 32 66 47 C65 60 54 67 40 67 C25 67 14 61 13 47 Z"></path>
              <path id="pg-ear" d="M38 26 C38 18 43 14 48 16 C50 21 49 27 46 30 Z"></path>
              <path id="pg-snout" d="M61 40 C67 37 74 41 74 47 C74 52 68 55 62 52 C59 49 59 43 61 40 Z"></path>
              <path id="pg-tail" d="M14 45 C8 42 6 48 10 49 C8 53 13 55 15 52"></path>
              <g id="pg-sil">
                <use href="#pg-legL"></use><use href="#pg-legR"></use><use href="#pg-body"></use>
                <use href="#pg-ear"></use><use href="#pg-snout"></use><use href="#pg-tail"></use>
              </g>
              <radialGradient id="cf-st-coin" cx="0.35" cy="0.3" r="0.8">
                <stop offset="0%" stop-color="#FFE9A0"></stop>
                <stop offset="60%" stop-color="#F5C542"></stop>
                <stop offset="100%" stop-color="#B8860B"></stop>
              </radialGradient>
              <linearGradient id="cf-st-bill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#9BE3BC"></stop>
                <stop offset="100%" stop-color="#4FA97A"></stop>
              </linearGradient>
              <g id="pg-bill">
                <rect x="-8.5" y="-5" width="17" height="10" rx="1.6" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="3.2" stroke-linejoin="round"></rect>
                <rect x="-8" y="-4.5" width="17" height="10" rx="1.4" fill="url(#cf-st-bill)"></rect>
                <rect x="-8.5" y="-5" width="17" height="10" rx="1.4" fill="none" stroke="#1F201D" stroke-width="1.5" stroke-linejoin="round"></rect>
                <ellipse cx="0" cy="0" rx="2.8" ry="2.2" fill="#E8F7EE" stroke="#2E7D5B" stroke-width="0.9"></ellipse>
                <path d="M-5.8 -2.6 h1.6 M4.2 2.6 h1.6" stroke="#2E7D5B" stroke-width="1.1" stroke-linecap="round"></path>
              </g>
            </defs>
            <g transform="rotate(5 40 70)">
              <g class="cf-sway">
                <g class="cf-press">
                  <use class="cf-shadow" href="#pg-sil" fill="#1F201D" stroke="#1F201D" stroke-width="9" stroke-linejoin="round"></use>
                  <use href="#pg-sil" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="8" stroke-linejoin="round"></use>
                  <g class="cf-pig">
                    <g transform="translate(1.3 1)"><use href="#pg-legL" fill="#F59DB3"></use><use href="#pg-legR" fill="#F59DB3"></use></g>
                    <g fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><use href="#pg-legL"></use><use href="#pg-legR"></use></g>
                    <g class="cf-tail"><use href="#pg-tail" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"></use></g>
                    <g transform="translate(1.3 1)"><use href="#pg-body" fill="#FFB7C6"></use></g>
                    <use href="#pg-body" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round"></use>
                    <path d="M23 57 l4 3 M29 60.5 l4 2.2 M36 62.5 l4 1.6 M44 62.5 l3.5 -1.2" stroke="#F08DA6" stroke-width="1.6" stroke-linecap="round" fill="none"></path>
                    <path d="M21 39 C22 34 26 31 31 30" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.85"></path>
                    <path d="M21 29 Q28 26 35 27.5" stroke="#5A2A3A" stroke-width="3.6" stroke-linecap="round" fill="none"></path>
                    <path d="M21 29 Q28 26 35 27.5" stroke="#1F201D" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.6"></path>
                    <g class="cf-ear">
                      <g transform="translate(1.3 1)"><use href="#pg-ear" fill="#F48EA8"></use></g>
                      <use href="#pg-ear" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round"></use>
                    </g>
                    <g transform="translate(1.3 1)"><use href="#pg-snout" fill="#FFA3B6"></use></g>
                    <use href="#pg-snout" fill="none" stroke="#1F201D" stroke-width="1.9" stroke-linejoin="round"></use>
                    <circle cx="70" cy="46" r="1.1" fill="#1F201D"></circle>
                    <circle cx="66.5" cy="45.3" r="1.1" fill="#1F201D"></circle>
                    <path d="M60.5 54.5 Q64 56.5 68 54.2" stroke="#1F201D" stroke-width="1.5" stroke-linecap="round" fill="none"></path>
                    <ellipse cx="50" cy="48" rx="4.2" ry="2.6" fill="#FF7F9A" opacity="0.75"></ellipse>
                    <g class="cf-eye">
                      <circle cx="55" cy="38.5" r="2.3" fill="#1F201D"></circle>
                      <circle cx="55.7" cy="37.8" r="0.7" fill="#fff"></circle>
                    </g>
                  </g>
                  <g transform="translate(28 7)">
                    <g class="cf-coin-fall">
                      <path d="M-3.4 -9 v-4 M0 -10.5 v-5 M3.4 -9 v-4" stroke="#1F201D" stroke-width="1.4" stroke-linecap="round" fill="none"></path>
                      <g class="cf-coin-flip">
                        <circle r="7.6" fill="#fff"></circle>
                        <circle r="6" fill="url(#cf-st-coin)" stroke="#1F201D" stroke-width="1.7"></circle>
                        <circle r="3.2" fill="none" stroke="#B8860B" stroke-width="1.1"></circle>
                        <path d="M-3.6 -2.4 A4.4 4.4 0 0 1 -0.5 -4.3" stroke="#fff" stroke-width="1.1" stroke-linecap="round" fill="none" opacity="0.85"></path>
                      </g>
                    </g>
                    <g class="cf-bill-fall">
                      <path d="M-3.4 -9 v-4 M0 -10.5 v-5 M3.4 -9 v-4" stroke="#1F201D" stroke-width="1.4" stroke-linecap="round" fill="none"></path>
                      <g class="cf-bill-sway">
                        <use href="#pg-bill"></use>
                      </g>
                    </g>
                  </g>
                  <g transform="translate(28 27)"><g class="cf-in-coin" style="--dx:-7px; --d:0.54s; --delay:0s;">
                    <circle r="4.8" fill="#fff"></circle><circle r="3.5" fill="url(#cf-st-coin)" stroke="#1F201D" stroke-width="1.3"></circle>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-bill" style="--dx:6px; --r0:14deg; --r1:-10deg; --r2:6deg; --d:0.64s; --delay:0.06s;">
                    <g transform="scale(0.72)"><use href="#pg-bill"></use></g>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-coin" style="--dx:4px; --d:0.52s; --delay:0.13s;">
                    <circle r="4.5" fill="#fff"></circle><circle r="3.2" fill="url(#cf-st-coin)" stroke="#1F201D" stroke-width="1.2"></circle>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-bill" style="--dx:-8px; --r0:-16deg; --r1:12deg; --r2:-5deg; --d:0.62s; --delay:0.2s;">
                    <g transform="scale(0.68)"><use href="#pg-bill"></use></g>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-coin" style="--dx:-2px; --d:0.56s; --delay:0.27s;">
                    <circle r="5" fill="#fff"></circle><circle r="3.7" fill="url(#cf-st-coin)" stroke="#1F201D" stroke-width="1.3"></circle>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-bill" style="--dx:1px; --r0:10deg; --r1:-14deg; --r2:4deg; --d:0.66s; --delay:0.34s;">
                    <g transform="scale(0.74)"><use href="#pg-bill"></use></g>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-coin" style="--dx:8px; --d:0.5s; --delay:0.4s;">
                    <circle r="4.4" fill="#fff"></circle><circle r="3.1" fill="url(#cf-st-coin)" stroke="#1F201D" stroke-width="1.2"></circle>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-bill" style="--dx:-4px; --r0:-12deg; --r1:10deg; --r2:-4deg; --d:0.6s; --delay:0.47s;">
                    <g transform="scale(0.66)"><use href="#pg-bill"></use></g>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-coin" style="--dx:-6px; --d:0.55s; --delay:0.52s;">
                    <circle r="4.6" fill="#fff"></circle><circle r="3.3" fill="url(#cf-st-coin)" stroke="#1F201D" stroke-width="1.2"></circle>
                  </g></g>
                  <g transform="translate(28 27)"><g class="cf-in-bill" style="--dx:7px; --r0:16deg; --r1:-12deg; --r2:5deg; --d:0.65s; --delay:0.58s;">
                    <g transform="scale(0.7)"><use href="#pg-bill"></use></g>
                  </g></g>
                  <g transform="translate(67 14)">
                    <g class="cf-badge">
                      <circle cx="1.6" cy="2" r="10.8" fill="#1F201D"></circle>
                      <circle r="12" fill="#fff"></circle>
                      <circle r="10" fill="#E4572E" stroke="#1F201D" stroke-width="1.7"></circle>
                      <path d="M-6 -3.2 A7 7 0 0 1 -1.5 -7.4" stroke="#fff" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.6"></path>
                      <g class="cf-badge-plus">
                        <path d="M-0.4 -5.6 C-0.1 -2 -0.7 2 -0.2 5.8 M-5.6 0.4 C-2 -0.2 2.4 0.5 5.6 -0.3" stroke="#fff" stroke-width="2.9" stroke-linecap="round" fill="none"></path>
                      </g>
                    </g>
                  </g>
                  <circle class="cf-ring" cx="40" cy="40" r="7" fill="none" stroke="#E4572E" stroke-width="1.8"></circle>
                  <g transform="translate(40 40)"><g class="cf-bit" style="--dx:-26px; --dy:-18px; --rot:260deg; --delay:0s;"><rect x="-2" y="-2" width="4" height="4" fill="#FFD166" stroke="#1F201D" stroke-width="0.9"></rect></g></g>
                  <g transform="translate(40 40)"><g class="cf-bit" style="--dx:-12px; --dy:-30px; --rot:-200deg; --delay:0.04s;"><path d="M-2.6 2 L0 -2.8 L2.6 2 Z" fill="#E4572E" stroke="#1F201D" stroke-width="0.9" stroke-linejoin="round"></path></g></g>
                  <g transform="translate(40 40)"><g class="cf-bit" style="--dx:4px; --dy:-33px; --rot:300deg; --delay:0.02s;"><circle r="2.2" fill="#4ECDC4" stroke="#1F201D" stroke-width="0.9"></circle></g></g>
                  <g transform="translate(40 40)"><g class="cf-bit" style="--dx:20px; --dy:-26px; --rot:-240deg; --delay:0.06s;"><rect x="-2" y="-2" width="4" height="4" fill="#FFB7C6" stroke="#1F201D" stroke-width="0.9"></rect></g></g>
                  <g transform="translate(40 40)"><g class="cf-bit" style="--dx:30px; --dy:-10px; --rot:220deg; --delay:0.03s;"><path d="M-2.6 2 L0 -2.8 L2.6 2 Z" fill="#FFD166" stroke="#1F201D" stroke-width="0.9" stroke-linejoin="round"></path></g></g>
                  <g transform="translate(40 40)"><g class="cf-bit" style="--dx:-30px; --dy:-4px; --rot:-280deg; --delay:0.07s;"><circle r="2.2" fill="#E4572E" stroke="#1F201D" stroke-width="0.9"></circle></g></g>
                  <g transform="translate(40 40)"><g class="cf-bit" style="--dx:12px; --dy:-36px; --rot:180deg; --delay:0.1s;"><rect x="-2" y="-2" width="4" height="4" fill="#4ECDC4" stroke="#1F201D" stroke-width="0.9"></rect></g></g>
                </g>
              </g>
            </g>
          </svg>
          <span class="cf-add-label" aria-hidden="true">Catat</span>
        </button>
      </div>`;

    // Ketuk + di mobile membuka bottom sheet "Mau catat apa?" dulu.
    const fabBtn = document.getElementById("bnFabBtn");
    if (fabBtn) {
      let burstTimer;
      const startBlaze = () => {
        fabBtn.classList.remove("is-burst");
        fabBtn.classList.add("is-blazing");
      };
      const stopBlaze = () => {
        if (!fabBtn.classList.contains("is-blazing")) return;
        fabBtn.classList.remove("is-blazing");
        fabBtn.classList.add("is-burst");
        clearTimeout(burstTimer);
        burstTimer = setTimeout(() => fabBtn.classList.remove("is-burst"), 900);
      };
      fabBtn.addEventListener("pointerdown", startBlaze);
      fabBtn.addEventListener("pointerup", stopBlaze);
      fabBtn.addEventListener("pointercancel", stopBlaze);
      fabBtn.addEventListener("pointerleave", stopBlaze);
      fabBtn.addEventListener("touchstart", startBlaze, { passive: true });
      fabBtn.addEventListener("touchend", stopBlaze);
      fabBtn.addEventListener("touchcancel", stopBlaze);
      fabBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      fabBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.innerWidth <= 900 && window.QuickPickSheet) {
          window.QuickPickSheet.open();
        } else if (typeof window.openAddTransaction === "function") {
          window.openAddTransaction();
        }
      });
    }
  }

  function wireSidebarCatatDock() {
    const dock = document.getElementById("catat-dock");
    const catatBtn = document.getElementById("catat-btn");
    const catatPig = document.getElementById("catat-pig");
    if (!dock) return;
    let burstTimer = null;

    function bindTrigger(el, isBtn) {
      if (!el) return;
      el.addEventListener("pointerdown", () => {
        dock.classList.remove("is-burst");
        dock.classList.add("is-blazing");
        if (isBtn) el.classList.add("is-blazing");
      });
      el.addEventListener("pointerup", () => {
        if (!dock.classList.contains("is-blazing")) return;
        dock.classList.remove("is-blazing");
        if (catatBtn) catatBtn.classList.remove("is-blazing");
        dock.classList.remove("is-burst");
        void dock.offsetWidth;
        dock.classList.add("is-burst");
        clearTimeout(burstTimer);
        burstTimer = setTimeout(() => dock.classList.remove("is-burst"), 900);
      });
      el.addEventListener("pointerleave", () => {
        dock.classList.remove("is-blazing");
        if (isBtn) el.classList.remove("is-blazing");
      });
      el.addEventListener("click", () => {
        if (window.QuickPickSheet) window.QuickPickSheet.open();
        else if (typeof window.openAddTransaction === "function") window.openAddTransaction();
      });
    }

    bindTrigger(catatBtn, true);
    bindTrigger(catatPig, false);

    if (!window._cfCatatKeyBound) {
      window._cfCatatKeyBound = true;
      document.addEventListener("keydown", (e) => {
        if (e.key !== "n" && e.key !== "N") return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = (e.target && e.target.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) return;
        if (window.innerWidth <= 900) return;
        const modalOverlay = document.getElementById("modalOverlay");
        if (modalOverlay && modalOverlay.classList.contains("open")) return;
        e.preventDefault();
        if (window.QuickPickSheet) window.QuickPickSheet.open();
        else if (typeof window.openAddTransaction === "function") window.openAddTransaction();
      });
    }
  }

  function wireProfileTriggers(username) {
    const sidebarTrigger = document.getElementById("sidebarProfileTrigger");
    if (sidebarTrigger) {
      sidebarTrigger.addEventListener("click", (e) => {
        e.preventDefault();
        Router.navigate("profile");
      });
    }
  }

  return { renderChrome, renderBottomNav, setActive, currentTopKey };
})();

const ProfileMenu = (function () {
  function openEditProfileModal(username) {
    DataStore.getProfile(username).then((profile) => {
      Modal.open(`
        <div class="modal-head"><h3>Edit Profil</h3><button class="modal-close" id="editProfileClose"><i data-lucide="x"></i></button></div>
        <div class="modal-body">
          <div class="form-group">
            <label>Foto Profil</label>
            <div style="display:flex;align-items:center;gap:12px;margin-top:4px;">
              ${profile.photo ? `<img src="${profile.photo}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;">` : `<div style="width:48px;height:48px;border-radius:50%;background:var(--brand-300);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:18px;">${escapeHtml((profile.name || "U").charAt(0).toUpperCase())}</div>`}
              <button type="button" class="btn btn-sm btn-outline" id="editProfilePhotoBtn">Ganti</button>
            </div>
          </div>
          <div class="form-group" style="margin-top:14px;">
            <label>Nama Pengguna</label>
            <input type="text" class="form-control" id="editProfileName" value="${escapeHtml(profile.name || "")}" placeholder="Masukkan nama" maxlength="30">
            <span style="font-size:10.5px;color:var(--text-muted);margin-top:2px;display:block;" id="nameCharCount">${(profile.name || "").length}/30</span>
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" class="form-control" id="editProfileEmail" value="${escapeHtml(profile.email || "")}" readonly style="opacity:.6;cursor:not-allowed;background:var(--bg-elevated);">
          </div>
          <div class="form-error" id="editProfileError" style="display:none;"></div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="editProfileCancel" type="button">Batal</button>
          <button class="btn btn-primary" id="editProfileSave" type="button"><span id="editProfileSaveLabel">Simpan</span><span id="editProfileSaveSpinner" class="spinner" hidden></span></button>
        </div>
        <input type="file" id="editProfilePhotoInput" accept="image/*" style="display:none;">`, { small: true });
      refreshIcons();
      document.getElementById("editProfileClose").onclick = Modal.close;
      document.getElementById("editProfileCancel").onclick = Modal.close;

      const nameInput = document.getElementById("editProfileName");
      const saveBtn = document.getElementById("editProfileSave");
      const saveLabel = document.getElementById("editProfileSaveLabel");
      const saveSpinner = document.getElementById("editProfileSaveSpinner");
      const errorEl = document.getElementById("editProfileError");
      const charCount = document.getElementById("nameCharCount");

      nameInput.addEventListener("input", () => {
        charCount.textContent = `${nameInput.value.length}/30`;
      });

      saveBtn.addEventListener("click", () => {
        const name = nameInput.value.trim();
        if (!name || name.length < 3) {
          errorEl.textContent = "Nama minimal 3 karakter.";
          errorEl.style.display = "block";
          return;
        }
        if (name.length > 30) {
          errorEl.textContent = "Nama maksimal 30 karakter.";
          errorEl.style.display = "block";
          return;
        }
        errorEl.style.display = "none";
        saveBtn.disabled = true;
        saveLabel.textContent = "Menyimpan...";
        saveSpinner.hidden = false;

        Promise.all([
          DataStore.saveProfile(username, { name }),
          window.FBAuth.updateProfileDisplayName(name).catch((err) => {
            console.error('[EditProfile] updateDisplayName failed:', err);
          }),
        ]).then(() => {
          Modal.close();
          Toast.success("Profil berhasil diperbarui.");
          Layout.renderChrome(currentSession);
        }).catch((err) => {
          console.error("[EditProfile]", err);
          errorEl.textContent = "Gagal menyimpan. Coba lagi.";
          errorEl.style.display = "block";
          saveBtn.disabled = false;
          saveLabel.textContent = "Simpan";
          saveSpinner.hidden = true;
        });
      });

      // Photo change (dengan resize + error handling)
      const photoBtn = document.getElementById("editProfilePhotoBtn");
      const photoInput = document.getElementById("editProfilePhotoInput");
      if (photoBtn) photoBtn.addEventListener("click", () => photoInput.click());
      if (photoInput) {
        photoInput.addEventListener("change", async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            if (!file.type || !file.type.startsWith("image/")) {
              Toast.error("File harus berupa gambar (JPG/PNG/dll).");
              photoInput.value = "";
              return;
            }
            const img = await readImageFromFile(file);
            const cropArea = await showCropModal(img.src, img);
            if (!cropArea) {
              photoInput.value = "";
              return;
            }
            const jpeg = await cropFromImg(img, cropArea, 300);

            console.log("[EditProfile] result size:", Math.round(jpeg.length / 1024), "KB");

            await DataStore.saveProfile(username, { photo: jpeg });
            Toast.success("Foto profil berhasil diperbarui.");
            photoInput.value = "";
            Modal.close();
            Layout.renderChrome(currentSession);
          } catch (err) {
            console.error("[EditProfile] photo upload error:", err);
            const msg = (err && err.message) || "Gagal mengunggah foto. Coba lagi.";
            Toast.error(msg);
            photoInput.value = "";
          }
        });
      }
    });
  }

  // ==== Crop modal interaktif (geser lingkaran) ====

  function showCropModal(dataUrl, img) {
    return new Promise((resolve) => {
      const VW = 280;
      const VH = 280;
      const CS = Math.round(VW * 0.55);

      const scale = Math.min(VW / img.naturalWidth, VH / img.naturalHeight);
      const dispW = Math.round(img.naturalWidth * scale);
      const dispH = Math.round(img.naturalHeight * scale);
      const imgOffX = Math.round((VW - dispW) / 2);
      const imgOffY = Math.round((VH - dispH) / 2);
      const imgRight = imgOffX + dispW;
      const imgBottom = imgOffY + dispH;

      let cx = Math.round((VW - CS) / 2);
      let cy = Math.round((VH - CS) / 2);

      function constrain(x, y) {
        return {
          x: Math.max(imgOffX, Math.min(imgRight - CS, x)),
          y: Math.max(imgOffY, Math.min(imgBottom - CS, y)),
        };
      }

      const html = `
        <div class="modal-head"><h3>Atur Foto Profil</h3></div>
        <div class="modal-body" style="text-align:center;">
          <div style="position:relative;width:${VW}px;height:${VH}px;margin:0 auto;overflow:hidden;border-radius:8px;background:#111;">
            <img src="${dataUrl}" style="position:absolute;top:0;left:0;width:100%;height:100%;object-fit:contain;pointer-events:none;">
            <div id="pmCropWindow" style="position:absolute;width:${CS}px;height:${CS}px;border:2px solid #fff;border-radius:50%;cursor:grab;top:${cy}px;left:${cx}px;box-shadow:0 0 0 9999px rgba(0,0,0,0.55);touch-action:none;"></div>
          </div>
          <p style="margin-top:8px;font-size:12px;color:var(--text-muted);">Seret lingkaran untuk memilih area foto</p>
        </div>
        <div class="modal-foot">
          <button class="btn btn-outline" id="pmCropCancel">Batal</button>
          <button class="btn btn-primary" id="pmCropSave">Simpan</button>
        </div>`;
      Modal.open(html, { small: true });

      const win = document.getElementById("pmCropWindow");
      if (win) setupDrag(win, constrain, (x, y) => { cx = x; cy = y; });

      document.getElementById("pmCropCancel").onclick = () => Modal.close(() => resolve(null));
      document.getElementById("pmCropSave").onclick = () => {
        const natX = (cx - imgOffX) / scale;
        const natY = (cy - imgOffY) / scale;
        const natS = CS / scale;
        Modal.close(() => resolve({ x: natX, y: natY, size: natS }));
      };
    }).catch((err) => {
      console.error("[EditProfile] load error:", err);
      Toast.error("Gagal memuat data profil.");
    });
  }

  function setupDrag(el, constrainFn, onMove) {
    let dragging = false;
    let startX, startY, startLeft, startTop;

    function pointerDown(e) {
      dragging = true;
      startLeft = el.offsetLeft;
      startTop = el.offsetTop;
      if (e.type.startsWith("touch")) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        document.addEventListener("touchmove", pointerMove, { passive: false });
        document.addEventListener("touchend", pointerUp);
      } else {
        startX = e.clientX;
        startY = e.clientY;
        document.addEventListener("mousemove", pointerMove);
        document.addEventListener("mouseup", pointerUp);
        e.preventDefault();
      }
    }

    function pointerMove(e) {
      if (!dragging) return;
      const cx = e.type.startsWith("touch") ? e.touches[0].clientX : e.clientX;
      const cy = e.type.startsWith("touch") ? e.touches[0].clientY : e.clientY;
      const pos = constrainFn(startLeft + (cx - startX), startTop + (cy - startY));
      el.style.left = pos.x + "px";
      el.style.top = pos.y + "px";
      if (e.type.startsWith("touch")) e.preventDefault();
    }

    function pointerUp() {
      if (!dragging) return;
      dragging = false;
      const left = parseInt(el.style.left, 10);
      const top = parseInt(el.style.top, 10);
      if (!isNaN(left) && !isNaN(top) && onMove) onMove(left, top);
      document.removeEventListener("mousemove", pointerMove);
      document.removeEventListener("mouseup", pointerUp);
      document.removeEventListener("touchmove", pointerMove);
      document.removeEventListener("touchend", pointerUp);
    }

    el.addEventListener("mousedown", pointerDown);
    el.addEventListener("touchstart", pointerDown, { passive: true });
  }

  function cropFromImg(img, cropArea, outputSize) {
    return new Promise((resolve, reject) => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, cropArea.x, cropArea.y, cropArea.size, cropArea.size, 0, 0, outputSize, outputSize);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch (err) {
        reject(new Error("Gagal memproses foto. Coba lagi."));
      }
    });
  }

  return { openEditProfileModal };
})();

const ProfileDrawer = (function () {
  let _initialized = false;
  let _isOpen = false;
  let _editOpen = false;
  let _pendingPhoto = null;
  let _currentProfile = null;

  async function ensureSettingView() {
    if (typeof SettingView === "undefined") {
      await loadScript("js/views/setting.js");
    }
  }

  function ensureDOM() {
    if (_initialized && document.getElementById("cfProfileDrawer")) return;
    _initialized = true;

    const wrap = document.createElement("div");
    wrap.id = "cfDrawerRoot";
    wrap.innerHTML = `
      <div id="cfDrawerBackdrop" class="cf-drawer-backdrop" aria-hidden="true"></div>
      <aside id="cfProfileDrawer" class="cf-drawer" role="dialog" aria-modal="true" aria-label="Panel Profil dan Pengaturan">
        <div class="cf-drawer-scroll">
          <header class="cf-drawer-head">
            <button id="cfOpenEditProfileBtn" type="button" aria-label="Edit profil" class="cf-drawer-profile-btn">
              <div class="cf-drawer-avatar-wrap">
                <div class="cf-drawer-avatar" id="cfDrawerAvatar">U</div>
                <span class="cfm-avatar-badge" aria-hidden="true">
                  <span class="material-symbols-outlined">edit</span>
                </span>
              </div>
              <div style="min-width:0;flex:1;">
                <h2 id="cfDrawerName" class="cf-drawer-name">User</h2>
                <p id="cfDrawerEmail" class="cf-drawer-email"></p>
              </div>
            </button>
            <button id="cfCloseDrawerBtn" type="button" aria-label="Tutup panel profil" class="cf-icon-circle-btn">
              <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
            </button>
          </header>

          <div class="cf-drawer-count">
            <p id="cfDrawerTxCount" class="cfm-mono-label" style="margin:0;text-align:center;">0 catatan tersimpan</p>
            <div class="cfm-divider"></div>
          </div>

          <button type="button" id="cfDrawerExportBtn" class="cf-export-card">
            <div class="cf-export-text">
              <span class="cf-export-title">Export data</span>
              <span class="cf-export-sub">Unduh catatanmu kapan saja</span>
            </div>
            <div class="cf-export-art">
              <svg viewBox="0 0 104 98" width="104" height="98" fill="none" aria-hidden="true">
                <circle cx="52" cy="48" r="36" stroke="#E07A50" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.65"></circle>
                <g transform="rotate(-11 46 48)">
                  <rect x="26" y="18" width="40" height="52" rx="6" fill="#FCF7EC" stroke="#D4C7AE" stroke-width="1.5"></rect>
                  <line x1="34" y1="30" x2="56" y2="30" stroke="#E8DFCB" stroke-width="2" stroke-linecap="round"></line>
                  <line x1="34" y1="38" x2="50" y2="38" stroke="#E8DFCB" stroke-width="2" stroke-linecap="round"></line>
                </g>
                <g transform="rotate(7 54 48)">
                  <rect x="34" y="20" width="42" height="54" rx="6" fill="#FCF7EC" stroke="#1F201D" stroke-width="1.5"></rect>
                  <circle cx="48" cy="42" r="1.8" fill="#1F201D"></circle>
                  <circle cx="62" cy="42" r="1.8" fill="#1F201D"></circle>
                  <path d="M49 50 C52 54, 58 54, 61 50" stroke="#1F201D" stroke-width="1.6" stroke-linecap="round" fill="none"></path>
                  <line x1="42" y1="62" x2="68" y2="62" stroke="#E8DFCB" stroke-width="2" stroke-linecap="round"></line>
                </g>
              </svg>
              <span class="cf-export-arrow">
                <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">arrow_forward</span>
              </span>
            </div>
          </button>

          <section class="cf-drawer-group">
            <h3 class="cf-drawer-group-label">KELOLA</h3>
            <div class="cf-drawer-menu">
              <button type="button" id="cfDrawerWalletsBtn" class="cf-drawer-item">
                <div class="cf-drawer-item-left">
                  <div class="cf-drawer-ico is-sage">
                    <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">account_balance_wallet</span>
                  </div>
                  <div style="min-width:0;">
                    <p class="cf-drawer-item-title">Dompet</p>
                    <p id="cfDrawerWalletsSub" class="cf-drawer-item-sub">0 dompet</p>
                  </div>
                </div>
                <span style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">›</span>
              </button>

              <button type="button" id="cfDrawerCategoriesBtn" class="cf-drawer-item">
                <div class="cf-drawer-item-left">
                  <div class="cf-drawer-ico is-blush">
                    <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">sell</span>
                  </div>
                  <div style="min-width:0;">
                    <p class="cf-drawer-item-title">Kategori</p>
                    <p id="cfDrawerCategoriesSub" class="cf-drawer-item-sub">0 kategori</p>
                  </div>
                </div>
                <span style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">›</span>
              </button>

              <button type="button" id="cfDrawerSavingsBtn" class="cf-drawer-item">
                <div class="cf-drawer-item-left">
                  <div class="cf-drawer-ico is-sage">
                    ${gamaChanSvg(24)}
                  </div>
                  <div style="min-width:0;">
                    <p class="cf-drawer-item-title">Tabungan</p>
                    <p id="cfDrawerSavingsSub" class="cf-drawer-item-sub">0 celengan</p>
                  </div>
                </div>
                <span style="font-size:18px;color:var(--cf-muted);" aria-hidden="true">›</span>
              </button>
            </div>
          </section>

          <div class="cfm-divider"></div>

          <section class="cf-drawer-group">
            <h3 class="cf-drawer-group-label">PREFERENSI</h3>
            <div class="cf-drawer-item" style="cursor:default;">
              <div class="cf-drawer-item-left">
                <div class="cf-drawer-ico is-lav">
                  <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">dark_mode</span>
                </div>
                <span class="cf-drawer-item-title">Mode gelap</span>
              </div>
              <div class="cf-theme-switch" role="group" aria-label="Pilihan mode tampilan">
                <button id="cfThemeLightBtn" type="button" aria-pressed="true" aria-label="Mode terang" class="cf-theme-btn is-active">
                  <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">light_mode</span>
                </button>
                <button id="cfThemeDarkBtn" type="button" aria-pressed="false" aria-label="Mode gelap" class="cf-theme-btn">
                  <span class="material-symbols-outlined" style="font-size:17px;" aria-hidden="true">dark_mode</span>
                </button>
              </div>
            </div>
          </section>

          <div class="cf-drawer-footer">
            <button type="button" id="cfDrawerLogoutBtn" class="cf-logout-btn">
              <span class="cf-drawer-ico is-logout">
                <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">logout</span>
              </span>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      <div id="cfEditSheetBackdrop" class="cf-sheet-backdrop" aria-hidden="true"></div>
      <section id="cfEditProfileSheet" class="cf-sheet" role="dialog" aria-modal="true" aria-labelledby="cfEditSheetTitle">
        <div class="cf-sheet-head">
          <h2 id="cfEditSheetTitle" class="cf-sheet-title">Edit profil</h2>
          <button id="cfCloseEditSheetBtn" type="button" aria-label="Tutup edit profil" class="cf-icon-circle-btn" style="background:var(--cf-bg);">
            <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
          </button>
        </div>

        <div class="cf-sheet-photo-box">
          <div id="cfEditPhotoPreview" class="cf-sheet-photo-preview">U</div>
          <label for="cfEditPhotoInput" class="cf-sheet-photo-btn">Ganti foto</label>
          <input id="cfEditPhotoInput" type="file" accept="image/*" style="display:none;">
        </div>

        <div class="cf-sheet-fields">
          <div class="cf-field-group">
            <div class="cf-field-label-row">
              <label for="cfEditNameInput" class="cfm-mono-xs">NAMA</label>
              <span id="cfEditNameCount" class="cfm-mono-xs" style="font-variant-numeric:tabular-nums;">0/30</span>
            </div>
            <input id="cfEditNameInput" type="text" maxlength="30" placeholder="Masukkan nama" class="cf-sheet-input">
          </div>
          <div class="cf-field-group">
            <label for="cfEditEmailInput" class="cfm-mono-xs">EMAIL</label>
            <input id="cfEditEmailInput" type="email" readonly class="cf-sheet-input">
          </div>
        </div>

        <button id="cfSaveProfileBtn" type="button" class="cf-sheet-save">Simpan</button>
      </section>`;

    document.body.appendChild(wrap);
    bindEvents();
  }

  function renderAvatarContent(el, photo, name) {
    if (!el) return;
    if (photo) {
      el.innerHTML = `<img src="${escapeHtml(photo)}" alt="${escapeHtml(name || "Profil")}">`;
    } else {
      el.textContent = (name || "U").charAt(0).toUpperCase();
    }
  }

  function syncThemeButtons(theme) {
    const isDark = theme === "dark";
    const lightBtn = document.getElementById("cfThemeLightBtn");
    const darkBtn = document.getElementById("cfThemeDarkBtn");
    if (lightBtn) {
      lightBtn.setAttribute("aria-pressed", String(!isDark));
      lightBtn.classList.toggle("is-active", !isDark);
    }
    if (darkBtn) {
      darkBtn.setAttribute("aria-pressed", String(isDark));
      darkBtn.classList.toggle("is-active", isDark);
    }
  }

  function syncNameState() {
    const input = document.getElementById("cfEditNameInput");
    const count = document.getElementById("cfEditNameCount");
    const saveBtn = document.getElementById("cfSaveProfileBtn");
    if (!input || !count || !saveBtn) return;
    const val = input.value;
    count.textContent = `${val.length}/30`;
    saveBtn.disabled = val.trim().length < 3;
  }

  function resizeImageToDataUrl(file, outputSize) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error("File gambar tidak valid."));
        img.onload = () => {
          const size = Math.min(img.naturalWidth, img.naturalHeight);
          const sx = Math.round((img.naturalWidth - size) / 2);
          const sy = Math.round((img.naturalHeight - size) / 2);
          const canvas = document.createElement("canvas");
          canvas.width = outputSize;
          canvas.height = outputSize;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, sx, sy, size, size, 0, 0, outputSize, outputSize);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function openEditSheet() {
    const backdrop = document.getElementById("cfEditSheetBackdrop");
    const sheet = document.getElementById("cfEditProfileSheet");
    const preview = document.getElementById("cfEditPhotoPreview");
    const nameInput = document.getElementById("cfEditNameInput");
    const emailInput = document.getElementById("cfEditEmailInput");
    const photoInput = document.getElementById("cfEditPhotoInput");
    if (!backdrop || !sheet || !_currentProfile) return;

    _editOpen = true;
    _pendingPhoto = _currentProfile.photo || null;
    renderAvatarContent(preview, _pendingPhoto, _currentProfile.name);
    if (photoInput) photoInput.value = "";
    if (nameInput) nameInput.value = _currentProfile.name || "";
    if (emailInput) emailInput.value = _currentProfile.email || "";
    syncNameState();

    sheet.classList.add("is-visible");
    requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
      sheet.classList.add("is-open");
    });
  }

  function closeEditSheet() {
    const backdrop = document.getElementById("cfEditSheetBackdrop");
    const sheet = document.getElementById("cfEditProfileSheet");
    if (!_editOpen || !backdrop || !sheet) return;
    _editOpen = false;
    backdrop.classList.remove("is-open");
    sheet.classList.remove("is-open");
    setTimeout(() => {
      if (!_editOpen) sheet.classList.remove("is-visible");
    }, 200);
  }

  function bindEvents() {
    const backdrop = document.getElementById("cfDrawerBackdrop");
    const closeBtn = document.getElementById("cfCloseDrawerBtn");
    const openEditBtn = document.getElementById("cfOpenEditProfileBtn");
    const closeEditBtn = document.getElementById("cfCloseEditSheetBtn");
    const editBackdrop = document.getElementById("cfEditSheetBackdrop");
    const photoInput = document.getElementById("cfEditPhotoInput");
    const nameInput = document.getElementById("cfEditNameInput");
    const saveBtn = document.getElementById("cfSaveProfileBtn");
    const lightBtn = document.getElementById("cfThemeLightBtn");
    const darkBtn = document.getElementById("cfThemeDarkBtn");
    const exportBtn = document.getElementById("cfDrawerExportBtn");
    const walletsBtn = document.getElementById("cfDrawerWalletsBtn");
    const categoriesBtn = document.getElementById("cfDrawerCategoriesBtn");
    const savingsBtn = document.getElementById("cfDrawerSavingsBtn");
    const logoutBtn = document.getElementById("cfDrawerLogoutBtn");

    if (backdrop) backdrop.addEventListener("click", close);
    if (closeBtn) closeBtn.addEventListener("click", close);
    if (openEditBtn) openEditBtn.addEventListener("click", openEditSheet);
    if (closeEditBtn) closeEditBtn.addEventListener("click", closeEditSheet);
    if (editBackdrop) editBackdrop.addEventListener("click", closeEditSheet);
    if (nameInput) nameInput.addEventListener("input", syncNameState);

    if (photoInput) {
      photoInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!file.type || !file.type.startsWith("image/")) {
          Toast.error("File harus berupa gambar (JPG/PNG).");
          photoInput.value = "";
          return;
        }
        try {
          _pendingPhoto = await resizeImageToDataUrl(file, 300);
          renderAvatarContent(document.getElementById("cfEditPhotoPreview"), _pendingPhoto, nameInput ? nameInput.value : "U");
        } catch (err) {
          Toast.error(err.message || "Gagal memproses foto.");
        }
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session || !nameInput) return;
        const nextName = nameInput.value.trim();
        if (nextName.length < 3 || nextName.length > 30) {
          Toast.error("Nama harus 3–30 karakter.");
          return;
        }
        saveBtn.disabled = true;
        saveBtn.textContent = "Menyimpan...";
        try {
          const updates = { name: nextName };
          if (_pendingPhoto !== (_currentProfile && _currentProfile.photo)) {
            updates.photo = _pendingPhoto;
          }
          await DataStore.saveProfile(session.username, updates);
          if (window.FBAuth && typeof window.FBAuth.updateProfileDisplayName === "function") {
            await window.FBAuth.updateProfileDisplayName(nextName).catch(() => {});
          }
          _currentProfile = Object.assign({}, _currentProfile, updates);
          document.getElementById("cfDrawerName").textContent = nextName;
          renderAvatarContent(document.getElementById("cfDrawerAvatar"), _currentProfile.photo, nextName);
          const dashName = document.getElementById("cfmGreetingName");
          if (dashName) dashName.textContent = nextName + ".";
          const dashAvatar = document.getElementById("cfmAvatarCircle");
          if (dashAvatar) renderAvatarContent(dashAvatar, _currentProfile.photo, nextName);
          Layout.renderChrome(session);
          Toast.success("Profil berhasil diperbarui.");
          closeEditSheet();
        } catch (err) {
          console.error("[ProfileDrawer] save error:", err);
          Toast.error("Gagal menyimpan profil.");
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = "Simpan";
        }
      });
    }

    function setTheme(nextTheme) {
      const session = currentSession || SessionStore.get();
      applyTheme(nextTheme);
      syncThemeButtons(nextTheme);
      if (session) {
        DataStore.saveSettings(session.username, { theme: nextTheme }).catch((err) => {
          console.error("[ProfileDrawer] save theme error:", err);
        });
      }
    }
    if (lightBtn) lightBtn.addEventListener("click", () => setTheme("light"));
    if (darkBtn) darkBtn.addEventListener("click", () => setTheme("dark"));

    if (exportBtn) {
      exportBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openExportModal(session.username);
      });
    }
    if (walletsBtn) {
      walletsBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openAccountManager(session.username);
      });
    }
    if (categoriesBtn) {
      categoriesBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openCategoryManager(session.username);
      });
    }
    if (savingsBtn) {
      savingsBtn.addEventListener("click", async () => {
        const session = currentSession || SessionStore.get();
        if (!session) return;
        close();
        await ensureSettingView();
        SettingView.openSavingsModal(session.username);
      });
    }
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        close();
        Modal.confirmDialog({
          title: "Keluar dari akun ini?",
          message: "Kamu bisa masuk kembali kapan saja.",
          confirmLabel: "Keluar",
          onConfirm: doLogout,
        });
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (_editOpen) closeEditSheet();
      else if (_isOpen) close();
    });
  }

  async function refresh() {
    const session = currentSession || SessionStore.get();
    if (!session) return;
    ensureDOM();
    const username = session.username;
    try {
      const [profile, settings, accounts, transactions, savings, categories] = await Promise.all([
        DataStore.getProfile(username),
        DataStore.getSettings(username),
        DataStore.getAccounts(username),
        DataStore.getTransactions(username),
        DataStore.getSavingsTargets(username),
        DataStore.getCategories(username),
      ]);
      _currentProfile = profile || {};
      const name = _currentProfile.name || "User";
      const allTx = transactions || [];
      const accList = accounts || [];
      const savList = savings || [];
      const catCount = (categories && categories.length)
        ? categories.length
        : ((categories && (categories.income || categories.expense))
          ? (categories.income || []).length + (categories.expense || []).length
          : 0);

      const wealth = DataStore.computeTotalWealth(allTx, accList, savList);
      document.getElementById("cfDrawerName").textContent = name;
      document.getElementById("cfDrawerEmail").textContent = _currentProfile.email || "";
      renderAvatarContent(document.getElementById("cfDrawerAvatar"), _currentProfile.photo, name);
      document.getElementById("cfDrawerTxCount").textContent = `${allTx.length} catatan tersimpan`;
      document.getElementById("cfDrawerWalletsSub").textContent = `${accList.length} dompet · ${formatRupiah(wealth.dompet)}`;
      document.getElementById("cfDrawerCategoriesSub").textContent = `${catCount} kategori`;
      document.getElementById("cfDrawerSavingsSub").textContent = `${savList.length} celengan · ${formatRupiah(wealth.tabungan)}`;
      syncThemeButtons((settings && settings.theme) || document.documentElement.getAttribute("data-theme") || "light");
    } catch (err) {
      console.error("[ProfileDrawer] refresh error:", err);
    }
  }

  function open() {
    if (window.QuickPickSheet) window.QuickPickSheet.close();
    ensureDOM();
    _isOpen = true;
    document.getElementById("cfDrawerBackdrop").classList.add("is-open");
    document.getElementById("cfProfileDrawer").classList.add("is-open");
    refresh();
  }

  function close() {
    if (!_isOpen) return;
    _isOpen = false;
    closeEditSheet();
    const backdrop = document.getElementById("cfDrawerBackdrop");
    const drawer = document.getElementById("cfProfileDrawer");
    if (backdrop) backdrop.classList.remove("is-open");
    if (drawer) drawer.classList.remove("is-open");
  }

  return { open, close, refresh };
})();
window.ProfileDrawer = ProfileDrawer;

const QuickPickSheet = (function () {
  let _init = false;
  let _open = false;

  function ensureDOM() {
    if (_init && document.getElementById("cfQuickPickSheet")) return;
    _init = true;
    const wrap = document.createElement("div");
    wrap.id = "cfQuickPickRoot";
    wrap.innerHTML = `
      <div id="cfQuickPickBackdrop" class="cf-sheet-backdrop" aria-hidden="true"></div>
      <section id="cfQuickPickSheet" class="cfm-qp-sheet" role="dialog" aria-modal="true" aria-labelledby="cfQuickPickTitle">
        <div class="cfm-qp-handle" aria-hidden="true"></div>
        <header class="cfd-qp-head">
          <div style="display:flex;flex-direction:column;gap:4px;">
            <p class="cfm-mono-xs" style="margin:0;letter-spacing:0.1em;">+ CATAT BARU</p>
            <h2 id="cfQuickPickTitle" style="font-family:var(--cf-font-display);font-weight:600;font-size:26px;line-height:32px;letter-spacing:-0.02em;color:var(--cf-ink);margin:0;">Mau catat apa?</h2>
          </div>
          <button type="button" id="cfQuickPickClose" class="cfd-qp-close cfd-only-desktop" aria-label="Tutup modal">
            <span class="material-symbols-outlined" style="font-size:18px;" aria-hidden="true">close</span>
          </button>
        </header>

        <button type="button" data-pick-type="expense" class="cfm-qp-main">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">
            <span style="font-family:var(--cf-font-display);font-weight:700;font-size:24px;line-height:1;" aria-hidden="true">−</span>
            <span class="cfm-qp-badge">BIASANYA</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:2px;">
            <span style="font-family:var(--cf-font-display);font-weight:600;font-size:22px;line-height:26px;">Pengeluaran</span>
            <span style="font-family:var(--cf-font-body);font-weight:500;font-size:12px;line-height:17px;">belanja, makan, transport</span>
          </div>
        </button>

        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;">
          <button type="button" data-pick-type="income" class="cfm-qp-subcard">
            <span style="font-family:var(--cf-font-display);font-weight:700;font-size:22px;line-height:1;color:var(--cf-sage-ink);" aria-hidden="true">+</span>
            <div style="display:flex;flex-direction:column;gap:2px;">
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:18px;line-height:22px;color:var(--cf-ink);">Pendapatan</span>
              <span style="font-family:var(--cf-font-body);font-size:12px;line-height:16px;color:var(--cf-muted);">gaji, tips, bonus</span>
            </div>
          </button>

          <button type="button" data-pick-type="transfer" class="cfm-qp-subcard">
            <span style="font-family:var(--cf-font-display);font-weight:700;font-size:20px;line-height:1;color:var(--cf-accent-ink);" aria-hidden="true">↔</span>
            <div style="display:flex;flex-direction:column;gap:2px;">
              <span style="font-family:var(--cf-font-display);font-weight:600;font-size:18px;line-height:22px;color:var(--cf-ink);">Transfer</span>
              <span style="font-family:var(--cf-font-body);font-size:12px;line-height:16px;color:var(--cf-muted);">antar dompet</span>
            </div>
          </button>
        </div>

        <button type="button" id="cfQuickPickAI" class="cf-qp-ai-card">
          <div class="cf-qp-ai-left">
            <span class="cf-qp-ai-icon">
              <span class="material-symbols-outlined" style="font-size:20px;" aria-hidden="true">auto_awesome</span>
            </span>
            <div style="display:flex;flex-direction:column;gap:2px;min-width:0;text-align:left;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-family:var(--cf-font-display);font-weight:600;font-size:18px;line-height:22px;color:var(--cf-ink);">Tambah dengan AI</span>
                <span class="cf-qp-ai-badge">AI</span>
              </div>
              <span style="font-family:var(--cf-font-body);font-size:12px;line-height:16px;color:var(--cf-muted);">ketik bebas atau tempel struk, otomatis tercatat</span>
            </div>
          </div>
          <span class="material-symbols-outlined cf-qp-ai-arrow" style="font-size:18px;" aria-hidden="true">arrow_forward</span>
        </button>

        <div class="cfd-qp-foot" style="justify-content:flex-end;">
          <button type="button" id="cfQuickPickCancel" class="cfm-qp-cancel">Batal</button>
        </div>
      </section>`;
    document.body.appendChild(wrap);

    const backdrop = document.getElementById("cfQuickPickBackdrop");
    const cancelBtn = document.getElementById("cfQuickPickCancel");
    const closeBtn = document.getElementById("cfQuickPickClose");
    if (backdrop) backdrop.addEventListener("click", close);
    if (cancelBtn) cancelBtn.addEventListener("click", close);
    if (closeBtn) closeBtn.addEventListener("click", close);

    wrap.querySelectorAll("[data-pick-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedType = btn.getAttribute("data-pick-type") || "expense";
        close();
        if (typeof window.openAddTransaction === "function") {
          window.openAddTransaction(pickedType);
        }
      });
    });

    const aiPickBtn = document.getElementById("cfQuickPickAI");
    if (aiPickBtn) {
      aiPickBtn.addEventListener("click", () => {
        close();
        if (typeof window.openAddWithAI === "function") {
          window.openAddWithAI();
        }
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && _open) close();
    });
  }

  function open() {
    if (window.ProfileDrawer) window.ProfileDrawer.close();
    ensureDOM();
    _open = true;
    const backdrop = document.getElementById("cfQuickPickBackdrop");
    const sheet = document.getElementById("cfQuickPickSheet");
    if (!backdrop || !sheet) return;
    sheet.classList.add("is-visible");
    requestAnimationFrame(() => {
      backdrop.classList.add("is-open");
      sheet.classList.add("is-open");
    });
  }

  function close() {
    if (!_open) return;
    _open = false;
    const backdrop = document.getElementById("cfQuickPickBackdrop");
    const sheet = document.getElementById("cfQuickPickSheet");
    if (backdrop) backdrop.classList.remove("is-open");
    if (sheet) sheet.classList.remove("is-open");
    setTimeout(() => {
      if (!_open && sheet) sheet.classList.remove("is-visible");
    }, 220);
  }

  return { open, close };
})();
window.QuickPickSheet = QuickPickSheet;

