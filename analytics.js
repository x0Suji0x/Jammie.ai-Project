// analytics.js — owned by shourya (feat/share)
// contract: window.track(name, data)

(function () {
  // google analytics 4. paste the measurement id from analytics.google.com
  // (admin > data streams > web). nothing loads while it is the placeholder.
  var GA_ID = "G-TCWSLD2306";

  if (/^G-[A-Z0-9]{6,}$/.test(GA_ID) && GA_ID !== "G-XXXXXXXXXX") {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA_ID);
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
  }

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
