#!/usr/bin/env node
/**
 * Builds and updates lumina-theme/lumina.css, lumina-theme/lumina-media.css,
 * and lumina-theme/loading.html from lumina-theme/lumina.config.json
 * (plus optional CLI or Studio overrides).
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const THEME_DIR = __dirname;
const REPO_ROOT = path.resolve(THEME_DIR, "..");
const CONFIG_PATH = path.join(THEME_DIR, "lumina.config.json");
const CSS_PATH = path.join(THEME_DIR, "lumina.css");
const MEDIA_CSS_PATH = path.join(THEME_DIR, "lumina-media.css");
const LOADING_PATH = path.join(THEME_DIR, "loading.html");

const DEFAULT_STYLE = {
  sidebarOpacity: 0.64,
  cardOpacity: 0.68,
  scrimOpacity: 0.48,
  backdropBlur: 0,
  borderRadius: 14,
  avatarSize: 36,
  avatarRotate: 18,
  fontPreset: "default",
  bgEffect: "none",
  bgEffectIntensity: 0.85,
  bgEffectInteractHover: true,
  bgEffectInteractClick: true,
  composerEffect: "auto-seasonal",
  composerEffectIntensity: 0.9,
  composerEffectTyping: true,
  composerEffectCorners: true,
  showGeminiQuota: true,
  showContextWindow: true,
};

const COMPOSER_EFFECT_STYLES = {
  none: {
    label: "Tắt hiệu ứng (Tĩnh)",
    subtitle: "Không vẽ thêm hiệu ứng trên khung nhập (giữ nguyên tuyết gốc nếu có)",
    category: "mode",
    icon: "⏸",
    colors: [],
  },
  "auto-seasonal": {
    label: "Tự động theo mùa",
    subtitle: "Tự chuyển theo mùa & lễ VN: Đông/Noel · Tết/Xuân · Biển Hè · Mùa Thu · Trung Thu · Halloween",
    category: "mode",
    icon: "🗓️",
    colors: ["#38bdf8", "#06b6d4", "#facc15"],
  },
  "noel-frost": {
    label: "Đông & Noel",
    subtitle: "Đóng băng tinh thể thật ở 2 góc + tuyết đọng viền trên & bông tuyết đa tầng",
    category: "event",
    icon: "❄️",
    colors: ["#e0f2fe", "#93c5fd", "#ffffff"],
  },
  "tet-blossom": {
    label: "Tết & Xuân",
    subtitle: "Cành mai & đào thủy mặc ở góc + bụi nhũ vàng + cánh hoa rơi đọng & bật nảy 3D",
    category: "event",
    icon: "🧧",
    colors: ["#ef4444", "#facc15", "#fda4af"],
  },
  "summer-tide": {
    label: "Mùa Hè & Biển Xanh",
    subtitle: "Sóng biển xanh ngọc & bọt trắng gợn viền trên + nắng khúc xạ & giọt nước bám kính ở góc",
    category: "event",
    icon: "🌊",
    colors: ["#06b6d4", "#38bdf8", "#fde68a"],
  },
  "autumn-leaves": {
    label: "Mùa Thu & Lá Rụng",
    subtitle: "Lá thu 3D rơi đọng thành lớp trên viền khung chat & bắn văng khi gõ + nhánh thu ở 2 góc",
    category: "event",
    icon: "🍁",
    colors: ["#f59e0b", "#ea580c", "#dc2626"],
  },
  "mid-autumn": {
    label: "Trung Thu",
    subtitle: "Vân mây lụa & bụi sao trăng góc chat + hào quang trăng rằm & đèn trời phối cảnh xa",
    category: "event",
    icon: "🏮",
    colors: ["#fef08a", "#fb923c", "#cbd5e1"],
  },
  "halloween-mist": {
    label: "Halloween",
    subtitle: "Tơ nhện siêu mảnh & gai khô ở 2 góc + sương khói đa tầng + tro ma trơi & dơi khi gửi",
    category: "event",
    icon: "🎃",
    colors: ["#a855f7", "#f97316", "#64748b"],
  },
};

const BG_EFFECT_STYLES = {
  none: {
    label: "Tắt hiệu ứng (Tĩnh)",
    subtitle: "Chỉ dùng hình nền / nền màu hiện tại (0% GPU)",
    colors: [],
  },
  "cosmic-nebula": {
    label: "Cosmic Liquid Nebula",
    subtitle: "WebGL2 60 FPS · Tinh vân lỏng + 3 lớp sao parallax + bẻ cong ánh sao",
    colors: ["#00f0ff", "#6d28d9", "#db2777"],
  },
  "water-surface": {
    label: "Water Surface Ripple",
    subtitle: "WebGL2 60 FPS · Màng nước chuyển động nhẹ + gợn sóng & tương tác chạm",
    colors: ["#38bdf8", "#7dd3fc", "#a5f3fc"],
  },
  "sakura-aether": {
    label: "Sakura Aether Mist",
    subtitle: "WebGL2 60 FPS · Sương lụa Sakura + bụi sao dịu mắt",
    colors: ["#f472b6", "#e6c384", "#7aa89f"],
  },
};

const FONT_PRESETS = {
  default: {
    label: "Antigravity Native",
    bodyStack: null,
    headingStack: null,
    monoStack: null,
  },
  "editorial-serif": {
    label: "Claude Editorial Serif (Literata / Georgia)",
    bodyStack: "'Literata', 'Merriweather', 'Lora', 'Charter', Georgia, serif",
    headingStack: "'Literata', 'Merriweather', 'Playfair Display', Georgia, serif",
    monoStack: "'JetBrains Mono', 'Cascadia Code', 'Fira Code', Consolas, monospace",
  },
  "modern-sans": {
    label: "Modern UI Sans (Inter / Segoe UI)",
    bodyStack: "'Inter', 'Segoe UI Variable', 'Segoe UI', system-ui, -apple-system, sans-serif",
    headingStack: "'Inter', 'Segoe UI Variable', 'Segoe UI', system-ui, -apple-system, sans-serif",
    monoStack: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
  },
  "mono-coder": {
    label: "Developer Mono (JetBrains / Cascadia)",
    bodyStack: "'JetBrains Mono', 'Cascadia Code', 'Cascadia Mono', Consolas, monospace",
    headingStack: "'JetBrains Mono', 'Cascadia Code', 'Cascadia Mono', Consolas, monospace",
    monoStack: "'JetBrains Mono', 'Cascadia Code', 'Cascadia Mono', Consolas, monospace",
  },
};

const PRESETS = {
  "claude-editorial": {
    label: "Claude Editorial",
    description: "Warm charcoal & terracotta coral inspired by Claude.ai",
    recommendedStyle: {
      sidebarOpacity: 0.72,
      cardOpacity: 0.78,
      scrimOpacity: 0.48,
      backdropBlur: 6,
      borderRadius: 14,
      fontPreset: "editorial-serif",
    },
    agentAvatar: {
      bgStops: ["#FAF5EE", "#F3E9DC", "#E8DAC8"],
      iconStops: ["#D97757", "#C15F3C", "#8C3D22"],
    },
    dark: {
      chromeBg: "#191816",
      chromeFg: "#F0ECE1",
      primary: "#D97757",
      accentBlue: "#7CA2C9",
      accentAqua: "#6FA69A",
      accentGreen: "#8FB573",
      accentPink: "#D47D92",
      accentViolet: "#A68CC2",
      accentOrange: "#E59866",
      text: "#F0ECE1",
      textMuted: "#C7BFB2",
      textSubtle: "#8B8479",
      surfaceBase: "#201E1B",
      sidebarBase: "#161513",
      overlayBase: "#24221E",
      scrimBase: "#12110F",
      selection: "#4A332B",
    },
    light: {
      chromeBg: "#EFE9DD",
      chromeFg: "#2B2621",
      primary: "#C15F3C",
      text: "#2B2621",
      textMuted: "#685E53",
      paper0: "#DED6C6",
      paper1: "#E7E0D2",
      paper2: "#EFE9DD",
      paper3: "#FAF7F0",
      surfaceBase: "#FAF7F0",
      sidebarBase: "#EFE9DD",
      overlayBase: "#FAF7F0",
      scrimBase: "#F4EFE4",
    },
  },
  "catppuccin-mocha": {
    label: "Catppuccin Mocha",
    description: "Soothing pastel mauve, sapphire & lavender tones",
    recommendedStyle: {
      sidebarOpacity: 0.68,
      cardOpacity: 0.72,
      scrimOpacity: 0.45,
      backdropBlur: 4,
      borderRadius: 14,
      fontPreset: "default",
    },
    agentAvatar: {
      bgStops: ["#F5E0DC", "#EED6F9", "#DCE4FA"],
      iconStops: ["#CBA6F7", "#89B4FA", "#585B70"],
    },
    dark: {
      chromeBg: "#181825",
      chromeFg: "#CDD6F4",
      primary: "#CBA6F7",
      accentBlue: "#89B4FA",
      accentAqua: "#94E2D5",
      accentGreen: "#A6E3A1",
      accentPink: "#F5C2E7",
      accentViolet: "#B4BEFE",
      accentOrange: "#FAB387",
      text: "#CDD6F4",
      textMuted: "#BAC2DE",
      textSubtle: "#7F849C",
      surfaceBase: "#1E1E2E",
      sidebarBase: "#161622",
      overlayBase: "#1E1E2E",
      scrimBase: "#11111B",
      selection: "#3B3759",
    },
    light: {
      chromeBg: "#E6E9EF",
      chromeFg: "#4C4F69",
      primary: "#8839EF",
      text: "#4C4F69",
      textMuted: "#6C6F85",
      paper0: "#CCD0DA",
      paper1: "#DCE0E8",
      paper2: "#E6E9EF",
      paper3: "#EFF1F5",
      surfaceBase: "#F5F7FA",
      sidebarBase: "#E6E9EF",
      overlayBase: "#EFF1F5",
      scrimBase: "#EFF1F5",
    },
  },
  "rose-pine": {
    label: "Rosé Pine",
    description: "All natural pine, faux fur and a bit of soho vibes",
    recommendedStyle: {
      sidebarOpacity: 0.66,
      cardOpacity: 0.7,
      scrimOpacity: 0.46,
      backdropBlur: 4,
      borderRadius: 16,
      fontPreset: "default",
    },
    agentAvatar: {
      bgStops: ["#FAF4ED", "#F5E3E2", "#ECE3F5"],
      iconStops: ["#EBBCBA", "#C4A7E7", "#31748F"],
    },
    dark: {
      chromeBg: "#191724",
      chromeFg: "#E0DEF4",
      primary: "#EBBCBA",
      accentBlue: "#9CCFD8",
      accentAqua: "#9CCFD8",
      accentGreen: "#A8C9A3",
      accentPink: "#EB6F92",
      accentViolet: "#C4A7E7",
      accentOrange: "#F6C177",
      text: "#E0DEF4",
      textMuted: "#C2BFE0",
      textSubtle: "#817C9C",
      surfaceBase: "#1F1D2E",
      sidebarBase: "#161420",
      overlayBase: "#232136",
      scrimBase: "#12101A",
      selection: "#403D52",
    },
    light: {
      chromeBg: "#F2E9E1",
      chromeFg: "#575279",
      primary: "#907AA9",
      text: "#575279",
      textMuted: "#797593",
      paper0: "#DFDAD9",
      paper1: "#EAE2DA",
      paper2: "#F2E9E1",
      paper3: "#FAF4ED",
      surfaceBase: "#FDF9F5",
      sidebarBase: "#F2E9E1",
      overlayBase: "#FAF4ED",
      scrimBase: "#FAF4ED",
    },
  },
  "cyberpunk-neon": {
    label: "Cyberpunk Neon",
    description: "High-contrast night city cyan, yellow & magenta",
    recommendedStyle: {
      sidebarOpacity: 0.74,
      cardOpacity: 0.74,
      scrimOpacity: 0.54,
      backdropBlur: 0,
      borderRadius: 10,
      fontPreset: "mono-coder",
    },
    agentAvatar: {
      bgStops: ["#0F172A", "#1E1B4B", "#090D16"],
      iconStops: ["#00F0FF", "#FCE300", "#FF2A85"],
    },
    dark: {
      chromeBg: "#0B0C15",
      chromeFg: "#E6F7FF",
      primary: "#FCE300",
      accentBlue: "#00F0FF",
      accentAqua: "#00F0FF",
      accentGreen: "#39FF14",
      accentPink: "#FF2A85",
      accentViolet: "#B86BFF",
      accentOrange: "#FF8A00",
      text: "#E6F7FF",
      textMuted: "#A5CBE0",
      textSubtle: "#628299",
      surfaceBase: "#101322",
      sidebarBase: "#080A12",
      overlayBase: "#121629",
      scrimBase: "#06070D",
      selection: "#153D52",
    },
    light: {
      chromeBg: "#E3EDF5",
      chromeFg: "#14213D",
      primary: "#0066CC",
      text: "#14213D",
      textMuted: "#475B7A",
      paper0: "#C8DAE8",
      paper1: "#D6E4F0",
      paper2: "#E3EDF5",
      paper3: "#F2F8FC",
      surfaceBase: "#F7FBFF",
      sidebarBase: "#E3EDF5",
      overlayBase: "#F2F8FC",
      scrimBase: "#F2F8FC",
    },
  },
  "glass-aurora": {
    label: "Glass Aurora",
    description: "Frosted translucent glass panes with aurora accents",
    recommendedStyle: {
      sidebarOpacity: 0.44,
      cardOpacity: 0.48,
      scrimOpacity: 0.34,
      backdropBlur: 14,
      borderRadius: 18,
      fontPreset: "modern-sans",
    },
    agentAvatar: {
      bgStops: ["#ECFEFF", "#E0E7FF", "#F3E8FF"],
      iconStops: ["#2DD4BF", "#3B82F6", "#8B5CF6"],
    },
    dark: {
      chromeBg: "#0B1220",
      chromeFg: "#F1F5F9",
      primary: "#5EEAD4",
      accentBlue: "#60A5FA",
      accentAqua: "#38BDF8",
      accentGreen: "#4ADE80",
      accentPink: "#F472B6",
      accentViolet: "#A78BFA",
      accentOrange: "#FB923C",
      text: "#F1F5F9",
      textMuted: "#CBD5E1",
      textSubtle: "#8494A7",
      surfaceBase: "#111B2E",
      sidebarBase: "#0D1526",
      overlayBase: "#132036",
      scrimBase: "#080E1A",
      selection: "#1E3A5F",
    },
    light: {
      chromeBg: "#E6F0FA",
      chromeFg: "#1E293B",
      primary: "#0284C7",
      text: "#1E293B",
      textMuted: "#475569",
      paper0: "#CBDDF0",
      paper1: "#DAE8F6",
      paper2: "#E6F0FA",
      paper3: "#F4F9FE",
      surfaceBase: "#F8FBFF",
      sidebarBase: "#EAF2FB",
      overlayBase: "#F4F9FE",
      scrimBase: "#F4F9FE",
    },
  },
  "kanagawa-wave": {
    label: "Kanagawa Wave",
    description: "Classic deep wave blue & warm carp gold",
    recommendedStyle: { ...DEFAULT_STYLE },
    agentAvatar: {
      bgStops: ["#FAF7E6", "#F6ECC9", "#EBE3CC"],
      iconStops: ["#1F6E97", "#285C84", "#0E3252"],
    },
    dark: {
      chromeBg: "#131720",
      chromeFg: "#EAE6D3",
      primary: "#E6C384",
      accentBlue: "#7E9CD8",
      accentAqua: "#7AA89F",
      accentGreen: "#98BB6C",
      accentPink: "#D27E99",
      accentViolet: "#957FB8",
      accentOrange: "#FFA066",
      text: "#EAE6D3",
      textMuted: "#CFC8A3",
      textSubtle: "#8A8980",
      surfaceBase: "#11161F",
      sidebarBase: "#0E121A",
      overlayBase: "#0F141D",
      scrimBase: "#0B0F17",
      selection: "#2D4F67",
    },
    light: {
      chromeBg: "#E5DDB0",
      chromeFg: "#3E3E4C",
      primary: "#43436C",
      text: "#3E3E4C",
      textMuted: "#625F53",
      paper0: "#D5CEA3",
      paper1: "#DCD5AC",
      paper2: "#E5DDB0",
      paper3: "#F2ECBC",
      surfaceBase: "#F7F3D6",
      sidebarBase: "#EBE5C2",
      overlayBase: "#F2ECBC",
      scrimBase: "#F2ECBC",
    },
  },
  "kanagawa-dragon": {
    label: "Kanagawa Dragon",
    description: "Muted ink stone & sage botanical palette",
    recommendedStyle: { ...DEFAULT_STYLE },
    agentAvatar: {
      bgStops: ["#F3ECD8", "#E6D9B8", "#D8C89E"],
      iconStops: ["#8EA4A2", "#625E5A", "#1D1C19"],
    },
    dark: {
      chromeBg: "#151412",
      chromeFg: "#C5C9C5",
      primary: "#C4B28A",
      accentBlue: "#8BA4B0",
      accentAqua: "#8EA4A2",
      accentGreen: "#87A987",
      accentPink: "#C4746E",
      accentViolet: "#8992A7",
      accentOrange: "#B6927B",
      text: "#C5C9C5",
      textMuted: "#A6A69C",
      textSubtle: "#737C73",
      surfaceBase: "#181614",
      sidebarBase: "#131210",
      overlayBase: "#1A1815",
      scrimBase: "#100F0E",
      selection: "#2D4F67",
    },
    light: {
      chromeBg: "#E6DEC8",
      chromeFg: "#3A3832",
      primary: "#4D699B",
      text: "#3A3832",
      textMuted: "#686459",
      paper0: "#D2C9AE",
      paper1: "#DCD4BC",
      paper2: "#E6DEC8",
      paper3: "#F3ECD8",
      surfaceBase: "#F5EFE0",
      sidebarBase: "#EAE2CE",
      overlayBase: "#F3ECD8",
      scrimBase: "#F3ECD8",
    },
  },
  "sakura-dusk": {
    label: "Sakura Dusk",
    description: "Twilight plum & soft cherry blossom pink",
    recommendedStyle: { ...DEFAULT_STYLE },
    agentAvatar: {
      bgStops: ["#FCECF2", "#F7D9E4", "#ECC3D3"],
      iconStops: ["#957FB8", "#7E5A88", "#4A2E56"],
    },
    dark: {
      chromeBg: "#171421",
      chromeFg: "#F1E8EE",
      primary: "#E6A9BD",
      accentBlue: "#A3B8EF",
      accentAqua: "#9CD5C9",
      accentGreen: "#A7C986",
      accentPink: "#D27E99",
      accentViolet: "#B69EE0",
      accentOrange: "#F3AE82",
      text: "#F1E8EE",
      textMuted: "#D4C3CF",
      textSubtle: "#8E7E8B",
      surfaceBase: "#1B1626",
      sidebarBase: "#14101D",
      overlayBase: "#1D1729",
      scrimBase: "#120E1A",
      selection: "#47325C",
    },
    light: {
      chromeBg: "#F3E4EA",
      chromeFg: "#3E3442",
      primary: "#7D486D",
      text: "#3E3442",
      textMuted: "#6F5F6D",
      paper0: "#E4CED7",
      paper1: "#ECD9E1",
      paper2: "#F3E4EA",
      paper3: "#FAF0F4",
      surfaceBase: "#FCF5F8",
      sidebarBase: "#F4E7EC",
      overlayBase: "#FAF0F4",
      scrimBase: "#FAF0F4",
    },
  },
  "midnight-aqua": {
    label: "Midnight Aqua",
    description: "Deep abyssal navy & luminous cyan mint",
    recommendedStyle: { ...DEFAULT_STYLE },
    agentAvatar: {
      bgStops: ["#E6F7F5", "#CBECE8", "#B4DFDA"],
      iconStops: ["#1E7898", "#185978", "#0B354D"],
    },
    dark: {
      chromeBg: "#0D1520",
      chromeFg: "#E1EEF4",
      primary: "#73DACA",
      accentBlue: "#7AA2F7",
      accentAqua: "#7DCFFF",
      accentGreen: "#9ECE6A",
      accentPink: "#F7768E",
      accentViolet: "#BB9AF7",
      accentOrange: "#FF9E64",
      text: "#E1EEF4",
      textMuted: "#B7CBD9",
      textSubtle: "#6E8599",
      surfaceBase: "#0F1926",
      sidebarBase: "#0B121C",
      overlayBase: "#101B29",
      scrimBase: "#091019",
      selection: "#1E425E",
    },
    light: {
      chromeBg: "#DCECEF",
      chromeFg: "#243746",
      primary: "#1C6B78",
      text: "#243746",
      textMuted: "#516978",
      paper0: "#C5DDE2",
      paper1: "#D1E5E9",
      paper2: "#DCECEF",
      paper3: "#EDF6F8",
      surfaceBase: "#F3FAFB",
      sidebarBase: "#E3F0F3",
      overlayBase: "#EDF6F8",
      scrimBase: "#EDF6F8",
    },
  },
  "astral-sunbringer": {
    label: "Astral Sunbringer",
    description: "Sci-fi blue-red space glass · Deep #060A17, ice #38BDF8, lavender #A78BFA & rose #F43F5E",
    swatches: ["#060A17", "#0C1326", "#38BDF8", "#A78BFA", "#F43F5E"],
    recommendedStyle: {
      sidebarOpacity: 0.62,
      cardOpacity: 0.66,
      scrimOpacity: 0.36,
      backdropBlur: 10,
      borderRadius: 14,
      fontPreset: "modern-sans",
    },
    agentAvatar: {
      bgStops: ["#E0F2FE", "#EDE9FE", "#FFE4E6"],
      iconStops: ["#38BDF8", "#A78BFA", "#F43F5E"],
    },
    dark: {
      chromeBg: "#060A17",
      chromeFg: "#F0F7FF",
      primary: "#38BDF8",
      accentBlue: "#38BDF8",
      accentAqua: "#7DD3FC",
      accentGreen: "#34D399",
      accentPink: "#F43F5E",
      accentViolet: "#A78BFA",
      accentOrange: "#FB7185",
      text: "#EFF6FF",
      textMuted: "#B8CCE8",
      textSubtle: "#7388AB",
      surfaceBase: "#0C1326",
      sidebarBase: "#0C1326",
      overlayBase: "#0E172E",
      scrimBase: "#060A17",
      selection: "#162447",
    },
    light: {
      chromeBg: "#E6EFFA",
      chromeFg: "#0F172A",
      primary: "#0284C7",
      text: "#0F172A",
      textMuted: "#475569",
      paper0: "#CBD9EC",
      paper1: "#DCE7F5",
      paper2: "#E6EFFA",
      paper3: "#F4F8FE",
      surfaceBase: "#F8FAFF",
      sidebarBase: "#EAF1FC",
      overlayBase: "#F4F8FE",
      scrimBase: "#F4F8FE",
    },
  },
  "crimson-velvet": {
    label: "Crimson Velvet",
    description: "Obsidian wine #0B070D · Champagne rose #F5C2B8, ruby #E11D48 & amethyst",
    swatches: ["#0B070D", "#160D1C", "#F5C2B8", "#E11D48", "#C084FC"],
    recommendedStyle: {
      sidebarOpacity: 0.64,
      cardOpacity: 0.68,
      scrimOpacity: 0.42,
      backdropBlur: 10,
      borderRadius: 14,
      fontPreset: "editorial-serif",
    },
    agentAvatar: {
      bgStops: ["#FFF1F2", "#FCE7F3", "#F3E8FF"],
      iconStops: ["#E11D48", "#BE185D", "#6B21A8"],
    },
    dark: {
      chromeBg: "#0B070D",
      chromeFg: "#FDF2F8",
      primary: "#F5C2B8",
      accentBlue: "#C084FC",
      accentAqua: "#FDA4AF",
      accentGreen: "#6EE7B7",
      accentPink: "#E11D48",
      accentViolet: "#A855F7",
      accentOrange: "#FB923C",
      text: "#FDF2F8",
      textMuted: "#E2C6D5",
      textSubtle: "#9A7A8C",
      surfaceBase: "#160D1C",
      sidebarBase: "#120A17",
      overlayBase: "#1C1024",
      scrimBase: "#09050B",
      selection: "#441731",
    },
    light: {
      chromeBg: "#F9ECEF",
      chromeFg: "#2E1520",
      primary: "#BE123C",
      text: "#2E1520",
      textMuted: "#6E4456",
      paper0: "#EED6DD",
      paper1: "#F4E1E6",
      paper2: "#F9ECEF",
      paper3: "#FFF7F9",
      surfaceBase: "#FFF9FA",
      sidebarBase: "#FBEFF2",
      overlayBase: "#FFF7F9",
      scrimBase: "#FFF7F9",
    },
  },
  "matcha-komorebi": {
    label: "Matcha Komorebi",
    description: "Sunlit Kyoto pine #0B1310 · Matcha #B5E48C, jade #52B788 & warm amber",
    swatches: ["#0B1310", "#121E19", "#B5E48C", "#52B788", "#F4A261"],
    recommendedStyle: {
      sidebarOpacity: 0.66,
      cardOpacity: 0.70,
      scrimOpacity: 0.44,
      backdropBlur: 8,
      borderRadius: 14,
      fontPreset: "default",
    },
    agentAvatar: {
      bgStops: ["#ECFDF5", "#DCFCE7", "#FEF3C7"],
      iconStops: ["#52B788", "#2D6A4F", "#B45309"],
    },
    dark: {
      chromeBg: "#0B1310",
      chromeFg: "#ECFDF5",
      primary: "#B5E48C",
      accentBlue: "#52B788",
      accentAqua: "#74C69D",
      accentGreen: "#95D5B2",
      accentPink: "#F4A261",
      accentViolet: "#81B29A",
      accentOrange: "#E9C46A",
      text: "#ECFDF5",
      textMuted: "#B7D9C6",
      textSubtle: "#739481",
      surfaceBase: "#121E19",
      sidebarBase: "#0E1814",
      overlayBase: "#15241E",
      scrimBase: "#080F0C",
      selection: "#1E4234",
    },
    light: {
      chromeBg: "#E6F0EA",
      chromeFg: "#1B3327",
      primary: "#2D6A4F",
      text: "#1B3327",
      textMuted: "#4B6B5A",
      paper0: "#CDDFD4",
      paper1: "#DAE8DF",
      paper2: "#E6F0EA",
      paper3: "#F4F9F6",
      surfaceBase: "#F8FCFA",
      sidebarBase: "#EBF3EE",
      overlayBase: "#F4F9F6",
      scrimBase: "#F4F9F6",
    },
  },
  "amber-obsidian": {
    label: "Amber Obsidian",
    description: "Smoked obsidian #09090B · Molten gold #F59E0B, warm ivory & copper rose",
    swatches: ["#09090B", "#141418", "#F59E0B", "#FDE68A", "#FB7185"],
    recommendedStyle: {
      sidebarOpacity: 0.68,
      cardOpacity: 0.72,
      scrimOpacity: 0.46,
      backdropBlur: 6,
      borderRadius: 12,
      fontPreset: "modern-sans",
    },
    agentAvatar: {
      bgStops: ["#FFFBEB", "#FEF3C7", "#FFE4E6"],
      iconStops: ["#F59E0B", "#D97706", "#E11D48"],
    },
    dark: {
      chromeBg: "#09090B",
      chromeFg: "#FAFAF9",
      primary: "#F59E0B",
      accentBlue: "#FBBF24",
      accentAqua: "#FDE68A",
      accentGreen: "#4ADE80",
      accentPink: "#FB7185",
      accentViolet: "#C084FC",
      accentOrange: "#FB923C",
      text: "#FAFAF9",
      textMuted: "#D6D3D1",
      textSubtle: "#78716C",
      surfaceBase: "#141418",
      sidebarBase: "#101014",
      overlayBase: "#18181D",
      scrimBase: "#070709",
      selection: "#422A0E",
    },
    light: {
      chromeBg: "#F5EFE6",
      chromeFg: "#1C1917",
      primary: "#B45309",
      text: "#1C1917",
      textMuted: "#57534E",
      paper0: "#E5DAC9",
      paper1: "#EDE4D7",
      paper2: "#F5EFE6",
      paper3: "#FCF9F4",
      surfaceBase: "#FFFDF9",
      sidebarBase: "#F7F2EA",
      overlayBase: "#FCF9F4",
      scrimBase: "#FCF9F4",
    },
  },
  "nordic-frost": {
    label: "Nordic Frost",
    description: "Polar midnight #0D1117 · Glacier #88C0D0, sapphire #81A1C1 & aurora plum",
    swatches: ["#0D1117", "#161B22", "#88C0D0", "#81A1C1", "#B48EAD"],
    recommendedStyle: {
      sidebarOpacity: 0.62,
      cardOpacity: 0.68,
      scrimOpacity: 0.40,
      backdropBlur: 10,
      borderRadius: 14,
      fontPreset: "modern-sans",
    },
    agentAvatar: {
      bgStops: ["#ECFEFF", "#E2E8F0", "#F3E8FF"],
      iconStops: ["#88C0D0", "#5E81AC", "#B48EAD"],
    },
    dark: {
      chromeBg: "#0D1117",
      chromeFg: "#ECEFF4",
      primary: "#88C0D0",
      accentBlue: "#81A1C1",
      accentAqua: "#8FBCBB",
      accentGreen: "#A3BE8C",
      accentPink: "#BF616A",
      accentViolet: "#B48EAD",
      accentOrange: "#D08770",
      text: "#ECEFF4",
      textMuted: "#D8DEE9",
      textSubtle: "#7B88A1",
      surfaceBase: "#161B22",
      sidebarBase: "#11161D",
      overlayBase: "#192029",
      scrimBase: "#0A0E14",
      selection: "#2B3A4F",
    },
    light: {
      chromeBg: "#E5E9F0",
      chromeFg: "#2E3440",
      primary: "#5E81AC",
      text: "#2E3440",
      textMuted: "#4C566A",
      paper0: "#D0D7E3",
      paper1: "#DBE0EA",
      paper2: "#E5E9F0",
      paper3: "#F2F5FA",
      surfaceBase: "#F8FAFD",
      sidebarBase: "#ECEFF4",
      overlayBase: "#F2F5FA",
      scrimBase: "#F2F5FA",
    },
  },
};

const MIME_MAP = {
  ".png": "image/png",
  ".apng": "image/apng",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function hexToRgb(hex, fallback) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return fallback || null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

function isLightHex(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const [r, g, b] = rgb.split(",").map((x) => Number(x.trim()));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

const DEFAULT_ASSET_NAMES = {
  wallpaper: "wallpaper.jpg",
  userAvatar: "userAvatar.jpg",
  agentAvatar: "agentAvatar.webp",
};

function resolveAssetPath(p, defaultKey, themeDir = THEME_DIR) {
  if (!p) return null;
  const trimmed = String(p).trim();
  if (/^DEFAULT$/i.test(trimmed) && defaultKey && DEFAULT_ASSET_NAMES[defaultKey]) {
    const candidates = [
      path.join(themeDir, "default-assets", DEFAULT_ASSET_NAMES[defaultKey]),
      path.join(__dirname, "default-assets", DEFAULT_ASSET_NAMES[defaultKey]),
    ];
    return candidates.find((c) => fs.existsSync(c)) || null;
  }
  if (/^(KEEP_EMBEDDED|SVG_STAR|NONE|off|false)$/i.test(trimmed)) return null;
  if (/^data:|^url\(/i.test(trimmed)) return trimmed;
  return path.isAbsolute(trimmed) ? trimmed : path.resolve(themeDir, trimmed);
}

function isAnimatedGifBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 14) return false;
  const hdr = buf.toString("ascii", 0, 6);
  if (hdr !== "GIF87a" && hdr !== "GIF89a") return false;
  const packed = buf[10];
  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 3 * (1 << ((packed & 0x07) + 1)) : 0;
  let pos = 13 + gctSize;
  let imageCount = 0;

  while (pos < buf.length) {
    const b = buf[pos++];
    if (b === 0x3b) break;
    if (b === 0x21) {
      if (pos >= buf.length) break;
      pos++; // extension label
      while (pos < buf.length) {
        const subLen = buf[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
    } else if (b === 0x2c) {
      imageCount++;
      if (imageCount >= 2) return true;
      if (pos + 9 > buf.length) break;
      const imgPacked = buf[pos + 8];
      const hasLct = (imgPacked & 0x80) !== 0;
      const lctSize = hasLct ? 3 * (1 << ((imgPacked & 0x07) + 1)) : 0;
      pos += 9 + lctSize;
      if (pos >= buf.length) break;
      pos++; // LZW minimum code size
      while (pos < buf.length) {
        const subLen = buf[pos++];
        if (subLen === 0) break;
        pos += subLen;
      }
    } else {
      break;
    }
  }
  return false;
}

function isAnimatedWebpBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return false;
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    return false;
  }
  let pos = 12;
  while (pos + 8 <= buf.length) {
    const fourcc = buf.toString("ascii", pos, pos + 4);
    const chunkSize = buf.readUInt32LE(pos + 4);
    if (fourcc === "ANIM" || fourcc === "ANMF") return true;
    if (fourcc === "VP8X" && pos + 9 <= buf.length) {
      if ((buf[pos + 8] & 0x02) !== 0) return true;
    }
    pos += 8 + chunkSize + (chunkSize & 1);
  }
  return false;
}

function isAnimatedPngBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) return false;
  if (
    buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47 ||
    buf[4] !== 0x0d || buf[5] !== 0x0a || buf[6] !== 0x1a || buf[7] !== 0x0a
  ) {
    return false;
  }
  let pos = 8;
  while (pos + 12 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    if (type === "acTL") {
      if (len >= 8 && pos + 12 <= buf.length) {
        return buf.readUInt32BE(pos + 8) > 1;
      }
      return false;
    }
    if (type === "IDAT" || type === "IEND") break;
    pos += 12 + len;
  }
  return false;
}

function detectAvifMeta(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return null;
  if (buf.toString("ascii", 4, 8) !== "ftyp") return null;
  const rawSize = buf.readUInt32BE(0);
  const boxEnd = Math.min(buf.length, rawSize >= 16 ? rawSize : buf.length, 64);
  const major = buf.toString("ascii", 8, 12);
  let hasAvis = major === "avis";
  let hasAvif = major === "avif";
  for (let off = 16; off + 4 <= boxEnd; off += 4) {
    const brand = buf.toString("ascii", off, off + 4);
    if (brand === "avis") hasAvis = true;
    else if (brand === "avif") hasAvif = true;
  }
  if (hasAvis) return { ext: ".avif", mime: "image/avif", animated: true };
  if (hasAvif) return { ext: ".avif", mime: "image/avif", animated: false };
  return null;
}

function detectImageMeta(buf, fallbackExt = "", fallbackMime = "") {
  const extLow = String(fallbackExt || "").toLowerCase();
  const mimeLow = String(fallbackMime || "").toLowerCase();

  if (Buffer.isBuffer(buf) && buf.length >= 4) {
    const gifHdr = buf.length >= 6 ? buf.toString("ascii", 0, 6) : "";
    if (gifHdr === "GIF87a" || gifHdr === "GIF89a") {
      return { ext: ".gif", mime: "image/gif", animated: isAnimatedGifBuffer(buf) };
    }
    if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      return { ext: ".webp", mime: "image/webp", animated: isAnimatedWebpBuffer(buf) };
    }
    if (
      buf.length >= 8 &&
      buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
    ) {
      const animated = isAnimatedPngBuffer(buf);
      const isApngHint = extLow === ".apng" || mimeLow === "image/apng";
      return {
        ext: isApngHint ? ".apng" : ".png",
        mime: isApngHint ? "image/apng" : "image/png",
        animated,
      };
    }
    const avif = detectAvifMeta(buf);
    if (avif) return avif;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { ext: ".jpg", mime: "image/jpeg", animated: false };
    }
    if (buf[0] === 0x42 && buf[1] === 0x4d) {
      return { ext: ".bmp", mime: "image/bmp", animated: false };
    }
    const headStr = buf.subarray(0, Math.min(buf.length, 512)).toString("utf8").trimStart();
    if (/^(<\?xml\b|<svg\b)/i.test(headStr) && /<svg\b/i.test(headStr)) {
      return { ext: ".svg", mime: "image/svg+xml", animated: false };
    }
  }

  const extToMime = MIME_MAP[extLow];
  const validMime = mimeLow && mimeLow !== "application/octet-stream" ? mimeLow : "";
  const resolvedExt = extLow || (validMime === "image/apng" ? ".apng" : validMime === "image/avif" ? ".avif" : validMime === "image/webp" ? ".webp" : validMime === "image/gif" ? ".gif" : ".png");
  const resolvedMime = validMime || extToMime || "image/png";
  return {
    ext: resolvedExt,
    mime: resolvedMime,
    animated: resolvedExt === ".apng" || resolvedMime === "image/apng",
  };
}

/**
 * Optimizes large image/GIF/APNG buffers into compact WebP (or animated WebP) via ffmpeg
 * while strictly preserving animations (never flattens animated WebP/AVIF/GIF/APNG).
 */
