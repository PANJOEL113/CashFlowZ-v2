import { db } from "./firebase-config.js?v=58";
import {
  doc, getDoc, setDoc, updateDoc, onSnapshot,
  collection, query, orderBy, getDocs, deleteDoc, writeBatch,
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js";

function userDocRef(username) { return doc(db, "users", username); }
function txCollRef(username) { return collection(db, "users", username, "transactions"); }
function txDocRef(username, id) { return doc(db, "users", username, "transactions", id); }

async function ensureUserDoc(username, defaults) {
  const ref = userDocRef(username);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, defaults);
    return { ...defaults };
  }
  return snap.data();
}

async function patchUserDoc(username, patch) {
  await updateDoc(userDocRef(username), patch);
}

function subscribeUserDoc(username, onChange, onError) {
  return onSnapshot(userDocRef(username), (snap) => {
    if (snap.exists()) onChange(snap.data());
  }, (err) => {
    console.error("[Firestore] user doc listener error:", err);
    if (onError) onError(err);
  });
}

function subscribeTransactions(username, onChange, onError) {
  const q = query(txCollRef(username), orderBy("date", "desc"));
  return onSnapshot(q, (snap) => {
    onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }, (err) => {
    console.error("[Firestore] transactions listener error:", err);
    if (onError) onError(err);
  });
}

async function setTransactionDoc(username, tx) {
  await setDoc(txDocRef(username, tx.id), tx);
  return tx;
}

async function updateTransactionDoc(username, id, patch) {
  await updateDoc(txDocRef(username, id), patch);
}

async function deleteTransactionDoc(username, id) {
  await deleteDoc(txDocRef(username, id));
}

// Used by the "Impor" (restore-from-backup) feature: writes the user doc and
// all incoming transactions in awaited batches FIRST, then deletes stale old
// transactions that are not in the backup so a mid-import failure never wipes
// existing data before new data is stored.
const _importLocks = {};
async function replaceAllData(username, data) {
  if (_importLocks[username]) {
    throw new Error("Impor sedang berjalan untuk akun ini.");
  }
  _importLocks[username] = true;

  try {
    const { transactions, ...docFields } = data;
    const existing = await getDocs(txCollRef(username));
    const incoming = (transactions || []).map((tx, idx) => ({
      ...tx,
      id: tx.id || ("tx_imp_" + Date.now() + "_" + idx),
    }));
    const incomingIds = new Set(incoming.map((tx) => tx.id));

    const BATCH_LIMIT = 450;
    let batch = writeBatch(db);
    let ops = 0;

    const flushBatch = async () => {
      if (ops === 0) return;
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    };

    // 1) Write user doc + all incoming transactions first
    batch.set(userDocRef(username), docFields);
    ops++;

    for (const tx of incoming) {
      if (ops >= BATCH_LIMIT) await flushBatch();
      batch.set(txDocRef(username, tx.id), tx);
      ops++;
    }
    await flushBatch();

    // 2) Delete only stale transactions absent from the imported backup
    for (const d of existing.docs) {
      if (incomingIds.has(d.id)) continue;
      if (ops >= BATCH_LIMIT) await flushBatch();
      batch.delete(d.ref);
      ops++;
    }
    await flushBatch();
  } finally {
    delete _importLocks[username];
  }
}

window.FBStore = {
  ensureUserDoc, patchUserDoc,
  subscribeUserDoc, subscribeTransactions,
  setTransactionDoc, updateTransactionDoc, deleteTransactionDoc,
  replaceAllData,
};
