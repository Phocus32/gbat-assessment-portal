import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Camera } from "@capacitor/camera";
import { Preferences } from "@capacitor/preferences";
import { PushNotifications } from "@capacitor/push-notifications";
import { SecureStoragePlugin } from "capacitor-secure-storage-plugin";
import { NativeBiometric } from "@capgo/capacitor-native-biometric";

const AUTH_KEY = "lc.secure.auth.v1";
const DEVICE_ID_KEY = "lc.device.id";
const TOKEN_KEY = "lc.push.token";

const info = { native: Capacitor.isNativePlatform(), platform: Capacitor.getPlatform() };
const native = info.native;
const secure = native ? SecureStoragePlugin : null;
let autoLoginActive = false;

function json(response) {
  return response.json().catch(() => ({}));
}

function apiPost(path, body) {
  return fetch(`/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
    credentials: "same-origin",
    body: JSON.stringify(body || {})
  });
}

async function getAuthState() {
  if (!secure) return null;
  try {
    const result = await secure.get({ key: AUTH_KEY });
    if (!result || !result.value) return null;
    const value = JSON.parse(result.value);
    return value && value.username && value.password ? value : null;
  } catch {
    return null;
  }
}

async function setAuthState(state) {
  if (!secure) return;
  const { username, password, userId, name, role } = state || {};
  if (!username || !password) return;
  await secure.set({
    key: AUTH_KEY,
    value: JSON.stringify({ username, password, userId, name, role, savedAt: Date.now() })
  });
}

async function clearAuthState() {
  if (!secure) return;
  try {
    await secure.remove({ key: AUTH_KEY });
  } catch {}
}

async function availableBiometric() {
  if (!native) return { available: false, reason: "Not available on the web." };
  try {
    const result = await NativeBiometric.isAvailable({ useFallback: true });
    return {
      available: result && result.isAvailable === true,
      reason: result && result.isAvailable === true ? "" : "Biometric unlock is not set up on this device."
    };
  } catch (error) {
    return { available: false, reason: error?.message || "Biometrics unavailable." };
  }
}

async function verifyBiometric(auth = null) {
  const identity = auth || await getAuthState();
  if (!identity) return { ok: false, reason: "Enable biometric unlock first." };
  try {
    await NativeBiometric.verifyIdentity({
      reason: "Unlock your Learners Connect account",
      title: "Biometric unlock",
      subtitle: `Signing in as ${identity.username}`,
      description: "Verify it is you to continue.",
      useFallback: true,
      maxAttempts: 3
    });
    return { ok: true, auth: identity };
  } catch (error) {
    const message = error?.message || "";
    const cancelled = /cancel/i.test(message);
    return {
      ok: false,
      cancelled,
      reason: cancelled ? "" : (message || "Biometric verification failed.")
    };
  }
}

async function loginWithPassword(username, password, save = false) {
  const response = await apiPost("/auth/login", { username, password });
  if (!response.ok) {
    const payload = await json(response);
    return { ok: false, status: response.status, reason: payload.error || "Sign-in failed." };
  }
  const payload = await json(response);
  if (save) await setAuthState({ ...(payload.user || {}), username, password });
  return { ok: true, user: payload.user || null };
}

async function autoLogin() {
  if (!native) return { ok: false };
  const auth = await getAuthState();
  if (!auth) return { ok: false };
  // A saved sign-in is only restored through biometric verification. If the
  // device no longer supports it, leave the user on the normal sign-in screen.
  if (!(await availableBiometric()).available) return { ok: false };
  const verified = await verifyBiometric(auth);
  if (!verified.ok) return { ok: false, reason: verified.reason };
  autoLoginActive = true;
  try {
    const result = await loginWithPassword(auth.username, auth.password, false);
    if (!result.ok && result.status === 401) await clearAuthState();
    return result;
  } finally {
    autoLoginActive = false;
  }
}

async function promptCredentials() {
  const existing = await getAuthState();
  const username = window.prompt("Username", existing?.username || "")?.trim();
  if (!username) return null;
  const password = window.prompt("Password");
  if (!password) return null;
  return { username, password };
}

async function enableBiometric() {
  const availability = await availableBiometric();
  if (!availability.available) return { ok: false, reason: "Biometric unlock is not available on this device." };
  let credentials = await getAuthState();
  if (!credentials) {
    credentials = await promptCredentials();
    if (!credentials) return { ok: false, reason: "Credentials are required to enable biometric unlock." };
    const check = await loginWithPassword(credentials.username, credentials.password, false);
    if (!check.ok) return check;
  }
  const verified = await verifyBiometric(credentials);
  if (!verified.ok) return verified;
  await setAuthState(credentials);
  return { ok: true };
}

async function deviceId() {
  const stored = await Preferences.get({ key: DEVICE_ID_KEY });
  if (stored.value) return stored.value;
  const generated = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  await Preferences.set({ key: DEVICE_ID_KEY, value: generated });
  return generated;
}

async function registerPushToken(token) {
  if (!native || !token) return;
  const me = await fetch("/api/auth/me", { credentials: "same-origin" }).then(json).catch(() => ({}));
  if (!me.user) return;
  await apiPost("/mobile/push-token", {
    token,
    deviceId: await deviceId(),
    userId: me.user.id,
    platform: info.platform
  });
}

function bindPush() {
  if (!native) return;
  PushNotifications.addListener("registration", async ({ value }) => {
    await Preferences.set({ key: TOKEN_KEY, value: value });
    await registerPushToken(value).catch(error => console.warn("Push token upload failed", error));
  });
  PushNotifications.addListener("registrationError", error => console.warn("Push registration failed", error));
  PushNotifications.addListener("pushNotificationReceived", notification => {
    if (window.LearnersConnectToast) window.LearnersConnectToast(notification.body || notification.title || "New notification");
  });
  PushNotifications.addListener("pushNotificationActionPerformed", () => window.focus());
  (async () => {
    try {
      await PushNotifications.createChannel({
        id: "learners_connect",
        name: "Learners Connect",
        description: "Quiz, announcement and result notifications",
        importance: 5,
        visibility: 0,
        vibration: true,
        lights: true
      });
      const permission = await PushNotifications.requestPermissions();
      if (permission.display === "granted") await PushNotifications.register();
    } catch (error) {
      console.warn("Push permission failed", error);
    }
  })();
}

function toast(message, kind = "info") {
  const root = document.getElementById("toasts");
  if (!root) return;
  const node = document.createElement("div");
  node.className = `toast ${kind === "error" ? "error" : ""}`;
  node.textContent = message;
  root.appendChild(node);
  setTimeout(() => node.remove(), 5000);
}

window.LearnersConnectToast = toast;

function addMobileControls() {
  if (!native) return;
  const topbar = document.querySelector(".topbar-inner");
  if (!topbar) {
    const stale = document.getElementById("lc-mobile-controls");
    if (stale) stale.remove();
    return;
  }
  if (document.getElementById("lc-mobile-controls")) return;
  const roleText = (document.querySelector(".topbar-user .user-meta span")?.textContent || "").toLowerCase();
  const canUpload = roleText.includes("teacher") || roleText.includes("admin");
  const controls = document.createElement("div");
  controls.id = "lc-mobile-controls";
  controls.className = "lc-mobile-controls";
  controls.innerHTML = `
    ${canUpload ? '<button type="button" id="lc-mobile-camera" aria-label="Take photo">Camera</button>' : ""}
    <button type="button" id="lc-mobile-unlock" aria-label="Set up biometric unlock">Biometric</button>
    <button type="button" id="lc-mobile-signout" aria-label="Sign out">Sign out</button>
  `;
  document.body.appendChild(controls);

  document.getElementById("lc-mobile-camera")?.addEventListener("click", async () => {
    try {
      const photo = await Camera.getPhoto({ quality: 80, resultType: "dataUrl", source: "camera" });
      window.__lcMobilePhoto = photo.dataUrl;
      const input = document.querySelector('form[data-form="create-material"] input[type="file"]');
      if (input && photo.dataUrl) {
        const blob = await fetch(photo.dataUrl).then(response => response.blob());
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        toast("Photo attached to the material upload.");
      } else {
        toast("Photo captured. Open the materials form to attach a file.");
      }
    } catch (error) {
      if (!String(error?.message || "").toLowerCase().includes("cancel")) toast(error.message || "Camera unavailable.", "error");
    }
  });

  document.getElementById("lc-mobile-unlock").addEventListener("click", async () => {
    const result = await enableBiometric();
    if (result.ok) toast("Biometric unlock enabled.");
    else if (!result.cancelled) toast(result.reason || "Biometric unlock could not be enabled.", "error");
  });

  document.getElementById("lc-mobile-signout").addEventListener("click", async () => {
    const savedToken = (await Preferences.get({ key: TOKEN_KEY })).value;
    if (savedToken) {
      await fetch(`/api/mobile/push-token?token=${encodeURIComponent(savedToken)}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        credentials: "same-origin"
      }).catch(() => {});
      await Preferences.remove({ key: TOKEN_KEY });
    }
    await clearAuthState();
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "X-Requested-With": "XMLHttpRequest" },
      credentials: "same-origin"
    });
    window.location.reload();
  });
}

