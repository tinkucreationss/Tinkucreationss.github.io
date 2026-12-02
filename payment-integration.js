/* TinkuCreationss – TC48 ₹10 Razorpay test integration.
   All delivery URLs (project + fonts) remain on the server until payment verification. */
(function () {
  "use strict";
  const API_BASE = "https://REPLACE-WITH-YOUR-CLOUDFLARE-WORKER.workers.dev";

  function showStatus(message) {
    const container = document.getElementById("modalLinks");
    if (!container) return;
    container.replaceChildren();
    const status = document.createElement("p");
    status.className = "no-links";
    status.textContent = message;
    container.appendChild(status);
  }

  function openDeliveredProject(url) {
    const safe = new URL(url);
    if (safe.protocol !== "https:" || safe.hostname !== "alightcreative.com") {
      throw new Error("The project link is not a trusted Alight Motion link.");
    }
    if (/Android/i.test(navigator.userAgent)) {
      const intent = "intent://" + safe.host + safe.pathname + safe.search +
        "#Intent;scheme=https;package=com.alightcreative.motion;S.browser_fallback_url=" +
        encodeURIComponent(safe.href) + ";end";
      window.location.href = intent;
    } else {
      window.open(safe.href, "_blank", "noopener,noreferrer");
    }
  }

  function showVerifiedLinks(verified) {
    const container = document.getElementById("modalLinks");
    container.replaceChildren();

    const note = document.createElement("p");
    note.className = "no-links";
    note.textContent = "₹10 payment verified. Your TC48 project and font links are now unlocked.";
    container.appendChild(note);

    const projectButton = document.createElement("button");
    projectButton.type = "button";
    projectButton.className = "modal-button";
    projectButton.textContent = "Open TC48 Project ↗";
    projectButton.addEventListener("click", function () {
      openDeliveredProject(verified.deliveryUrl);
    });
    container.appendChild(projectButton);

    (Array.isArray(verified.fonts) ? verified.fonts : []).forEach(function (font, index) {
      const safeFont = new URL(font);
      if (safeFont.protocol !== "https:" || safeFont.hostname !== "drive.google.com") return;
      const anchor = document.createElement("a");
      anchor.className = "modal-button";
      anchor.href = safeFont.href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = "Font " + (index + 1) + " ↗";
      container.appendChild(anchor);
    });
  }

  async function startPurchase(index) {
    const p = window.__tcProjects && window.__tcProjects[index];
    if (!p || String(p.code).toUpperCase() !== "TC48") {
      showStatus("For this first test, payment is enabled only for TC48.");
      return;
    }
    if (typeof window.Razorpay !== "function") {
      showStatus("Razorpay Checkout did not load. Please refresh and try again.");
      return;
    }

    showStatus("Creating your secure ₹10 payment request…");
    try {
      const orderResponse = await fetch(API_BASE + "/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "tc48" })
      });
      const order = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(order.error || "Could not create payment order.");

      const checkout = new Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "TinkuCreationss",
        description: "TC48 – project and font access",
        order_id: order.orderId,
        theme: { color: "#0848dc" },
        modal: {
          ondismiss: function () {
            showStatus("Payment window closed. TC48 is still locked; no links were released.");
          }
        },
        handler: async function (result) {
          showStatus("Payment submitted. Verifying with Razorpay…");
          try {
            const verifyResponse = await fetch(API_BASE + "/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(result)
            });
            const verified = await verifyResponse.json();
            if (!verifyResponse.ok || !verified.success || !verified.deliveryUrl) {
              throw new Error(verified.error || "Payment could not be verified. No links were unlocked.");
            }
            showVerifiedLinks(verified);
          } catch (err) {
            showStatus((err && err.message) || "Payment verification failed. No links were unlocked. Contact support if money was deducted.");
          }
        }
      });
      checkout.on("payment.failed", function () {
        showStatus("Payment failed. TC48 remains locked and no project or font links are available.");
      });
      checkout.open();
    } catch (err) {
      showStatus((err && err.message) || "Payment service is unavailable. TC48 remains locked.");
    }
  }

  // A click on the TC48 project card opens the ₹10 payment option, not the delivery URLs.
  const originalOpenProjectPopup = window.openProjectPopup;
  window.openProjectPopup = function (index) {
    if (typeof originalOpenProjectPopup === "function") originalOpenProjectPopup(index);
    const p = window.__tcProjects && window.__tcProjects[index];
    const container = document.getElementById("modalLinks");
    if (!container) return;
    container.replaceChildren();

    if (!p || String(p.code).toUpperCase() !== "TC48") {
      // Existing projects keep their current, unpaid behaviour during this first TC48 test.
      return;
    }

    const description = document.createElement("p");
    description.className = "no-links";
    description.textContent = "Pay ₹10 once to unlock the TC48 Alight Motion project and its required fonts.";
    const payButton = document.createElement("button");
    payButton.type = "button";
    payButton.className = "modal-button";
    payButton.textContent = "Pay ₹10 to Unlock";
    payButton.addEventListener("click", function () { startPurchase(index); });
    container.append(description, payButton);
  };

  // TC48 uses the payment flow; all other existing projects keep their original opener.
  const originalOpenInAlightMotion = window.openInAlightMotion;
  window.openInAlightMotion = function (index) {
    const p = window.__tcProjects && window.__tcProjects[index];
    if (p && String(p.code).toUpperCase() === "TC48") return startPurchase(index);
    if (typeof originalOpenInAlightMotion === "function") return originalOpenInAlightMotion(index);
  };
  try { window.__tcProjects = projects; } catch (_) { window.__tcProjects = []; }
})();
