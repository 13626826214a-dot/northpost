"use strict";
/* Northpost — AI Christmas Card Studio
   Fully static. The card state lives in the URL; the AI key lives in
   localStorage; everything else is drawn on a canvas, no assets. */

/* ------------------------------------------------------------------ */
/* Hand-written fallback blessings (used when no API key / AI fails)  */
/* ------------------------------------------------------------------ */
const BLESSINGS = {
  warm: [
    "May your home be full of the people you love, your table full of good food, and your heart full of the quiet kind of joy that lasts all year. Merry Christmas!",
    "Wishing you slow mornings, warm drinks, and the company of everyone who makes your world feel like home. Have a beautiful Christmas.",
    "This season, I hope you feel as loved as you make everyone around you feel. Merry Christmas, and thank you for being you.",
    "May the lights on the tree remind you how much light you bring into other people's lives. Wishing you a cozy, restful Christmas.",
    "Here's to another year of laughter, small kindnesses, and showing up for each other. Merry Christmas — I'm so glad you're in my life.",
    "May your Christmas be wrapped in warmth, tied with gratitude, and filled with moments you'll still be smiling about in July.",
    "Sending you a hug in card form. May your holidays be gentle, your cocoa be hot, and your new year be kind."
  ],
  funny: [
    "May your Christmas be merry, your sweater be ugly, and your relatives' questions about your life choices be few. You got this.",
    "Wishing you a Christmas so good, even Santa puts you on the 'nice' list without checking it twice. (He checked. You're borderline.)",
    "May your holidays be filled with joy, laughter, and a socially acceptable amount of cookies. Merry Christmas!",
    "I was going to get you something amazing, but then I remembered my presence is the present. You're welcome. Merry Christmas!",
    "May your Christmas tree stay upright, your cat stay off it, and your Wi-Fi never drop during the holiday movie marathon.",
    "Here's hoping your Christmas is like a good fruitcake: dense with good stuff and nobody tries to re-gift it.",
    "Santa told me you've been good this year. I told him to double-check. Anyway — Merry Christmas!"
  ],
  romantic: [
    "Every light on every tree in this city, and somehow you're still the brightest thing in my winter. Merry Christmas, my love.",
    "If I could wrap up one thing for you this year, it would be every quiet moment we've shared — so you could open them again whenever you need to smile.",
    "You're my favorite tradition, my warmest place, and the best part of every season. Merry Christmas — here's to us.",
    "Snow outside, lights glowing, and you beside me. I don't need anything else under the tree. Merry Christmas, darling.",
    "May this Christmas hold you the way you hold my heart: gently, completely, and without ever letting go.",
    "Another year, another Christmas, and I still catch myself looking at you like the first snowfall. I love you. Merry Christmas.",
    "All I want for Christmas is more of this: your laugh, your hand in mine, and a lifetime of Decembers together."
  ],
  formal: [
    "Warmest wishes to you and your family this Christmas season. May the coming year bring you health, prosperity, and continued success.",
    "Please accept my sincere greetings of the season. Wishing you a Merry Christmas and a New Year filled with opportunity and good fortune.",
    "It has been a pleasure working with you this year. Wishing you and yours a peaceful Christmas and every success in the year ahead.",
    "May this festive season bring you rest, reflection, and time well spent with those closest to you. Merry Christmas and Happy New Year.",
    "With gratitude for your partnership and support throughout the year, I wish you a joyful Christmas and a prosperous New Year.",
    "Season's greetings. May your holidays be filled with peace and goodwill, and may the new year reward your hard work generously.",
    "Wishing you a distinguished Christmas and a New Year of health, happiness, and achievement. Thank you for a wonderful year."
  ]
};

const TONES = Object.keys(BLESSINGS);
const THEMES = ["classic", "night", "cream", "retro"];

/* Pick a blessing for a tone, avoiding an immediate repeat. */
function pickBlessing(tone, avoid, rand) {
  const list = BLESSINGS[tone] || BLESSINGS.warm;
  const rng = rand || Math.random;
  let choice = list[Math.floor(rng() * list.length)];
  let guard = 0;
  while (list.length > 1 && choice === avoid && guard++ < 12) {
    choice = list[Math.floor(rng() * list.length)];
  }
  return choice;
}