async function boot() {
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/sw.js").catch(error => console.warn("Offline shell unavailable", error));
  }

  if (native) {
    document.body.classList.add("lc-native");
    App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) window.dispatchEvent(new CustomEvent("lc:resume"));
    });
    App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else App.exitApp();
    });
    bindPush();
    new MutationObserver(addMobileControls).observe(document.documentElement, { childList: true, subtree: true });
    addMobileControls();
    const auth = await getAuthState();
    if (auth) {
      const loggedIn = await fetch("/api/auth/me", { credentials: "same-origin" }).then(r => r.ok).catch(() => false);
      if (!loggedIn) {
        const result = await autoLogin();
        if (result.ok) window.location.reload();
        else if (result.reason) toast(result.reason, "error");
      }
    }
  }

  // Intercept normal web sign-in so users can opt into secure native unlock.
  // Credentials are only persisted after the server accepts the sign-in.
  let pendingLogin = null;
  document.addEventListener("submit", event => {
    const form = event.target;
    if (!native || !form || form.dataset.form !== "login") return;
    const data = new FormData(form);
    const username = String(data.get("username") || "").trim();
    const password = String(data.get("password") || "");
    if (!username || !password) return;
    pendingLogin = window.confirm("Save this sign-in for biometric unlock on this device?")
      ? { username, password }
      : null;
  }, true);

  if (native) {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input && input.url;
      const isLogout = Boolean(url && url.includes("/api/auth/logout"));

      if (isLogout) {
        const savedToken = (await Preferences.get({ key: TOKEN_KEY })).value;
        if (savedToken) {
          await nativeFetch(`/api/mobile/push-token?token=${encodeURIComponent(savedToken)}`, {
            method: "DELETE",
            headers: { "X-Requested-With": "XMLHttpRequest" },
            credentials: "same-origin"
          }).catch(() => {});
          await Preferences.remove({ key: TOKEN_KEY });
        }
      }

      const response = await nativeFetch(input, init);

      if (response.ok && isLogout) await clearAuthState();

      if (pendingLogin && url && url.includes("/api/auth/login")) {
        if (response.ok) {
          const payload = await response.clone().json().catch(() => ({}));
          await setAuthState({ ...(payload.user || {}), ...pendingLogin });
        }
        pendingLogin = null;
      } else if (!autoLoginActive && response.ok && url && url.includes("/api/auth/login")) {
        // The user declined biometric save, so never keep a previous account.
        await clearAuthState();
      }

      if (response.ok && url && url.includes("/api/auth/login")) {
        const savedToken = (await Preferences.get({ key: TOKEN_KEY })).value;
        if (savedToken) registerPushToken(savedToken).catch(() => {});
      }
      if (response.ok && url && url.includes("/api/auth/change-password")) {
        const saved = await getAuthState();
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
        if (saved && body && body.newPassword) {
          await setAuthState({ ...saved, password: body.newPassword });
        }
      }
      return response;
    };
  }

  Object.defineProperty(window, "LearnersConnectMobile", {
    value: Object.freeze({
      info,
      getAuthState,
      setAuthState,
      clearAuthState,
      availableBiometric,
      verifyBiometric,
      enableBiometric,
      loginWithPassword,
      autoLogin,
      apiPost,
      toast
    }),
    configurable: false
  });
}

boot();