function tryOptimizeBufferWithFfmpeg(rawBuf, meta, role) {
  const m = typeof meta === "string" ? { ext: meta, mime: MIME_MAP[meta] || "image/png", animated: false } : (meta || { ext: ".png", mime: "image/png", animated: false });
  const safeExt = /^[a-z0-9.]+$/i.test(m.ext || "") ? m.ext.toLowerCase() : ".png";

  // Skip formats that should remain untouched or cannot safely re-encode better
  if (safeExt === ".svg" || safeExt === ".ico" || safeExt === ".avif") return null;
  if (safeExt === ".webp" && m.animated) return null;

  const isAvatar = role === "avatar";
  const isAnim = Boolean(m.animated);
  const threshold = isAvatar
    ? 250 * 1024
    : (isAnim ? 1200 * 1024 : 800 * 1024);
  if (!rawBuf || rawBuf.length <= threshold) return null;

  let tmpDir = null;
  try {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lumina-opt-"));
    const ffmpegInExt = safeExt === ".apng" ? ".png" : safeExt;
    const inPath = path.join(tmpDir, "in" + ffmpegInExt);
    const outPath = path.join(tmpDir, "out.webp");
    fs.writeFileSync(inPath, rawBuf);

    const scaleFilter = isAvatar
      ? "scale=128:128:force_original_aspect_ratio=decrease:flags=lanczos"
      : (isAnim
        ? "scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:flags=lanczos"
        : "scale='min(3840,iw)':'min(2160,ih)':force_original_aspect_ratio=decrease:flags=lanczos");

    const args = isAnim
      ? ["-y", "-i", inPath, "-vf", scaleFilter, "-c:v", "libwebp_anim", "-quality", isAvatar ? "82" : "84", "-compression_level", "4", "-loop", "0", outPath]
      : ["-y", "-i", inPath, "-vf", scaleFilter, "-c:v", "libwebp", "-quality", isAvatar ? "84" : "90", "-compression_level", "5", outPath];

    execFileSync("ffmpeg", args, {
      timeout: isAnim ? 25000 : 12000,
      stdio: "ignore",
      windowsHide: true,
    });
    if (fs.existsSync(outPath)) {
      const optBuf = fs.readFileSync(outPath);
      if (optBuf.length > 0 && optBuf.length < rawBuf.length) {
        if (isAnim && !isAnimatedWebpBuffer(optBuf)) {
          return null;
        }
        return `url("data:image/webp;base64,${optBuf.toString("base64")}")`;
      }
    }
  } catch {
    // Missing ffmpeg or unsupported frame layout: preserve original intact
  } finally {
    if (tmpDir) {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    }
  }
  return null;
}

