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
      wl.addEventListener("click", function () {
        if (typeof window.track === "function") {
          window.track("waitlist_clicked");
        }
      });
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
    var win = window.open(url, "_blank", "noopener,noreferrer");
    if (!win) {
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
    var targetLink = link || window.location.href;
    var box = syncLinkBox(targetLink);

    if (channel === "whatsapp") {
      var text = message ? message + " " + targetLink : targetLink;
      if (typeof window.track === "function") {
        window.track("share_clicked", { channel: "whatsapp" });
      }
      openExternal("https://wa.me/?text=" + encodeURIComponent(text));
      return true;
    }

    if (channel === "linkedin") {
      if (typeof window.track === "function") {
        window.track("share_clicked", { channel: "linkedin" });
      }
      openExternal(
        "https://www.linkedin.com/sharing/share-offsite/?url=" +
          encodeURIComponent(targetLink)
      );
      return true;
    }

    if (channel === "copy") {
      if (typeof window.track === "function") {
        window.track("share_clicked", { channel: "copy" });
      }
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

  function ensureCardPreviewImg(canvas, dataUrl) {
    var existing =
      document.getElementById("card-image") ||
      document.getElementById("card-preview");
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

    if (typeof window.track === "function") {
      window.track("share_clicked", { channel: "save" });
    }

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
