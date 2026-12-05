// share.js — owned by shourya (feat/share)
// contract: window.shareTo(channel, link, message), window.saveCard(canvas), window.WAITLIST

(function () {
  window.WAITLIST =
    "https://jammie.ai/?utm_source=viralhack&utm_campaign=ad-or-nah";

  document.addEventListener("DOMContentLoaded", function () {
    ["waitlist", "friend-waitlist"].forEach(function (id) {
      var wl = document.getElementById(id);
      if (!wl) return;
      wl.href = window.WAITLIST;
    });
  });
  function syncLinkBox(link) {
    var box = document.getElementById("link-box");
    if (!box || !link) return box;
    if ("value" in box) {
      box.value = link;
    } else {
      box.textContent = link;
    }
    box.hidden = false;
    return box;
  }

  function openExternal(url) {
    // "noopener" makes window.open return null even when the tab opened, which
    // used to send the visitor's own tab to the share page too. Open plainly and
    // cut the link to this page by hand.
    var win = window.open(url, "_blank");
    if (win) {
      try { win.opener = null; } catch (_) {}
    } else {
      window.location.href = url;
    }
  }

  function copyFallback(link, box) {
    if (!box || typeof box.select !== "function") return false;
    try {
      box.focus();
      box.select();
      if (typeof box.setSelectionRange === "function") {
        box.setSelectionRange(0, link.length);
      }
      return document.execCommand("copy");
    } catch (_) {
      return false;
    }
  }

  function flashCopyLabel() {
    var btn = document.getElementById("btn-copy");
    if (!btn) return;
    var original = btn.dataset.label || btn.textContent;
    btn.dataset.label = original;
    btn.textContent = "copied";
    window.setTimeout(function () {
      btn.textContent = original;
    }, 1500);
  }

  window.shareTo = function shareTo(channel, link, message) {
    var targetLink =
      link === undefined || link === null ? window.location.href : String(link);
    var box = targetLink ? syncLinkBox(targetLink) : null;

    if (channel === "whatsapp") {
      var text = message
        ? targetLink
          ? message + " " + targetLink
          : message
        : targetLink;
      openExternal("https://wa.me/?text=" + encodeURIComponent(text));
      return true;
    }

    if (channel === "linkedin") {
      openExternal(
        "https://www.linkedin.com/sharing/share-offsite/?url=" +
          encodeURIComponent(targetLink)
      );
      return true;
    }

    if (channel === "copy") {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard
          .writeText(targetLink)
          .then(function () {
            flashCopyLabel();
            return true;
          })
          .catch(function () {
            var ok = copyFallback(targetLink, box);
            if (ok) flashCopyLabel();
            return ok;
          });
      }
      var copied = copyFallback(targetLink, box);
      if (copied) flashCopyLabel();
      return copied;
    }

    return false;
  };

  // Shares the card PNG with the message and link as its text, so the friend gets
  // both in one tap. Returns false when this browser can't share files, so the
  // caller can fall back to the plain wa.me message with the link.
  window.shareCardImage = async function shareCardImage(canvas, text) {
    if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
      return false;
    }

    // Keep this synchronous until share() so the browser sees the button tap.
    var preview = cardImageFor(canvas);
    var dataUrl = preview && !preview.hidden ? preview.src : canvas.toDataURL("image/png");
    var prefix = "data:image/png;base64,";
    if (!dataUrl.startsWith(prefix)) return false;
    var bytes = Uint8Array.from(atob(dataUrl.slice(prefix.length)), function (byte) {
      return byte.charCodeAt(0);
    });
    var file = new File([bytes], "ad-or-nah.png", { type: "image/png" });
    var data = text ? { files: [file], text: String(text) } : { files: [file] };
    if (!navigator.canShare(data)) return false;
    await navigator.share(data);
    return true;
  };

  // each card style has its own picture next to its canvas
  function cardImageFor(canvas) {
    var slide = canvas && canvas.closest ? canvas.closest(".card-slide") : null;
    return (slide && slide.querySelector("img")) || document.getElementById("card-image");
  }

  function ensureCardPreviewImg(canvas, dataUrl) {
    var existing = cardImageFor(canvas) || document.getElementById("card-preview");
    if (existing) {
      existing.src = dataUrl;
      existing.alt = "ad or nah? share card — press and hold to save";
      existing.hidden = false;
      return existing;
    }
    var img = document.createElement("img");
    img.id = "card-preview";
    img.alt = "ad or nah? share card — press and hold to save";
    img.src = dataUrl;
    img.style.maxWidth = "100%";
    img.style.height = "auto";
    img.style.display = "block";
    if (canvas.parentNode) {
      canvas.parentNode.insertBefore(img, canvas.nextSibling);
    }
    return img;
  }

  window.saveCard = function saveCard(canvas) {
    var target = canvas || document.getElementById("card");
    if (!target || typeof target.toDataURL !== "function") return false;

    var dataUrl = target.toDataURL("image/png");
    ensureCardPreviewImg(target, dataUrl);

    try {
      var a = document.createElement("a");
      a.href = dataUrl;
      a.download = "ad-or-nah.png";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    } catch (_) {
      return false;
    }
  };
})();
