/* Learners Connect install helper.
 * Lets people install the portal as a web app from their browser instead of
 * downloading an APK. It never touches private data; it only asks the browser
 * to show its own install prompt or explains the manual Add to Home Screen
 * steps on iOS.
 */
(function () {
  "use strict";

  var BANNER_ID = "pwa-install-banner";
  var HELP_ID = "pwa-install-help";
  var DISMISS_KEY = "lc.pwa.install.dismissedAt";
  var DISMISS_DAYS = 7;
  var deferredPrompt = null;

  function isNative() {
    return Boolean(
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === "function" &&
      window.Capacitor.isNativePlatform()
    );
  }

  function isStandalone() {
    try {
      return (
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
        (window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches) ||
        window.navigator.standalone === true
      );
    } catch (error) {
      return false;
    }
  }

  function isIOS() {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  }

  function isIOSSafari() {
    return isIOS() && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);
  }

  function dismissedRecently() {
    try {
      var at = Number(localStorage.getItem(DISMISS_KEY) || 0);
      return at > 0 && Date.now() - at < DISMISS_DAYS * 86400000;
    } catch (error) {
      return false;
    }
  }

  function dismissBanner() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch (error) {}
    hideBanner();
  }

  function hideBanner() {
    var banner = document.getElementById(BANNER_ID);
    if (banner) banner.remove();
    document.body.classList.remove("has-pwa-banner");
  }

  function markBanner() {
    document.body.classList.add("has-pwa-banner");
  }

  function showBanner(mode) {
    if (isNative() || isStandalone() || dismissedRecently()) return;
    if (document.getElementById(BANNER_ID)) return;

    var banner = document.createElement("section");
    banner.id = BANNER_ID;
    banner.className = "pwa-install-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Install Learners Connect");
    banner.innerHTML =
      '<div class="pwa-install-copy">' +
        "<strong>Install Learners Connect</strong>" +
        "<span>" +
          (mode === "ios"
            ? "Add it to your Home Screen for quick, full-screen access."
            : "Add it to your device for quick, full-screen access.") +
        "</span>" +
      "</div>" +
      '<div class="pwa-install-actions">' +
        '<button type="button" class="pwa-install-primary" data-pwa-install>Install</button>' +
        '<button type="button" class="pwa-install-dismiss" data-pwa-dismiss aria-label="Dismiss install prompt">Not now</button>' +
      "</div>";
    document.body.appendChild(banner);
    markBanner();
  }

  function closeHelp() {
    var help = document.getElementById(HELP_ID);
    if (help) help.remove();
  }

  function showHelp() {
    closeHelp();
    var safari = isIOSSafari();
    var steps = safari
      ? [
          "Tap the Share button (the square with an arrow) in Safari.",
          "Scroll down and choose <strong>Add to Home Screen</strong>.",
          "Tap <strong>Add</strong> to place Learners Connect on your Home Screen."
        ]
      : isIOS()
        ? [
            "Open this page in Safari on your iPhone or iPad.",
            "Tap the Share button, then choose <strong>Add to Home Screen</strong>.",
            "Tap <strong>Add</strong> to finish."
          ]
        : [
            "Open your browser menu.",
            "Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.",
            "Confirm to place Learners Connect on your device."
          ];

    var overlay = document.createElement("div");
    overlay.id = HELP_ID;
    overlay.className = "pwa-install-help";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "How to install Learners Connect");
    overlay.innerHTML =
      '<div class="pwa-install-help-card">' +
        "<h2>Install Learners Connect</h2>" +
        "<p>Learners Connect can run like an app without an app store download.</p>" +
        "<ol>" +
          steps.map(function (step) { return "<li>" + step + "</li>"; }).join("") +
        "</ol>" +
        '<button type="button" class="btn btn-primary" data-pwa-close-help>Got it</button>' +
      "</div>";
    document.body.appendChild(overlay);
    var close = overlay.querySelector("[data-pwa-close-help]");
    if (close) close.focus();
  }

  async function promptInstall() {
    if (deferredPrompt) {
      var prompt = deferredPrompt;
      deferredPrompt = null;
      try {
        prompt.prompt();
        var choice = await prompt.userChoice;
        if (choice && choice.outcome === "accepted") {
          hideBanner();
          return true;
        }
        hideBanner();
        return false;
      } catch (error) {
        // Fall back to the manual instructions below.
      }
    }
    showHelp();
    return false;
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("[data-pwa-install]")) {
      event.preventDefault();
      promptInstall();
    } else if (target.closest("[data-pwa-dismiss]")) {
      event.preventDefault();
      dismissBanner();
    } else if (target.closest("[data-pwa-close-help]") || target.id === HELP_ID) {
      event.preventDefault();
      closeHelp();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeHelp();
  });

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    showBanner("prompt");
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    try {
      localStorage.removeItem(DISMISS_KEY);
    } catch (error) {}
    hideBanner();
  });

  window.LearnersConnectPWA = Object.freeze({
    isStandalone: isStandalone,
    canInstall: function () { return Boolean(deferredPrompt); },
    promptInstall: promptInstall,
    showBanner: showBanner
  });

  function init() {
    if (isNative() || isStandalone() || dismissedRecently()) return;
    if (isIOS()) {
      setTimeout(function () { showBanner("ios"); }, 1200);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
