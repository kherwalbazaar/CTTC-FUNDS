import { formatINR } from "../calculations.js";

/**
 * Draws a crisp high-DPI rounded canvas badge displaying the formatted loan amount
 * (e.g., "₹37,000") instead of generic "Loan" text.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {number} amount
 * @param {{ tone?: "amber" | "emerald" | "rose" | "slate" }} [options]
 */
export function renderLoanBadgeCanvas(canvas, amount, options = {}) {
  if (!canvas || typeof canvas.getContext !== "function") return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const numericAmount = Math.max(0, Number(amount) || 0);
  const label = formatINR(numericAmount);
  const tone =
    options.tone || (numericAmount > 0 ? "amber" : "slate");

  const palettes = {
    amber: {
      bgStart: "#fffbeb",
      bgEnd: "#fef3c7",
      border: "#f59e0b",
      dot: "#d97706",
      text: "#92400e",
    },
    emerald: {
      bgStart: "#ecfdf5",
      bgEnd: "#d1fae5",
      border: "#10b981",
      dot: "#059669",
      text: "#065f46",
    },
    rose: {
      bgStart: "#fff1f2",
      bgEnd: "#ffe4e6",
      border: "#f43f5e",
      dot: "#e11d48",
      text: "#9f1239",
    },
    slate: {
      bgStart: "#f8fafc",
      bgEnd: "#f1f5f9",
      border: "#cbd5e1",
      dot: "#64748b",
      text: "#334155",
    },
  };

  const theme = palettes[tone] || palettes.amber;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Measure text first to size the pill/rounded badge cleanly
  const fontSpec = "700 12px ui-sans-serif, system-ui, -apple-system, sans-serif";
  ctx.font = fontSpec;
  const textWidth = ctx.measureText(label).width;
  const height = 28;
  const width = Math.max(78, Math.ceil(textWidth + 32));

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Rounded pill background
  const radius = height / 2;
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, theme.bgStart);
  gradient.addColorStop(1, theme.bgEnd);

  ctx.beginPath();
  ctx.roundRect(0.75, 0.75, width - 1.5, height - 1.5, radius);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = theme.border;
  ctx.stroke();

  // Small circular rupee indicator dot
  ctx.beginPath();
  ctx.arc(13, height / 2, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = theme.dot;
  ctx.fill();

  // Formatted loan amount text
  ctx.font = fontSpec;
  ctx.fillStyle = theme.text;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(label, 21, height / 2 + 0.5);
}

/**
 * Hydrates all <canvas data-loan-badge> elements currently inside root.
 * @param {ParentNode} root
 */
export function hydrateLoanBadges(root = document) {
  const canvases = root.querySelectorAll("canvas[data-loan-badge]");
  for (const canvas of canvases) {
    const amount = Number(canvas.getAttribute("data-loan-amount")) || 0;
    const tone = canvas.getAttribute("data-loan-tone") || undefined;
    renderLoanBadgeCanvas(canvas, amount, { tone });
  }
}
