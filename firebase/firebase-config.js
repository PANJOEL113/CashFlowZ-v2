/* ==========================================================================
   FIREBASE CONFIG — app initialization (Modular SDK v9+, loaded as ES module)
   This is the ONLY file that should contain the Firebase project config.
   ========================================================================== */
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBMmr5DBGQxqgnppBjVLeum4bhKpbu1pYU",
  authDomain: "cashflow-92373.firebaseapp.com",
  projectId: "cashflow-92373",
  storageBucket: "cashflow-92373.firebasestorage.app",
  messagingSenderId: "1008000715079",
  appId: "1:1008000715079:web:c6c8ffa2b7e8d1369e6462",
  measurementId: "G-BWHFP0PEVQ",
};

export const firebaseApp = initializeApp(firebaseConfig);

if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

export const appCheck = initializeAppCheck(firebaseApp, {
  provider: new ReCaptchaEnterpriseProvider("6LcvyUUuAAAAAH6cE4K42xBM9zAofv4EnmhMxj66"),
  isTokenAutoRefreshEnabled: true,
});

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

// Analytics ditunda hingga halaman selesai tampil agar tidak membebani startup.
let _analyticsStarted = false;
export function initDeferredAnalytics() {
  if (_analyticsStarted) return;
  _analyticsStarted = true;
  import("https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js")
    .then(({ getAnalytics, isSupported }) =>
      isSupported().then((ok) => { if (ok) getAnalytics(firebaseApp); })
    )
    .catch(() => {});
}
window.initDeferredAnalytics = initDeferredAnalytics;

// Everything else in this app is loaded as classic (non-module) <script>
// tags, so we expose the initialized instances on window for the other
// firebase/*.js modules to import from directly (they import this file),
// while classic scripts (storage.js, auth.js) talk to Firebase only through
// window.FBAuth / window.FBStore defined in the other two files below.
window.__FIREBASE_READY__ = true;
