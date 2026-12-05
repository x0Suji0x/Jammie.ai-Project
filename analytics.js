// analytics.js — owned by shourya (feat/share)
// contract: window.track(name, data)

(function () {
  window.track = function track(name, data) {
    if (!name) return;
    var props = data && typeof data === "object" ? data : undefined;

    try {
      if (typeof window.plausible === "function") {
        window.plausible(name, props ? { props: props } : undefined);
      }
      if (typeof window.gtag === "function") {
        window.gtag("event", name, props || {});
      }
      if (window.posthog && typeof window.posthog.capture === "function") {
        window.posthog.capture(name, props);
      }
    } catch (_) {
      // Never break user flow if tracking fails or is blocked.
    }
  };
})();
