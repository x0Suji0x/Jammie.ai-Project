// analytics.js — owned by shourya (feat/share)
// contract: window.track(name, data)

(function () {
  // google analytics 4. paste the measurement id from analytics.google.com
  // (admin > data streams > web). nothing loads while it is the placeholder.
  var GA_ID = "G-TCWSLD2306";

  // Friend URLs contain the ad brief in a query parameter. Report only the
  // page path and known attribution markers to Google Analytics.
  function analyticsLocation() {
    var url = new URL(window.location.href);
    var isShare = url.searchParams.get("ref") === "share";
    url.search = isShare ? "ref=share" : "";
    url.hash = "";
    return url.href;
  }

  function analyticsReferrer() {
    if (!document.referrer) return "";
    try { return new URL(document.referrer).origin + "/"; } catch (_) { return ""; }
  }

  if (/^G-[A-Z0-9]{6,}$/.test(GA_ID) && GA_ID !== "G-XXXXXXXXXX") {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA_ID, {
      page_location: analyticsLocation(),
      page_referrer: analyticsReferrer()
    });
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
        window.gtag("event", name, Object.assign({}, props, {
          page_location: analyticsLocation(),
          page_referrer: analyticsReferrer()
        }));
      }
      if (window.posthog && typeof window.posthog.capture === "function") {
        window.posthog.capture(name, props);
      }
    } catch (_) {
      // Never break user flow if tracking fails or is blocked.
    }
  };
})();