function optimizeAssetToDataUrl(filePath, role = "wallpaper") {
  if (/^url\(/i.test(filePath)) return filePath;
  if (/^data:/i.test(filePath)) {
    const b64Match = filePath.match(/^data:([^;,]+);base64,([\s\S]+)$/i);
    if (b64Match) {
      const rawMime = b64Match[1].toLowerCase();
      const b64 = b64Match[2];
      const rawBuf = Buffer.from(b64, "base64");
      const meta = detectImageMeta(rawBuf, "", rawMime);
      const optimized = tryOptimizeBufferWithFfmpeg(rawBuf, meta, role);
      if (optimized) return optimized;
      return `url("data:${meta.mime};base64,${b64}")`;
    }
    return `url("${filePath}")`;
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(`Image file not found: ${filePath}`);
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_MAP[ext];
  if (!mime) {
    throw new Error(`Unsupported image extension "${ext}" for ${filePath}`);
  }
  const raw = fs.readFileSync(filePath);
  if (ext === ".svg") {
    return `url("data:image/svg+xml,${encodeURIComponent(raw.toString("utf8"))}")`;
  }
  const meta = detectImageMeta(raw, ext, mime);
  const optimized = tryOptimizeBufferWithFfmpeg(raw, meta, role);
  if (optimized) return optimized;
  return `url("data:${meta.mime};base64,${raw.toString("base64")}")`;
}

function fileToDataUrl(filePath) {
  return optimizeAssetToDataUrl(filePath, "wallpaper");
}

function buildGeminiStarSvgUrl(bgStops, iconStops) {
  const [b0, b1, b2] = bgStops && bgStops.length >= 3 ? bgStops : ["#FAF7E6", "#F6ECC9", "#EBE3CC"];
  const [i0, i1, i2] = iconStops && iconStops.length >= 3 ? iconStops : ["#1F6E97", "#285C84", "#0E3252"];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">` +
    `<defs>` +
    `<linearGradient id="kbg" x1="0%" y1="0%" x2="100%" y2="100%">` +
    `<stop offset="0%" stop-color="${b0}"/><stop offset="55%" stop-color="${b1}"/><stop offset="100%" stop-color="${b2}"/>` +
    `</linearGradient>` +
    `<linearGradient id="kgem" x1="15%" y1="15%" x2="85%" y2="85%">` +
    `<stop offset="0%" stop-color="${i0}"/><stop offset="52%" stop-color="${i1}"/><stop offset="100%" stop-color="${i2}"/>` +
    `</linearGradient>` +
    `</defs>` +
    `<rect width="36" height="36" fill="url(#kbg)"/>` +
    `<path d="M18 5.5 C18.35 13.6 22.4 17.65 30.5 18 C22.4 18.35 18.35 22.4 18 30.5 C17.65 22.4 13.6 18.35 5.5 18 C13.6 17.65 17.65 13.6 18 5.5 Z" fill="url(#kgem)"/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function replaceCssVar(css, varName, value) {
  const esc = varName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^([ \\t]*${esc}\\s*:\\s*)(.+?)(;[ \\t]*)$`, "m");
  if (!re.test(css)) return css;
  return css.replace(re, (_, prefix, _old, suffix) => `${prefix}${value}${suffix}`);
}

function normalizeStyle(styleObj) {
  const s = styleObj && typeof styleObj === "object" ? styleObj : {};
  return {
    sidebarOpacity: Number(clamp(s.sidebarOpacity, 0.15, 0.96, DEFAULT_STYLE.sidebarOpacity).toFixed(2)),
    cardOpacity: Number(clamp(s.cardOpacity, 0.15, 0.96, DEFAULT_STYLE.cardOpacity).toFixed(2)),
    scrimOpacity: Number(clamp(s.scrimOpacity, 0, 0.9, DEFAULT_STYLE.scrimOpacity).toFixed(2)),
    backdropBlur: Math.round(clamp(s.backdropBlur, 0, 24, DEFAULT_STYLE.backdropBlur)),
    borderRadius: Math.round(clamp(s.borderRadius, 4, 24, DEFAULT_STYLE.borderRadius)),
    avatarSize: Math.round(clamp(s.avatarSize, 24, 56, DEFAULT_STYLE.avatarSize)),
    avatarRotate: Math.round(clamp(s.avatarRotate, 0, 30, DEFAULT_STYLE.avatarRotate)),
    fontPreset: FONT_PRESETS[s.fontPreset] ? s.fontPreset : DEFAULT_STYLE.fontPreset,
    bgEffect: BG_EFFECT_STYLES[s.bgEffect] ? s.bgEffect : DEFAULT_STYLE.bgEffect,
    bgEffectIntensity: Number(clamp(s.bgEffectIntensity, 0.1, 1.5, DEFAULT_STYLE.bgEffectIntensity).toFixed(2)),
    bgEffectInteractHover: s.bgEffectInteractHover !== undefined ? Boolean(s.bgEffectInteractHover) : DEFAULT_STYLE.bgEffectInteractHover,
    bgEffectInteractClick: s.bgEffectInteractClick !== undefined ? Boolean(s.bgEffectInteractClick) : DEFAULT_STYLE.bgEffectInteractClick,
    composerEffect: COMPOSER_EFFECT_STYLES[s.composerEffect] ? s.composerEffect : DEFAULT_STYLE.composerEffect,
    composerEffectIntensity: Number(clamp(s.composerEffectIntensity, 0.2, 1.5, DEFAULT_STYLE.composerEffectIntensity).toFixed(2)),
    composerEffectTyping: s.composerEffectTyping !== undefined ? Boolean(s.composerEffectTyping) : DEFAULT_STYLE.composerEffectTyping,
    composerEffectCorners: s.composerEffectCorners !== undefined ? Boolean(s.composerEffectCorners) : DEFAULT_STYLE.composerEffectCorners,
    showGeminiQuota: s.showGeminiQuota !== undefined ? Boolean(s.showGeminiQuota) : DEFAULT_STYLE.showGeminiQuota,
    showContextWindow: s.showContextWindow !== undefined ? Boolean(s.showContextWindow) : DEFAULT_STYLE.showContextWindow,
  };
}

function buildSurfaceOverrideBlock(cfg, hasWallpaper, themeDir = THEME_DIR) {
  const d = cfg.dark;
  const l = cfg.light;
  const st = normalizeStyle(cfg.style);
  const font = FONT_PRESETS[st.fontPreset] || FONT_PRESETS.default;

  const dSurf = hexToRgb(d.surfaceBase, "17, 22, 31");
  const dSide = hexToRgb(d.sidebarBase, "14, 18, 26");
  const dOver = hexToRgb(d.overlayBase, "15, 20, 29");
  const dScrim = hexToRgb(d.scrimBase, "11, 15, 23");
  const dPri = hexToRgb(d.primary, "230, 195, 132");
  const dBlue = hexToRgb(d.accentBlue, "126, 156, 216");
  const dAqua = hexToRgb(d.accentAqua, "122, 168, 159");
  const dViolet = hexToRgb(d.accentViolet, "167, 139, 250");
  const dPink = hexToRgb(d.accentPink, "244, 63, 94");
  const dSel = hexToRgb(d.selection, "45, 79, 103");
  const dText = hexToRgb(d.text, "234, 230, 211");
  const primaryFg = isLightHex(d.primary) ? "#16161D" : "#F8FAFC";

  const lSurf = hexToRgb(l.surfaceBase, "247, 243, 214");
  const lSide = hexToRgb(l.sidebarBase, "235, 229, 194");
  const lOver = hexToRgb(l.overlayBase, "242, 236, 188");
  const lScrim = hexToRgb(l.scrimBase, "242, 236, 188");
  const lPri = hexToRgb(l.primary, "67, 67, 108");
  const lPaper0 = hexToRgb(l.paper0, "213, 206, 163");

  const sideOp = st.sidebarOpacity;
  const sideTopOp = Math.min(0.96, sideOp + 0.08).toFixed(2);
  const sideMidOp = Math.max(0.12, sideOp - 0.08).toFixed(2);
  const titleOp = Math.min(0.96, sideOp + 0.1).toFixed(2);

  const cardOp = st.cardOpacity;
  const paneOp = Math.max(0.16, cardOp * 0.62).toFixed(2);
  const paneMaxOp = Math.max(0.24, cardOp * 0.82).toFixed(2);
  const bubbleOp = Math.min(0.95, cardOp + 0.04).toFixed(2);
  const codeOp = Math.min(0.95, cardOp + 0.06).toFixed(2);

  const scrimRightTop = (st.scrimOpacity * 0.28).toFixed(2);
  const scrimEdge = Math.min(0.94, st.scrimOpacity * 1.12).toFixed(2);
  const scrimLeft = Math.min(0.94, st.scrimOpacity * 1.16).toFixed(2);
  const scrimMid = (st.scrimOpacity * 0.82).toFixed(2);
  const scrimRight = (st.scrimOpacity * 0.45).toFixed(2);

  const lScrimMin = Math.min(0.92, Math.max(0.2, st.scrimOpacity * 0.78)).toFixed(2);
  const lScrimMax = Math.min(0.96, Math.max(0.45, st.scrimOpacity * 1.42)).toFixed(2);

  const blurRule = st.backdropBlur > 0
    ? `backdrop-filter: blur(${st.backdropBlur}px) saturate(1.12) !important;\n  -webkit-backdrop-filter: blur(${st.backdropBlur}px) saturate(1.12) !important;`
    : `backdrop-filter: none !important;\n  -webkit-backdrop-filter: none !important;`;

  const cardBlurPx = Math.min(st.backdropBlur, 8);
  const cardBlurRule = cardBlurPx > 0
    ? `backdrop-filter: blur(${cardBlurPx}px) saturate(1.08) !important;\n  -webkit-backdrop-filter: blur(${cardBlurPx}px) saturate(1.08) !important;`
    : `backdrop-filter: none !important;\n  -webkit-backdrop-filter: none !important;`;

  const rad = st.borderRadius;
  const innerRad = Math.max(4, rad - 1);
  const cardRad = Math.max(4, rad - 2);
  const smallRad = Math.max(4, Math.min(10, rad - 4));

  const avSize = st.avatarSize;
  const avTop = Math.round(avSize * 0.62);
  const avMargin = Math.round(avSize * 0.72);
  const avRot = st.avatarRotate;

  const fontCss = [];
  if (font.bodyStack) {
    fontCss.push(
      `.leading-relaxed, [class*="prose"], [data-testid="user-message-bubble"], textarea, input {\n` +
      `  font-family: ${font.bodyStack} !important;\n` +
      `  text-rendering: optimizeLegibility !important;\n` +
      `  font-feature-settings: "kern" 1, "liga" 1, "calt" 1 !important;\n` +
      `}`
    );
  }
  if (font.headingStack) {
    fontCss.push(
      `.leading-relaxed :is(h1, h2, h3, h4), [class*="prose"] :is(h1, h2, h3, h4) {\n` +
      `  font-family: ${font.headingStack} !important;\n` +
      `}`
    );
  }
  if (font.monoStack) {
    fontCss.push(
      `pre, code, .monaco-editor, .xterm {\n` +
      `  font-family: ${font.monoStack} !important;\n` +
      `}`
    );
  }

  const darkScrimBg = hasWallpaper
    ? `background-image:\n    radial-gradient(48% 46% at 86% 18%, rgba(${dScrim}, ${scrimRightTop}) 0%, rgba(${dScrim}, ${scrimEdge}) 100%),\n    linear-gradient(108deg, rgba(${dScrim}, ${scrimLeft}) 0%, rgba(${dScrim}, ${scrimMid}) 56%, rgba(${dScrim}, ${scrimRight}) 100%) !important;`
    : `background-color: ${d.chromeBg} !important;\n  background-image: radial-gradient(62% 52% at 82% 16%, rgba(${dSel}, 0.24) 0%, transparent 72%) !important;`;

  const lightScrimBg = hasWallpaper
    ? `background-image:\n    radial-gradient(52% 48% at 86% 18%, rgba(${lScrim}, ${lScrimMin}) 0%, rgba(${lScrim}, ${lScrimMax}) 100%),\n    linear-gradient(180deg, rgba(${lScrim}, ${lScrimMin}) 0%, rgba(${lScrim}, ${lScrimMax}) 100%) !important;`
    : `background-color: ${l.chromeBg} !important;\n  background-image: none !important;`;

  return `/* === LUMINA-CUSTOM-SURFACE-START === */
html { background-color: ${d.chromeBg} !important; }
:root {
  --agy-fx-effect: "${st.bgEffect}";
  --agy-fx-intensity: ${st.bgEffectIntensity};
  --agy-fx-hover: ${st.bgEffectInteractHover ? 1 : 0};
  --agy-fx-click: ${st.bgEffectInteractClick ? 1 : 0};
  --agy-composer-fx: "${st.composerEffect}";
  --agy-composer-fx-intensity: ${st.composerEffectIntensity};
  --agy-composer-fx-typing: ${st.composerEffectTyping ? 1 : 0};
  --agy-composer-fx-corners: ${st.composerEffectCorners ? 1 : 0};
  --agy-show-gemini-quota: ${st.showGeminiQuota ? 1 : 0};
  --agy-show-context-window: ${st.showContextWindow ? 1 : 0};
}

html[data-agy-composer-fx-active="1"] [data-testid="holiday-snow-overlay"],
html[data-agy-composer-fx-active="1"] [data-testid="holiday-frost-overlay"] {
  display: none !important;
}

html[data-agy-ctx-ring-active="1"] [data-testid="context-usage-indicator"] {
  display: none !important;
}

body:not(.theme-light),
body[data-agy-theme]:not(.theme-light),
body[data-agy-theme]:not(.theme-light) .agy-inset-shell {
  --primary: ${d.primary} !important;
  --primary-foreground: ${primaryFg} !important;
  --sidebar: rgba(${dSide}, ${sideOp}) !important;
  --sidebar-secondary: rgba(${dSel}, 0.72) !important;
  --card: rgba(${dSurf}, ${cardOp}) !important;
  --card-border: rgba(${dBlue}, 0.18) !important;
  --card-edge: rgba(${dAqua}, 0.16) !important;
  --border: rgba(${dBlue}, 0.14) !important;
  --glass: rgba(${dSurf}, ${Math.min(0.94, cardOp + 0.12).toFixed(2)}) !important;
  --glass-border: rgba(${dAqua}, 0.28) !important;
  --onyx-frame: rgba(${dOver}, 0.86) !important;
  --onyx-well: rgba(${dSel}, 0.45) !important;
  --onyx-raised: rgba(${dSurf}, 0.90) !important;
  --onyx-selected: rgba(${dSel}, 0.82) !important;
  --vscode-focusBorder: ${d.accentBlue} !important;
  --vscode-list-activeSelectionBackground: ${d.selection} !important;
  --vscode-textLink-foreground: ${d.accentAqua} !important;
}

body:not(.theme-light)::before {
  ${darkScrimBg}
}

[data-testid="title-menu-bar"] {
  background: rgba(${dSide}, ${titleOp}) !important;
  ${blurRule}
}

body:not(.theme-light) :is([data-testid="conversation-list-sidebar"], [data-testid="settings-sidebar"], div[role="navigation"][aria-label="Sidebar"]):not([role="navigation"] [data-testid="conversation-list-sidebar"]) {
  background-image: linear-gradient(180deg, rgba(${dSide}, ${sideTopOp}) 0%, rgba(${dSide}, ${sideMidOp}) 55%, rgba(${dSide}, ${sideTopOp}) 100%) !important;
  border: 1px solid rgba(${dBlue}, 0.22) !important;
  border-radius: ${rad}px !important;
  ${blurRule}
}

body:not(.theme-light) [data-testid="conversation-list-sidebar"] div[class*="sticky"],
body:not(.theme-light) div[role="navigation"][aria-label="Sidebar"] div[class*="sticky"] {
  background-color: rgba(${dSide}, ${Math.min(0.95, sideOp + 0.2).toFixed(2)}) !important;
}

:is([data-testid="conversation-list-sidebar"], div[role="navigation"][aria-label="Sidebar"]) :is([class~="bg-sidebar-secondary"], [data-selected="true"]) {
  border-color: rgba(${dPri}, 0.52) !important;
  border-radius: ${smallRad}px !important;
}

body:not(.theme-light) :is(button[data-project-card="true"], [data-testid="project-header"]) {
  background-color: rgba(${dSel}, 0.44) !important;
  border-radius: ${smallRad}px !important;
}

body:not(.theme-light) :is(button[data-project-card="true"], [data-testid="project-header"]):hover {
  background-color: rgba(${dSel}, 0.68) !important;
}

body:not(.theme-light) :is(a, button, [role="button"])[class*="bg-card"]:not([data-project-card="true"]) {
  background: linear-gradient(135deg, rgba(${dSel}, 0.78), rgba(${dSurf}, 0.82)) !important;
  border-color: rgba(${dAqua}, 0.46) !important;
  border-radius: ${Math.max(6, rad - 4)}px !important;
}

body:not(.theme-light) :is(a, button, [role="button"])[class*="bg-card"]:not([data-project-card="true"]):hover {
  border-color: ${d.primary} !important;
}

body:not(.theme-light):not([data-has-browser-hole="true"]) .browser-hole-ancestor[data-side-panel-focus-scope="true"]:not([data-has-browser-hole="true"]) {
  background-color: rgba(${dSide}, ${paneOp}) !important;
  border-color: rgba(${dAqua}, 0.18) !important;
  border-radius: ${rad}px !important;
}

body:not(.theme-light):not([data-has-browser-hole="true"]) .agy-sheet[data-side-panel-maximized="true"] .browser-hole-ancestor[data-side-panel-focus-scope="true"]:not([data-has-browser-hole="true"]) {
  background-color: rgba(${dSide}, ${paneMaxOp}) !important;
}

body:not(.theme-light) [data-side-panel-focus-scope="true"] [class~="bg-card"]:not(button):not([role="button"]):not(a):not(.agy-overlay):not(.surface-glass):not(.surface-opaque):not(.surface-composer-card):not([role="menu"]):not([role="listbox"]):not([role="dialog"]):not([role="alertdialog"]):not([role="tooltip"]):not([data-popover-popup]):not([data-select-popup]):not([data-hover-card-popup]):not([data-mention-menu]) {
  background-color: rgba(${dSurf}, ${paneOp}) !important;
}

body.theme-light [data-side-panel-focus-scope="true"] [class~="bg-card"]:not(button):not([role="button"]):not(a):not(.agy-overlay):not(.surface-glass):not(.surface-opaque):not(.surface-composer-card):not([role="menu"]):not([role="listbox"]):not([role="dialog"]):not([role="alertdialog"]):not([role="tooltip"]):not([data-popover-popup]):not([data-select-popup]):not([data-hover-card-popup]):not([data-mention-menu]) {
  background-color: rgba(${lSurf}, ${paneMaxOp}) !important;
}

html body .agy-sheet[data-sheet-inset] [data-main-content-body] {
  border-radius: ${rad}px !important;
  border-color: rgba(${dBlue}, 0.16) !important;
}

body:not(.theme-light) :is(.leading-relaxed, [class*="prose"]):not(label):not(span):not(:is(.leading-relaxed, [class*="prose"]) *):not(:is([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-popover-popup], [data-hover-card-popup], [data-select-popup], [data-mention-menu], .agy-overlay, .surface-glass, .surface-opaque) *) {
  background-color: rgba(${dSurf}, ${cardOp}) !important;
  border: 1px solid rgba(${dBlue}, 0.22) !important;
  border-radius: ${cardRad}px !important;
  ${cardBlurRule}
}

body:not(.theme-light) :is(.surface-composer, [class~="p-px"][class~="bg-card-border"]:not(.agy-user-bubble-frame)) {
  background-color: rgba(${dSide}, 0.86) !important;
  background-image: linear-gradient(135deg, rgba(${dOver}, 0.88) 0%, rgba(${dSide}, 0.84) 100%) !important;
  border: 1px solid rgba(${dAqua}, 0.46) !important;
  border-radius: ${rad + 2}px !important;
  overflow: visible !important;
}

body.theme-light :is(.surface-composer, [class~="p-px"][class~="bg-card-border"]:not(.agy-user-bubble-frame)) {
  background-color: rgba(${lSide}, 0.90) !important;
  background-image: linear-gradient(180deg, rgba(${lSurf}, 0.92) 0%, rgba(${lSide}, 0.88) 100%) !important;
  border: 1px solid rgba(${lPri}, 0.28) !important;
  border-radius: ${rad + 2}px !important;
  overflow: visible !important;
}

body:not(.theme-light) :is(.surface-composer > .surface-composer-card, [class~="p-px"][class~="bg-card-border"]:not(.agy-user-bubble-frame) > [class~="bg-card"]:not([role="listbox"]):not([data-mention-menu])) {
  background-image: linear-gradient(125deg, rgba(${dSel}, ${bubbleOp}) 0%, rgba(${dSurf}, ${cardOp}) 52%, rgba(${dPri}, 0.16) 100%) !important;
  border-radius: ${rad + 1}px !important;
  ${blurRule}
}

body:not(.theme-light) :is(.agy-user-bubble, [data-testid="user-message-bubble"], [class*="group/user-input-step"] [class*="bg-card-border"] > [class~="bg-card"], [data-testid="user-input-step"] [class*="bg-card-border"] > [class~="bg-card"]) {
  background: linear-gradient(135deg, rgba(${dSel}, ${bubbleOp}), rgba(${dSurf}, ${cardOp})) !important;
  border: 1px solid rgba(${dAqua}, 0.44) !important;
  border-radius: ${rad + 2}px !important;
  ${cardBlurRule}
}

body:not(.theme-light) :is([class*="code-block"]:not(.code-block), pre > div[class*="rounded-xl"][class*="bg-muted"], pre > div[class*="rounded-lg"][class*="bg-muted"], .leading-relaxed div[class*="rounded-xl"][class*="bg-muted"], .leading-relaxed div[class*="rounded-lg"][class*="bg-muted"], pre > code:only-child) {
  background-color: rgba(${dSide}, ${codeOp}) !important;
  border-color: rgba(${dAqua}, 0.24) !important;
  border-radius: ${Math.max(6, cardRad - 2)}px !important;
}

body:not(.theme-light) :is(pre > div[class*="rounded-xl"][class*="bg-muted"], .leading-relaxed div[class*="rounded-xl"][class*="bg-muted"]) > div:first-child {
  background-color: rgba(${dSel}, 0.42) !important;
  border-bottom-color: rgba(${dAqua}, 0.18) !important;
  color: ${d.primary} !important;
}

body:not(.theme-light) :not(pre) > code {
  background-color: rgba(${dSel}, 0.56) !important;
  color: ${d.primary} !important;
}

body:not(.theme-light) .leading-relaxed :is(h1, h2, h3) {
  color: ${d.chromeFg} !important;
}

:is(button, a, input, textarea, select, [role="button"], [tabindex]):focus-visible:not(.no-focus-ring) {
  outline: 2px solid rgba(${dPri}, 0.72) !important;
}

body:not(.theme-light) [data-testid="voice-live-pill"]:not([class*="bg-red"]),
body:not(.theme-light) button[data-testid="send-button"]:not(:disabled),
body:not(.theme-light) button[data-tooltip-id*="input-send-button"]:not([data-tooltip-id*="record"]):not([data-tooltip-id*="cancel"]):not(:disabled) {
  background: ${cfg.preset === "astral-sunbringer" ? `linear-gradient(135deg, ${d.primary} 0%, ${d.accentViolet} 100%)` : d.primary} !important;
  color: ${primaryFg} !important;
  box-shadow: 0 2px 12px rgba(${dPri}, 0.34)${cfg.preset === "astral-sunbringer" ? `, 0 0 14px rgba(${dViolet}, 0.28)` : ""} !important;
}
${cfg.preset === "astral-sunbringer" ? `
body:not(.theme-light) :is([data-selected="true"], [aria-selected="true"], [role="tab"][aria-selected="true"]) {
  border-color: rgba(${dBlue}, 0.62) !important;
  box-shadow: 0 0 0 1px rgba(${dViolet}, 0.38) !important;
}
body:not(.theme-light) :is([class*="badge"], [data-testid*="badge"], [class*="bg-destructive"], .agy-cs-status.ok) {
  border-color: rgba(${dPink}, 0.45) !important;
}
body:not(.theme-light) :is([data-testid*="unread"], [class*="notification-dot"]) {
  background-color: ${d.accentPink} !important;
}` : ""}

body:not(.theme-light) ::-webkit-scrollbar-thumb {
  background: rgba(${dAqua}, 0.36);
}
body:not(.theme-light) ::-webkit-scrollbar-thumb:hover {
  background: rgba(${dPri}, 0.58);
}

body:not(.theme-light) :is(.agy-overlay, .surface-glass, .surface-opaque:not([data-testid="title-menu-bar"]):not(button):not([role="button"]), [role="dialog"], [role="alertdialog"], [role="menu"]:not(:empty), [role="listbox"]:not(:empty), [role="tooltip"], .compact-tooltip, [data-popover-popup], [data-select-popup], [data-hover-card-popup], [data-testid="title-menu-bar"] [data-browser-occluder="true"], div[class*="bg-background"][class*="shadow-lg"], div[class*="bg-background"][class*="shadow-xl"], div[class*="bg-background"][class*="shadow-2xl"], .px-menu-content:not(:empty)) {
  background-color: rgba(${dOver}, 0.97) !important;
  backdrop-filter: blur(16px) saturate(1.15) !important;
  -webkit-backdrop-filter: blur(16px) saturate(1.15) !important;
  border-color: rgba(${dBlue}, 0.22) !important;
  border-radius: ${cardRad}px !important;
}

body:not(.theme-light) .px-menu-item:is(:hover, :focus, [data-highlighted]),
body:not(.theme-light) .px-listbox-item:is(:hover, :focus, [data-highlighted], [aria-selected="true"]) {
  background-color: rgba(${dSel}, 0.80) !important;
}

/* Light mode surface tokens */
body.theme-light,
body.theme-light[data-agy-theme],
body.theme-light[data-agy-theme] .agy-inset-shell {
  --primary: ${l.primary} !important;
  --sidebar: rgba(${lSide}, ${Math.min(0.95, sideOp + 0.1).toFixed(2)}) !important;
  --sidebar-secondary: rgba(${lPaper0}, 0.78) !important;
  --card: rgba(${lSurf}, ${Math.min(0.96, cardOp + 0.1).toFixed(2)}) !important;
  --card-border: rgba(${lPri}, 0.16) !important;
  --card-edge: rgba(${lPri}, 0.12) !important;
  --border: rgba(${lPri}, 0.12) !important;
  --glass: rgba(${lSurf}, 0.88) !important;
  --glass-border: rgba(${lPri}, 0.22) !important;
  --onyx-frame: rgba(${lOver}, 0.90) !important;
  --onyx-raised: rgba(${lSurf}, 0.94) !important;
}

body.theme-light::before {
  ${lightScrimBg}
}

body.theme-light [data-testid="title-menu-bar"] {
  background: rgba(${lSide}, 0.84) !important;
  ${blurRule}
}

body.theme-light :is([data-testid="conversation-list-sidebar"], [data-testid="settings-sidebar"], div[role="navigation"][aria-label="Sidebar"]):not([role="navigation"] [data-testid="conversation-list-sidebar"]) {
  background-image: linear-gradient(180deg, rgba(${lSide}, 0.82) 0%, rgba(${lSide}, 0.68) 55%, rgba(${lOver}, 0.82) 100%) !important;
  border-color: rgba(${lPri}, 0.18) !important;
  border-radius: ${rad}px !important;
  ${blurRule}
}

body.theme-light :is(.leading-relaxed, [class*="prose"]):not(label):not(span):not(:is(.leading-relaxed, [class*="prose"]) *):not(:is([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-popover-popup], [data-hover-card-popup], [data-select-popup], [data-mention-menu], .agy-overlay, .surface-glass, .surface-opaque) *) {
  background-color: rgba(${lSurf}, ${Math.min(0.95, cardOp + 0.14).toFixed(2)}) !important;
  border-color: rgba(${lPri}, 0.16) !important;
  border-radius: ${cardRad}px !important;
  ${cardBlurRule}
}

body.theme-light :is(.agy-overlay, .surface-glass, .surface-opaque:not([data-testid="title-menu-bar"]):not(button):not([role="button"]), [role="dialog"], [role="alertdialog"], [role="menu"]:not(:empty), [role="listbox"]:not(:empty), [role="tooltip"], .compact-tooltip, [data-popover-popup], [data-select-popup], [data-hover-card-popup], [data-testid="title-menu-bar"] [data-browser-occluder="true"], div[class*="bg-background"][class*="shadow-lg"], div[class*="bg-background"][class*="shadow-xl"], div[class*="bg-background"][class*="shadow-2xl"], .px-menu-content:not(:empty)) {
  background-color: rgba(${lOver}, 0.98) !important;
  backdrop-filter: blur(16px) saturate(1.15) !important;
  -webkit-backdrop-filter: blur(16px) saturate(1.15) !important;
  border-color: rgba(${lPri}, 0.24) !important;
  border-radius: ${cardRad}px !important;
}

/* Avatar sizing & tilt */
[data-testid="agent-response"] :is(div[class~="px-2"][class~="py-1"]:has(> [data-markdown-root]), [data-bubble-side="agent"]:has([data-markdown-root])) {
  margin-top: ${avMargin}px !important;
}

[data-testid="agent-response"] :is(div[class~="px-2"][class~="py-1"]:has(> [data-markdown-root]), [data-bubble-side="agent"]:has([data-markdown-root]))::before {
  top: -${avTop}px !important;
  width: ${avSize}px !important;
  height: ${avSize}px !important;
  transform: rotate(-${avRot}deg) !important;
  border-radius: ${Math.max(4, Math.round(avSize * 0.18))}px !important;
}

body .agy-user-bubble-frame:has(> [data-testid="user-message-bubble"]) {
  margin-top: ${avMargin + 4}px !important;
}

body .agy-user-bubble-frame:has(> [data-testid="user-message-bubble"])::before {
  top: -${avTop + 2}px !important;
  width: ${avSize}px !important;
  height: ${avSize}px !important;
  transform: rotate(${avRot}deg) !important;
  border-radius: ${Math.max(4, Math.round(avSize * 0.18))}px !important;
  border-color: rgba(${dAqua}, 0.62) !important;
}

/* Keep rounded inner radius consistent */
body:not(.theme-light) :is([class~="bg-card"]:not(button):not([role="button"]):not(a):not([class*="user-input"]):not([data-testid="conversation-list-sidebar"] *):not([role="navigation"] *):not(.agy-overlay):not(.surface-glass):not(.surface-opaque):not([role="tooltip"]):not([data-popover-popup]):not([data-select-popup]):not([data-hover-card-popup]):not([data-mention-menu])) {
  border-radius: ${innerRad}px !important;
}

${fontCss.join("\n\n")}

/* Override preset backdrop-filter while window is unfocused/hidden */
html.agy-window-idle body :is([data-testid="title-menu-bar"], [data-testid="conversation-list-sidebar"], [data-testid="settings-sidebar"], div[role="navigation"][aria-label="Sidebar"], .leading-relaxed, [class*="prose"], .surface-composer, .surface-composer-card, .agy-user-bubble, [data-testid="user-message-bubble"], .agy-overlay, .surface-glass, .surface-opaque, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"], [data-popover-popup], [data-select-popup], [data-hover-card-popup]) {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
/* === LUMINA-CUSTOM-SURFACE-END === */`;
}

function buildLoadingHtml(cfg) {
  const d = cfg.dark;
  const l = cfg.light;
  const loading = cfg.loading || {};
  const title = String(loading.title || "Antigravity").replace(/[<>&]/g, "");
  const subtitle = String(loading.subtitle || "Preparing custom workspace...").replace(/[<>&]/g, "");
  const dWaveRgb = hexToRgb(d.selection, "45, 79, 103");
  const dBlueRgb = hexToRgb(d.accentBlue, "126, 156, 216");
  const dAquaRgb = hexToRgb(d.accentAqua, "122, 168, 159");
  const dPriRgb = hexToRgb(d.primary, "230, 195, 132");
  const lPaperRgb = hexToRgb(l.paper3, "242, 236, 188");
  const lFgRgb = hexToRgb(l.chromeFg, "62, 62, 76");
  const lPriRgb = hexToRgb(l.primary, "125, 72, 109");

  const toGl = (rgbStr) => rgbStr.split(",").map((n) => (Math.max(0, Math.min(255, parseInt(n.trim(), 10) || 0)) / 255).toFixed(3)).join(",");
  const st = normalizeStyle(cfg.style);
  const fxInt = Math.max(0.55, Math.min(0.95, Number.isFinite(st.bgEffectIntensity) ? st.bgEffectIntensity * 1.45 : 0.72)).toFixed(2);

  return `<!DOCTYPE html>
<html data-mode="{{MODE}}">
<head>
<meta charset="utf-8">
<style>
  :root,html[data-mode="dark"]{--bg:${d.chromeBg};--fg:${d.chromeFg};--muted:${d.textMuted};--accent:${d.primary};--wave1:${d.selection};--wave2:${d.accentBlue};--glow:rgba(${dWaveRgb},0.34);--track:rgba(${dBlueRgb},0.16);}
  html[data-mode="light"]{--bg:${l.chromeBg};--fg:${l.chromeFg};--muted:${l.textMuted};--accent:${l.primary};--wave1:${l.primary};--wave2:${l.textMuted};--glow:rgba(${lPaperRgb},0.72);--track:rgba(${lFgRgb},0.14);}
  *{box-sizing:border-box;}
  body{position:relative;margin:0;height:100vh;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 42%,var(--glow) 0%,var(--bg) 68%);background-color:var(--bg);color:var(--fg);font-family:"Segoe UI",system-ui,-apple-system,sans-serif;-webkit-app-region:drag;-webkit-user-select:none;}
  #water-bg{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;opacity:0;transition:opacity 280ms ease;}
  .content{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;}
  .emblem{width:84px;height:84px;margin-bottom:18px;will-change:transform;animation:float 3.2s ease-in-out infinite;}
  .wave-back{animation:drift 4.5s ease-in-out infinite;transform-origin:center;}
  .wave-front{animation:drift 3.4s ease-in-out infinite reverse;transform-origin:center;}
  @keyframes float{0%,100%{transform:translate3d(0,0,0);}50%{transform:translate3d(0,-4px,0);}}
  @keyframes drift{0%,100%{transform:translate3d(-2px,0,0);}50%{transform:translate3d(2px,0,0);}}
  .title{font-size:11px;font-weight:600;letter-spacing:0.28em;color:var(--muted);margin-bottom:14px;text-transform:uppercase;}
  .bar{width:176px;height:3px;border-radius:999px;background:var(--track);overflow:hidden;margin-bottom:12px;}
  .bar-fill{width:48%;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--wave1),var(--wave2),var(--accent));will-change:transform;animation:slide 1.7s ease-in-out infinite;}
  @keyframes slide{0%{transform:translate3d(-110%,0,0);}100%{transform:translate3d(220%,0,0);}}
  .sub{font-size:12px;color:var(--muted);opacity:0.85;}
  @media (prefers-reduced-motion:reduce){.emblem,.wave-back,.wave-front,.bar-fill{animation:none!important;}.bar-fill{width:60%;transform:translate3d(33%,0,0);}}
</style>
</head>
<body>
  <canvas id="water-bg" aria-hidden="true"></canvas>
  <div class="content">
    <svg class="emblem" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="48" cy="42" r="24" fill="var(--accent)" fill-opacity="0.16" stroke="var(--accent)" stroke-opacity="0.55" stroke-width="1.25"/>
      <path d="M48 22C34 22 36.5 52 25.5 63.5C21.5 67.5 25.8 68.8 28.6 66.8C39.2 59.5 38.5 46.5 48 46.5C57.5 46.5 56.8 59.5 67.4 66.8C70.2 68.8 74.5 67.5 70.5 63.5C59.5 52 62 22 48 22Z" fill="var(--fg)" fill-opacity="0.92"/>
      <path class="wave-back" d="M12 68C22 61 32 61 42 67C52 73 64 73 84 65" stroke="var(--wave2)" stroke-width="2" stroke-linecap="round" stroke-opacity="0.65"/>
      <path class="wave-front" d="M16 74C28 68 38 75 50 71C62 67 71 70 80 74" stroke="var(--wave1)" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
    <div class="title">${title}</div>
    <div class="bar"><div class="bar-fill"></div></div>
    <div class="sub">${subtitle}</div>
  </div>
  <script>
(function(){
var d=document,rAF=requestAnimationFrame,cAF=cancelAnimationFrame;
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var cv=d.getElementById("water-bg");if(!cv)return;
var opt={alpha:true,antialias:false,depth:false,stencil:false,powerPreference:"low-power"};
var gl=cv.getContext("webgl2",opt)||cv.getContext("webgl",opt);if(!gl)return;
var isLight=d.documentElement.getAttribute("data-mode")==="light";
var vsSrc="attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}";
var fsSrc=[
"precision mediump float;",
"varying vec2 vUv;",
"uniform vec2 uRes;uniform float uTime,uInt,uLight;uniform vec3 uToneA,uToneB;uniform vec4 uRip[3];",
"float wh(vec2 p,float t){float w1=sin(p.x*6.2+t*0.85+cos(p.y*4.4-t*0.55)*1.1),w2=sin(p.y*5.8-t*0.72+sin(p.x*3.7+t*0.48)*1.0),w3=sin((p.x*0.72-p.y*0.68)*9.6+t*1.15),w4=cos((p.x*0.64+p.y*0.76)*12.8-t*0.92);return (w1+w2)*0.34+(w3+w4)*0.16;}",
"void main(){",
"float asp=uRes.x/max(uRes.y,1.0),cw=0.0;vec2 cn=vec2(0.0);",
"for(int i=0;i<3;i++){vec4 rp=uRip[i];if(rp.w>0.001){vec2 d0=vUv-rp.xy,dc=vec2(d0.x*asp,d0.y);float d=length(dc),r=rp.z*0.46,v=exp(-pow((d-r)*11.5,2.0))*(0.55+0.45*cos((d-r)*58.0))*exp(-rp.z*1.45)*rp.w;cw+=v;cn+=(dc/(d+0.02))*v;}}",
"vec2 wp=vec2(vUv.x*asp,vUv.y)+cn*0.018;float eps=0.014,hC=wh(wp,uTime),hX=wh(wp+vec2(eps,0.0),uTime),hY=wh(wp+vec2(0.0,eps),uTime);",
"float caus=pow(clamp(1.0-abs(hC)*1.45,0.0,1.0),3.0)*0.52+smoothstep(0.35,1.35,length(vec2(hX-hC,hY-hC)/eps))*0.28;",
"float shim=0.5+0.5*sin(wp.x*3.2+wp.y*2.7+uTime*0.45);",
"vec3 wCol=mix(mix(vec3(0.08,0.42,0.68),uToneA,0.32),mix(vec3(0.45,0.88,0.99),uToneB,0.28),clamp(caus+shim*0.35,0.0,1.0));",
"vec3 mem=(wCol*0.24+mix(vec3(0.70,0.95,1.0),uToneB,0.22)*(caus*0.44+cw*0.62))*uInt;",
"float lum=dot(mem,vec3(0.2126,0.7152,0.0722)),cap=(uLight>0.5?0.22:0.30)*min(uInt,1.2);if(lum>cap&&lum>0.0001)mem*=cap/lum;",
"float al=clamp((caus*0.36+cw*0.52+0.05)*uInt,0.0,0.68);if(uLight>0.5){mem=mix(uToneA*0.38,mem*0.42,0.55);al*=0.55;}",
"gl_FragColor=vec4(mem,al);}"
].join("\\n");
function mk(t,s){var h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);return gl.getShaderParameter(h,gl.COMPILE_STATUS)?h:null;}
var vs=mk(gl.VERTEX_SHADER,vsSrc),fs=mk(gl.FRAGMENT_SHADER,fsSrc);if(!vs||!fs)return;
var pg=gl.createProgram();gl.attachShader(pg,vs);gl.attachShader(pg,fs);gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))return;
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
var lc=gl.getAttribLocation(pg,"aPos");gl.enableVertexAttribArray(lc);gl.vertexAttribPointer(lc,2,gl.FLOAT,false,0,0);
var u=function(n){return gl.getUniformLocation(pg,n);},uR=u("uRes"),uT=u("uTime"),uI=u("uInt"),uL=u("uLight"),uA=u("uToneA"),uB=u("uToneB"),uP=u("uRip");
function resize(){var w=Math.max(2,Math.min(960,Math.round(innerWidth*0.65))),h=Math.max(2,Math.min(540,Math.round(innerHeight*0.65)));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h);}}
resize();addEventListener("resize",resize,{passive:true});
var tA=isLight?[${toGl(lPriRgb)}]:[${toGl(dAquaRgb)}],tB=isLight?[${toGl(lFgRgb)}]:[${toGl(dPriRgb)}];
var rips=[[0.52,0.52,-0.85,0.82],[0.36,0.60,-2.6,0],[0.66,0.40,-4.4,0]],rBuf=new Float32Array(12);
var t0=performance.now(),last=0,nd=1.6,ri=1,raf=0,on=1,pts=[[0.5,0.5],[0.36,0.58],[0.65,0.44],[0.45,0.38],[0.58,0.62]];
function stp(){if(raf){cAF(raf);raf=0;}}
function wk(){if(on&&!d.hidden&&!raf)raf=rAF(frm);}
d.addEventListener("visibilitychange",function(){if(d.hidden)stp();else wk();});
function frm(now){
raf=0;if(!on||d.hidden)return;
if(last&&now-last<32){raf=rAF(frm);return;}last=now;
var t=(now-t0)*0.001;if(t>=nd){var p=pts[ri%5];rips[ri%3]=[p[0],p[1],t,0.78];ri++;nd=t+2.35;}
for(var i=0;i<3;i++){var q=rips[i],g=t-q[2],a=q[3]>0&&g>=0&&g<4.5;rBuf[i*4]=q[0];rBuf[i*4+1]=q[1];rBuf[i*4+2]=a?g:0;rBuf[i*4+3]=a?q[3]:0;}
gl.useProgram(pg);gl.uniform2f(uR,cv.width,cv.height);gl.uniform1f(uT,t);gl.uniform1f(uI,${fxInt});gl.uniform1f(uL,isLight?1:0);
gl.uniform3f(uA,tA[0],tA[1],tA[2]);gl.uniform3f(uB,tB[0],tB[1],tB[2]);gl.uniform4fv(uP,rBuf);
gl.drawArrays(gl.TRIANGLE_STRIP,0,4);if(cv.style.opacity!=="1")cv.style.opacity="1";
raf=rAF(frm);
}
wk();addEventListener("pagehide",function(){on=0;stp();});
})();
  </script>
</body>
</html>
`;
}

function loadConfig(themeDir = THEME_DIR) {
  const luminaCfg = path.join(themeDir, "lumina.config.json");
  const cfgPath = fs.existsSync(luminaCfg)
    ? luminaCfg
    : path.join(themeDir, "kanagawa.config.json");
  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  cfg.style = normalizeStyle(cfg.style);
  return cfg;
}

function extractEmbeddedAssets(css, mediaCss = "") {
  const extractUrl = (patterns) => {
    for (const src of [mediaCss, css]) {
      if (!src) continue;
      for (const re of patterns) {
        const m = src.match(re);
        if (m && m[1]) return m[1];
      }
    }
    return null;
  };
  return {
    wallpaper: extractUrl([
      /\/\* === LUMINA-MEDIA-START === \*\/[\s\S]*?html::before\s*\{[\s\S]*?background-image:\s*(url\("[^"]+"\))/,
      /\/\* === KANAGAWA-EMBEDDED-ASSETS-START === \*\/[\s\S]*?html::before\s*\{[\s\S]*?background-image:\s*(url\("[^"]+"\))/,
      /html::before\s*\{[\s\S]*?background-image:\s*(url\("[^"]+"\))/,
      /^[ \t]*--kn-wallpaper\s*:\s*(url\("[^"]+"\))\s*;/m,
    ]),
    userAvatar: extractUrl([
      /\.agy-user-bubble-frame:has\(> \[data-testid="user-message-bubble"\]\)::before\s*\{\s*background-image:\s*(url\("[^"]+"\))\s*!important;/,
      /^[ \t]*--kn-user-avatar\s*:\s*(url\("[^"]+"\))\s*;/m,
    ]),
    agentAvatar: extractUrl([
      /\[data-testid="agent-response"\][^\{]*\{\s*background-image:\s*(url\("[^"]+"\))\s*!important;/,
      /^[ \t]*--kn-gemini-avatar\s*:\s*(url\("[^"]+"\))\s*;/m,
    ]),
  };
}

function buildMediaCssBlock(cfg, urls) {
  const { wpUrl, aaUrl, uaUrl, disableWallpaper, disableAgentAvatar, disableUserAvatar } = urls;
  const wpPos = cfg.wallpaperPosition || "right top";
  const rules = ["/* === LUMINA-MEDIA-START === */"];
  if (wpUrl && !disableWallpaper) {
    rules.push(
      `html::before {\n  content: "";\n  position: fixed;\n  inset: 0;\n  z-index: 0 !important;\n  pointer-events: none;\n  will-change: transform;\n  transform: translateZ(0);\n  background-image: ${wpUrl};\n  background-size: cover;\n  background-position: ${wpPos};\n  background-repeat: no-repeat;\n}`
    );
  } else {
    const dBg = (cfg.dark && cfg.dark.chromeBg) || "#121720";
    const lBg = (cfg.light && cfg.light.chromeBg) || "#ECE5BE";
    rules.push(
      `body:not(.theme-light)::before { background-color: ${dBg} !important; }\nbody.theme-light::before { background-color: ${lBg} !important; }`
    );
  }
  if (disableAgentAvatar) {
    rules.push(
      `html body [data-testid="agent-response"] :is(div[class~="px-2"][class~="py-1"]:has(> [data-markdown-root]), [data-bubble-side="agent"]:has([data-markdown-root]))::before { display: none !important; }\nhtml body [data-testid="agent-response"] :is(div[class~="px-2"][class~="py-1"]:has(> [data-markdown-root]), [data-bubble-side="agent"]:has([data-markdown-root])) { margin-top: 6px !important; }`
    );
  } else if (aaUrl) {
    rules.push(
      `html body [data-testid="agent-response"] :is(div[class~="px-2"][class~="py-1"]:has(> [data-markdown-root]), [data-bubble-side="agent"]:has([data-markdown-root]))::before {\n  background-image: ${aaUrl} !important;\n}`
    );
  }
  if (disableUserAvatar) {
    rules.push(
      `html body .agy-user-bubble-frame:has(> [data-testid="user-message-bubble"])::before { display: none !important; }\nhtml body .agy-user-bubble-frame:has(> [data-testid="user-message-bubble"]) { margin-top: 8px !important; }`
    );
  } else if (uaUrl) {
    rules.push(
      `html body .agy-user-bubble-frame:has(> [data-testid="user-message-bubble"])::before {\n  background-image: ${uaUrl} !important;\n}`
    );
  }
  rules.push("/* === LUMINA-MEDIA-END === */");
  return rules.join("\n\n") + "\n";
}

function applyConfig(options = {}) {
  const targetDir = options.themeDir || THEME_DIR;
  const targetConfigPath = path.join(targetDir, "lumina.config.json");
  const targetCssPath = path.join(targetDir, "lumina.css");
  const targetMediaCssPath = path.join(targetDir, "lumina-media.css");
  const targetLoadingPath = path.join(targetDir, "loading.html");

  const cfg = options.baseConfig
    ? JSON.parse(JSON.stringify(options.baseConfig))
    : loadConfig(targetDir);

  if (options.preset) {
    const p = PRESETS[options.preset];
    if (!p) throw new Error(`Unknown preset "${options.preset}". Valid: ${Object.keys(PRESETS).join(", ")}`);
    cfg.preset = options.preset;
    cfg.dark = Object.assign({}, cfg.dark, p.dark);
    cfg.light = Object.assign({}, cfg.light, p.light);
    cfg.agentAvatar = Object.assign({}, cfg.agentAvatar, {
      bgStops: p.agentAvatar.bgStops,
      iconStops: p.agentAvatar.iconStops,
    });
    if (options.applyRecommendedStyle !== false && p.recommendedStyle) {
      cfg.style = Object.assign({}, normalizeStyle(cfg.style), p.recommendedStyle);
    }
  }

  if (options.dark && typeof options.dark === "object") {
    cfg.dark = Object.assign({}, cfg.dark, options.dark);
  }
  if (options.light && typeof options.light === "object") {
    cfg.light = Object.assign({}, cfg.light, options.light);
  }
  if (options.style && typeof options.style === "object") {
    cfg.style = normalizeStyle(Object.assign({}, cfg.style, options.style));
  } else {
    cfg.style = normalizeStyle(cfg.style);
  }
  if (options.loading && typeof options.loading === "object") {
    cfg.loading = Object.assign({}, cfg.loading || {}, options.loading);
  }

  if (options.noWallpaper) cfg.wallpaper = "NONE";
  else if (options.wallpaper !== undefined) cfg.wallpaper = options.wallpaper;
  if (options.wallpaperPos) cfg.wallpaperPosition = options.wallpaperPos;
  if (options.userAvatar !== undefined) cfg.userAvatar = options.userAvatar;
  if (options.agentAvatar !== undefined) {
    cfg.agentAvatar = Object.assign({}, cfg.agentAvatar, { image: options.agentAvatar });
  }
  if (options.agentBgStops) cfg.agentAvatar.bgStops = options.agentBgStops;
  if (options.agentIconStops) cfg.agentAvatar.iconStops = options.agentIconStops;

  if (options.darkPrimary) cfg.dark.primary = options.darkPrimary;
  if (options.darkBlue) cfg.dark.accentBlue = options.darkBlue;
  if (options.darkAqua) cfg.dark.accentAqua = options.darkAqua;
  if (options.darkSurface) cfg.dark.surfaceBase = options.darkSurface;
  if (options.darkChromeBg) cfg.dark.chromeBg = options.darkChromeBg;
  if (options.lightPrimary) cfg.light.primary = options.lightPrimary;
  if (options.lightChromeBg) cfg.light.chromeBg = options.lightChromeBg;

  const readCssSourcePath = fs.existsSync(targetCssPath)
    ? targetCssPath
    : path.join(targetDir, "kanagawa.css");
  let css = fs.readFileSync(readCssSourcePath, "utf8");
  const mediaFileExists = fs.existsSync(targetMediaCssPath);
  const existingMediaCss = mediaFileExists ? fs.readFileSync(targetMediaCssPath, "utf8") : "";

  // 1. Update :root palette & chrome vars
  const varUpdates = {
    "--kw-fujiWhite": cfg.dark.text,
    "--kw-oldWhite": cfg.dark.textMuted,
    "--kw-fujiGray": cfg.dark.textSubtle,
    "--kw-waveBlue2": cfg.dark.selection,
    "--kw-crystalBlue": cfg.dark.accentBlue,
    "--kw-carpYellow": cfg.dark.primary,
    "--kw-waveAqua": cfg.dark.accentAqua,
    "--kw-springGreen": cfg.dark.accentGreen,
    "--kw-sakuraPink": cfg.dark.accentPink,
    "--kw-oniViolet": cfg.dark.accentViolet,
    "--kw-surimiOrange": cfg.dark.accentOrange,
    "--kl-white0": cfg.light.paper0,
    "--kl-white1": cfg.light.paper1,
    "--kl-white2": cfg.light.paper2,
    "--kl-white3": cfg.light.paper3,
    "--kl-ink1": cfg.light.text,
    "--kl-ink2": cfg.light.primary,
    "--kl-gray2": cfg.light.textMuted,
    "--px-chrome-dark-bg": cfg.dark.chromeBg,
    "--px-chrome-dark-fg": cfg.dark.chromeFg,
    "--px-chrome-light-bg": cfg.light.chromeBg,
    "--px-chrome-light-fg": cfg.light.chromeFg,
  };
  for (const [k, v] of Object.entries(varUpdates)) {
    if (v) css = replaceCssVar(css, k, v);
  }

  // 2. Read existing embedded assets from lumina-media.css (or fallback lumina.css)
  const existing = extractEmbeddedAssets(css, existingMediaCss);
  let wpUrl = existing.wallpaper;
  let uaUrl = existing.userAvatar;
  let aaUrl = existing.agentAvatar;

  const disableWallpaper = !cfg.wallpaper || /^(NONE|off|false)$/i.test(String(cfg.wallpaper).trim());
  if (disableWallpaper) {
    cfg.wallpaper = "NONE";
    wpUrl = null;
  } else {
    const wpPath = resolveAssetPath(cfg.wallpaper, "wallpaper", targetDir);
    if (wpPath) {
      wpUrl = optimizeAssetToDataUrl(wpPath, "wallpaper");
      if (/^data:|^url\(/i.test(wpPath) || !wpPath.startsWith(targetDir + path.sep)) {
        cfg.wallpaper = "KEEP_EMBEDDED";
      }
    }
  }

  const disableUserAvatar = /^(NONE|off|false)$/i.test(String(cfg.userAvatar || "").trim());
  if (disableUserAvatar) {
    cfg.userAvatar = "NONE";
    uaUrl = null;
  } else {
    const uaPath = resolveAssetPath(cfg.userAvatar, "userAvatar", targetDir);
    if (uaPath) {
      uaUrl = optimizeAssetToDataUrl(uaPath, "avatar");
      if (/^data:|^url\(/i.test(uaPath) || !uaPath.startsWith(targetDir + path.sep)) {
        cfg.userAvatar = "KEEP_EMBEDDED";
      }
    }
  }

  const aa = cfg.agentAvatar || {};
  const disableAgentAvatar = /^(NONE|off|false)$/i.test(String(aa.image || "").trim());
  if (disableAgentAvatar) {
    cfg.agentAvatar.image = "NONE";
    aaUrl = null;
  } else {
    const aaPath = resolveAssetPath(aa.image, "agentAvatar", targetDir);
    if (aaPath) {
      aaUrl = optimizeAssetToDataUrl(aaPath, "avatar");
      if (/^data:|^url\(/i.test(aaPath) || !aaPath.startsWith(targetDir + path.sep)) {
        cfg.agentAvatar.image = "KEEP_EMBEDDED";
      }
    } else if (aa.image === "SVG_STAR") {
      aaUrl = buildGeminiStarSvgUrl(aa.bgStops, aa.iconStops);
    }
  }

  // Strip old :root { --kn-* } asset block or prior managed blocks (including legacy markers)
  css = css.replace(/\n?\/\* Embedded wallpaper[^\n]*\*\/\s*:root\s*\{[\s\S]*?\}\s*$/, "");
  css = css.replace(/\n?\/\* === KANAGAWA-EMBEDDED-ASSETS-START === \*\/[\s\S]*?\/\* === KANAGAWA-EMBEDDED-ASSETS-END === \*\/\s*/g, "");
  css = css.replace(/\n?\/\* === LUMINA-MEDIA-START === \*\/[\s\S]*?\/\* === LUMINA-MEDIA-END === \*\/\s*/g, "");
  css = css.replace(/\n?\/\* === KANAGAWA-CUSTOM-SURFACE-START === \*\/[\s\S]*?\/\* === KANAGAWA-CUSTOM-SURFACE-END === \*\/\n?/g, "\n");
  css = css.replace(/\n?\/\* === LUMINA-CUSTOM-SURFACE-START === \*\/[\s\S]*?\/\* === LUMINA-CUSTOM-SURFACE-END === \*\/\n?/g, "\n");

  // 3. Emit lightweight surface & style override block into lumina.css (media stays separate in lumina-media.css)
  const surfaceBlock = buildSurfaceOverrideBlock(cfg, Boolean(wpUrl), targetDir);
  if (surfaceBlock) {
    css = css.trimEnd() + "\n\n" + surfaceBlock + "\n";
  }

  // 4. Build separate media CSS stylesheet (avoids copying multi-MB base64 strings on slider/color tweaks)
  const mediaCss = buildMediaCssBlock(cfg, {
    wpUrl,
    aaUrl,
    uaUrl,
    disableWallpaper,
    disableAgentAvatar,
    disableUserAvatar,
  });
  const mediaChanged = !mediaFileExists || mediaCss !== existingMediaCss;

  // Sanity check balanced braces before writing
  const openCount = (css.match(/\{/g) || []).length;
  const closeCount = (css.match(/\}/g) || []).length;
  if (openCount !== closeCount) {
    throw new Error(`Refusing to write unbalanced CSS: open=${openCount} close=${closeCount}`);
  }
  const mediaOpen = (mediaCss.match(/\{/g) || []).length;
  const mediaClose = (mediaCss.match(/\}/g) || []).length;
  if (mediaOpen !== mediaClose) {
    throw new Error(`Refusing to write unbalanced media CSS: open=${mediaOpen} close=${mediaClose}`);
  }

  const loadingHtml = buildLoadingHtml(cfg);
  const cssBytes = Buffer.byteLength(css, "utf8");
  const mediaCssBytes = Buffer.byteLength(mediaCss, "utf8");
  const loadingBytes = Buffer.byteLength(loadingHtml, "utf8");

  if (!options.dryRun) {
    fs.writeFileSync(targetConfigPath, JSON.stringify(cfg, null, 2) + "\n", "utf8");
    fs.writeFileSync(targetCssPath, css, "utf8");
    if (mediaChanged) {
      fs.writeFileSync(targetMediaCssPath, mediaCss, "utf8");
    }
    fs.writeFileSync(targetLoadingPath, loadingHtml, "utf8");
  }

  return {
    config: cfg,
    cssBytes,
    mediaCssBytes,
    mediaChanged,
    loadingBytes,
    openBraces: openCount,
    closeBraces: closeCount,
    dryRun: Boolean(options.dryRun),
    cssText: css,
    mediaCssText: mediaCss,
    loadingHtml,
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    if (key === "list-presets") { out.listPresets = true; continue; }
    if (key === "dry-run") { out.dryRun = true; continue; }
    if (key === "no-wallpaper") { out.noWallpaper = true; continue; }
    if (key === "keep-style") { out.keepStyle = true; continue; }
    out[key] = argv[i + 1];
    i++;
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.listPresets) {
    console.log("Available presets:", Object.keys(PRESETS).join(", "));
    return;
  }

  const stylePatch = {};
  if (args["sidebar-opacity"] !== undefined) stylePatch.sidebarOpacity = Number(args["sidebar-opacity"]);
  if (args["card-opacity"] !== undefined) stylePatch.cardOpacity = Number(args["card-opacity"]);
  if (args["scrim-opacity"] !== undefined) stylePatch.scrimOpacity = Number(args["scrim-opacity"]);
  if (args.blur !== undefined) stylePatch.backdropBlur = Number(args.blur);
  if (args.radius !== undefined) stylePatch.borderRadius = Number(args.radius);
  if (args["avatar-size"] !== undefined) stylePatch.avatarSize = Number(args["avatar-size"]);
  if (args["avatar-rotate"] !== undefined) stylePatch.avatarRotate = Number(args["avatar-rotate"]);
  if (args.font !== undefined) stylePatch.fontPreset = args.font;
  if (args["bg-effect"] !== undefined) stylePatch.bgEffect = args["bg-effect"];
  if (args["bg-intensity"] !== undefined) stylePatch.bgEffectIntensity = Number(args["bg-intensity"]);
  if (args["bg-hover"] !== undefined) stylePatch.bgEffectInteractHover = !/^(false|0|no|off)$/i.test(String(args["bg-hover"]));
  if (args["bg-click"] !== undefined) stylePatch.bgEffectInteractClick = !/^(false|0|no|off)$/i.test(String(args["bg-click"]));

  const loadingPatch = {};
  if (args["loading-title"] !== undefined) loadingPatch.title = args["loading-title"];
  if (args["loading-subtitle"] !== undefined) loadingPatch.subtitle = args["loading-subtitle"];

  const res = applyConfig({
    themeDir: args["theme-dir"] || undefined,
    dryRun: Boolean(args.dryRun),
    preset: args.preset,
    applyRecommendedStyle: !args.keepStyle,
    noWallpaper: Boolean(args.noWallpaper),
    wallpaper: args.wallpaper,
    wallpaperPos: args["wallpaper-pos"],
    userAvatar: args["user-avatar"],
    agentAvatar: args["agent-avatar"],
    darkPrimary: args["dark-primary"],
    darkBlue: args["dark-blue"],
    darkAqua: args["dark-aqua"],
    darkSurface: args["dark-surface"],
    darkChromeBg: args["dark-chrome-bg"],
    lightPrimary: args["light-primary"],
    lightChromeBg: args["light-chrome-bg"],
    style: Object.keys(stylePatch).length ? stylePatch : undefined,
    loading: Object.keys(loadingPatch).length ? loadingPatch : undefined,
  });

  if (res.dryRun) {
    console.log("[dry-run] lumina.css bytes:", res.cssBytes, "braces:", res.openBraces, "/", res.closeBraces);
    console.log("[dry-run] lumina-media.css bytes:", res.mediaCssBytes, "changed:", res.mediaChanged);
    console.log("[dry-run] loading.html bytes:", res.loadingBytes);
  } else {
    console.log(
      "[lumina] Applied preset '" + res.config.preset + "' -> lumina.css (" +
      res.openBraces + "/" + res.closeBraces + " braces, " + res.cssBytes + " bytes)" +
      (res.mediaChanged ? " + lumina-media.css (" + res.mediaCssBytes + " bytes)" : "") +
      " & loading.html"
    );
  }
}

function getPresetSummaries() {
  const out = {};
  for (const [key, p] of Object.entries(PRESETS)) {
    out[key] = {
      label: p.label || key,
      description: p.description || "",
      swatches: p.swatches || [
        p.dark.chromeBg,
        p.dark.surfaceBase,
        p.dark.primary,
        p.dark.accentBlue,
        p.dark.accentAqua,
      ],
      recommendedStyle: p.recommendedStyle || DEFAULT_STYLE,
      agentAvatar: p.agentAvatar,
      dark: p.dark,
      light: p.light,
    };
  }
  return out;
}

const getUserBubbleStylesWithVisuals = () => ({}); // Back-compat shim for un-repacked app.asar

if (require.main === module) {
  main();
}

module.exports = {
  REPO_ROOT,
  THEME_DIR,
  CONFIG_PATH,
  CSS_PATH,
  MEDIA_CSS_PATH,
  LOADING_PATH,
  DEFAULT_STYLE,
  FONT_PRESETS,
  BG_EFFECT_STYLES,
  COMPOSER_EFFECT_STYLES,
  PRESETS,
  loadConfig,
  detectImageMeta,
  extractEmbeddedAssets,
  buildMediaCssBlock,
  applyConfig,
  normalizeStyle,
  getPresetSummaries,
  getUserBubbleStylesWithVisuals,
  main,
};
