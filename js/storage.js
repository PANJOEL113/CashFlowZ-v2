const DataStore = (function () {
  const cache = {};   // username -> full data object (same shape as before)
  const subs = {};    // username -> { unsubDoc, unsubTx }
  const ready = {};   // username -> Promise<data>, resolved once first synced
  const userEmails = {}; // username -> email, persisted from first initUser call

  function defaultData(username, email) {
    return {
      profile: {
        name: (email || "").split("@")[0] || "User",
        email: email || "",
        photo: null,
      },
      accounts: [],
      categories: { income: [], expense: [] },
      subcategories: {},
      settings: { theme: "light" },
      savingsTargets: [],
      merchants: [],
    };
  }

  // Activity log writing disabled (legacy field in Firestore is left untouched).
  function addActivityLog() { return Promise.resolve(); }
  function getActivityLogs(username) {
    return getAll(username).then((d) => d.activityLog || []);
  }

  let _lastErrorTime = 0;
  let _wasDisconnected = false;

  function handleListenerError(err) {
    const now = Date.now();
    if (now - _lastErrorTime < 10000) return;
    _lastErrorTime = now;
    _wasDisconnected = true;

    if (!err || err.code === "unavailable" || err.code === "failed-precondition" || err.code === "resource-exhausted") {
      Toast.error("Koneksi terputus. Data mungkin tidak ter-update.");
    } else if (err.code === "permission-denied") {
      Toast.error("Akses data ditolak. Coba login ulang.");
    } else {
      Toast.error("Sinkronisasi data gagal. Periksa koneksi Anda.");
    }
  }

  let _notifyTimer = null;
  function notifyIfActive(username) {
    if (typeof currentSession === "undefined" || !currentSession || currentSession.username !== username) return;
    if (_notifyTimer) clearTimeout(_notifyTimer);
    _notifyTimer = setTimeout(() => {
      _notifyTimer = null;
      if (typeof currentSession !== "undefined" && currentSession && currentSession.username === username) {
        if (typeof renderRoute === "function") {
          try { renderRoute(); } catch (e) { /* view not ready yet, ignore */ }
        }
      }
    }, 50);
  }

  function initUser(username, email) {
    if (ready[username]) return ready[username];
    if (email) userEmails[username] = email;
    const userEmail = email || userEmails[username] || "";

    cache[username] = { ...defaultData(username, userEmail), transactions: [] };

    ready[username] = window.FBStore.ensureUserDoc(username, defaultData(username, userEmail)).then((docData) => {
      cache[username] = { ...cache[username], ...docData };
      let firstDocSnap = true;
      let firstTxResolved = false;

      return new Promise((resolve) => {
        const finishInit = () => {
          if (!firstTxResolved) {
            firstTxResolved = true;
            resolve(cache[username]);
          }
        };

        subs[username] = {
          unsubDoc: window.FBStore.subscribeUserDoc(username, (data) => {
            if (_wasDisconnected) { _wasDisconnected = false; Toast.success("Tersambung kembali."); }
            cache[username] = { ...cache[username], ...data };
            if (firstDocSnap) { firstDocSnap = false; return; }
            notifyIfActive(username);
          }, handleListenerError),
          unsubTx: window.FBStore.subscribeTransactions(username, (txs) => {
            if (_wasDisconnected) { _wasDisconnected = false; Toast.success("Tersambung kembali."); }
            const wasInit = !firstTxResolved;
            cache[username].transactions = txs;
            finishInit();
            if (!wasInit) notifyIfActive(username);
          }, (err) => {
            handleListenerError(err);
            finishInit();
          }),
        };

        // Fallback so offline / slow listener never blocks initUser indefinitely
        setTimeout(finishInit, 1500);
      });
    }).catch((err) => {
      console.warn("[Storage] initUser error — using local cache:", err);
      Toast.error("Gagal sinkronisasi. Data mungkin tidak real-time.");
      return cache[username];
    });

    return ready[username];
  }

  // Call on logout to detach real-time listeners and drop the cache.
  function stopSync(username) {
    if (subs[username]) {
      subs[username].unsubDoc && subs[username].unsubDoc();
      subs[username].unsubTx && subs[username].unsubTx();
    }
    delete subs[username];
    delete ready[username];
    delete cache[username];
  }

  function getAll(username) { return initUser(username).then(() => cache[username]); }

  // Patches the main user doc both in the local cache (so callers chained
  // with .then() see the new value immediately) and in Firestore.
  function patchDoc(username, fields) {
    return window.FBStore.patchUserDoc(username, fields).then(() => {
      cache[username] = { ...cache[username], ...fields };
      return cache[username];
    }).catch((err) => {
      console.error('[Storage] patchDoc failed:', err);
      throw err;
    });
  }

  // ---------------- Accounts ----------------
  function getAccounts(username) { return getAll(username).then((d) => d.accounts); }
  function addAccount(username, account) {
    return getAll(username).then((d) => patchDoc(username, { accounts: [...d.accounts, account] }));
  }
  function updateAccount(username, id, patch) {
    return getAll(username).then((d) =>
      patchDoc(username, {
        accounts: d.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      })
    );
  }
  function deleteAccounts(username, ids) {
    return getAll(username).then((d) => {
      const toRemoveTx = d.transactions.filter(
        (t) => ids.includes(t.accountId) || ids.includes(t.fromAccountId) || ids.includes(t.toAccountId)
      );
      return patchDoc(username, { accounts: d.accounts.filter((a) => !ids.includes(a.id)) }).then(() =>
        Promise.all(toRemoveTx.map((t) => window.FBStore.deleteTransactionDoc(username, t.id))).then(() => {
          cache[username].transactions = cache[username].transactions.filter((t) => !toRemoveTx.some((r) => r.id === t.id));
        })
      );
    });
  }

  // ---------------- Usage frequency (for sorting) ----------------
  function getAccountUsage(username) {
    return getAll(username).then((d) => {
      const usage = {};
      (d.transactions || []).forEach((t) => {
        if (t.accountId) usage[t.accountId] = (usage[t.accountId] || 0) + 1;
        if (t.fromAccountId) usage[t.fromAccountId] = (usage[t.fromAccountId] || 0) + 1;
        if (t.toAccountId) usage[t.toAccountId] = (usage[t.toAccountId] || 0) + 1;
      });
      return usage;
    });
  }

  function getCategoryUsage(username) {
    return getAll(username).then((d) => {
      const usage = {};
      (d.transactions || []).forEach((t) => {
        if (t.categoryId) usage[t.categoryId] = (usage[t.categoryId] || 0) + 1;
      });
      return usage;
    });
  }

  // ---------------- Categories ----------------
  function getCategories(username) { return getAll(username).then((d) => d.categories); }
  function addCategory(username, type, category) {
    return getAll(username).then((d) => patchDoc(username, {
      categories: { ...d.categories, [type]: [...d.categories[type], category] },
    }));
  }
  function updateCategory(username, type, id, patch) {
    return getAll(username).then((d) =>
      patchDoc(username, {
        categories: { ...d.categories, [type]: d.categories[type].map((c) => (c.id === id ? { ...c, ...patch } : c)) },
      })
    );
  }
  function deleteCategories(username, type, ids) {
    return getAll(username).then((d) =>
      patchDoc(username, {
        categories: { ...d.categories, [type]: d.categories[type].filter((c) => !ids.includes(c.id)) },
      })
    );
  }

  // ---------------- Subcategories ----------------
  function getSubcategories(username) { return getAll(username).then((d) => d.subcategories || {}); }
  function addSubcategory(username, categoryId, subcategory) {
    return getAll(username).then((d) => {
      const subcategories = { ...(d.subcategories || {}) };
      subcategories[categoryId] = [...(subcategories[categoryId] || []), subcategory];
      return patchDoc(username, { subcategories });
    });
  }
  function deleteSubcategory(username, categoryId, subcategoryId) {
    return getAll(username).then((d) => {
      const subs = d.subcategories[categoryId] || [];
      const subcategories = { ...(d.subcategories || {}) };
      subcategories[categoryId] = subs.filter((s) => s.id !== subcategoryId);
      return patchDoc(username, { subcategories });
    });
  }
  function updateSubcategory(username, categoryId, subcategoryId, updates) {
    return getAll(username).then((d) => {
      const subs = d.subcategories[categoryId] || [];
      const subcategories = { ...(d.subcategories || {}) };
      subcategories[categoryId] = subs.map((s) => s.id === subcategoryId ? { ...s, ...updates } : s);
      return patchDoc(username, { subcategories });
    });
  }

  // Menunggu Firestore listener update cache. Dipanggil setelah write
  // untuk memastikan cache sudah sinkron sebelum Promise resolve.
  function waitForListener(username, checkFn, timeoutMs) {
    timeoutMs = timeoutMs || 4000;
    return new Promise((resolve) => {
      if (checkFn()) { resolve(true); return; }
      const start = Date.now();
      function poll() {
        if (checkFn()) { resolve(true); return; }
        if (Date.now() - start >= timeoutMs) { resolve(false); return; }
        setTimeout(poll, 20);
      }
      setTimeout(poll, 20);
    });
  }

  // ---------------- Transactions ----------------
  function getTransactions(username) {
    return getAll(username).then((d) => d.transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date)));
  }
  function addTransaction(username, tx) {
    tx.id = tx.id || generateId("tx");
    const now = new Date().toISOString();
    if (!tx.createdAt) tx.createdAt = now;
    tx.updatedAt = now;
    tx.syncStatus = tx.syncStatus || (navigator.onLine ? "synced" : "pending");
    return getAll(username).then(() => {
      if (!navigator.onLine) {
        cache[username].transactions = [tx, ...cache[username].transactions];
        SyncQueue.add({ type: "addTransaction", username, data: tx });
        notifyIfActive(username);
        return cache[username];
      }
      return window.FBStore.setTransactionDoc(username, tx).then(() => {
        return waitForListener(username, () =>
          cache[username].transactions.some(t => t.id === tx.id)
        ).then((confirmed) => {
          if (!confirmed) {
            cache[username].transactions = [tx, ...cache[username].transactions];
            notifyIfActive(username);
          }
          return cache[username];
        });
      }).catch((err) => {
        console.error('[Storage] addTransaction failed:', err);
        throw err;
      });
    });
  }
  function updateTransaction(username, id, patch) {
    patch = { ...patch, updatedAt: new Date().toISOString(), syncStatus: navigator.onLine ? "synced" : "pending" };
    return getAll(username).then(() => {
      const t = cache[username].transactions.find(tx => tx.id === id);
      if (!navigator.onLine) {
        if (t) cache[username].transactions = cache[username].transactions.map((tx) => tx.id === id ? { ...tx, ...patch } : tx);
        SyncQueue.add({ type: "updateTransaction", username, data: { id, patch } });
        notifyIfActive(username);
        return cache[username];
      }
      return window.FBStore.updateTransactionDoc(username, id, patch).then(() => {
        return waitForListener(username, () => {
          const tx = cache[username].transactions.find(t => t.id === id);
          if (!tx) return false;
          return Object.keys(patch).every(k => tx[k] === patch[k]);
        }).then((confirmed) => {
          if (!confirmed && t) {
            cache[username].transactions = cache[username].transactions.map(tx => tx.id === id ? { ...tx, ...patch } : tx);
            notifyIfActive(username);
          }
          return cache[username];
        });
      }).catch((err) => {
        console.error('[Storage] updateTransaction failed:', err);
        throw err;
      });
    });
  }
  function deleteTransaction(username, id) {
    return getAll(username).then(() => {
      if (!navigator.onLine) {
        cache[username].transactions = cache[username].transactions.filter(tx => tx.id !== id);
        SyncQueue.add({ type: "deleteTransaction", username, data: { id } });
        notifyIfActive(username);
        return cache[username];
      }
      return window.FBStore.deleteTransactionDoc(username, id).then(() => {
        return waitForListener(username, () =>
          !cache[username].transactions.some(t => t.id === id)
        ).then((confirmed) => {
          if (!confirmed) {
            cache[username].transactions = cache[username].transactions.filter(tx => tx.id !== id);
            notifyIfActive(username);
          }
          return cache[username];
        });
      }).catch((err) => {
        console.error('[Storage] deleteTransaction failed:', err);
        throw err;
      });
    });
  }

  // Balance = initial balance + every transaction affecting the account.
  function computeAccountBalance(transactions, account) {
    let bal = Number(account.initialBalance) || 0;
    (transactions || []).forEach((t) => {
      if (t.type === "income" && t.accountId === account.id) bal += t.amount;
      else if (t.type === "expense" && t.accountId === account.id) bal -= t.amount;
      else if (t.type === "transfer") {
        if (t.fromAccountId === account.id) bal -= t.amount;
        if (t.toAccountId === account.id) bal += t.amount;
      }
    });
    return bal;
  }

  // Savings balance = initial currentAmount + deposits (toSavingsId) - withdrawals (fromSavingsId).
  function computeSavingsBalance(transactions, target) {
    let saved = Number(target.currentAmount) || 0;
    (transactions || []).forEach((t) => {
      if (t.type === "transfer") {
        if (t.toSavingsId === target.id) saved += t.amount;
        if (t.fromSavingsId === target.id) saved -= t.amount;
      }
    });
    return saved;
  }

  // Exact net effect of a single transaction on combined wealth (Accounts + SavingsTargets).
  // Internal transfers between active accounts and/or active savings targets net to 0.
  function computeTxWealthDelta(t, accountIdsSet, savingsIdsSet) {
    if (t.type === "income") return accountIdsSet.has(t.accountId) ? t.amount : 0;
    if (t.type === "expense") return accountIdsSet.has(t.accountId) ? -t.amount : 0;
    if (t.type === "transfer") {
      let delta = 0;
      if (t.toAccountId && accountIdsSet.has(t.toAccountId)) delta += t.amount;
      if (t.toSavingsId && savingsIdsSet.has(t.toSavingsId)) delta += t.amount;
      if (t.fromAccountId && accountIdsSet.has(t.fromAccountId)) delta -= t.amount;
      if (t.fromSavingsId && savingsIdsSet.has(t.fromSavingsId)) delta -= t.amount;
      return delta;
    }
    return 0;
  }

  function computeTotalWealth(transactions, accounts, savingsTargets) {
    const dompet = (accounts || []).reduce((sum, a) => sum + computeAccountBalance(transactions, a), 0);
    const tabungan = (savingsTargets || []).reduce((sum, s) => sum + computeSavingsBalance(transactions, s), 0);
    return { dompet, tabungan, total: dompet + tabungan };
  }

  // ---------------- Profile ----------------
  function getProfile(username) { return getAll(username).then((d) => d.profile); }
  function saveProfile(username, patch) {
    return getAll(username).then((d) => patchDoc(username, { profile: { ...d.profile, ...patch } }));
  }

  // ---------------- Settings ----------------
  function getSettings(username) { return getAll(username).then((d) => d.settings || { theme: "light" }); }
  function saveSettings(username, patch) {
    return getAll(username).then((d) => patchDoc(username, { settings: { ...(d.settings || {}), ...patch } }));
  }

  // ---------------- Savings Targets ----------------
  function getSavingsTargets(username) { return getAll(username).then((d) => d.savingsTargets || []); }
  function addSavingsTarget(username, target) {
    return getAll(username).then((d) => patchDoc(username, { savingsTargets: [...(d.savingsTargets || []), target] }));
  }
  function updateSavingsTarget(username, id, patch) {
    return getAll(username).then((d) =>
      patchDoc(username, {
        savingsTargets: (d.savingsTargets || []).map((s) => (s.id === id ? { ...s, ...patch } : s)),
      })
    );
  }
  function deleteSavingsTargets(username, ids) {
    return getAll(username).then((d) =>
      patchDoc(username, {
        savingsTargets: (d.savingsTargets || []).filter((s) => !ids.includes(s.id)),
      })
    );
  }

  // ---------------- Legacy Merchants (read-only compatibility) ----------------
  function getMerchants(username) { return getAll(username).then((d) => d.merchants || []); }

  // ---------------- Restore from backup (Impor) ----------------
  // Replaces the whole user doc + transactions subcollection in Firestore.
  function restoreAll(username, data) {
    return window.FBStore.replaceAllData(username, data).then(() => {
      cache[username] = { ...defaultData(username), ...data };
      return cache[username];
    });
  }

  return {
    initUser, getAll, stopSync, restoreAll,
    getAccounts, addAccount, updateAccount, deleteAccounts, getAccountUsage, getCategoryUsage,
    getCategories, addCategory, updateCategory, deleteCategories,
    getSubcategories, addSubcategory, updateSubcategory, deleteSubcategory,
    getTransactions, addTransaction, updateTransaction, deleteTransaction,
    computeAccountBalance, computeSavingsBalance, computeTxWealthDelta, computeTotalWealth,
    getProfile, saveProfile,
    getSettings, saveSettings,
    getSavingsTargets, addSavingsTarget, updateSavingsTarget, deleteSavingsTargets,
    getMerchants,
    addActivityLog, getActivityLogs,
  };
})();

// Session cache mirroring Firebase Auth persistence:
// - remember !== false ("Ingat Saya") -> localStorage (survives closing browser / PWA)
// - remember === false -> sessionStorage (cleared when browser/PWA closes)
const SessionStore = {
  KEY: "finance_session",
  set(username, remember = true) {
    const raw = JSON.stringify({ username, remember: remember !== false, loginAt: Date.now() });
    if (remember === false) {
      localStorage.removeItem(this.KEY);
      sessionStorage.setItem(this.KEY, raw);
    } else {
      sessionStorage.removeItem(this.KEY);
      localStorage.setItem(this.KEY, raw);
    }
  },
  get() {
    const raw = sessionStorage.getItem(this.KEY) || localStorage.getItem(this.KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  },
  clear() {
    sessionStorage.removeItem(this.KEY);
    localStorage.removeItem(this.KEY);
  },
};