/* ------------------------------------------------------------------ */
/* Share-link state: names, tone, theme and blessing in URL params    */
/* ------------------------------------------------------------------ */
function encodeState(state) {
  const p = new URLSearchParams();
  if (state.recipient) p.set("to", state.recipient);
  if (state.sender) p.set("from", state.sender);
  if (state.tone && state.tone !== "warm") p.set("tone", state.tone);
  if (state.theme && state.theme !== "classic") p.set("theme", state.theme);
  if (state.blessing) p.set("msg", state.blessing);
  return p.toString();
}

function decodeState(search) {
  const p = new URLSearchParams(search || "");
  const tone = p.get("tone");
  const theme = p.get("theme");
  return {
    recipient: (p.get("to") || "").slice(0, 40),
    sender: (p.get("from") || "").slice(0, 40),
    tone: TONES.includes(tone) ? tone : "warm",
    theme: THEMES.includes(theme) ? theme : "classic",
    blessing: (p.get("msg") || "").slice(0, 420)
  };
}

/* Deterministic RNG so snow/ornaments don't reshuffle on every keystroke. */
function seededRandom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* Word-wrap text into lines that fit maxWidth. Returns array of lines. */
function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/* ------------------------------------------------------------------ */
/* Card rendering — 1080 x 1350 canvas, four programmatic themes     */
/* ------------------------------------------------------------------ */
const W = 1080, H = 1350;
const SERIF = 'Georgia, "Times New Roman", "Songti SC", serif';
const SANS = '-apple-system, "Segoe UI", Roboto, "PingFang SC", sans-serif';

