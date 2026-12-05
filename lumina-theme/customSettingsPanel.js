(() => {
  if (window.__agyCustomSettingsInstalled) return "already-present";
  window.__agyCustomSettingsInstalled = true;

  const STYLE_ID = "agy-custom-settings-style";
  const NAV_ID = "agy-custom-nav-btn";
  const PANE_ID = "agy-custom-settings-pane";
  const CMD_PREFIX = "[agy-custom] ";

  const state = {
    data: null,
    config: null,
    isOpen: false,
    statusText: "",
    statusErr: false,
    busy: false,
    applySeq: 0,
    pendingCount: 0,
    initSeqAtSend: 0,
    sliderTimer: 0,
    lastDialog: null,
    lastRightPane: null,
    lastSidebar: null,
    activeNavMarker: "",
  };

  function getCfg() {
    if (!state.config || typeof state.config !== "object") state.config = {};
    return state.config;
  }

  function getStyle() {
    const cfg = getCfg();
    if (!cfg.style || typeof cfg.style !== "object") cfg.style = {};
    return cfg.style;
  }

  function mergeServerConfigInPlace(nextCfg) {
    if (!nextCfg || typeof nextCfg !== "object") return;
    const cur = getCfg();
    const curStyle = getStyle();
    const curDark = (cur.dark && typeof cur.dark === "object") ? cur.dark : {};
    const curLight = (cur.light && typeof cur.light === "object") ? cur.light : {};
    const curAgent = (cur.agentAvatar && typeof cur.agentAvatar === "object") ? cur.agentAvatar : {};
    const curLoading = (cur.loading && typeof cur.loading === "object") ? cur.loading : {};

    Object.assign(cur, nextCfg);
    if (nextCfg.style && typeof nextCfg.style === "object") {
      Object.assign(curStyle, nextCfg.style);
    }
    cur.style = curStyle;
    if (nextCfg.dark && typeof nextCfg.dark === "object") {
      Object.assign(curDark, nextCfg.dark);
    }
    cur.dark = curDark;
    if (nextCfg.light && typeof nextCfg.light === "object") {
      Object.assign(curLight, nextCfg.light);
    }
    cur.light = curLight;
    if (nextCfg.agentAvatar && typeof nextCfg.agentAvatar === "object") {
      Object.assign(curAgent, nextCfg.agentAvatar);
    }
    cur.agentAvatar = curAgent;
    if (nextCfg.loading && typeof nextCfg.loading === "object") {
      Object.assign(curLoading, nextCfg.loading);
    }
    cur.loading = curLoading;
  }

  const FALLBACK_COMPOSER_EFFECTS = {
    none: { label: "Tắt hiệu ứng (Tĩnh)", subtitle: "Giữ khung nhập sạch hoặc tuyết gốc Antigravity", category: "mode", colors: [] },
    "auto-seasonal": { label: "Tự động theo mùa", subtitle: "Tự chuyển theo mùa & lễ VN: Đông/Noel · Tết/Xuân · Biển Hè · Mùa Thu · Trung Thu · Halloween", category: "mode", colors: ["#38bdf8", "#06b6d4", "#facc15"] },
    "noel-frost": { label: "❄️ Đông & Noel", subtitle: "Đóng băng tinh thể thật ở 2 góc + tuyết đọng viền trên & bông tuyết đa tầng", category: "event", colors: ["#e0f2fe", "#93c5fd", "#ffffff"] },
    "tet-blossom": { label: "🧧 Tết & Xuân", subtitle: "Cành mai & đào thủy mặc ở góc + bụi nhũ vàng + cánh hoa rơi đọng & bật nảy 3D", category: "event", colors: ["#ef4444", "#facc15", "#fda4af"] },
    "summer-tide": { label: "🌊 Mùa Hè & Biển Xanh", subtitle: "Sóng biển xanh ngọc & bọt trắng gợn viền trên + nắng khúc xạ & giọt nước bám kính ở góc", category: "event", colors: ["#06b6d4", "#38bdf8", "#fde68a"] },
    "autumn-leaves": { label: "🍁 Mùa Thu & Lá Rụng", subtitle: "Lá thu 3D rơi đọng thành lớp trên viền khung chat & bắn văng khi gõ + nhánh thu ở 2 góc", category: "event", colors: ["#f59e0b", "#ea580c", "#dc2626"] },
    "mid-autumn": { label: "🏮 Trung Thu", subtitle: "Vân mây lụa & bụi sao trăng góc chat + hào quang trăng rằm & đèn trời phối cảnh xa", category: "event", colors: ["#fef08a", "#fb923c", "#cbd5e1"] },
    "halloween-mist": { label: "🎃 Halloween", subtitle: "Tơ nhện siêu mảnh & gai khô ở 2 góc + sương khói đa tầng + tro ma trơi & dơi khi gửi", category: "event", colors: ["#a855f7", "#f97316", "#64748b"] },
  };

  function syncLiveBgEffect(cfgObj) {
    const cfg = cfgObj || state.config;
    if (!cfg || !window.__agyBgEffect || typeof window.__agyBgEffect.setConfig !== "function") return;
    const st = cfg.style || {};
    const hasWp = Boolean(cfg.wallpaper && !/^(NONE|off|false)$/i.test(String(cfg.wallpaper).trim()));
    window.__agyBgEffect.setConfig({
      effect: st.bgEffect || "none",
      hasWallpaper: hasWp,
      intensity: typeof st.bgEffectIntensity === "number" ? st.bgEffectIntensity : 0.85,
      interactHover: st.bgEffectInteractHover !== false,
      interactClick: st.bgEffectInteractClick !== false,
    });
  }

  function syncLiveComposerEffect(cfgObj) {
    const cfg = cfgObj || state.config;
    if (!cfg || !window.__agyComposerEffect || typeof window.__agyComposerEffect.setConfig !== "function") return;
    const st = cfg.style || {};
    window.__agyComposerEffect.setConfig({
      effect: st.composerEffect || "none",
      intensity: typeof st.composerEffectIntensity === "number" ? st.composerEffectIntensity : 0.9,
      typing: st.composerEffectTyping !== false,
      corners: st.composerEffectCorners !== false,
    });
  }

  function sendCmd(action, payload = {}) {
    try {
      console.log(CMD_PREFIX + JSON.stringify({ action, ...payload }));
    } catch (err) {
      console.error("[agy-custom-ui] sendCmd error:", err);
    }
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
      .agy-hidden-by-custom { display: none !important; }
      [data-testid="settings-sidebar"] {
        overflow-y: auto !important;
        overflow-x: hidden !important;
      }
      [data-agy-custom-suppressed="true"] [data-selected="true"],
      [data-agy-custom-suppressed="true"] [aria-selected="true"],
      [data-agy-custom-suppressed="true"] [class*="bg-sidebar-secondary"]:not(#${NAV_ID}) {
        background: transparent !important;
        border-color: transparent !important;
        box-shadow: none !important;
      }
      #${NAV_ID} {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        text-align: left;
        cursor: pointer;
        border: 1px solid transparent;
        transition: background-color 140ms ease, border-color 140ms ease;
      }
      #${NAV_ID}.agy-custom-nav-active {
        background: var(--sidebar-secondary, rgba(45, 79, 103, 0.72)) !important;
        border-color: color-mix(in srgb, var(--primary, #e6c384) 55%, transparent) !important;
        color: var(--foreground) !important;
      }
      #${PANE_ID} {
        flex: 1 1 auto;
        width: 100%;
        min-width: 0;
        height: 100%;
        overflow-y: auto;
        padding: 22px 26px 28px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        color: var(--foreground);
        box-sizing: border-box;
      }
      #${PANE_ID} * { box-sizing: border-box; }
      .agy-cs-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding-bottom: 12px;
        padding-right: 44px;
        border-bottom: 1px solid var(--border, rgba(148, 163, 184, 0.16));
      }
      .agy-cs-title {
        font-size: 20px;
        font-weight: 700;
        margin: 0;
        line-height: 1.25;
      }
      .agy-cs-sub {
        font-size: 12.5px;
        color: var(--muted-foreground);
        margin-top: 4px;
      }
      .agy-cs-status {
        font-size: 11.5px;
        padding: 5px 10px;
        border-radius: 999px;
        border: 1px solid var(--border, rgba(148,163,184,0.2));
        background: var(--card, rgba(17,22,31,0.5));
        color: var(--muted-foreground);
        white-space: nowrap;
      }
      .agy-cs-status.ok { border-color: rgba(74, 222, 128, 0.45); color: #86efac; }
      .agy-cs-status.err { border-color: rgba(248, 113, 113, 0.5); color: #fca5a5; }
      .agy-cs-section {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 14px 16px;
        border-radius: 12px;
        border: 1px solid var(--card-border, rgba(148,163,184,0.16));
        background: var(--card, rgba(17,22,31,0.45));
      }
      .agy-cs-sec-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .agy-cs-sec-title {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--foreground);
      }
      .agy-cs-sec-note {
        font-size: 11.5px;
        color: var(--muted-foreground);
      }
      .agy-cs-fx-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 18px;
        padding: 10px 12px;
        border-radius: 10px;
        background: rgba(8, 12, 20, 0.38);
        border: 1px solid rgba(148, 163, 184, 0.16);
      }
      .agy-cs-fx-slider {
        flex: 1 1 200px;
        min-width: 180px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .agy-cs-toggle {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--card-border, rgba(148,163,184,0.24));
        background: rgba(255, 255, 255, 0.05);
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        user-select: none;
      }
      .agy-cs-toggle input[type="checkbox"] {
        accent-color: var(--primary, #e6c384);
        width: 14px;
        height: 14px;
        cursor: pointer;
      }
      .agy-cs-presets {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
        gap: 8px;
      }
      .agy-cs-pcard {
        border: 1px solid var(--card-border, rgba(148,163,184,0.2));
        border-radius: 10px;
        padding: 10px 12px;
        background: rgba(8, 12, 20, 0.4);
        color: var(--foreground);
        cursor: pointer;
        text-align: left;
        display: flex;
        flex-direction: column;
        gap: 5px;
        transition: border-color 140ms ease, transform 140ms ease;
      }
      .agy-cs-pcard:hover { border-color: var(--primary, #e6c384); transform: translateY(-1px); }
      .agy-cs-pcard.active {
        border-color: var(--primary, #e6c384);
        box-shadow: 0 0 0 1px var(--primary, #e6c384);
      }
      .agy-cs-swatches { display: flex; gap: 4px; }
      .agy-cs-sw { width: 12px; height: 12px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.2); }
      .agy-cs-sliders {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 12px 18px;
      }
      .agy-cs-sl-row { display: flex; flex-direction: column; gap: 4px; }
      .agy-cs-sl-top { display: flex; justify-content: space-between; font-size: 12px; }
      .agy-cs-sl-val { font-family: monospace; color: var(--primary, #e6c384); font-size: 11.5px; }
      .agy-cs-sl-row input[type="range"] { width: 100%; accent-color: var(--primary, #e6c384); cursor: pointer; }
      .agy-cs-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .agy-cs-btn {
        padding: 6px 11px;
        border-radius: 8px;
        border: 1px solid var(--card-border, rgba(148,163,184,0.25));
        background: rgba(255,255,255,0.06);
        color: var(--foreground);
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
      }
      .agy-cs-btn:hover { border-color: var(--primary, #e6c384); }
      .agy-cs-btn.primary {
        background: var(--primary, #e6c384);
        color: var(--primary-foreground, #14161d);
        border-color: transparent;
        font-weight: 700;
      }
      .agy-cs-btn.danger {
        border-color: rgba(248, 113, 113, 0.4);
        color: #fca5a5;
      }
      .agy-cs-select, .agy-cs-input {
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--card-border, rgba(148,163,184,0.25));
        background: rgba(10, 14, 22, 0.75);
        color: var(--foreground);
        font-size: 12px;
      }
      .agy-cs-gif-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .agy-cs-gif-chip {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 8px;
        border-radius: 8px;
        border: 1px solid var(--card-border, rgba(148,163,184,0.2));
        background: rgba(10, 14, 22, 0.55);
        font-size: 11.5px;
      }
      .agy-cs-color-row {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
        gap: 8px;
      }
      .agy-cs-color-chip {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 8px;
        border-radius: 8px;
        border: 1px solid var(--card-border, rgba(148,163,184,0.2));
        background: rgba(10, 14, 22, 0.5);
        font-size: 11.5px;
      }
      .agy-cs-color-chip input[type="color"] {
        width: 24px;
        height: 24px;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
      }
      @keyframes agy-gq-spin-anim {
        from { transform: rotate(-90deg); }
        to { transform: rotate(270deg); }
      }
      .agy-gq-wrap {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-left: 2px;
        flex: 0 0 auto;
        white-space: nowrap;
      }
      .agy-gq-divider {
        width: 1px;
        height: 12px;
        background: currentColor;
        opacity: 0.18;
        flex: 0 0 auto;
      }
      .agy-gq-bar {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 26px;
        padding: 0 7px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--muted-foreground, #cbd5e1);
        font-size: 11.5px;
        line-height: 1;
        font-variant-numeric: tabular-nums;
        cursor: pointer;
        user-select: none;
        transition: background-color 140ms ease, border-color 140ms ease, opacity 140ms ease;
      }
      .agy-gq-bar:hover {
        background: rgba(255, 255, 255, 0.06);
        border-color: color-mix(in srgb, var(--primary, #e6c384) 36%, transparent);
      }
      .agy-gq-bar:active {
        transform: scale(0.98);
      }
      body.theme-light .agy-gq-bar {
        color: #475569;
      }
      body.theme-light .agy-gq-bar:hover {
        background: rgba(15, 23, 42, 0.05);
      }
      .agy-gq-metric {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .agy-gq-ring {
        width: 13px;
        height: 13px;
        flex: 0 0 auto;
        transform: rotate(-90deg);
      }
      .agy-gq-ring-track {
        fill: none;
        stroke: currentColor;
        stroke-opacity: 0.18;
        stroke-width: 1.75;
      }
      .agy-gq-ring-fill {
        fill: none;
        stroke-width: 1.85;
        stroke-linecap: round;
        transition: stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1), stroke 200ms ease;
      }
      .agy-gq-bar.agy-gq-loading .agy-gq-ring {
        animation: agy-gq-spin-anim 1.1s linear infinite;
      }
      html.agy-window-idle .agy-gq-bar.agy-gq-loading .agy-gq-ring {
        animation: none !important;
      }
      .agy-gq-lbl {
        font-size: 10.5px;
        font-weight: 500;
        opacity: 0.64;
      }
      .agy-gq-val {
        font-size: 11.5px;
        font-weight: 600;
        color: var(--foreground, #f8fafc);
      }
      body.theme-light .agy-gq-val {
        color: #0f172a;
      }
      .agy-gq-ok .agy-gq-ring-fill { stroke: #6ee7b7; }
      .agy-gq-warn .agy-gq-ring-fill { stroke: #fbbf24; }
      .agy-gq-warn .agy-gq-val { color: #fbbf24; }
      .agy-gq-low .agy-gq-ring-fill { stroke: #fb7185; }
      .agy-gq-low .agy-gq-val { color: #fb7185; }
      .agy-gq-ctx-ok .agy-gq-ring-fill { stroke: #38bdf8; }
      .agy-gq-ctx-warn .agy-gq-ring-fill { stroke: #fbbf24; }
      .agy-gq-ctx-warn .agy-gq-val { color: #fbbf24; }
      .agy-gq-ctx-high .agy-gq-ring-fill { stroke: #fb7185; }
      .agy-gq-ctx-high .agy-gq-val { color: #fb7185; }
      body.theme-light .agy-gq-ok .agy-gq-ring-fill { stroke: #059669; }
      body.theme-light .agy-gq-warn .agy-gq-ring-fill { stroke: #d97706; }
      body.theme-light .agy-gq-warn .agy-gq-val { color: #d97706; }
      body.theme-light .agy-gq-low .agy-gq-ring-fill { stroke: #e11d48; }
      body.theme-light .agy-gq-low .agy-gq-val { color: #e11d48; }
      body.theme-light .agy-gq-ctx-ok .agy-gq-ring-fill { stroke: #0284c7; }
      body.theme-light .agy-gq-ctx-warn .agy-gq-ring-fill { stroke: #d97706; }
      body.theme-light .agy-gq-ctx-warn .agy-gq-val { color: #d97706; }
      body.theme-light .agy-gq-ctx-high .agy-gq-ring-fill { stroke: #e11d48; }
      body.theme-light .agy-gq-ctx-high .agy-gq-val { color: #e11d48; }
      html[data-agy-ctx-ring-active="1"] [data-testid="context-usage-indicator"] {
        display: none !important;
      }
      .agy-gq-muted {
        opacity: 0.72;
        font-size: 11px;
      }
      @container input-footer (max-width: 470px) {
        .agy-gq-bar {
          gap: 5px;
          padding: 0 5px;
        }
      }
      #agy-gq-popover {
        position: fixed;
        z-index: 2147483000;
        pointer-events: none;
        min-width: 218px;
        max-width: 268px;
        padding: 10px 12px;
        border-radius: 11px;
        border: 1px solid var(--glass-border, rgba(148, 163, 184, 0.24));
        background: var(--onyx-frame, rgba(18, 20, 30, 0.94));
        color: var(--foreground, #f8fafc);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.38);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        opacity: 0;
        transform: translateY(4px);
        transition: opacity 130ms ease, transform 130ms ease;
        font-size: 11.5px;
        line-height: 1.35;
      }
      #agy-gq-popover.agy-gq-pop-open {
        opacity: 1;
        transform: translateY(0);
      }
      body.theme-light #agy-gq-popover {
        background: rgba(252, 248, 244, 0.96);
        border-color: rgba(15, 23, 42, 0.14);
        color: #1e293b;
        box-shadow: 0 10px 26px rgba(15, 23, 42, 0.14);
      }
      html.agy-window-idle #agy-gq-popover {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      .agy-gq-pop-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
        padding-bottom: 6px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      }
      .agy-gq-pop-title {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-weight: 700;
        font-size: 12px;
      }
      .agy-gq-pop-star {
        width: 12px;
        height: 12px;
        color: var(--primary, #e6c384);
        flex: 0 0 auto;
      }
      .agy-gq-pop-badge {
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.14);
        opacity: 0.85;
        max-width: 112px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .agy-gq-pop-rows {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .agy-gq-pop-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .agy-gq-pop-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .agy-gq-pop-name {
        font-weight: 600;
      }
      .agy-gq-pop-pct {
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .agy-gq-pop-pct.agy-gq-ok { color: #6ee7b7; }
      .agy-gq-pop-pct.agy-gq-warn { color: #fbbf24; }
      .agy-gq-pop-pct.agy-gq-low { color: #fb7185; }
      .agy-gq-pop-pct.agy-gq-ctx-ok { color: #38bdf8; }
      .agy-gq-pop-pct.agy-gq-ctx-warn { color: #fbbf24; }
      .agy-gq-pop-pct.agy-gq-ctx-high { color: #fb7185; }
      body.theme-light .agy-gq-pop-pct.agy-gq-ok { color: #059669; }
      body.theme-light .agy-gq-pop-pct.agy-gq-warn { color: #d97706; }
      body.theme-light .agy-gq-pop-pct.agy-gq-low { color: #e11d48; }
      body.theme-light .agy-gq-pop-pct.agy-gq-ctx-ok { color: #0284c7; }
      body.theme-light .agy-gq-pop-pct.agy-gq-ctx-warn { color: #d97706; }
      body.theme-light .agy-gq-pop-pct.agy-gq-ctx-high { color: #e11d48; }
      .agy-gq-pop-track {
        width: 100%;
        height: 4px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.2);
        overflow: hidden;
      }
      .agy-gq-pop-stack {
        display: flex;
        width: 100%;
        height: 5px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.2);
        overflow: hidden;
      }
      .agy-gq-pop-seg-inst {
        height: 100%;
        background: rgba(56, 189, 248, 0.86);
        transition: width 260ms ease;
      }
      .agy-gq-pop-seg-chat {
        height: 100%;
        background: rgba(167, 139, 250, 0.85);
        transition: width 260ms ease;
      }
      body.theme-light .agy-gq-pop-seg-inst { background: #0284c7; }
      body.theme-light .agy-gq-pop-seg-chat { background: #7c3aed; }
      .agy-gq-pop-sep {
        border-top: 1px solid rgba(148, 163, 184, 0.16);
        padding-top: 7px;
        margin-top: 1px;
      }
      .agy-gq-pop-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 300ms ease;
      }
      .agy-gq-pop-fill.agy-gq-ok { background: #6ee7b7; }
      .agy-gq-pop-fill.agy-gq-warn { background: #fbbf24; }
      .agy-gq-pop-fill.agy-gq-low { background: #fb7185; }
      body.theme-light .agy-gq-pop-fill.agy-gq-ok { background: #059669; }
      body.theme-light .agy-gq-pop-fill.agy-gq-warn { background: #d97706; }
      body.theme-light .agy-gq-pop-fill.agy-gq-low { background: #e11d48; }
      .agy-gq-pop-sub {
        font-size: 10.5px;
        opacity: 0.72;
      }
      .agy-gq-pop-foot {
        margin-top: 8px;
        padding-top: 6px;
        border-top: 1px solid rgba(148, 163, 184, 0.14);
        font-size: 10.5px;
        opacity: 0.68;
        text-align: right;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function findSettingsContext() {
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"], .settings-modal-container'));
    for (const dlg of dialogs) {
      if (!dlg || dlg.offsetWidth < 300 || dlg.offsetHeight < 200) continue;

      let sb = dlg.querySelector('[data-testid="settings-sidebar"]');
      if (!sb) {
        const candidates = Array.from(dlg.querySelectorAll("div, nav, aside"));
        sb = candidates.find((el) => {
          const txt = el.innerText || "";
          return (
            el.offsetWidth > 120 &&
            el.offsetWidth < 340 &&
            txt.includes("General") &&
            txt.includes("Appearance") &&
            txt.includes("Models")
          );
        });
      }
      if (!sb) continue;

      // Walk up from sb until parent (including dlg itself) contains the right content sibling column
      let sbCol = sb;
      let splitRow = sb.parentElement;
      while (splitRow && sbCol !== dlg) {
        const visibleCols = Array.from(splitRow.children).filter(
          (c) => c !== sbCol && c.offsetWidth > 220
        );
        if (visibleCols.length > 0) {
          return { dlg, sb, sbCol, rightPane: visibleCols[0] };
        }
        sbCol = splitRow;
        splitRow = splitRow.parentElement;
      }
    }
    return null;
  }

  function readActiveNavMarker(sb) {
    if (!sb) return "";
    const active = sb.querySelector(
      `[aria-selected="true"]:not(#${NAV_ID}), [data-selected="true"]:not(#${NAV_ID}), [class*="bg-sidebar-secondary"]:not(#${NAV_ID})`
    );
    return active ? String(active.textContent || "").trim() : "";
  }

  function hideNativeRightPane(rightPane, hide) {
    if (!hide) {
      for (const hiddenEl of Array.from(document.querySelectorAll(".agy-hidden-by-custom"))) {
        hiddenEl.classList.remove("agy-hidden-by-custom");
      }
    }
    if (!rightPane) return;
    const closeSelector = 'button[aria-label="Close"], button[aria-label="关闭"], button.top-4.right-4';
    const walkHide = (container, depth) => {
      if (!container || depth > 4) return;
      for (const ch of Array.from(container.children)) {
        if (ch.id === PANE_ID) continue;
        if (ch.matches && ch.matches(closeSelector)) continue;
        if (ch.querySelector && ch.querySelector(closeSelector)) {
          walkHide(ch, depth + 1);
          continue;
        }
        ch.classList.toggle("agy-hidden-by-custom", hide);
      }
    };
    walkHide(rightPane, 0);
  }

  function flushPendingSliderSave() {
    if (state.sliderTimer) {
      clearTimeout(state.sliderTimer);
      state.sliderTimer = 0;
      applyUpdate();
    }
  }

  function scheduleSliderSave() {
    if (state.sliderTimer) clearTimeout(state.sliderTimer);
    state.sliderTimer = setTimeout(() => {
      state.sliderTimer = 0;
      applyUpdate();
    }, 180);
  }

  function closeCustomTab() {
    flushPendingSliderSave();
    state.isOpen = false;
    state.activeNavMarker = "";
    const btn = document.getElementById(NAV_ID);
    if (btn) btn.classList.remove("agy-custom-nav-active");
    if (state.lastSidebar) state.lastSidebar.removeAttribute("data-agy-custom-suppressed");
    hideNativeRightPane(state.lastRightPane, false);
    const pane = document.getElementById(PANE_ID);
    if (pane) pane.style.display = "none";
  }

  function openCustomTab(ctx) {
    state.isOpen = true;
    state.lastDialog = ctx.dlg;
    state.lastSidebar = ctx.sb;
    state.lastRightPane = ctx.rightPane;
    state.activeNavMarker = readActiveNavMarker(ctx.sb);

    ctx.sb.setAttribute("data-agy-custom-suppressed", "true");
    const btn = document.getElementById(NAV_ID);
    if (btn) btn.classList.add("agy-custom-nav-active");

    hideNativeRightPane(ctx.rightPane, true);

    let pane = document.getElementById(PANE_ID);
    if (!pane || pane.parentElement !== ctx.rightPane) {
      if (pane) pane.remove();
      pane = document.createElement("div");
      pane.id = PANE_ID;
      ctx.rightPane.appendChild(pane);
    }
    pane.style.display = "flex";

    if (!state.data) {
      pane.textContent = "Đang tải cấu hình agy cua Dung...";
      state.initSeqAtSend = state.applySeq;
      sendCmd("init");
    } else {
      if (pane.querySelector(".agy-cs-pcard")) {
        syncUiFromConfig();
      } else {
        renderPane();
      }
      if (!state.busy && !state.sliderTimer && state.pendingCount === 0) {
        state.initSeqAtSend = state.applySeq;
        sendCmd("init");
      }
    }
  }

  function applyUpdate(extra = {}) {
    if (!state.config) return;
    if (state.sliderTimer) {
      clearTimeout(state.sliderTimer);
      state.sliderTimer = 0;
    }
    state.applySeq += 1;
    state.pendingCount += 1;
    state.busy = true;
    state.statusText = "Đang áp dụng...";
    state.statusErr = false;
    updateStatusBadge();
    sendCmd("apply", {
      seq: state.applySeq,
      config: state.config,
      ...extra,
    });
  }

  function updateStatusBadge() {
    const el = document.getElementById("agy-cs-status-badge");
    if (!el) return;
    el.textContent = state.statusText || "Sẵn sàng (Live Apply)";
    el.className = "agy-cs-status" + (state.statusErr ? " err" : state.statusText.startsWith("✓") ? " ok" : "");
  }

  function syncUiFromConfig() {
    const pane = document.getElementById(PANE_ID);
    if (!pane || !state.config) return;
    const cfg = getCfg();
    const st = getStyle();

    for (const el of pane.querySelectorAll("[data-preset-key]")) {
      el.classList.toggle("active", el.dataset.presetKey === cfg.preset);
    }

    const curFx = st.bgEffect || "none";
    for (const el of pane.querySelectorAll("[data-fx-key]")) {
      el.classList.toggle("active", el.dataset.fxKey === curFx);
    }

    const curInt = typeof st.bgEffectIntensity === "number" ? st.bgEffectIntensity : 0.85;
    const fxIntInp = pane.querySelector('[data-fx-intensity="1"]');
    const fxIntVal = pane.querySelector('[data-fx-intensity-val="1"]');
    if (fxIntInp && document.activeElement !== fxIntInp) fxIntInp.value = String(curInt);
    if (fxIntVal) fxIntVal.textContent = Math.round(curInt * 100) + "%";

    for (const cb of pane.querySelectorAll("[data-fx-toggle]")) {
      cb.checked = st[cb.dataset.fxToggle] !== false;
    }

    const curCfx = st.composerEffect || "auto-seasonal";
    for (const el of pane.querySelectorAll("[data-cfx-key]")) {
      el.classList.toggle("active", el.dataset.cfxKey === curCfx);
    }

    const curCfxInt = typeof st.composerEffectIntensity === "number" ? st.composerEffectIntensity : 0.9;
    const cfxIntInp = pane.querySelector('[data-cfx-intensity="1"]');
    const cfxIntVal = pane.querySelector('[data-cfx-intensity-val="1"]');
    if (cfxIntInp && document.activeElement !== cfxIntInp) cfxIntInp.value = String(curCfxInt);
    if (cfxIntVal) cfxIntVal.textContent = Math.round(curCfxInt * 100) + "%";

    for (const cb of pane.querySelectorAll("[data-cfx-toggle]")) {
      cb.checked = st[cb.dataset.cfxToggle] !== false;
    }

    const autoBadge = pane.querySelector('[data-cfx-auto-badge="1"]');
    if (autoBadge && window.__agyComposerEffect) {
      const resolved = typeof window.__agyComposerEffect.resolveSeasonalEffect === "function"
        ? window.__agyComposerEffect.resolveSeasonalEffect()
        : "none";
      const cfxCatalog = (state.data && state.data.composerEffects) || FALLBACK_COMPOSER_EFFECTS;
      const resolvedLbl = resolved === "none" ? "Ngày thường (Tắt)" : (cfxCatalog[resolved]?.label || resolved);
      autoBadge.textContent = curCfx === "auto-seasonal" ? `Hôm nay: ${resolvedLbl}` : "";
    }

    for (const cb of pane.querySelectorAll("[data-style-toggle]")) {
      cb.checked = st[cb.dataset.styleToggle] !== false;
    }

    for (const inp of pane.querySelectorAll("[data-slider-key]")) {
      const k = inp.dataset.sliderKey;
      const v = st[k] ?? 0;
      if (document.activeElement !== inp) inp.value = String(v);
      const lbl = pane.querySelector(`[data-slider-val="${k}"]`);
      if (lbl) lbl.textContent = String(v) + (lbl.dataset.unit || "");
    }

    const fontSel = pane.querySelector('[data-font-sel="1"]');
    if (fontSel && document.activeElement !== fontSel) {
      fontSel.value = st.fontPreset || "default";
    }

    const wpPosSel = pane.querySelector('[data-wp-pos-sel="1"]');
    if (wpPosSel && document.activeElement !== wpPosSel) {
      wpPosSel.value = cfg.wallpaperPosition || "right top";
    }

    for (const pk of pane.querySelectorAll("[data-color-mode][data-color-key]")) {
      if (document.activeElement === pk) continue;
      const mode = pk.dataset.colorMode;
      const key = pk.dataset.colorKey;
      const hex = (cfg[mode] && cfg[mode][key]) || "#000000";
      pk.value = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#000000";
    }

    const ld = cfg.loading || {};
    const ldTitle = pane.querySelector('[data-ld-field="title"]');
    if (ldTitle && document.activeElement !== ldTitle) ldTitle.value = ld.title || "";
    const ldSub = pane.querySelector('[data-ld-field="subtitle"]');
    if (ldSub && document.activeElement !== ldSub) ldSub.value = ld.subtitle || "";

    updateStatusBadge();
  }

  function renderPane() {
    const pane = document.getElementById(PANE_ID);
    if (!pane || !state.data || !state.config) return;
    pane.replaceChildren();

    const cfg = getCfg();
    const st = getStyle();
    const data = state.data;

    // Header
    const header = document.createElement("div");
    header.className = "agy-cs-header";

    const hLeft = document.createElement("div");
    const title = document.createElement("h2");
    title.className = "agy-cs-title";
    title.textContent = "agy cua Dung";
    const sub = document.createElement("div");
    sub.className = "agy-cs-sub";
    sub.textContent = "Tùy biến 14 Preset màu, ảnh động (GIF/WebP/APNG/AVIF), hiệu ứng nền WebGL2, hiệu ứng mùa khung chat, vòng Quota & Context Window.";
    hLeft.append(title, sub);

    const hRight = document.createElement("div");
    hRight.className = "agy-cs-row";
    const badge = document.createElement("span");
    badge.id = "agy-cs-status-badge";
    badge.className = "agy-cs-status" + (state.statusErr ? " err" : state.statusText.startsWith("✓") ? " ok" : "");
    badge.textContent = state.statusText || "Sẵn sàng (Live Apply)";

    const studioBtn = document.createElement("button");
    studioBtn.type = "button";
    studioBtn.className = "agy-cs-btn";
    studioBtn.textContent = "🌐 Mở Web Studio";
    studioBtn.onclick = () => sendCmd("openWebStudio");

    hRight.append(badge, studioBtn);
    header.append(hLeft, hRight);
    pane.appendChild(header);

    // 1. Color Presets (14 Presets)
    const secPreset = document.createElement("div");
    secPreset.className = "agy-cs-section";
    const pHead = document.createElement("div");
    pHead.className = "agy-cs-sec-head";
    const pTitle = document.createElement("div");
    pTitle.className = "agy-cs-sec-title";
    pTitle.textContent = "🎨 Bộ Preset Màu (14 Chủ Đề)";
    pHead.appendChild(pTitle);

    const pGrid = document.createElement("div");
    pGrid.className = "agy-cs-presets";
    for (const [key, p] of Object.entries(data.presets || {})) {
      const card = document.createElement("button");
      card.type = "button";
      card.dataset.presetKey = key;
      card.className = "agy-cs-pcard" + (cfg.preset === key ? " active" : "");

      const sw = document.createElement("div");
      sw.className = "agy-cs-swatches";
      const swList = Array.isArray(p.swatches) && p.swatches.length
        ? p.swatches
        : [p.dark.chromeBg, p.dark.surfaceBase, p.dark.primary, p.dark.accentBlue, p.dark.accentAqua];
      for (const hex of swList) {
        const d = document.createElement("span");
        d.className = "agy-cs-sw";
        d.style.background = hex;
        sw.appendChild(d);
      }
      const nm = document.createElement("div");
      nm.style.fontWeight = "600";
      nm.style.fontSize = "12px";
      nm.textContent = p.label || key;

      const ds = document.createElement("div");
      ds.style.fontSize = "10.5px";
      ds.style.color = "var(--muted-foreground)";
      ds.textContent = p.description || "";

      card.append(sw, nm, ds);
      card.onclick = () => {
        const curCfg = getCfg();
        const curSt = getStyle();
        const keepBgEffect = curSt.bgEffect || "none";
        const keepIntensity = typeof curSt.bgEffectIntensity === "number" ? curSt.bgEffectIntensity : 0.85;
        const keepHover = curSt.bgEffectInteractHover !== false;
        const keepClick = curSt.bgEffectInteractClick !== false;
        curCfg.preset = key;
        curCfg.dark = Object.assign(curCfg.dark || {}, p.dark);
        curCfg.light = Object.assign(curCfg.light || {}, p.light);
        curCfg.agentAvatar = Object.assign(curCfg.agentAvatar || {}, {
          bgStops: p.agentAvatar.bgStops,
          iconStops: p.agentAvatar.iconStops,
        });
        if (p.recommendedStyle) {
          Object.assign(curSt, p.recommendedStyle, {
            bgEffect: keepBgEffect,
            bgEffectIntensity: keepIntensity,
            bgEffectInteractHover: keepHover,
            bgEffectInteractClick: keepClick,
          });
        }
        syncUiFromConfig();
        applyUpdate({ preset: key });
      };
      pGrid.appendChild(card);
    }
    secPreset.append(pHead, pGrid);
    pane.appendChild(secPreset);

    // 2.5. Interactive WebGL2 Screen Effects (keeps custom wallpaper!)
    const secFx = document.createElement("div");
    secFx.className = "agy-cs-section";
    const fxHead = document.createElement("div");
    fxHead.className = "agy-cs-sec-head";
    const fxTitle = document.createElement("div");
    fxTitle.className = "agy-cs-sec-title";
    fxTitle.textContent = "🌌 Hiệu Ứng Nền Tương Tác (WebGL2 60 FPS)";
    const fxNote = document.createElement("div");
    fxNote.className = "agy-cs-sec-note";
    fxNote.textContent = "Tùy chỉnh độ đậm, tương tác di chuột & click · Giữ nguyên wallpaper";
    fxHead.append(fxTitle, fxNote);

    const pushLiveEffect = () => syncLiveBgEffect(getCfg());

    const fxGrid = document.createElement("div");
    fxGrid.className = "agy-cs-presets";
    const curFx = st.bgEffect || "none";
    for (const [key, fx] of Object.entries(data.bgEffects || {})) {
      const card = document.createElement("button");
      card.type = "button";
      card.dataset.fxKey = key;
      card.className = "agy-cs-pcard" + (curFx === key ? " active" : "");

      const sw = document.createElement("div");
      sw.className = "agy-cs-swatches";
      if (Array.isArray(fx.colors) && fx.colors.length) {
        for (const hex of fx.colors) {
          const d = document.createElement("span");
          d.className = "agy-cs-sw";
          d.style.background = hex;
          d.style.boxShadow = `0 0 6px ${hex}`;
          sw.appendChild(d);
        }
      } else {
        const d = document.createElement("span");
        d.className = "agy-cs-sw";
        d.style.background = "rgba(148, 163, 184, 0.35)";
        sw.appendChild(d);
      }

      const nm = document.createElement("div");
      nm.style.fontWeight = "600";
      nm.style.fontSize = "12px";
      nm.textContent = fx.label || key;

      const ds = document.createElement("div");
      ds.style.fontSize = "10.5px";
      ds.style.color = "var(--muted-foreground)";
      ds.textContent = fx.subtitle || "";

      card.append(sw, nm, ds);
      card.onclick = () => {
        getStyle().bgEffect = key;
        pushLiveEffect();
        syncUiFromConfig();
        applyUpdate();
      };
      fxGrid.appendChild(card);
    }

    const fxCtrls = document.createElement("div");
    fxCtrls.className = "agy-cs-fx-controls";

    const fxIntWrap = document.createElement("div");
    fxIntWrap.className = "agy-cs-fx-slider";
    const fxIntTop = document.createElement("div");
    fxIntTop.className = "agy-cs-sl-top";
    const fxIntLbl = document.createElement("span");
    fxIntLbl.textContent = "Độ đậm hiệu ứng";
    const curInt = typeof st.bgEffectIntensity === "number" ? st.bgEffectIntensity : 0.85;
    const fxIntVal = document.createElement("span");
    fxIntVal.className = "agy-cs-sl-val";
    fxIntVal.dataset.fxIntensityVal = "1";
    fxIntVal.textContent = Math.round(curInt * 100) + "%";
    fxIntTop.append(fxIntLbl, fxIntVal);
    const fxIntInp = document.createElement("input");
    fxIntInp.type = "range";
    fxIntInp.min = "0.10";
    fxIntInp.max = "1.50";
    fxIntInp.step = "0.05";
    fxIntInp.value = String(curInt);
    fxIntInp.dataset.fxIntensity = "1";
    fxIntInp.style.accentColor = "var(--primary, #e6c384)";
    fxIntInp.oninput = () => {
      const curSt = getStyle();
      curSt.bgEffectIntensity = Number(fxIntInp.value);
      fxIntVal.textContent = Math.round(curSt.bgEffectIntensity * 100) + "%";
      pushLiveEffect();
      scheduleSliderSave();
    };
    fxIntInp.onchange = () => {
      getStyle().bgEffectIntensity = Number(fxIntInp.value);
      applyUpdate();
    };
    fxIntWrap.append(fxIntTop, fxIntInp);

    const mkToggle = (key, labelTxt) => {
      const lbl = document.createElement("label");
      lbl.className = "agy-cs-toggle";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.dataset.fxToggle = key;
      cb.checked = st[key] !== false;
      cb.onchange = () => {
        getStyle()[key] = cb.checked;
        pushLiveEffect();
        applyUpdate();
      };
      const sp = document.createElement("span");
      sp.textContent = labelTxt;
      lbl.append(cb, sp);
      return lbl;
    };

    fxCtrls.append(
      fxIntWrap,
      mkToggle("bgEffectInteractHover", "Tương tác di chuột (Hover)"),
      mkToggle("bgEffectInteractClick", "Sóng lan khi nhấn chuột (Click)")
    );

    secFx.append(fxHead, fxGrid, fxCtrls);
    pane.appendChild(secFx);

    // 2.25. Composer Effects (Seasonal Events & Ambient)
    const secCfx = document.createElement("div");
    secCfx.className = "agy-cs-section";
    const cfxHead = document.createElement("div");
    cfxHead.className = "agy-cs-sec-head";
    const cfxTitle = document.createElement("div");
    cfxTitle.className = "agy-cs-sec-title";
    cfxTitle.textContent = "❄️ Hiệu Ứng Khung Nhập (Mùa & Lễ Hội)";
    const cfxNote = document.createElement("div");
    cfxNote.className = "agy-cs-sec-note";
    cfxNote.dataset.cfxAutoBadge = "1";
    const cfxCatalog = data.composerEffects || FALLBACK_COMPOSER_EFFECTS;
    const curCfx = st.composerEffect || "auto-seasonal";
    if (curCfx === "auto-seasonal" && window.__agyComposerEffect?.resolveSeasonalEffect) {
      const rKey = window.__agyComposerEffect.resolveSeasonalEffect();
      cfxNote.textContent = `Hôm nay: ${rKey === "none" ? "Ngày thường (Tắt)" : (cfxCatalog[rKey]?.label || rKey)}`;
    } else {
      cfxNote.textContent = "Tự ẩn tuyết mặc định khi bật hiệu ứng Lumina (không xếp chồng)";
    }
    cfxHead.append(cfxTitle, cfxNote);

    const pushLiveCfx = () => {
      syncLiveComposerEffect(state.config);
    };

    const renderCfxGroup = (groupTitle, entries) => {
      const wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;flex-direction:column;gap:6px;margin-top:4px;";
      const subLbl = document.createElement("div");
      subLbl.style.cssText = "font-size:11px;font-weight:600;color:var(--muted-foreground);text-transform:uppercase;letter-spacing:0.05em;";
      subLbl.textContent = groupTitle;
      const grid = document.createElement("div");
      grid.className = "agy-cs-presets";
      for (const [key, fx] of entries) {
        const card = document.createElement("button");
        card.type = "button";
        card.dataset.cfxKey = key;
        card.className = "agy-cs-pcard" + (curCfx === key ? " active" : "");

        const sw = document.createElement("div");
        sw.className = "agy-cs-swatches";
        if (Array.isArray(fx.colors) && fx.colors.length) {
          for (const hex of fx.colors) {
            const d = document.createElement("span");
            d.className = "agy-cs-sw";
            d.style.background = hex;
            d.style.boxShadow = `0 0 6px ${hex}`;
            sw.appendChild(d);
          }
        } else {
          const d = document.createElement("span");
          d.className = "agy-cs-sw";
          d.style.background = "rgba(148, 163, 184, 0.35)";
          sw.appendChild(d);
        }

        const nm = document.createElement("div");
        nm.style.fontWeight = "600";
        nm.style.fontSize = "12px";
        nm.textContent = fx.label || key;

        const ds = document.createElement("div");
        ds.style.fontSize = "10.5px";
        ds.style.color = "var(--muted-foreground)";
        ds.textContent = fx.subtitle || "";

        card.append(sw, nm, ds);
        card.onclick = () => {
          getStyle().composerEffect = key;
          pushLiveCfx();
          syncUiFromConfig();
          applyUpdate();
        };
        grid.appendChild(card);
      }
      wrap.append(subLbl, grid);
      return wrap;
    };

    const allCfxEntries = Object.entries(cfxCatalog);
    const modeEntries = allCfxEntries.filter(([, v]) => v.category === "mode");
    const eventEntries = allCfxEntries.filter(([, v]) => v.category === "event");

    const cfxCtrls = document.createElement("div");
    cfxCtrls.className = "agy-cs-fx-controls";

    const cfxIntWrap = document.createElement("div");
    cfxIntWrap.className = "agy-cs-fx-slider";
    const cfxIntTop = document.createElement("div");
    cfxIntTop.className = "agy-cs-sl-top";
    const cfxIntLbl = document.createElement("span");
    cfxIntLbl.textContent = "Độ đậm hiệu ứng khung nhập";
    const curCfxInt = typeof st.composerEffectIntensity === "number" ? st.composerEffectIntensity : 0.9;
    const cfxIntVal = document.createElement("span");
    cfxIntVal.className = "agy-cs-sl-val";
    cfxIntVal.dataset.cfxIntensityVal = "1";
    cfxIntVal.textContent = Math.round(curCfxInt * 100) + "%";
    cfxIntTop.append(cfxIntLbl, cfxIntVal);
    const cfxIntInp = document.createElement("input");
    cfxIntInp.type = "range";
    cfxIntInp.min = "0.20";
    cfxIntInp.max = "1.50";
    cfxIntInp.step = "0.05";
    cfxIntInp.value = String(curCfxInt);
    cfxIntInp.dataset.cfxIntensity = "1";
    cfxIntInp.style.accentColor = "var(--primary, #e6c384)";
    cfxIntInp.oninput = () => {
      const curSt = getStyle();
      curSt.composerEffectIntensity = Number(cfxIntInp.value);
      cfxIntVal.textContent = Math.round(curSt.composerEffectIntensity * 100) + "%";
      pushLiveCfx();
      scheduleSliderSave();
    };
    cfxIntInp.onchange = () => {
      getStyle().composerEffectIntensity = Number(cfxIntInp.value);
      applyUpdate();
    };
    cfxIntWrap.append(cfxIntTop, cfxIntInp);

    const mkCfxToggle = (key, labelTxt) => {
      const lbl = document.createElement("label");
      lbl.className = "agy-cs-toggle";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.dataset.cfxToggle = key;
      cb.checked = st[key] !== false;
      cb.onchange = () => {
        getStyle()[key] = cb.checked;
        pushLiveCfx();
        applyUpdate();
      };
      const sp = document.createElement("span");
      sp.textContent = labelTxt;
      lbl.append(cb, sp);
      return lbl;
    };

    const testBurstBtn = document.createElement("button");
    testBurstBtn.type = "button";
    testBurstBtn.className = "agy-cs-btn";
    testBurstBtn.textContent = "✨ Test hiệu ứng gửi tin";
    testBurstBtn.onclick = () => {
      pushLiveCfx();
      window.__agyComposerEffect?.triggerDemoBurst?.();
    };

    cfxCtrls.append(
      cfxIntWrap,
      mkCfxToggle("composerEffectTyping", "Phản ứng khi gõ & gửi tin"),
      mkCfxToggle("composerEffectCorners", "Hiệu ứng ánh sáng góc trong"),
      testBurstBtn
    );

    secCfx.append(
      cfxHead,
      renderCfxGroup("Chế độ", modeEntries),
      renderCfxGroup("🗓️ Mùa & Lễ hội", eventEntries),
      cfxCtrls
    );
    pane.appendChild(secCfx);

    // 2.5. Gemini Quota & Context Window Display Toggle
    const secQuota = document.createElement("div");
    secQuota.className = "agy-cs-section";
    const qHead = document.createElement("div");
    qHead.className = "agy-cs-sec-head";
    const qTitle = document.createElement("div");
    qTitle.className = "agy-cs-sec-title";
    qTitle.textContent = "📊 Hiển Thị Quota Gemini & Context Window";
    const qNote = document.createElement("div");
    qNote.className = "agy-cs-sec-note";
    qNote.textContent = "Vòng tròn tiến trình cho Quota Gemini (5h + Weekly) và Context Window token của khung chat hiện tại (tự ẩn nút Context gốc). Di chuột để xem chi tiết.";
    qHead.append(qTitle, qNote);

    const qRow = document.createElement("div");
    qRow.className = "agy-cs-fx-controls";
    const qLbl = document.createElement("label");
    qLbl.className = "agy-cs-toggle";
    const qCb = document.createElement("input");
    qCb.type = "checkbox";
    qCb.dataset.styleToggle = "showGeminiQuota";
    qCb.checked = st.showGeminiQuota !== false;
    qCb.onchange = () => {
      getStyle().showGeminiQuota = qCb.checked;
      syncLiveQuotaWidget(state.config);
      applyUpdate();
    };
    const qSp = document.createElement("span");
    qSp.textContent = "Hiện % Quota Gemini (5h + Weekly) cạnh thanh chọn Model";
    qLbl.append(qCb, qSp);

    const cLbl = document.createElement("label");
    cLbl.className = "agy-cs-toggle";
    const cCb = document.createElement("input");
    cCb.type = "checkbox";
    cCb.dataset.styleToggle = "showContextWindow";
    cCb.checked = st.showContextWindow !== false;
    cCb.onchange = () => {
      getStyle().showContextWindow = cCb.checked;
      syncLiveQuotaWidget(state.config);
      applyUpdate();
    };
    const cSp = document.createElement("span");
    cSp.textContent = "Hiện vòng Context Window (% token chat) kế bên Weekly & ẩn nút gốc";
    cLbl.append(cCb, cSp);

    qRow.append(qLbl, cLbl);

    secQuota.append(qHead, qRow);
    pane.appendChild(secQuota);

    // 3. Surface & Typography Sliders
    const secSliders = document.createElement("div");
    secSliders.className = "agy-cs-section";
    const sTitle = document.createElement("div");
    sTitle.className = "agy-cs-sec-title";
    sTitle.textContent = "✨ Hiệu Ứng Kính Mờ, Độ Trong Suốt & Font Chữ";

    const slGrid = document.createElement("div");
    slGrid.className = "agy-cs-sliders";
    const sliderDefs = [
      ["backdropBlur", "Độ mờ kính (Blur)", 0, 24, 1, "px"],
      ["sidebarOpacity", "Độ đậm Sidebar", 0.15, 0.96, 0.02, ""],
      ["cardOpacity", "Độ đậm Khung Chat", 0.15, 0.96, 0.02, ""],
      ["scrimOpacity", "Độ tối lớp phủ nền", 0, 0.9, 0.02, ""],
      ["borderRadius", "Độ bo góc", 4, 24, 1, "px"],
      ["avatarSize", "Kích thước Avatar", 24, 56, 1, "px"],
      ["avatarRotate", "Góc nghiêng Avatar", 0, 30, 1, "°"],
    ];
    for (const [key, label, min, max, step, unit] of sliderDefs) {
      const row = document.createElement("div");
      row.className = "agy-cs-sl-row";
      const top = document.createElement("div");
      top.className = "agy-cs-sl-top";
      const lbl = document.createElement("span");
      lbl.textContent = label;
      const val = document.createElement("span");
      val.className = "agy-cs-sl-val";
      val.dataset.sliderVal = key;
      val.dataset.unit = unit;
      val.textContent = (st[key] ?? 0) + unit;
      top.append(lbl, val);

      const inp = document.createElement("input");
      inp.type = "range";
      inp.min = min;
      inp.max = max;
      inp.step = step;
      inp.value = st[key] ?? 0;
      inp.dataset.sliderKey = key;
      inp.oninput = () => {
        getStyle()[key] = Number(inp.value);
        val.textContent = inp.value + unit;
        scheduleSliderSave();
      };
      inp.onchange = () => {
        getStyle()[key] = Number(inp.value);
        applyUpdate();
      };
      row.append(top, inp);
      slGrid.appendChild(row);
    }

    const fontRow = document.createElement("div");
    fontRow.className = "agy-cs-row";
    fontRow.style.marginTop = "4px";
    const fontLbl = document.createElement("span");
    fontLbl.style.fontSize = "12px";
    fontLbl.textContent = "Font chữ AI:";
    const fontSel = document.createElement("select");
    fontSel.className = "agy-cs-select";
    fontSel.dataset.fontSel = "1";
    for (const [k, v] of Object.entries(data.fontPresets || {})) {
      const o = document.createElement("option");
      o.value = k;
      o.textContent = v.label || k;
      fontSel.appendChild(o);
    }
    fontSel.value = st.fontPreset || "default";
    fontSel.onchange = () => {
      getStyle().fontPreset = fontSel.value;
      applyUpdate();
    };
    fontRow.append(fontLbl, fontSel);

    secSliders.append(sTitle, slGrid, fontRow);
    pane.appendChild(secSliders);

    // 4. Wallpaper & Avatars
    const secAssets = document.createElement("div");
    secAssets.className = "agy-cs-section";
    const aTitle = document.createElement("div");
    aTitle.className = "agy-cs-sec-title";
    aTitle.textContent = "🖼️ Hình Nền & Avatar (Ảnh tĩnh & Ảnh động: PNG/JPG/GIF/WebP/APNG/AVIF)";

    const wpRow = document.createElement("div");
    wpRow.className = "agy-cs-row";
    const wpLabel = document.createElement("span");
    wpLabel.style.fontSize = "12px";
    wpLabel.style.minWidth = "88px";
    wpLabel.textContent = "Hình nền:";
    const wpPick = document.createElement("button");
    wpPick.type = "button";
    wpPick.className = "agy-cs-btn primary";
    wpPick.textContent = "📁 Chọn ảnh nền...";
    wpPick.onclick = () => sendCmd("pickFile", { target: "wallpaper", title: "Chọn Hình Nền Mới" });

    const wpDef = document.createElement("button");
    wpDef.type = "button";
    wpDef.className = "agy-cs-btn";
    wpDef.textContent = "♻️ Hình nền mặc định";
    wpDef.onclick = () => applyUpdate({ wallpaperAction: "default" });

    const wpOff = document.createElement("button");
    wpOff.type = "button";
    wpOff.className = "agy-cs-btn danger";
    wpOff.textContent = "🚫 Tắt hình nền";
    wpOff.onclick = () => applyUpdate({ wallpaperAction: "none" });

    const wpPosSel = document.createElement("select");
    wpPosSel.className = "agy-cs-select";
    wpPosSel.dataset.wpPosSel = "1";
    for (const [val, txt] of [
      ["right top", "Vị trí: Góc trên phải"],
      ["center center", "Vị trí: Chính giữa"],
      ["left center", "Vị trí: Bên trái"],
      ["center top", "Vị trí: Trên giữa"],
      ["center bottom", "Vị trí: Dưới giữa"],
    ]) {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = txt;
      wpPosSel.appendChild(o);
    }
    wpPosSel.value = cfg.wallpaperPosition || "right top";
    wpPosSel.onchange = () => {
      getCfg().wallpaperPosition = wpPosSel.value;
      applyUpdate();
    };
    wpRow.append(wpLabel, wpPick, wpDef, wpOff, wpPosSel);

    // Agent Avatar row
    const aaRow = document.createElement("div");
    aaRow.className = "agy-cs-row";
    const aaLabel = document.createElement("span");
    aaLabel.style.fontSize = "12px";
    aaLabel.style.minWidth = "88px";
    aaLabel.textContent = "Avatar Agent:";
    const aaPick = document.createElement("button");
    aaPick.type = "button";
    aaPick.className = "agy-cs-btn";
    aaPick.textContent = "📁 Chọn ảnh...";
    aaPick.onclick = () => sendCmd("pickFile", { target: "agentAvatar", title: "Chọn Avatar Agent" });
    const aaStar = document.createElement("button");
    aaStar.type = "button";
    aaStar.className = "agy-cs-btn";
    aaStar.textContent = "✨ Sao Vector";
    aaStar.onclick = () => applyUpdate({ agentAvatarAction: "svg_star" });
    const aaDef = document.createElement("button");
    aaDef.type = "button";
    aaDef.className = "agy-cs-btn";
    aaDef.textContent = "♻️ Mặc định";
    aaDef.onclick = () => applyUpdate({ agentAvatarAction: "default" });
    const aaHide = document.createElement("button");
    aaHide.type = "button";
    aaHide.className = "agy-cs-btn danger";
    aaHide.textContent = "Ẩn";
    aaHide.onclick = () => applyUpdate({ agentAvatarAction: "none" });
    aaRow.append(aaLabel, aaPick, aaStar, aaDef, aaHide);

    // User Avatar row
    const uaRow = document.createElement("div");
    uaRow.className = "agy-cs-row";
    const uaLabel = document.createElement("span");
    uaLabel.style.fontSize = "12px";
    uaLabel.style.minWidth = "88px";
    uaLabel.textContent = "Avatar User:";
    const uaPick = document.createElement("button");
    uaPick.type = "button";
    uaPick.className = "agy-cs-btn";
    uaPick.textContent = "📁 Chọn ảnh...";
    uaPick.onclick = () => sendCmd("pickFile", { target: "userAvatar", title: "Chọn Avatar User" });
    const uaDef = document.createElement("button");
    uaDef.type = "button";
    uaDef.className = "agy-cs-btn";
    uaDef.textContent = "♻️ Mặc định";
    uaDef.onclick = () => applyUpdate({ userAvatarAction: "default" });
    const uaHide = document.createElement("button");
    uaHide.type = "button";
    uaHide.className = "agy-cs-btn danger";
    uaHide.textContent = "Ẩn";
    uaHide.onclick = () => applyUpdate({ userAvatarAction: "none" });
    uaRow.append(uaLabel, uaPick, uaDef, uaHide);

    secAssets.append(aTitle, wpRow, aaRow, uaRow);

    if (Array.isArray(data.remielleAssets) && data.remielleAssets.length > 0) {
      const remTitle = document.createElement("div");
      remTitle.className = "agy-cs-sec-note";
      remTitle.style.marginTop = "4px";
      remTitle.textContent = "Chọn nhanh GIF Remielle (gán ngay cho AI hoặc Bạn):";
      const gifRow = document.createElement("div");
      gifRow.className = "agy-cs-gif-row";
      for (const g of data.remielleAssets) {
        const chip = document.createElement("div");
        chip.className = "agy-cs-gif-chip";
        const nm = document.createElement("span");
        nm.style.fontWeight = "600";
        nm.textContent = g.label;
        const bAi = document.createElement("button");
        bAi.type = "button";
        bAi.className = "agy-cs-btn";
        bAi.style.padding = "2px 7px";
        bAi.textContent = "→ AI";
        bAi.onclick = () => applyUpdate({ agentAvatarAction: "remielle", remielleAgentFile: g.name });
        const bU = document.createElement("button");
        bU.type = "button";
        bU.className = "agy-cs-btn";
        bU.style.padding = "2px 7px";
        bU.textContent = "→ Bạn";
        bU.onclick = () => applyUpdate({ userAvatarAction: "remielle", remielleUserFile: g.name });
        chip.append(nm, bAi, bU);
        gifRow.appendChild(chip);
      }
      secAssets.append(remTitle, gifRow);
    }
    pane.appendChild(secAssets);

    // 5. Quick Colors & Loading Text
    const secColors = document.createElement("div");
    secColors.className = "agy-cs-section";
    const cTitle = document.createElement("div");
    cTitle.className = "agy-cs-sec-title";
    cTitle.textContent = "🎛️ Tinh Chỉnh Màu Nhanh & Màn Hình Loading";

    const cGrid = document.createElement("div");
    cGrid.className = "agy-cs-color-row";
    const colorKeys = [
      ["dark", "primary", "Dark Primary"],
      ["dark", "accentBlue", "Dark Blue"],
      ["dark", "accentAqua", "Dark Aqua"],
      ["dark", "surfaceBase", "Dark Surface"],
      ["dark", "sidebarBase", "Dark Sidebar"],
      ["dark", "chromeBg", "Dark Chrome"],
      ["light", "primary", "Light Primary"],
      ["light", "chromeBg", "Light Chrome"],
    ];
    for (const [mode, key, label] of colorKeys) {
      const chip = document.createElement("label");
      chip.className = "agy-cs-color-chip";
      const pk = document.createElement("input");
      pk.type = "color";
      pk.dataset.colorMode = mode;
      pk.dataset.colorKey = key;
      const curHex = (cfg[mode] && cfg[mode][key]) || "#000000";
      pk.value = /^#[0-9a-f]{6}$/i.test(curHex) ? curHex : "#000000";
      const txt = document.createElement("span");
      txt.textContent = label;
      pk.onchange = () => {
        const curCfg = getCfg();
        if (!curCfg[mode] || typeof curCfg[mode] !== "object") curCfg[mode] = {};
        curCfg[mode][key] = pk.value.toUpperCase();
        applyUpdate();
      };
      chip.append(pk, txt);
      cGrid.appendChild(chip);
    }

    const ldRow = document.createElement("div");
    ldRow.className = "agy-cs-row";
    cfg.loading = cfg.loading || {};
    const ldTitleInp = document.createElement("input");
    ldTitleInp.type = "text";
    ldTitleInp.className = "agy-cs-input";
    ldTitleInp.dataset.ldField = "title";
    ldTitleInp.placeholder = "Loading Title (Antigravity)";
    ldTitleInp.value = cfg.loading.title || "";
    const ldSubInp = document.createElement("input");
    ldSubInp.type = "text";
    ldSubInp.className = "agy-cs-input";
    ldSubInp.dataset.ldField = "subtitle";
    ldSubInp.style.minWidth = "220px";
    ldSubInp.placeholder = "Loading Subtitle";
    ldSubInp.value = cfg.loading.subtitle || "";
    const ldSaveBtn = document.createElement("button");
    ldSaveBtn.type = "button";
    ldSaveBtn.className = "agy-cs-btn";
    ldSaveBtn.textContent = "Lưu chữ Loading";
    ldSaveBtn.onclick = () => {
      const curCfg = getCfg();
      if (!curCfg.loading || typeof curCfg.loading !== "object") curCfg.loading = {};
      curCfg.loading.title = ldTitleInp.value;
      curCfg.loading.subtitle = ldSubInp.value;
      applyUpdate();
    };
    ldRow.append(ldTitleInp, ldSubInp, ldSaveBtn);

    secColors.append(cTitle, cGrid, ldRow);
    pane.appendChild(secColors);
  }

  function injectCustomNavIfReady() {
    ensureStyles();
    const ctx = findSettingsContext();
    if (!ctx) {
      if (state.isOpen) {
        flushPendingSliderSave();
        closeCustomTab();
      }
      return;
    }

    // Bind sidebar listeners once per sidebar DOM element
    if (!ctx.sb.__agyCustomBound) {
      ctx.sb.__agyCustomBound = true;
      const navItemSel = 'button, a, [role="tab"], [role="button"], li, [tabindex], [class*="cursor-pointer"]';
      ctx.sb.addEventListener("click", (e) => {
        const clickedCustom = e.target && e.target.closest && e.target.closest("#" + NAV_ID);
        if (clickedCustom) return;
        const clickedNav = e.target && e.target.closest && e.target.closest(navItemSel);
        if (clickedNav && state.isOpen) {
          closeCustomTab();
        }
      }, true);
      ctx.sb.addEventListener("keydown", (e) => {
        if (!state.isOpen) return;
        if (e.key !== "Enter" && e.key !== " " && !/^Arrow/.test(e.key || "")) return;
        const focusedCustom = e.target && e.target.closest && e.target.closest("#" + NAV_ID);
        if (!focusedCustom) {
          closeCustomTab();
        }
      }, true);
    }

    // If React switched the native active tab (e.g., via keyboard) while Custom was open, exit Custom cleanly
    if (state.isOpen) {
      const nowMarker = readActiveNavMarker(ctx.sb);
      if (state.activeNavMarker && nowMarker && nowMarker !== state.activeNavMarker) {
        closeCustomTab();
      } else {
        // Keep Custom visible if React re-rendered rightPane children while Custom is active
        if (state.lastRightPane !== ctx.rightPane) {
          openCustomTab(ctx);
        } else {
          hideNativeRightPane(ctx.rightPane, true);
        }
      }
    }

    const existingNav = document.getElementById(NAV_ID);
    if (existingNav && ctx.sb.contains(existingNav)) {
      existingNav.classList.toggle("agy-custom-nav-active", state.isOpen);
      return;
    }
    if (existingNav) existingNav.remove();

    const btns = Array.from(ctx.sb.querySelectorAll('button, a, [role="tab"], [role="button"], [tabindex], [class*="cursor-pointer"]'));
    const refBtn =
      btns.find((b) => /\bBrowser\b/i.test(b.textContent || "")) ||
      btns.find((b) => /\bAppearance\b/i.test(b.textContent || "")) ||
      btns.find((b) => /\bGeneral\b/i.test(b.textContent || ""));
    if (!refBtn) return;

    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.id = NAV_ID;
    // Copy native button styling classes except active/selected markers
    const cleanClasses = String(refBtn.className || "")
      .split(/\s+/)
      .filter((c) => c && !/bg-sidebar-secondary|bg-card|selected|active/i.test(c))
      .join(" ");
    customBtn.className = cleanClasses;
    if (state.isOpen) customBtn.classList.add("agy-custom-nav-active");
    customBtn.style.cssText = "padding: 6px 10px; border-radius: 7px; font-size: 13px; font-weight: 500; color: var(--foreground);";

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("width", "15");
    icon.setAttribute("height", "15");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "2");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    icon.style.flexShrink = "0";
    icon.innerHTML =
      '<path d="M12 2.5a9.5 9.5 0 0 0 0 19c1.2 0 2-.8 2-2 0-.6-.2-1.1-.6-1.5-.4-.4-.6-.9-.6-1.5 0-1.1.9-2 2-2h2.2c2.5 0 4.5-2 4.5-4.5 0-4.2-4.3-7.5-9.5-7.5z"/>' +
      '<circle cx="7.5" cy="11.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15.5" cy="7.5" r="1"/><circle cx="17.5" cy="11.5" r="1"/>';

    const label = document.createElement("span");
    label.textContent = "Custom";
    customBtn.append(icon, label);

    customBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const latestCtx = findSettingsContext();
      if (latestCtx) openCustomTab(latestCtx);
    };

    let insertParent = refBtn.parentElement;
    let insertAfterNode = refBtn;
    if (insertParent && insertParent.children.length === 1 && insertParent.parentElement) {
      insertAfterNode = insertParent;
      insertParent = insertParent.parentElement;
    }
    if (insertParent) {
      insertParent.insertBefore(customBtn, insertAfterNode.nextSibling);
    }
  }

  // ==================== Live Gemini Quota Widget (Micro-Arc Ring + Glass Popover) ====================
  const QUOTA_ATTR = "data-agy-gemini-quota";
  const QUOTA_WRAP_ATTR = "data-agy-gemini-quota-wrap";
  const POPOVER_ID = "agy-gq-popover";
  const RING_R = 4.8;
  const RING_C = 2 * Math.PI * RING_R; // ~30.159
  const EXCLUDED_QUOTA_RE = /\b(claude|gpt|openai|anthropic|oss)\b|claude|gpt-/i;
  const quotaState = {
    enabled: true,
    ctxEnabled: true,
    groups: null,
    fetching: false,
    lastFetchedAt: 0,
    lastError: "",
    store: null,
    cloudCodeService: null,
    unsubscribeStore: null,
    pollTimer: 0,
    mountRaf: 0,
    serviceRetryTimer: 0,
    serviceRetries: 0,
    ctxSyncTimer: 0,
    mountedWraps: new Set(),
    footerCtxMap: new Map(),
    hoveredBtn: null,
  };

  function isQuotaEnabledFromCss() {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue("--agy-show-gemini-quota").trim();
      if (v === "0" || v === "false") return false;
      if (v === "1" || v === "true") return true;
    } catch {}
    return true;
  }

  function isContextEnabledFromCss() {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue("--agy-show-context-window").trim();
      if (v === "0" || v === "false") return false;
      if (v === "1" || v === "true") return true;
    } catch {}
    return true;
  }

  function updateRootCtxAttr() {
    try {
      if (quotaState.ctxEnabled) {
        document.documentElement.setAttribute("data-agy-ctx-ring-active", "1");
      } else {
        document.documentElement.removeAttribute("data-agy-ctx-ring-active");
      }
    } catch {}
  }

  function formatCompactTokens(n) {
    const v = Math.max(0, Number(n) || 0);
    if (v < 1000) return String(Math.round(v));
    if (v < 1000000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
    return `${(v / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  }

  function extractContextSummary(agentState) {
    const u = agentState?.contextWindowUsage;
    if (!u || !(u.estimatedTokensUsed > 0) || !(u.maxContextTokens > 0)) return null;
    const usedTokens = Number(u.estimatedTokensUsed) || 0;
    const maxTokens = Number(u.maxContextTokens) || 1;
    const groups = Array.isArray(u.tokenGroups) ? u.tokenGroups : [];
    let chatTokens = 0;
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      if (g && (g.type === 7 || g.type === "CHAT_MESSAGES")) {
        chatTokens += Number(g.numTokens) || 0;
      }
    }
    const conversationTokens = Math.min(usedTokens, Math.max(0, chatTokens));
    const instructionTokens = Math.max(0, usedTokens - conversationTokens);
    const freeTokens = Math.max(0, maxTokens - usedTokens);
    const usedFraction = Math.min(1, usedTokens / maxTokens);
    const pct = Math.max(0, Math.min(100, Math.round(usedFraction * 100)));

    let compactedSinceLastCall = false;
    const steps = agentState?.trajectorySlice?.stepsInSlice;
    if (Array.isArray(steps)) {
      const lastStep = Number(u.lastStepIndex) || 0;
      for (let i = steps.length - 1; i >= 0; i--) {
        const st = steps[i];
        const idx = st?.metadata?.stepIndex;
        if (typeof idx === "number" && idx >= 0 && idx < lastStep) break;
        if (st && (st.type === "CORTEX_STEP_TYPE_CHECKPOINT" || st.step?.case === "checkpoint")) {
          if (!st.step?.value?.intentOnly) {
            compactedSinceLastCall = true;
            break;
          }
        }
      }
    }

    return {
      usedTokens,
      maxTokens,
      usedFraction,
      pct,
      instructionTokens,
      conversationTokens,
      freeTokens,
      compactedSinceLastCall,
    };
  }

  function sameContextSummary(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    return (
      a.usedTokens === b.usedTokens &&
      a.maxTokens === b.maxTokens &&
      a.instructionTokens === b.instructionTokens &&
      a.conversationTokens === b.conversationTokens &&
      a.compactedSinceLastCall === b.compactedSinceLastCall
    );
  }

  function ctxPctClass(pct) {
    if (pct >= 80) return "agy-gq-ctx-high";
    if (pct >= 60) return "agy-gq-ctx-warn";
    return "agy-gq-ctx-ok";
  }

  function isWindowIdleOrHidden() {
    try {
      if (document.hidden) return true;
      if (window.__agyPowerState && typeof window.__agyPowerState.isIdle === "function") {
        return Boolean(window.__agyPowerState.isIdle());
      }
    } catch {}
    return false;
  }

  function parseResetDate(rt) {
    if (!rt) return null;
    try {
      let d = null;
      if (rt instanceof Date) {
        d = rt;
      } else if (typeof rt === "string" || typeof rt === "number") {
        d = new Date(rt);
      } else if (typeof rt === "object" && rt.seconds !== undefined) {
        const ms = Number(rt.seconds) * 1000 + Math.round((Number(rt.nanos) || 0) / 1e6);
        d = new Date(ms);
      }
      return d && !Number.isNaN(d.getTime()) ? d : null;
    } catch {
      return null;
    }
  }

  function formatResetCountdown(resetDate) {
    if (!resetDate) return "";
    const diffMs = resetDate.getTime() - Date.now();
    if (diffMs <= 0) return "Resets in <1m";
    const totalMins = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMins / 1440);
    const hours = Math.floor((totalMins % 1440) / 60);
    const mins = totalMins % 60;
    if (days > 0) return hours > 0 ? `Resets in ${days}d ${hours}h` : `Resets in ${days}d`;
    if (hours > 0) return mins > 0 ? `Resets in ${hours}h ${mins}m` : `Resets in ${hours}h`;
    return mins > 0 ? `Resets in ${mins}m` : "Resets in <1m";
  }

  function getBucketPct(bucket) {
    if (!bucket || typeof bucket !== "object") return undefined;
    let frac;
    if (bucket.remaining && bucket.remaining.case === "remainingFraction") {
      frac = bucket.remaining.value;
    } else if (typeof bucket.remainingFraction === "number") {
      frac = bucket.remainingFraction;
    } else if (bucket.remaining && typeof bucket.remaining.value === "number") {
      frac = bucket.remaining.value;
    }
    if (typeof frac !== "number" || !Number.isFinite(frac)) return undefined;
    return Math.max(0, Math.min(100, Math.round(frac * 100)));
  }

  function classifyQuotaWindow(bucket) {
    const w = String(bucket?.window || "").trim().toLowerCase();
    const combined = `${bucket?.displayName || ""} ${bucket?.bucketId || ""}`.trim();
    if (w === "weekly" || w === "7d" || /\b(weekly|week|7d)\b|weekly/i.test(combined)) {
      return "weekly";
    }
    if (w === "5h" || /^5\s*h$/i.test(w) || /\b5\s*h\b|five.?hour/i.test(combined)) {
      return "5h";
    }
    if (/^\d+h$/.test(w)) {
      const h = parseInt(w, 10);
      if (h >= 120) return "weekly";
      if (h > 0 && h <= 12) return "short-hour";
    }
    return "other";
  }

  function extractGeminiQuota(groups, activeModelText = "") {
    const list = Array.isArray(groups) ? groups : [];
    const activeLower = String(activeModelText || "").toLowerCase();

    const geminiCandidates = [];
    const genericCandidates = [];

    for (const grp of list) {
      if (!grp || typeof grp !== "object") continue;
      const gName = String(grp.displayName || "").trim();
      if (EXCLUDED_QUOTA_RE.test(gName)) continue;

      const gIsGemini = gName.toLowerCase().includes("gemini");
      const gIsGeneric = !gName || /\b(overall|all|total|account|plan|weekly|quota|shared)\b/i.test(gName);
      const buckets = Array.isArray(grp.buckets) ? grp.buckets : [];

      for (const b of buckets) {
        if (!b || typeof b !== "object") continue;
        const bText = `${b.displayName || ""} ${b.bucketId || ""} ${b.description || ""}`;
        if (EXCLUDED_QUOTA_RE.test(bText)) continue;

        const pct = getBucketPct(b);
        if (pct === undefined) continue;

        const bIsGemini = `${b.displayName || ""} ${b.bucketId || ""}`.toLowerCase().includes("gemini");
        const winKind = classifyQuotaWindow(b);
        const resetDate = parseResetDate(b.resetTime);
        const item = {
          pct,
          winKind,
          groupName: gName,
          label: String(b.displayName || b.bucketId || gName || "Gemini").trim(),
          resetText: formatResetCountdown(resetDate),
          score: activeLower && gName && activeLower.includes(gName.toLowerCase()) ? 2 : gIsGemini ? 1 : 0,
        };

        if (gIsGemini || bIsGemini) {
          geminiCandidates.push(item);
        } else if (gIsGeneric) {
          genericCandidates.push(item);
        }
      }
    }

    const pickBest = (arr, kind) => {
      const matches = arr.filter((x) => x.winKind === kind);
      if (!matches.length) return null;
      matches.sort((a, b) => b.score - a.score);
      return matches[0];
    };

    const b5h =
      pickBest(geminiCandidates, "5h") ||
      pickBest(geminiCandidates, "short-hour") ||
      pickBest(genericCandidates, "5h") ||
      null;

    const bWeekly =
      pickBest(geminiCandidates, "weekly") ||
      pickBest(genericCandidates, "weekly") ||
      null;

    return {
      b5h,
      bWeekly,
      hasAny: Boolean(b5h || bWeekly),
      geminiBuckets: geminiCandidates,
    };
  }

  function getFiberFromEl(el) {
    if (!el || typeof el !== "object") return null;
    for (const k of Object.keys(el)) {
      if (k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$")) {
        return el[k];
      }
    }
    return null;
  }

  function inspectCandidateObj(obj, found) {
    if (!obj || typeof obj !== "object") return;
    if (!found.store) {
      const st =
        typeof obj.getState === "function" && typeof obj.subscribe === "function"
          ? obj
          : obj.store && typeof obj.store.getState === "function" && typeof obj.store.subscribe === "function"
            ? obj.store
            : null;
      if (st) {
        try {
          const s = st.getState();
          if (s && typeof s === "object" && "modelQuotaApi" in s) {
            found.store = st;
          }
        } catch {}
      }
    }
    if (!found.cloudCodeService) {
      if (typeof obj.retrieveUserQuotaSummary === "function") {
        found.cloudCodeService = obj;
      } else if (obj.core && obj.core.cloudCodeService && typeof obj.core.cloudCodeService.retrieveUserQuotaSummary === "function") {
        found.cloudCodeService = obj.core.cloudCodeService;
      }
    }
  }

  function inspectFiberNode(fiber, found) {
    if (!fiber) return;
    if (fiber.memoizedProps && "value" in fiber.memoizedProps) {
      inspectCandidateObj(fiber.memoizedProps.value, found);
    }
    let hook = fiber.memoizedState;
    let steps = 0;
    while (hook && typeof hook === "object" && steps < 32 && (!found.store || !found.cloudCodeService)) {
      if ("memoizedState" in hook) {
        const ms = hook.memoizedState;
        inspectCandidateObj(ms, found);
        if (ms && typeof ms === "object" && "current" in ms) {
          inspectCandidateObj(ms.current, found);
        }
      }
      hook = hook.next;
      steps++;
    }
  }

  function findAntigravityServices() {
    const found = {
      store: quotaState.store,
      cloudCodeService: quotaState.cloudCodeService,
    };
    if (found.store && found.cloudCodeService) return found;

    const starts = [
      document.querySelector('[data-testid="model-selector-trigger"]'),
      document.querySelector(".agy-composer-footer"),
      document.getElementById("root"),
      document.getElementById("root")?.firstElementChild,
    ].filter(Boolean);

    const visited = new Set();
    for (const el of starts) {
      let f = getFiberFromEl(el);
      let depth = 0;
      while (f && depth < 140 && (!found.store || !found.cloudCodeService)) {
        if (!visited.has(f)) {
          visited.add(f);
          inspectFiberNode(f, found);
        }
        f = f.return;
        depth++;
      }
    }

    if (!found.store || !found.cloudCodeService) {
      const rootEl = document.getElementById("root");
      let rootFiber = getFiberFromEl(rootEl) || getFiberFromEl(rootEl?.firstElementChild);
      while (rootFiber && rootFiber.return) rootFiber = rootFiber.return;
      if (rootFiber) {
        const queue = [rootFiber];
        let count = 0;
        while (queue.length > 0 && count < 450 && (!found.store || !found.cloudCodeService)) {
          const cur = queue.shift();
          count++;
          if (!visited.has(cur)) {
            visited.add(cur);
            inspectFiberNode(cur, found);
          }
          let child = cur.child;
          while (child) {
            queue.push(child);
            child = child.sibling;
          }
        }
      }
    }

    if (found.store && found.store !== quotaState.store) {
      quotaState.store = found.store;
      subscribeToQuotaStore(found.store);
    }
    if (found.cloudCodeService) {
      quotaState.cloudCodeService = found.cloudCodeService;
    }
    return found;
  }

  function readGroupsFromStore(store) {
    if (!store) return null;
    try {
      const queries = store.getState()?.modelQuotaApi?.queries;
      if (!queries || typeof queries !== "object") return null;
      const entry =
        queries['getModelQuota("all")'] ||
        Object.values(queries).find((q) => q && q.data && Array.isArray(q.data.groups));
      if (!entry || !entry.data || entry.data.readFailed) return null;
      return {
        groups: Array.isArray(entry.data.groups) ? entry.data.groups : null,
        fulfilledTimeStamp: entry.fulfilledTimeStamp || 0,
      };
    } catch {
      return null;
    }
  }

  function subscribeToQuotaStore(store) {
    if (quotaState.unsubscribeStore) {
      try { quotaState.unsubscribeStore(); } catch {}
      quotaState.unsubscribeStore = null;
    }
    if (!store || typeof store.subscribe !== "function") return;
    let lastSig = "";
    const syncFromStore = () => {
      if (!quotaState.enabled) return;
      const cached = readGroupsFromStore(store);
      if (!cached || !cached.groups) return;
      const sig = `${cached.fulfilledTimeStamp}:${cached.groups.length}`;
      if (sig === lastSig) return;
      lastSig = sig;
      quotaState.groups = cached.groups;
      quotaState.lastFetchedAt = cached.fulfilledTimeStamp || Date.now();
      quotaState.lastError = "";
      renderAllQuotaPills();
    };
    syncFromStore();
    quotaState.unsubscribeStore = store.subscribe(syncFromStore);
  }

  async function fetchQuota(forceRefresh = false) {
    if (!quotaState.enabled) return;
    if (quotaState.fetching) return;
    const now = Date.now();
    if (forceRefresh && now - quotaState.lastFetchedAt < 5000 && quotaState.groups) {
      return;
    }
    if (!forceRefresh && isWindowIdleOrHidden()) return;

    const services = findAntigravityServices();
    if (!forceRefresh && services.store) {
      const cached = readGroupsFromStore(services.store);
      if (cached && cached.groups && cached.groups.length > 0 && now - (cached.fulfilledTimeStamp || 0) < 45000) {
        quotaState.groups = cached.groups;
        quotaState.lastFetchedAt = cached.fulfilledTimeStamp || now;
        quotaState.lastError = "";
        renderAllQuotaPills();
        return;
      }
    }

    if (!services.cloudCodeService || typeof services.cloudCodeService.retrieveUserQuotaSummary !== "function") {
      return;
    }

    quotaState.fetching = true;
    renderAllQuotaPills();
    try {
      const res = await services.cloudCodeService.retrieveUserQuotaSummary(Boolean(forceRefresh));
      const groups = res?.response?.groups || res?.groups || null;
      if (Array.isArray(groups)) {
        quotaState.groups = groups;
        quotaState.lastFetchedAt = Date.now();
        quotaState.lastError = "";
      }
    } catch (err) {
      quotaState.lastError = (err && err.message) ? err.message : "fetch failed";
    } finally {
      quotaState.fetching = false;
      renderAllQuotaPills();
    }
  }

  function pctClass(pct) {
    if (pct <= 19) return "agy-gq-low";
    if (pct <= 49) return "agy-gq-warn";
    return "agy-gq-ok";
  }

  function createQuotaStarIcon(cls = "agy-gq-pop-star") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", cls);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M8 1.2C8.28 5.2 10.8 7.72 14.8 8C10.8 8.28 8.28 10.8 8 14.8C7.72 10.8 5.2 8.28 1.2 8C5.2 7.72 7.72 5.2 8 1.2Z");
    svg.appendChild(path);
    return svg;
  }

  function createMicroArcRing(pct, showFill = true) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 14 14");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "agy-gq-ring");

    const track = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    track.setAttribute("class", "agy-gq-ring-track");
    track.setAttribute("cx", "7");
    track.setAttribute("cy", "7");
    track.setAttribute("r", String(RING_R));
    svg.appendChild(track);

    if (showFill) {
      const safePct = Math.max(0, Math.min(100, Number(pct) || 0));
      const fill = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      fill.setAttribute("class", "agy-gq-ring-fill");
      fill.setAttribute("cx", "7");
      fill.setAttribute("cy", "7");
      fill.setAttribute("r", String(RING_R));
      fill.setAttribute("stroke-dasharray", RING_C.toFixed(3));
      fill.setAttribute("stroke-dashoffset", (RING_C * (1 - safePct / 100)).toFixed(3));
      svg.appendChild(fill);
    }

    return svg;
  }

  function getActiveModelTextForBtn(btn) {
    const footer = btn ? btn.closest(".agy-composer-footer") : null;
    const modelTrigger = footer ? footer.querySelector('[data-testid="model-selector-trigger"]') : null;
    return modelTrigger ? modelTrigger.textContent || "" : "";
  }

  function ensurePopoverEl() {
    let pop = document.getElementById(POPOVER_ID);
    if (!pop) {
      pop = document.createElement("div");
      pop.id = POPOVER_ID;
      pop.setAttribute("role", "tooltip");
      (document.body || document.documentElement).appendChild(pop);
    }
    return pop;
  }

  function hideQuotaPopover() {
    if (!quotaState.hoveredBtn) return;
    quotaState.hoveredBtn = null;
    const pop = document.getElementById(POPOVER_ID);
    if (pop) {
      pop.classList.remove("agy-gq-pop-open");
    }
  }

  function makePopoverRow(titleText, item) {
    const row = document.createElement("div");
    row.className = "agy-gq-pop-row";

    const top = document.createElement("div");
    top.className = "agy-gq-pop-top";
    const nameEl = document.createElement("span");
    nameEl.className = "agy-gq-pop-name";
    nameEl.textContent = titleText;

    const lvl = pctClass(item.pct);
    const pctEl = document.createElement("span");
    pctEl.className = `agy-gq-pop-pct ${lvl}`;
    pctEl.textContent = `${item.pct}% left`;
    top.append(nameEl, pctEl);

    const track = document.createElement("div");
    track.className = "agy-gq-pop-track";
    const fill = document.createElement("div");
    fill.className = `agy-gq-pop-fill ${lvl}`;
    fill.style.width = `${item.pct}%`;
    track.appendChild(fill);

    row.append(top, track);

    if (item.resetText) {
      const sub = document.createElement("div");
      sub.className = "agy-gq-pop-sub";
      sub.textContent = item.resetText;
      row.appendChild(sub);
    }
    return row;
  }

  function inspectFooterContext(footer) {
    let conversationId = "";
    let trajectoriesCtx = null;
    let directProvider = null;

    const starts = [];
    const nativeBtn = footer?.querySelector ? footer.querySelector('[data-testid="context-usage-indicator"]') : null;
    if (nativeBtn) starts.push(nativeBtn);
    if (footer) starts.push(footer);

    const visited = new Set();
    for (const el of starts) {
      let f = getFiberFromEl(el);
      let depth = 0;
      while (f && depth < 140 && (!conversationId || !trajectoriesCtx || !directProvider)) {
        if (!visited.has(f)) {
          visited.add(f);
          const props = f.memoizedProps;
          if (props && typeof props === "object") {
            if (!conversationId) {
              const cid =
                props.conversationId ||
                props.cascadeId ||
                props.contextUsageIndicator?.props?.conversationId ||
                props.permissionsSelector?.props?.conversationId ||
                props.sideQuestionControl?.props?.conversationId;
              if (typeof cid === "string" && cid) conversationId = cid;
            }
            if ("value" in props) {
              const v = props.value;
              if (v && typeof v === "object") {
                if (
                  !trajectoriesCtx &&
                  typeof v.peek === "function" &&
                  typeof v.listen === "function" &&
                  typeof v.subscribe === "function"
                ) {
                  trajectoriesCtx = v;
                }
                const asp = v.cascadeContext?.state?.agentStateProvider;
                if (!directProvider && asp && typeof asp.getState === "function" && typeof asp.onDidChange === "function") {
                  directProvider = asp;
                  if (!conversationId) {
                    const fallbackCid = v.cascadeContext?.state?.conversationId || v.cascadeContext?.state?.cascadeId;
                    if (typeof fallbackCid === "string" && fallbackCid) conversationId = fallbackCid;
                  }
                }
              }
            }
          }
        }
        f = f.return;
        depth++;
      }
    }

    let provider = directProvider;
    if (trajectoriesCtx && conversationId) {
      try {
        const peeked = trajectoriesCtx.peek(conversationId);
        if (peeked && typeof peeked.getState === "function" && typeof peeked.onDidChange === "function") {
          provider = peeked;
        }
      } catch {}
    }

    return { conversationId, trajectoriesCtx, provider };
  }

  function bindFooterContext(footer, btn) {
    if (!footer || !quotaState.ctxEnabled) return null;
    const { conversationId, trajectoriesCtx, provider } = inspectFooterContext(footer);
    const existing = quotaState.footerCtxMap.get(footer);

    if (
      existing &&
      existing.provider === provider &&
      existing.conversationId === conversationId
    ) {
      if (provider) {
        try {
          const nextSummary = extractContextSummary(provider.getState());
          if (!sameContextSummary(existing.summary, nextSummary)) {
            existing.summary = nextSummary;
          }
        } catch {}
      }
      return existing.summary || null;
    }

    if (existing && typeof existing.dispose === "function") {
      try { existing.dispose(); } catch {}
    }
    quotaState.footerCtxMap.delete(footer);

    if (!provider) return null;

    let releaseListen = null;
    if (trajectoriesCtx && conversationId && typeof trajectoriesCtx.listen === "function") {
      try {
        releaseListen = trajectoriesCtx.listen(conversationId, () => {});
      } catch {}
    }

    let initialSummary = null;
    try {
      initialSummary = extractContextSummary(provider.getState());
    } catch {}

    const entry = {
      conversationId,
      provider,
      summary: initialSummary,
      dispose: null,
    };

    let sub = null;
    try {
      sub = provider.onDidChange((nextState) => {
        if (!quotaState.ctxEnabled) return;
        const stObj = nextState || (typeof provider.getState === "function" ? provider.getState() : null);
        const nextSummary = extractContextSummary(stObj);
        if (!sameContextSummary(entry.summary, nextSummary)) {
          entry.summary = nextSummary;
          if (btn && btn.isConnected) {
            updateQuotaBtnNode(btn);
          }
        }
      });
    } catch {}

    entry.dispose = () => {
      if (sub && typeof sub.dispose === "function") {
        try { sub.dispose(); } catch {}
      } else if (typeof sub === "function") {
        try { sub(); } catch {}
      }
      if (typeof releaseListen === "function") {
        try { releaseListen(); } catch {}
      }
    };

    quotaState.footerCtxMap.set(footer, entry);
    return entry.summary;
  }

  function pruneFooterContexts(disposeAll = false) {
    for (const [footer, entry] of Array.from(quotaState.footerCtxMap.entries())) {
      if (disposeAll || !footer.isConnected) {
        if (entry && typeof entry.dispose === "function") {
          try { entry.dispose(); } catch {}
        }
        quotaState.footerCtxMap.delete(footer);
      }
    }
  }

  function renderQuotaPopover(btn) {
    if (!btn || !btn.isConnected || (!quotaState.enabled && !quotaState.ctxEnabled)) {
      hideQuotaPopover();
      return;
    }
    const pop = ensurePopoverEl();
    const activeModelText = getActiveModelTextForBtn(btn);
    const data = quotaState.enabled && quotaState.groups ? extractGeminiQuota(quotaState.groups, activeModelText) : null;
    const footer = btn.closest(".agy-composer-footer");
    const ctxSummary = quotaState.ctxEnabled && footer ? (quotaState.footerCtxMap.get(footer)?.summary || null) : null;

    pop.replaceChildren();

    const head = document.createElement("div");
    head.className = "agy-gq-pop-head";
    const titleWrap = document.createElement("div");
    titleWrap.className = "agy-gq-pop-title";
    const titleTxt = document.createElement("span");
    titleTxt.textContent = quotaState.enabled ? "Gemini Quota & Context" : "Context Window";
    titleWrap.append(createQuotaStarIcon(), titleTxt);
    head.appendChild(titleWrap);

    if (quotaState.enabled) {
      const groupBadge = (data?.b5h?.groupName || data?.bWeekly?.groupName || "").trim();
      if (groupBadge) {
        const badge = document.createElement("span");
        badge.className = "agy-gq-pop-badge";
        badge.textContent = groupBadge;
        head.appendChild(badge);
      }
    }
    pop.appendChild(head);

    const rows = document.createElement("div");
    rows.className = "agy-gq-pop-rows";
    if (quotaState.enabled) {
      if (data && data.hasAny) {
        if (data.b5h) rows.appendChild(makePopoverRow("5h limit", data.b5h));
        if (data.bWeekly) rows.appendChild(makePopoverRow("Weekly limit", data.bWeekly));
      } else if (quotaState.fetching) {
        const msg = document.createElement("div");
        msg.className = "agy-gq-pop-sub";
        msg.textContent = "Đang tải dữ liệu quota Gemini...";
        rows.appendChild(msg);
      } else {
        const msg = document.createElement("div");
        msg.className = "agy-gq-pop-sub";
        msg.textContent = quotaState.lastError ? `Lỗi: ${quotaState.lastError}` : "Chưa có dữ liệu quota Gemini";
        rows.appendChild(msg);
      }
    }

    if (quotaState.ctxEnabled) {
      const ctxRow = document.createElement("div");
      ctxRow.className = quotaState.enabled ? "agy-gq-pop-row agy-gq-pop-sep" : "agy-gq-pop-row";

      const top = document.createElement("div");
      top.className = "agy-gq-pop-top";
      const nameEl = document.createElement("span");
      nameEl.className = "agy-gq-pop-name";
      nameEl.textContent = "Context Window";

      const pctEl = document.createElement("span");
      if (ctxSummary) {
        pctEl.className = `agy-gq-pop-pct ${ctxPctClass(ctxSummary.pct)}`;
        pctEl.textContent = `${ctxSummary.pct}% used`;
      } else {
        pctEl.className = "agy-gq-pop-pct";
        pctEl.textContent = "0% used";
      }
      top.append(nameEl, pctEl);
      ctxRow.appendChild(top);

      if (ctxSummary) {
        const stack = document.createElement("div");
        stack.className = "agy-gq-pop-stack";
        const instSeg = document.createElement("div");
        instSeg.className = "agy-gq-pop-seg-inst";
        instSeg.style.width = `${((ctxSummary.instructionTokens / ctxSummary.maxTokens) * 100).toFixed(2)}%`;
        const chatSeg = document.createElement("div");
        chatSeg.className = "agy-gq-pop-seg-chat";
        chatSeg.style.width = `${((ctxSummary.conversationTokens / ctxSummary.maxTokens) * 100).toFixed(2)}%`;
        stack.append(instSeg, chatSeg);
        ctxRow.appendChild(stack);

        const sub1 = document.createElement("div");
        sub1.className = "agy-gq-pop-sub";
        sub1.textContent = `${formatCompactTokens(ctxSummary.usedTokens)} / ${formatCompactTokens(ctxSummary.maxTokens)} tokens`;
        const sub2 = document.createElement("div");
        sub2.className = "agy-gq-pop-sub";
        sub2.textContent = `System/Tools: ${formatCompactTokens(ctxSummary.instructionTokens)} · Chat: ${formatCompactTokens(ctxSummary.conversationTokens)} · Free: ${formatCompactTokens(ctxSummary.freeTokens)}`;
        ctxRow.append(sub1, sub2);

        if (ctxSummary.compactedSinceLastCall) {
          const sub3 = document.createElement("div");
          sub3.className = "agy-gq-pop-sub";
          sub3.textContent = "Đã compact sau phản hồi trước; số liệu cập nhật ở lượt kế.";
          ctxRow.appendChild(sub3);
        }
      } else {
        const sub = document.createElement("div");
        sub.className = "agy-gq-pop-sub";
        sub.textContent = "Chưa có dữ liệu token trong cuộc chat này";
        ctxRow.appendChild(sub);
      }

      rows.appendChild(ctxRow);
    }
    pop.appendChild(rows);

    const foot = document.createElement("div");
    foot.className = "agy-gq-pop-foot";
    foot.textContent = quotaState.enabled
      ? (quotaState.fetching ? "Đang làm mới..." : "Nhấn để làm mới quota")
      : "Context cập nhật tự động theo chat";
    pop.appendChild(foot);

    // Position above trigger button clamped to viewport
    const r = btn.getBoundingClientRect();
    pop.style.left = "0px";
    pop.style.top = "0px";
    const pr = pop.getBoundingClientRect();
    const pw = pr.width || 228;
    const ph = pr.height || 130;
    const left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left + r.width / 2 - pw / 2));
    let top = r.top - ph - 8;
    if (top < 8) {
      top = Math.min(window.innerHeight - ph - 8, r.bottom + 8);
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    pop.classList.add("agy-gq-pop-open");
  }

  function makeMetricEl(shortLabel, item) {
    const span = document.createElement("span");
    span.className = `agy-gq-metric ${pctClass(item.pct)}`;

    const ring = createMicroArcRing(item.pct, true);
    const lbl = document.createElement("span");
    lbl.className = "agy-gq-lbl";
    lbl.textContent = shortLabel;

    const val = document.createElement("span");
    val.className = "agy-gq-val";
    val.textContent = `${item.pct}%`;

    span.append(ring, lbl, val);
    return span;
  }

  function makeContextMetricEl(summary) {
    const span = document.createElement("span");
    if (summary) {
      span.className = `agy-gq-metric ${ctxPctClass(summary.pct)}`;
      const ring = createMicroArcRing(summary.pct, true);
      const lbl = document.createElement("span");
      lbl.className = "agy-gq-lbl";
      lbl.textContent = "Ctx";
      const val = document.createElement("span");
      val.className = "agy-gq-val";
      val.textContent = `${summary.pct}%`;
      span.append(ring, lbl, val);
    } else {
      span.className = "agy-gq-metric";
      const ring = createMicroArcRing(0, false);
      const lbl = document.createElement("span");
      lbl.className = "agy-gq-lbl";
      lbl.textContent = "Ctx";
      const val = document.createElement("span");
      val.className = "agy-gq-muted";
      val.textContent = "0%";
      span.append(ring, lbl, val);
    }
    return span;
  }

  function updateQuotaBtnNode(btn) {
    if (!btn) return;
    const footer = btn.closest(".agy-composer-footer");
    const activeModelText = getActiveModelTextForBtn(btn);
    const data = quotaState.enabled && quotaState.groups ? extractGeminiQuota(quotaState.groups, activeModelText) : null;
    const ctxSummary = quotaState.ctxEnabled && footer ? bindFooterContext(footer, btn) : null;
    const loading = quotaState.enabled && quotaState.fetching;

    const sig = [
      quotaState.enabled ? 1 : 0,
      quotaState.ctxEnabled ? 1 : 0,
      loading ? 1 : 0,
      data && data.hasAny ? `${data.b5h ? data.b5h.pct : "-"}:${data.bWeekly ? data.bWeekly.pct : "-"}` : "none",
      ctxSummary ? `${ctxSummary.pct}:${ctxSummary.usedTokens}:${ctxSummary.maxTokens}` : "0",
    ].join("|");

    if (btn._agyGqSig === sig) {
      if (quotaState.hoveredBtn === btn) renderQuotaPopover(btn);
      return;
    }
    btn._agyGqSig = sig;

    btn.classList.toggle("agy-gq-loading", loading);
    btn.replaceChildren();

    if (quotaState.enabled) {
      if (data && data.hasAny) {
        if (data.b5h) btn.appendChild(makeMetricEl("5h", data.b5h));
        if (data.bWeekly) btn.appendChild(makeMetricEl("W", data.bWeekly));
      } else if (loading) {
        const m = document.createElement("span");
        m.className = "agy-gq-metric";
        m.appendChild(createMicroArcRing(28, true));
        const sp = document.createElement("span");
        sp.className = "agy-gq-muted";
        sp.textContent = "5h/W …";
        m.appendChild(sp);
        btn.appendChild(m);
      } else {
        const m = document.createElement("span");
        m.className = "agy-gq-metric";
        m.appendChild(createMicroArcRing(0, false));
        const sp = document.createElement("span");
        sp.className = "agy-gq-muted";
        sp.textContent = "--";
        m.appendChild(sp);
        btn.appendChild(m);
      }
    }

    if (quotaState.ctxEnabled) {
      btn.appendChild(makeContextMetricEl(ctxSummary));
    }

    if (quotaState.hoveredBtn === btn) {
      renderQuotaPopover(btn);
    }
  }

  function renderAllQuotaPills() {
    for (const w of Array.from(quotaState.mountedWraps)) {
      if (!w.isConnected) {
        quotaState.mountedWraps.delete(w);
        continue;
      }
      const btn = w.querySelector(`[${QUOTA_ATTR}="1"]`);
      if (btn) updateQuotaBtnNode(btn);
    }
  }

  function unmountAllQuotaPills() {
    hideQuotaPopover();
    pruneFooterContexts(true);
    const pop = document.getElementById(POPOVER_ID);
    if (pop) {
      try { pop.remove(); } catch {}
    }
    for (const w of Array.from(quotaState.mountedWraps)) {
      try { w.remove(); } catch {}
    }
    quotaState.mountedWraps.clear();
    for (const orphan of document.querySelectorAll(`[${QUOTA_WRAP_ATTR}="1"], [${QUOTA_ATTR}="1"]`)) {
      try { orphan.remove(); } catch {}
    }
  }

  function mountQuotaPills() {
    if (!quotaState.enabled && !quotaState.ctxEnabled) {
      unmountAllQuotaPills();
      return;
    }
    ensureStyles();
    updateRootCtxAttr();

    for (const w of Array.from(quotaState.mountedWraps)) {
      if (!w.isConnected) quotaState.mountedWraps.delete(w);
    }
    pruneFooterContexts(false);

    const footers = document.getElementsByClassName("agy-composer-footer");
    let mountedNew = false;
    for (let i = 0; i < footers.length; i++) {
      const footer = footers[i];
      const leftBar = footer.firstElementChild;
      if (!leftBar) continue;
      if (!footer.querySelector('[data-testid="model-selector-trigger"]')) continue;

      let wrap = footer.querySelector(`[${QUOTA_WRAP_ATTR}="1"]`);
      let btn = wrap ? wrap.querySelector(`[${QUOTA_ATTR}="1"]`) : null;
      if (!wrap || !btn) {
        if (wrap) wrap.remove();
        wrap = document.createElement("div");
        wrap.className = "agy-gq-wrap";
        wrap.setAttribute(QUOTA_WRAP_ATTR, "1");

        const div = document.createElement("span");
        div.className = "agy-gq-divider";
        div.setAttribute("aria-hidden", "true");

        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "agy-gq-bar";
        btn.setAttribute(QUOTA_ATTR, "1");
        btn.setAttribute("aria-label", "Gemini Quota and Context Window");
        btn.onmouseenter = () => {
          quotaState.hoveredBtn = btn;
          renderQuotaPopover(btn);
        };
        btn.onmouseleave = () => {
          if (quotaState.hoveredBtn === btn) hideQuotaPopover();
        };
        btn.onblur = () => {
          if (quotaState.hoveredBtn === btn) hideQuotaPopover();
        };
        btn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (quotaState.enabled) fetchQuota(true);
        };

        wrap.append(div, btn);
        leftBar.appendChild(wrap);
        mountedNew = true;
      }
      quotaState.mountedWraps.add(wrap);
      updateQuotaBtnNode(btn);
    }

    if (quotaState.enabled) {
      if ((mountedNew || !quotaState.groups) && (!quotaState.cloudCodeService || !quotaState.store)) {
        scheduleServiceDiscovery();
      } else if (mountedNew && !quotaState.groups) {
        fetchQuota(false);
      }
    }
  }

  function scheduleQuotaMount() {
    if (quotaState.mountRaf) return;
    quotaState.mountRaf = requestAnimationFrame(() => {
      quotaState.mountRaf = 0;
      try {
        mountQuotaPills();
      } catch (err) {
        console.error("[agy-gemini-quota] mount error:", err);
      }
    });
  }

  function scheduleServiceDiscovery() {
    if (!quotaState.enabled) return;
    const services = findAntigravityServices();
    if (services.cloudCodeService && services.store) {
      quotaState.serviceRetries = 0;
      if (!quotaState.groups) fetchQuota(false);
      return;
    }
    if (quotaState.serviceRetryTimer || quotaState.serviceRetries >= 8) return;
    quotaState.serviceRetries++;
    quotaState.serviceRetryTimer = setTimeout(() => {
      quotaState.serviceRetryTimer = 0;
      const next = findAntigravityServices();
      if (next.cloudCodeService && !quotaState.groups) {
        fetchQuota(false);
      } else if (!next.cloudCodeService || !next.store) {
        scheduleServiceDiscovery();
      }
    }, 800);
  }

  function startQuotaPolling() {
    if (quotaState.pollTimer) return;
    quotaState.pollTimer = setInterval(() => {
      if (!quotaState.enabled || isWindowIdleOrHidden()) return;
      fetchQuota(false);
    }, 120000);
  }

  function stopQuotaPolling() {
    if (quotaState.pollTimer) {
      clearInterval(quotaState.pollTimer);
      quotaState.pollTimer = 0;
    }
    if (quotaState.serviceRetryTimer) {
      clearTimeout(quotaState.serviceRetryTimer);
      quotaState.serviceRetryTimer = 0;
    }
  }

  function startContextSyncLoop() {
    if (quotaState.ctxSyncTimer) return;
    // Only rebinds React in-place conversation switches; actual token updates come via onDidChange push
    quotaState.ctxSyncTimer = setInterval(() => {
      if (!quotaState.ctxEnabled || isWindowIdleOrHidden()) return;
      renderAllQuotaPills();
    }, 1800);
  }

  function stopContextSyncLoop() {
    if (quotaState.ctxSyncTimer) {
      clearInterval(quotaState.ctxSyncTimer);
      quotaState.ctxSyncTimer = 0;
    }
  }

  function syncLiveQuotaWidget(cfgObj) {
    const st = (cfgObj && cfgObj.style) || state.config?.style;
    const enabled = st && st.showGeminiQuota !== undefined ? Boolean(st.showGeminiQuota) : isQuotaEnabledFromCss();
    const ctxEnabled = st && st.showContextWindow !== undefined ? Boolean(st.showContextWindow) : isContextEnabledFromCss();
    const changed = quotaState.enabled !== enabled || quotaState.ctxEnabled !== ctxEnabled;
    quotaState.enabled = enabled;
    quotaState.ctxEnabled = ctxEnabled;
    updateRootCtxAttr();

    if (!enabled) stopQuotaPolling();
    else startQuotaPolling();

    if (!ctxEnabled) {
      stopContextSyncLoop();
      pruneFooterContexts(true);
    } else {
      startContextSyncLoop();
    }

    if (!enabled && !ctxEnabled) {
      unmountAllQuotaPills();
      return;
    }

    if (changed || quotaState.mountedWraps.size === 0) {
      scheduleQuotaMount();
    } else {
      renderAllQuotaPills();
    }
    if (enabled && !quotaState.groups) {
      scheduleServiceDiscovery();
    }
  }

  window.__agyQuotaWidget = {
    sync: syncLiveQuotaWidget,
    refresh: () => mountQuotaPills(),
    getState: () => ({
      enabled: quotaState.enabled,
      ctxEnabled: quotaState.ctxEnabled,
      mounted: quotaState.mountedWraps.size,
      ctxCount: quotaState.footerCtxMap.size,
    }),
  };

  window.__agyCustomReceive = (msg) => {
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "state") {
      state.data = msg;
      const canAcceptServerState =
        !state.config ||
        (state.applySeq === state.initSeqAtSend && state.pendingCount === 0 && !state.sliderTimer);
      if (canAcceptServerState && msg.config) {
        if (!state.config) {
          state.config = msg.config;
        } else {
          mergeServerConfigInPlace(msg.config);
        }
        syncLiveBgEffect(state.config);
        syncLiveComposerEffect(state.config);
        syncLiveQuotaWidget(state.config);
      }
      if (state.isOpen) {
        const pane = document.getElementById(PANE_ID);
        if (pane && pane.querySelector(".agy-cs-pcard")) {
          syncUiFromConfig();
        } else {
          renderPane();
        }
      }
    } else if (msg.type === "applied") {
      state.pendingCount = Math.max(0, state.pendingCount - 1);
      const isLatestReply =
        typeof msg.seq === "number" ? msg.seq >= state.applySeq : state.pendingCount === 0;
      state.busy = state.pendingCount > 0;
      if (msg.ok) {
        if (msg.config && isLatestReply && !state.sliderTimer) {
          mergeServerConfigInPlace(msg.config);
          syncLiveBgEffect(state.config);
          syncLiveComposerEffect(state.config);
          syncLiveQuotaWidget(state.config);
        }
        if (isLatestReply && !state.busy) {
          state.statusText = `✓ Đã áp dụng live (${msg.braces || "OK"})`;
          state.statusErr = false;
        }
      } else if (isLatestReply) {
        state.statusText = "✕ Lỗi: " + (msg.error || "unknown");
        state.statusErr = true;
      }
      if (state.isOpen) {
        syncUiFromConfig();
      } else {
        updateStatusBadge();
      }
    } else if (msg.type === "picked") {
      state.busy = state.pendingCount > 0;
      if (msg.cancelled) {
        state.statusText = "Đã hủy chọn ảnh";
        state.statusErr = false;
      } else if (msg.ok) {
        if (msg.config) mergeServerConfigInPlace(msg.config);
        const targetName = msg.fileName || msg.target;
        state.statusText = msg.isAnimated
          ? `✓ Đã áp dụng ảnh động: ${targetName}`
          : `✓ Đã đổi ${targetName}`;
        state.statusErr = false;
      } else {
        state.statusText = "✕ Lỗi chọn file: " + (msg.error || "unknown");
        state.statusErr = true;
      }
      if (state.isOpen) {
        const pane = document.getElementById(PANE_ID);
        if (pane && pane.querySelector(".agy-cs-pcard")) {
          syncUiFromConfig();
        } else {
          renderPane();
        }
      }
    }
  };

  let rafPending = false;
  let lastCheckAt = 0;
  let throttleTimer = 0;
  const runCheck = () => {
    rafPending = false;
    lastCheckAt = performance.now();
    try {
      injectCustomNavIfReady();
    } catch (err) {
      console.error("[agy-custom-ui] inject error:", err);
    }
  };
  const scheduleCheck = () => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(runCheck);
  };
  const composerFootersLive = document.getElementsByClassName("agy-composer-footer");
  const hasUnmountedFooter = () => {
    if (!quotaState.enabled && !quotaState.ctxEnabled) return false;
    if (composerFootersLive.length !== quotaState.mountedWraps.size) return true;
    for (const w of quotaState.mountedWraps) {
      if (!w.isConnected) return true;
    }
    return false;
  };
  const onDomMutation = () => {
    if (hasUnmountedFooter()) {
      scheduleQuotaMount();
    }
    // O(1) fast-path: skip settings modal work during normal chat streaming when no modal is open
    if (
      !state.isOpen &&
      !document.documentElement.classList.contains("px-modal-open") &&
      document.getElementsByClassName("settings-modal-container").length === 0
    ) {
      return;
    }
    if (!state.isOpen && document.getElementById(NAV_ID)?.isConnected) {
      const elapsed = performance.now() - lastCheckAt;
      if (elapsed < 120) {
        if (!throttleTimer) {
          throttleTimer = setTimeout(() => {
            throttleTimer = 0;
            scheduleCheck();
          }, 120 - elapsed);
        }
        return;
      }
    }
    scheduleCheck();
  };

  const obs = new MutationObserver(onDomMutation);
  const rootEl = document.body || document.documentElement;
  let obsConnected = false;
  const connectObs = () => {
    if (obsConnected) return;
    obs.observe(rootEl, { childList: true, subtree: true });
    obsConnected = true;
  };
  const disconnectObs = () => {
    if (!obsConnected) return;
    obs.disconnect();
    obsConnected = false;
    if (throttleTimer) {
      clearTimeout(throttleTimer);
      throttleTimer = 0;
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hideQuotaPopover();
      disconnectObs();
    } else {
      connectObs();
      scheduleCheck();
      if (quotaState.enabled || quotaState.ctxEnabled) {
        scheduleQuotaMount();
        if (quotaState.enabled && Date.now() - quotaState.lastFetchedAt > 90000) {
          fetchQuota(false);
        }
      }
    }
  });
  window.addEventListener("blur", () => {
    hideQuotaPopover();
  });
  window.addEventListener("focus", () => {
    if (quotaState.enabled && Date.now() - quotaState.lastFetchedAt > 90000) {
      fetchQuota(false);
    }
  });
  window.addEventListener("scroll", hideQuotaPopover, { passive: true, capture: true });

  if (window.__agyPowerState && typeof window.__agyPowerState.subscribe === "function") {
    window.__agyPowerState.subscribe((idle) => {
      if (idle) {
        hideQuotaPopover();
        disconnectObs();
      } else if (!document.hidden) {
        connectObs();
        scheduleCheck();
        if (quotaState.enabled || quotaState.ctxEnabled) {
          scheduleQuotaMount();
        }
      }
    });
  }

  quotaState.enabled = isQuotaEnabledFromCss();
  quotaState.ctxEnabled = isContextEnabledFromCss();
  updateRootCtxAttr();
  if (!document.hidden) {
    connectObs();
    scheduleCheck();
    if (quotaState.enabled) {
      startQuotaPolling();
    }
    if (quotaState.ctxEnabled) {
      startContextSyncLoop();
    }
    if (quotaState.enabled || quotaState.ctxEnabled) {
      scheduleQuotaMount();
    }
  }

  return "installed";
})();
