/**
 * True Liquid Glass Effect — Vanilla JS
 * Ported with full SVG Refraction & Chromatic Aberration
 * 
 * Config: Displacement:0, Blur:0.5, Saturation:260%, Aberration:8, Elasticity:0.15
 */
(function () {
  'use strict';

  const CR = 24; // Less aggressive radius
  const ABERRATION = 20; // High intensity for visible liquid effect
  const SATURATION = 260;
  const BLUR = 0.5;
  const ELASTICITY = 0.15;
  const ZONE = 200;

  // Optimized Displacement Map (Base64)
  const MAP_URL = "data:image/jpeg;base64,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ecUAUAkEkziomgGgkoxZGgxZFQFQlYnQHRdPfj/10KCSCKESCNiVkViPSLpD0h6I0Q0I0A2IoBWBIJIBKBIJoJIJ2R2J0JWBUJ0JUB0XTv479dFZDYiglYigkhEgjZFQjRFQjRFQjQigFYigHYigmgEgmglYlYnQlQlYlQHQlQnQ9P/kf1yVkNiNCNkNiVENiNiViNEViNkVCVgKCViViViSCViSCVgdCViVCViVCdgVCVCdD1D+U/XBWQ2I0I2Q2JUQ2I0JWQ0I2JUQ2JUI2JUI2J0JWJWJWA2R0BWJ0I2JUJ2BUJUJ0P//EABkQAQEBAQEBAAAAAAAAAAAAAQIAAwQFEf/aAAgBAwEBPwD5G7Vq1atWrVq1atWrVq1atWrVq1atWrVq1atWrVq1atWrVq1atWrVq1atWrVq1atWrVq1atWrVq1atX/EABkQAQEBAQEBAAAAAAAAAAAAAAECABEDEP/aAAgBAQABAgB1atWrVq1atWrVq1atWrVq1atWrVq1atWrVq+OrVq1atWrVq1atWrVq1atWrVq1atWrVq1atXxVppppppdWrVq1atWrVq1NNNNNNNNNNNPVWmmmmms6tWrVq1atWpppppppppppppp6q0000uc51atWrVq1ammmmmmmmmmmmmt1Vpppc5znVq1atWrVqaaaaaaaaaaaaaeqtNLnOc51atWrVq1ammmmmmmmmmmmmnqrS5znOc6tWrVq16222mmmmmmlVppp6tKuc5znOrVq1a9TbbbbTTTTTSq000qtLnOc5zq1atWrW0222200000qqqtKqrnOc5zq1atTbbbbbbbbTTTSqqqqq5znOc6tTTTbbbbbbbbTTTSqqqqrlVznOctNNNtttttttttNNNNKqqqrqznKqrTTTTbbbbbbbbbTTTSqqqqrqznOc5aaaabbbbbbbbbaaaaVVVVVdWc5znVq1NNttttttttttNNKqqqqudWc5znVq16tbbbbbbbbbbTTSqqqq5XVnOc6tWrVrb1tttttttttNNKqqqqrWrK5VWmmm2230bbbbbbaaaXOc5zlVa1KuVVppptttt9G22222mmlzlVznK6tWVVWmmmm2222222222mlznOc5znLWppVVWmmm22222229bTWrOc5znOcq1qaaVpWmm222222229erVqznOc5znKtatStK0rTbTTbbbberXr1as5znOc5aVpppppWlabaabbbb1ta9WrVnOc5znU0rTTTTTTTTTbTTbbbTWvVq1as5znOdTTStNNNNNNNNNtNNtttN6tWvVq1ZznOrU00rTTTTTTTTTTTTTbTWvVq1atWrOc6tTTTStNNNNNNNNNNtNNtNa9WrVq1Z1Z1NNNNNK1q1NNNNNNNNNNNtNatWrVq1atWrU00000rWrVq1atWrVq1alaaa1atWrVq1NNNammmmla1atWrVq1aterVq16tWrVnVqa1NK1qaaaVX/xAAWEAADAAAAAAAAAAAAAAAAAAAhgJD/2gAIAQEAAz8AaExf/8QAGhEBAQEBAQEBAAAAAAAAAAAAAQISEQADEP/aAAgBAgEBAgDx48ePHjx48ePHjx48ePHjx48ePHjx48ePHj86IiIiIiInjx48ePHjx48IiIiIj0oooooooooRERER73ve60UUUUUUVrWiiiiiihERERER73ve97ooooorRWiiiiihKERERER73ve973RRRRWtFFFFFFCIiIiIiPe973ve60UUVrRRRRRRQiIlCIiI973ve973pRRWiiiiiiiiiiiiiiihEe973ve973RRWtFFFFFFFFFFFFFFFFFFa13ve973WitaKKKKKKKKKKKKKKKKKK1rWtd1rutFa1oooooooooooosssooorWta1rWta1rRRRRRRRRRRZZZZZZZZZWta1rWta1rRRRRRRRRZZZZZZZZZZZZe9a1rWta1rWitaKLLLLLLLLLLLLLLLLL3rWta1rWtFbLLLLLLLLLLLLLLLLLLLL3vWta1rWita1ssssssss+hZZZZZZZZe961rWta0Vre97LLLLLLLLLLLPoWWWWWXrWta1oorWta3ssss+hZZZZ9Cyyyyyyyyiita1orWta1ve9llllllllllllllllFFa0VorWta1ve9llllllllllllllllllFFFaK1rWta1rWiyyyyyyyyyyyyiiiiiiitFFa1rWta1oosoosssssoooosoooorRRRWta1rWta0UUUUUWUUUUUUUUUUUVoooorWta1rWtaKKKKKKmiiiiiiiiiiiiiiitd73ve61oSiiipoqaKKKKKKKKKK0UUUVrve973vREREZoSihEooooorRRRRWtd73ve9EREREREoSiiiiitFllllla73ve9ERERERESiiiiiitH0PoWWWWVrXe96IiIiMoiJRRRRRRWjwlFFllllFFd6IiIiIlCUUUUUUUUUePHjx48ePCIiIiIiIiUUUUUUUUUUUePHjx48ePHjx48ePHjx48IiUUUUUUJRRRX//xAAWEQADAAAAAAAAAAAAAAAAAAABYJD/2gAIAQIBAz8AtEV7/8QAFxEBAQEBAAAAAAAAAAAAAAAAAAECEP/aAAgBAwEBAgCtNNNNNNNNNNNNNNNNNNNNNNNNNNNNNcrTTTTTTTTTTTTTTTTTTTTTTTTTTTTTXKrTTTTTTTU000000000000000000001FVpppppqampqaaaaaaaaaaaaaaaaaaaa5Vaaaaampqampqammmmmmmmmmmlaaaaaaiq0001NTU1NTU1NTTTTTTTTTTSqqtNNNcqtNNSyzU1LNTU1NTTTTTTTTTSqqq001ytNLLLLNTU1NTU1NTbbbTTTTTSqqq001ytNLLLLLNTU1NTU3NttttNNNNNKqq001KrSyyyyyzU1NTU3Nzc02220000qqqqrSqqyyyyyzU1NTU3Nzc3NttttNNNKqqqqqqssssss1NTU3Nzc3NzbbbbTTTSqqqqqqrLLLLLNTU1Nzc3Nzc22220000qqqqqqqqssss1NTU3Nzc3NzbbbbbTTSqqqqqqqqqqzU1NTc3Nzc3Nzbc22000qqqqqqqqqqqtTU3Nzc3Nzc3NtzbTTSqqqqrKqqqqqtNNzc23Nzc3Nzc3NTU1KqqqrKqqqqqtNNNNttzc3Nzc3NzU1NLLLLLKqqqqqqqq0022223Nzc3NzU1NSyyyyyyqqqqqqqrTTbbbbc3Nzc3NTU1LLLLLLKsqqqqqqrTTTTbbbc3Nzc1NTUsssssssqqqqqqrTTTTTbbbTc3NTU1NTUsssssqqqqqqqq0000222023NTU1NTUsssssqqqqqqqq000000003NTU1NTU1LLLLLNKrTSqqqqtNNNNNNtNNTU1NSzUssss00qq0qqqqrTTTTTTTTTU1NTUs1LLLNNNKrTTTSqqq00000000001NTU1LNTU00000qtNNNKqqqtNNNNNNNNTU1NTUs1NNNNNKss1NNNK00qtK0000001NNTU0s000000qq000001NKrStNNNK1NNNNStNNNNNKqtNNNNNNNK0000000rU0000rTTTTTSq00000rTTTTTTTTTTTTTTTTStNNNNKr/xAAUEQEAAAAAAAAAAAAAAAAAAACg/9oACAEDAQM/AAAf/9k=";

  let glassId = 0;

  // Injected CSS for setup
  const style = document.createElement('style');
  style.textContent = `
    [data-liquid-glass] {
      position: relative !important;
      border-radius: ${CR}px !important;
      overflow: hidden !important;
      transition: transform 0.22s cubic-bezier(0.33, 1, 0.68, 1);
      isolation: isolate;
      -webkit-backface-visibility: hidden;
      backface-visibility: hidden;
      -webkit-transform: translate3d(0, 0, 0);
      transform: translate3d(0, 0, 0);
    }

    [data-liquid-glass]::before {
      content: '' !important;
      position: absolute !important;
      inset: -2px !important;
      border-radius: inherit !important;
      z-index: -1 !important;
      pointer-events: none !important;
      background: rgba(255, 255, 255, 0.05) !important;
      backdrop-filter: blur(20px) saturate(${SATURATION}%) !important;
      -webkit-backdrop-filter: blur(20px) saturate(${SATURATION}%) !important;
      transition: filter 0.2s ease;
      -webkit-backface-visibility: hidden;
      backface-visibility: hidden;
      transform: translate3d(0, 0, 0);
    }

    [data-liquid-glass]:hover {
      /* Shadows removed as requested */
    }
  `;
  document.head.appendChild(style);

  /**
   * Generates the SVG Filter definition for Liquid effect
   */
  function createLiquidFilter(id) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;";

    const filter = document.createElementNS(ns, "filter");
    filter.setAttribute("id", id);
    filter.setAttribute("color-interpolation-filters", "sRGB");
    filter.setAttribute("x", "-20%"); filter.setAttribute("y", "-20%");
    filter.setAttribute("width", "140%"); filter.setAttribute("height", "140%");

    const feImage = document.createElementNS(ns, "feImage");
    feImage.setAttribute("href", MAP_URL);
    feImage.setAttribute("result", "MAP");
    feImage.setAttribute("preserveAspectRatio", "none");
    filter.appendChild(feImage);

    // Channel Displacement for Chromatic Aberration
    // RED (Scale adjusted for "standard" mode feel)
    const dispR = document.createElementNS(ns, "feDisplacementMap");
    dispR.setAttribute("in", "SourceGraphic"); dispR.setAttribute("in2", "MAP");
    dispR.setAttribute("scale", "0");
    dispR.setAttribute("xChannelSelector", "R"); dispR.setAttribute("yChannelSelector", "B");
    dispR.setAttribute("result", "RED_D");
    filter.appendChild(dispR);

    const matrixR = document.createElementNS(ns, "feColorMatrix");
    matrixR.setAttribute("in", "RED_D"); matrixR.setAttribute("type", "matrix");
    matrixR.setAttribute("values", "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0");
    matrixR.setAttribute("result", "RED_C");
    filter.appendChild(matrixR);

    // GREEN (Aberration shift)
    const dispG = document.createElementNS(ns, "feDisplacementMap");
    dispG.setAttribute("in", "SourceGraphic"); dispG.setAttribute("in2", "MAP");
    dispG.setAttribute("scale", String(-ABERRATION * 0.5));
    dispG.setAttribute("xChannelSelector", "R"); dispG.setAttribute("yChannelSelector", "B");
    dispG.setAttribute("result", "GREEN_D");
    filter.appendChild(dispG);

    const matrixG = document.createElementNS(ns, "feColorMatrix");
    matrixG.setAttribute("in", "GREEN_D"); matrixG.setAttribute("type", "matrix");
    matrixG.setAttribute("values", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0");
    matrixG.setAttribute("result", "GREEN_C");
    filter.appendChild(matrixG);

    // BLUE (Higher Aberration shift)
    const dispB = document.createElementNS(ns, "feDisplacementMap");
    dispB.setAttribute("in", "SourceGraphic"); dispB.setAttribute("in2", "MAP");
    dispB.setAttribute("scale", String(-ABERRATION));
    dispB.setAttribute("xChannelSelector", "R"); dispB.setAttribute("yChannelSelector", "B");
    dispB.setAttribute("result", "BLUE_D");
    filter.appendChild(dispB);

    const matrixB = document.createElementNS(ns, "feColorMatrix");
    matrixB.setAttribute("in", "BLUE_D"); matrixB.setAttribute("type", "matrix");
    matrixB.setAttribute("values", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0");
    matrixB.setAttribute("result", "BLUE_C");
    filter.appendChild(matrixB);

    // Combine via blend/screen
    const blend1 = document.createElementNS(ns, "feBlend");
    blend1.setAttribute("in", "RED_C"); blend1.setAttribute("in2", "GREEN_C");
    blend1.setAttribute("mode", "screen"); blend1.setAttribute("result", "RG");
    filter.appendChild(blend1);

    const blend2 = document.createElementNS(ns, "feBlend");
    blend2.setAttribute("in", "RG"); blend2.setAttribute("in2", "BLUE_C");
    blend2.setAttribute("mode", "screen");
    filter.appendChild(blend2);

    svg.appendChild(filter);
    document.body.appendChild(svg);
  }

  function applyEffect(el) {
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.matchMedia && !window.matchMedia('(hover: hover)').matches);

    if (!isTouch) {
      const id = `liquid-glass-${glassId++}`;
      createLiquidFilter(id);

      // Create the warp child used for the effect
      const warp = document.createElement('div');
      warp.style.cssText = `
        position:absolute; inset:0; border-radius:inherit;
        z-index: -1; pointer-events:none;
        filter: url(#${id});
      `;
      el.insertBefore(warp, el.firstChild);

      // Movement Tracking
      let raf = null, mx = 0, my = 0;

      function move(e) {
        mx = e.clientX; my = e.clientY;
        if (!raf) raf = requestAnimationFrame(() => {
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const dx = mx - cx, dy = my - cy;

          const edx = Math.max(0, Math.abs(dx) - r.width / 2);
          const edy = Math.max(0, Math.abs(dy) - r.height / 2);
          const ed = Math.sqrt(edx * edx + edy * edy);
          const fade = ed > ZONE ? 0 : 1 - ed / ZONE;

          const tx = dx * ELASTICITY * 0.1 * fade;
          const ty = dy * ELASTICITY * 0.1 * fade;

          const cd = Math.sqrt(dx * dx + dy * dy);
          let sc = '';
          if (cd > 0 && ed <= ZONE) {
            const nx = dx / cd, ny = dy / cd;
            const i = Math.min(cd / 300, 1) * ELASTICITY * fade;
            const sx = 1 + Math.abs(nx) * i * 0.2 - Math.abs(ny) * i * 0.1;
            const sy = 1 + Math.abs(ny) * i * 0.2 - Math.abs(nx) * i * 0.1;
            sc = `scaleX(${Math.max(0.95, sx)}) scaleY(${Math.max(0.95, sy)})`;
          }

          el.style.transform = `translate(${tx}px, ${ty}px) ${sc}`;
          raf = null;
        });
      }

      el.addEventListener('mouseenter', (e) => {
        if (e.pointerType === 'touch') return;
        document.addEventListener('mousemove', move, { passive: true });
      });
      el.addEventListener('mouseleave', () => {
        document.removeEventListener('mousemove', move);
        el.style.transform = '';
      });
    }
  }

  function init() {
    document.querySelectorAll('[data-liquid-glass]').forEach(applyEffect);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