function drawCenteredLines(ctx, lines, cx, y, lineHeight) {
  ctx.textAlign = "center";
  lines.forEach((line, i) => ctx.fillText(line, cx, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

/* Shared text block: greeting, blessing, sign-off. cfg tunes the look. */
function drawMessage(ctx, state, cfg) {
  const cx = W / 2;
  let y = cfg.topY;

  if (cfg.headline) {
    ctx.fillStyle = cfg.headlineColor;
    ctx.font = cfg.headlineFont;
    drawCenteredLines(ctx, [cfg.headline], cx, y, 10);
    y += cfg.headlineGap;
  }
  if (cfg.rule) {
    ctx.strokeStyle = cfg.ruleColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 90, y - 34);
    ctx.lineTo(cx + 90, y - 34);
    ctx.stroke();
  }

  const recipient = state.recipient.trim();
  if (recipient) {
    ctx.fillStyle = cfg.nameColor;
    ctx.font = cfg.greetingFont;
    drawCenteredLines(ctx, ["Dear " + recipient + ","], cx, y, 10);
    y += cfg.greetingGap;
  }

  const blessing = state.blessing.trim() ||
    "Wishing you a Merry Christmas and a Happy New Year!";
  ctx.fillStyle = cfg.bodyColor;
  ctx.font = cfg.bodyFont;
  const lines = wrapText(ctx, blessing, cfg.bodyWidth);
  y = drawCenteredLines(ctx, lines, cx, y, cfg.lineHeight);

  const sender = state.sender.trim();
  if (sender) {
    y += cfg.signGap;
    ctx.fillStyle = cfg.nameColor;
    ctx.font = cfg.signFont;
    drawCenteredLines(ctx, ["With love,", sender], cx, y, cfg.signLineHeight);
  }
}

function star(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

const THEME_DRAW = {
  /* Deep cranberry, double gold frame, hanging ornaments. */
  classic(ctx, state) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#a31621");
    g.addColorStop(1, "#6e0d16");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "#c9a227";
    ctx.lineWidth = 5;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(72, 72, W - 144, H - 144);

    // hanging ornaments along the top
    const rng = seededRandom(1225);
    const colors = ["#c9a227", "#f3d98b", "#2e6b4f", "#e8e3d3"];
    for (let i = 0; i < 9; i++) {
      const x = 140 + i * 100;
      const len = 90 + rng() * 110;
      const r = 20 + rng() * 14;
      ctx.strokeStyle = "rgba(243,217,139,0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, 72); ctx.lineTo(x, 72 + len); ctx.stroke();
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath(); ctx.arc(x, 72 + len + r, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.beginPath(); ctx.arc(x - r * 0.35, 72 + len + r * 0.65, r * 0.28, 0, Math.PI * 2); ctx.fill();
    }
    star(ctx, W / 2, H - 150, 30, "#c9a227");

    drawMessage(ctx, state, {
      topY: 430, headline: "Merry Christmas", headlineColor: "#f3d98b",
      headlineFont: `700 92px ${SERIF}`, headlineGap: 105,
      rule: true, ruleColor: "#c9a227",
      nameColor: "#f3d98b", greetingFont: `italic 54px ${SERIF}`, greetingGap: 92,
      bodyColor: "#fdf6e3", bodyFont: `44px ${SERIF}`, bodyWidth: 780, lineHeight: 66,
      signGap: 56, signFont: `italic 48px ${SERIF}`, signLineHeight: 64
    });
  },

  /* Midnight blue, crescent moon, falling snow, pine silhouettes. */
  night(ctx, state) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#16283f");
    g.addColorStop(1, "#0a1424");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // crescent moon
    ctx.fillStyle = "#f6ead0";
    ctx.beginPath(); ctx.arc(880, 210, 78, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#14253c";
    ctx.beginPath(); ctx.arc(922, 188, 68, 0, Math.PI * 2); ctx.fill();

    // snow
    const rng = seededRandom(20261225);
    for (let i = 0; i < 340; i++) {
      const x = rng() * W, y = rng() * H, r = 1.5 + rng() * 4;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rng() * 0.6})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }

    // pine silhouettes + snowy ground
    ctx.fillStyle = "#e9f1f8";
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.quadraticCurveTo(W * 0.3, H - 190, W * 0.55, H - 130);
    ctx.quadraticCurveTo(W * 0.8, H - 80, W, H - 150);
    ctx.lineTo(W, H);
    ctx.closePath(); ctx.fill();

    const pine = (x, baseY, h, color) => {
      ctx.fillStyle = color;
      for (let i = 0; i < 3; i++) {
        const wTier = h * (0.52 - i * 0.12);
        const yTier = baseY - h * (0.32 * i);
        ctx.beginPath();
        ctx.moveTo(x - wTier / 2, yTier);
        ctx.lineTo(x + wTier / 2, yTier);
        ctx.lineTo(x, yTier - h * 0.42);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillRect(x - 9, baseY, 18, 34);
    };
    pine(150, H - 120, 330, "#0d2b1e");
    pine(285, H - 95, 240, "#123524");
    pine(905, H - 110, 300, "#0d2b1e");
    pine(790, H - 85, 200, "#123524");
    star(ctx, 150, H - 475, 20, "#f6c453");

    drawMessage(ctx, state, {
      topY: 300, headline: "Merry Christmas", headlineColor: "#ffffff",
      headlineFont: `700 88px ${SERIF}`, headlineGap: 100,
      rule: true, ruleColor: "#f6c453",
      nameColor: "#f6c453", greetingFont: `italic 52px ${SERIF}`, greetingGap: 88,
      bodyColor: "#eaf2fb", bodyFont: `43px ${SERIF}`, bodyWidth: 800, lineHeight: 64,
      signGap: 52, signFont: `italic 47px ${SERIF}`, signLineHeight: 62
    });
  },

  /* Warm paper, hairline rules, one small red star. Lots of air. */
  cream(ctx, state) {
    ctx.fillStyle = "#f8f2e2";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#173f2c";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, W - 112, H - 112);

    star(ctx, W / 2, 215, 34, "#a31621");
    ctx.fillStyle = "#173f2c";
    ctx.font = `600 34px ${SANS}`;
    ctx.textAlign = "center";
    ctx.fillText("2 5   D E C E M B E R", W / 2, 310);

    drawMessage(ctx, state, {
      topY: 470, headline: "Merry Christmas", headlineColor: "#173f2c",
      headlineFont: `700 84px ${SERIF}`, headlineGap: 120,
      rule: false,
      nameColor: "#a31621", greetingFont: `italic 52px ${SERIF}`, greetingGap: 90,
      bodyColor: "#2c3a2a", bodyFont: `43px ${SERIF}`, bodyWidth: 760, lineHeight: 66,
      signGap: 60, signFont: `italic 47px ${SERIF}`, signLineHeight: 62
    });

    ctx.fillStyle = "#8a7d5c";
    ctx.font = `30px ${SANS}`;
    ctx.textAlign = "center";
    ctx.fillText("— sent with Northpost —", W / 2, H - 130);
  },

  /* Mid-century teal, mustard starbursts, coral baubles, bold sans. */
  retro(ctx, state) {
    ctx.fillStyle = "#1d6a6a";
    ctx.fillRect(0, 0, W, H);

    const burst = (cx, cy, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const rad = i % 2 === 0 ? r : r * 0.38;
        const a = (Math.PI / 12) * i;
        const x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
    };
    burst(150, 180, 105, "#f6c453");
    burst(945, 300, 72, "#e76f51");
    burst(120, H - 240, 80, "#e76f51");
    burst(960, H - 160, 115, "#f6c453");

    const rng = seededRandom(1957);
    const dots = ["#f6c453", "#e76f51", "#f4f1de", "#2a9d8f"];
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = dots[i % dots.length];
      ctx.beginPath();
      ctx.arc(rng() * W, rng() * H, 7 + rng() * 13, 0, Math.PI * 2);
      ctx.fill();
    }

    drawMessage(ctx, state, {
      topY: 360, headline: "Merry Christmas!", headlineColor: "#f4f1de",
      headlineFont: `800 92px ${SANS}`, headlineGap: 110,
      rule: true, ruleColor: "#f6c453",
      nameColor: "#f6c453", greetingFont: `700 54px ${SANS}`, greetingGap: 92,
      bodyColor: "#fdfbf2", bodyFont: `600 43px ${SANS}`, bodyWidth: 790, lineHeight: 64,
      signGap: 56, signFont: `700 48px ${SANS}`, signLineHeight: 64
    });
  }
};

function drawCard(canvas, state) {
  const ctx = canvas.getContext("2d");
  (THEME_DRAW[state.theme] || THEME_DRAW.classic)(ctx, state);
}

/* ------------------------------------------------------------------ */
/* AI blessing generation (bring-your-own-key, graceful fallback)    */
/* Nebius Token Factory serves open models through an OpenAI-        */
/* compatible API, so both providers share one request shape.        */
/* ------------------------------------------------------------------ */
const AI_PROVIDERS = {
  nebius: {
    label: "Nebius",
    endpoint: "https://api.tokenfactory.nebius.com/v1/chat/completions",
    defaultModel: "meta-llama/Meta-Llama-3.1-70B-Instruct"
  },
  openai: {
    label: "OpenAI",
    endpoint: "https://api.openai.com/v1/chat/completions",
    defaultModel: "gpt-4o-mini"
  }
};

async function generateWithAI({ provider, apiKey, model, tone, recipient, sender }) {
  const cfg = AI_PROVIDERS[provider] || AI_PROVIDERS.nebius;
  const toneGuide = {
    warm: "warm, heartfelt and sincere",
    funny: "light-hearted and genuinely funny, with one good joke",
    romantic: "romantic and tender, for a partner",
    formal: "polished and formal, suitable for a colleague or client"
  }[tone] || "warm and sincere";

  const prompt =
    `Write a Christmas card blessing that is ${toneGuide}. ` +
    (recipient ? `It is for ${recipient}. ` : "") +
    (sender ? `It is from ${sender}. ` : "") +
    "40 to 70 words. No placeholders, no quotation marks, no greeting line " +
    "like 'Dear ...' and no sign-off — just the blessing itself.";

  const res = await fetch(cfg.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + apiKey
    },
    body: JSON.stringify({
      model: model || cfg.defaultModel,
      messages: [
        { role: "system", content: "You write short, beautiful Christmas card blessings." },
        { role: "user", content: prompt }
      ],
      temperature: 0.9,
      max_tokens: 220
    })
  });
  if (!res.ok) {
    let detail = "";
    try { detail = (await res.json())?.error?.message || ""; } catch (e) { /* ignore */ }
    throw new Error(`${cfg.label} returned ${res.status}${detail ? ": " + detail : ""}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("The model returned an empty blessing.");
  return text.replace(/^["“]|["”]$/g, "").slice(0, 420);
}

/* ------------------------------------------------------------------ */
/* Browser wiring                                                     */
/* ------------------------------------------------------------------ */
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const canvas = $("cardCanvas");
  const state = decodeState(window.location.search);
  if (!state.blessing) state.blessing = pickBlessing(state.tone, "");

  const els = {
    recipient: $("recipient"), sender: $("sender"), blessing: $("blessing"),
    provider: $("provider"), apiKey: $("apiKey"), apiKeyLabel: $("apiKeyLabel"),
    model: $("model"), toast: $("toast"),
    generateBtn: $("generateBtn")
  };
  els.recipient.value = state.recipient;
  els.sender.value = state.sender;
  els.blessing.value = state.blessing;
  // Keys/models are stored per provider; the pre-v2 single key was OpenAI's.
  if (!localStorage.getItem("northpost.openai.apiKey") && localStorage.getItem("northpost.apiKey")) {
    localStorage.setItem("northpost.openai.apiKey", localStorage.getItem("northpost.apiKey"));
    if (localStorage.getItem("northpost.model")) {
      localStorage.setItem("northpost.openai.model", localStorage.getItem("northpost.model"));
    }
  }
  els.provider.value = localStorage.getItem("northpost.provider") || "nebius";
  function loadProviderSettings() {
    const p = els.provider.value;
    els.apiKeyLabel.textContent = AI_PROVIDERS[p].label + " API key";
    els.apiKey.value = localStorage.getItem(`northpost.${p}.apiKey`) || "";
    els.model.value = localStorage.getItem(`northpost.${p}.model`) || AI_PROVIDERS[p].defaultModel;
  }
  loadProviderSettings();

  let toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.textContent = ""; }, 4200);
  }

  function syncPickers() {
    document.querySelectorAll("#toneRow .chip").forEach((b) =>
      b.setAttribute("aria-checked", String(b.dataset.tone === state.tone)));
    document.querySelectorAll("#themeGrid .theme-swatch").forEach((b) =>
      b.setAttribute("aria-checked", String(b.dataset.theme === state.theme)));
  }
  function render() {
    state.recipient = els.recipient.value;
    state.sender = els.sender.value;
    state.blessing = els.blessing.value;
    drawCard(canvas, state);
  }
  syncPickers();
  render();

  ["recipient", "sender", "blessing"].forEach((id) =>
    els[id].addEventListener("input", render));

  $("toneRow").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tone]");
    if (!btn) return;
    state.tone = btn.dataset.tone;
    syncPickers();
  });
  $("themeGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-theme]");
    if (!btn) return;
    state.theme = btn.dataset.theme;
    syncPickers();
    render();
  });

  els.provider.addEventListener("change", () => {
    localStorage.setItem("northpost.provider", els.provider.value);
    loadProviderSettings();
  });
  els.apiKey.addEventListener("change", () =>
    localStorage.setItem(`northpost.${els.provider.value}.apiKey`, els.apiKey.value.trim()));
  els.model.addEventListener("change", () =>
    localStorage.setItem(`northpost.${els.provider.value}.model`, els.model.value.trim()));

  $("shuffleBtn").addEventListener("click", () => {
    els.blessing.value = pickBlessing(state.tone, els.blessing.value);
    render();
    toast("A classic from the Northpost drawer.");
  });

  els.generateBtn.addEventListener("click", async () => {
    const apiKey = els.apiKey.value.trim();
    if (!apiKey) {
      els.blessing.value = pickBlessing(state.tone, els.blessing.value);
      render();
      toast("No API key saved, so we used a hand-written classic. Add a key in AI settings for a fresh one.");
      return;
    }
    els.generateBtn.disabled = true;
    els.generateBtn.textContent = "The elves are writing…";
    try {
      els.blessing.value = await generateWithAI({
        provider: els.provider.value,
        apiKey,
        model: els.model.value.trim(),
        tone: state.tone,
        recipient: els.recipient.value.trim(),
        sender: els.sender.value.trim()
      });
      render();
      toast("Fresh from the elves. Edit it however you like.");
    } catch (err) {
      els.blessing.value = pickBlessing(state.tone, els.blessing.value);
      render();
      toast("AI could not be reached (" + err.message + "). Used a classic instead.");
    } finally {
      els.generateBtn.disabled = false;
      els.generateBtn.textContent = "Generate blessing with AI";
    }
  });

  $("downloadBtn").addEventListener("click", () => {
    render();
    canvas.toBlob((blob) => {
      const a = document.createElement("a");
      const who = els.recipient.value.trim().replace(/[^\w-]+/g, "-") || "christmas";
      a.href = URL.createObjectURL(blob);
      a.download = `northpost-card-for-${who}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("PNG downloaded — 1080 × 1350, ready to send.");
    }, "image/png");
  });

  $("shareBtn").addEventListener("click", async () => {
    render();
    const url = window.location.origin + window.location.pathname + "?" + encodeState(state);
    try {
      await navigator.clipboard.writeText(url);
      toast("Share link copied. Whoever opens it sees this exact card.");
    } catch (e) {
      window.prompt("Copy your share link:", url);
    }
  });
}

/* Exported for the Node test harness; ignored in the browser. */
if (typeof module !== "undefined" && module.exports) {
  module.exports = { BLESSINGS, TONES, THEMES, AI_PROVIDERS, generateWithAI, pickBlessing, encodeState, decodeState, wrapText, seededRandom, drawCard };
}
