(function () {
  var params;
  try {
    params = new URLSearchParams(window.location.search);
  } catch (e) {
    return;
  }
  var flag = (params.get("donation") || "").toLowerCase();
  if (flag !== "thanks" && flag !== "true") return;

  function launch() {
    var style = document.createElement("style");
    style.id = "donation-thanks-style";
    style.textContent = [
      "#donation-thanks-overlay{position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none;opacity:1;transition:opacity 0.9s cubic-bezier(0.22,1,0.36,1);}",
      "#donation-thanks-overlay.is-closing{opacity:0;pointer-events:none;}",
      "#donation-thanks-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;}",
      ".dt-title{position:relative;z-index:2;margin:0;padding:0 24px;text-align:center;font-family:\"TikTokSans\",system-ui,-apple-system,sans-serif;font-size:clamp(1.9rem,4.8vw,3.4rem);font-weight:700;line-height:1.12;letter-spacing:-0.025em;color:#ffffff;text-shadow:0 2px 24px rgba(0,0,0,0.22);opacity:0;transform:scale(0.94);filter:blur(8px);transition:opacity 0.9s cubic-bezier(0.16,1,0.3,1),transform 1.05s cubic-bezier(0.16,1,0.3,1),filter 0.9s cubic-bezier(0.16,1,0.3,1);}",
      ".dt-title.is-visible{opacity:1;transform:scale(1);filter:blur(0);}"
    ].join("\n");
    document.head.appendChild(style);

    var overlay = document.createElement("div");
    overlay.id = "donation-thanks-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Thanks for the donation");

    var canvas = document.createElement("canvas");
    canvas.id = "donation-thanks-canvas";
    overlay.appendChild(canvas);

    var title = document.createElement("h1");
    title.className = "dt-title";
    title.textContent = "Thanks for the donation";
    overlay.appendChild(title);

    document.body.appendChild(overlay);

    var ctx = canvas.getContext("2d");
    var w = 0, h = 0, dpr = 1, maxR = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maxR = Math.hypot(w * 0.5, h * 0.5) * 1.15;
    }
    resize();
    window.addEventListener("resize", resize);

    function easeOutQuart(x) {
      return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4);
    }

    function drawSoftRipple(cx, cy, r, t, wobble) {
      var steps = 120;
      ctx.beginPath();
      for (var i = 0; i <= steps; i++) {
        var a = (i / steps) * Math.PI * 2;
        var d = Math.sin(a * 4 + t * 1.8) * wobble + Math.cos(a * 7 - t * 1.3) * (wobble * 0.45);
        var rad = Math.max(0, r + d);
        var x = cx + Math.cos(a) * rad;
        var y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    var startTime = performance.now();
    var rafId = 0;
    var closed = false;

    setTimeout(function () {
      title.classList.add("is-visible");
    }, 320);

    function frame(now) {
      var t = (now - startTime) / 1000;
      var cx = w * 0.5;
      var cy = h * 0.5;
      ctx.clearRect(0, 0, w, h);

      var p = easeOutQuart(t / 1.75);
      var r = p * maxR;
      var wobble = (1 - p * 0.7) * 14 + 3;

      // Soft expanding water body from center to full screen
      ctx.save();
      drawSoftRipple(cx, cy, r, t, wobble);
      ctx.clip();

      // Deep calm translucent base so colors stay rich and refined
      ctx.fillStyle = "rgba(10, 12, 18, 0.92)";
      ctx.fillRect(0, 0, w, h);

      // Subtle, smooth liquid rainbow dispersion flowing outward from the center
      var hueShift = t * 18;
      var grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(24, r));
      grad.addColorStop(0.00, "hsla(" + ((hueShift + 215) % 360) + ", 72%, 52%, 0.42)");
      grad.addColorStop(0.28, "hsla(" + ((hueShift + 275) % 360) + ", 70%, 54%, 0.48)");
      grad.addColorStop(0.55, "hsla(" + ((hueShift + 335) % 360) + ", 76%, 56%, 0.46)");
      grad.addColorStop(0.78, "hsla(" + ((hueShift + 40) % 360) + ", 78%, 54%, 0.40)");
      grad.addColorStop(1.00, "hsla(" + ((hueShift + 165) % 360) + ", 72%, 50%, 0.44)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (typeof ctx.createConicGradient === "function") {
        var conic = ctx.createConicGradient(t * 0.28, cx, cy);
        conic.addColorStop(0.00, "rgba(255, 110, 160, 0.22)");
        conic.addColorStop(0.20, "rgba(255, 190, 95, 0.18)");
        conic.addColorStop(0.40, "rgba(90, 230, 185, 0.20)");
        conic.addColorStop(0.60, "rgba(85, 185, 255, 0.22)");
        conic.addColorStop(0.80, "rgba(165, 120, 255, 0.22)");
        conic.addColorStop(1.00, "rgba(255, 110, 160, 0.22)");
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = conic;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "source-over";
      }

      // Gentle concentric water ripple rings
      for (var i = 0; i < 3; i++) {
        var rp = (t * 0.32 + i * 0.33) % 1;
        var ringR = easeOutQuart(rp) * maxR;
        var alpha = Math.sin(rp * Math.PI) * 0.22;
        if (alpha > 0.005 && ringR < r) {
          drawSoftRipple(cx, cy, ringR, t + i * 0.9, 6);
          ctx.lineWidth = 1.75;
          ctx.strokeStyle = "rgba(255, 255, 255, " + alpha.toFixed(3) + ")";
          ctx.stroke();
        }
      }

      ctx.restore();

      // Delicate water meniscus rim as the wave expands
      if (p < 0.995) {
        drawSoftRipple(cx, cy, r, t, wobble);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "rgba(255, 255, 255, " + ((1 - p) * 0.55).toFixed(3) + ")";
        ctx.stroke();
      }

      if (!closed) {
        rafId = requestAnimationFrame(frame);
      }
    }

    rafId = requestAnimationFrame(frame);

    function dismiss() {
      if (closed) return;
      closed = true;
      overlay.classList.add("is-closing");
      try {
        var cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("donation");
        cleanUrl.searchParams.delete("amount");
        window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      } catch (e) {}
      setTimeout(function () {
        cancelAnimationFrame(rafId);
        window.removeEventListener("resize", resize);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (style.parentNode) style.parentNode.removeChild(style);
      }, 950);
    }

    overlay.addEventListener("click", dismiss);
    setTimeout(dismiss, 4200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", launch);
  } else {
    launch();
  }
})();
