# AGENTS.md — AI Agent Guide for agy cua Dung (Antigravity 2.x)

[🇻🇳 Tiếng Việt](#tiếng-việt) | [🇺🇸 English](#english)

This file instructs AI coding assistants (Antigravity, Claude Code, Codex, Cursor, Gemini CLI, etc.) on how to safely **install**, **customize**, **hot-reload**, **modify**, and **troubleshoot** `agy cua Dung` without breaking Google Antigravity 2.x.

---

<a name="tiếng-việt"></a>
## 🇻🇳 Tiếng Việt — Hướng dẫn dành cho AI

### 1. Kiến trúc & Vai trò từng file

- `install.ps1` / `install.bat`: Giải nén `%LOCALAPPDATA%\Programs\Antigravity\resources\app.asar`, backup thành `app.asar.pixel-backup`, patch `dist/utils.js` & `dist/ipcHandlers.js`, chèn `patch/pixelTheme.js`, đóng gói lại `app.asar`, rồi copy `lumina-theme/` sang `resources\lumina-theme\` và ghi `resources\active-theme.json`.
- `patch/pixelTheme.js`: Injector chạy trong `app.asar`, nạp 2 lớp CSS (`lumina-media.css` + `lumina.css`), hiệu ứng WebGL2 & khung nhập theo mùa (`bgEffects.js`), tab `Settings -> Custom` & cụm vòng Quota/Context (`customSettingsPanel.js`) và `loading.html` khi Antigravity khởi động.
- `lumina-theme/lumina.config.json`: Nguồn cấu hình trung tâm (14 preset, `style` gồm opacity/blur/radius/avatar/font/bgEffect/composerEffect/showGeminiQuota/showContextWindow, bảng màu `dark`/`light`, `wallpaper`, `wallpaperPosition`, `userAvatar`, `agentAvatar`, chữ `loading`).
- `lumina-theme/lumina.css`: Stylesheet chính nhẹ (~69 KB), kết thúc bằng block quản lý tự động `LUMINA-CUSTOM-SURFACE`.
- `lumina-theme/lumina-media.css`: Stylesheet riêng chứa block `LUMINA-MEDIA` cho hình nền & avatar (hỗ trợ cả ảnh tĩnh lẫn ảnh động GIF / Animated WebP / APNG / AVIF).
- `lumina-theme/loading.html`: Màn hình loading khi mở Antigravity (được sinh tự động từ `lumina.config.json`).
- `lumina-theme/compiler.js` & `scripts/apply_lumina_config.js`: Đọc `lumina.config.json` + cờ CLI -> nhận diện định dạng & frame động (`detectImageMeta`), tối ưu ảnh sang WebP / Animated WebP bằng `ffmpeg` khi an toàn (giữ nguyên APNG/AVIF/Animated WebP), cập nhật `lumina.css`, `lumina-media.css` (chỉ khi media đổi), sinh lại `loading.html`, kiểm tra cân bằng ngoặc `{}` trước khi ghi file.
- `scripts/studio_server.js` & `studio/index.html`: Local Web Studio GUI (`open-studio.bat` / `open-studio.ps1`) tại `http://127.0.0.1:4789` với Live Preview, 14 preset, WebGL2 effects, 6 hiệu ứng mùa khung nhập, bật/tắt vòng Quota & Context Window, ảnh động & CDP Hot-Reload.
- `customize-lumina.ps1` / `customize-lumina.bat`: Wrapper PowerShell gọi `apply_lumina_config.js` rồi tự chạy `switch-theme.ps1` để đồng bộ và hot-reload.
- `switch-theme.ps1` / `switch-theme.bat`: Copy `lumina-theme/*` vào `%LOCALAPPDATA%\Programs\Antigravity\resources\lumina-theme\` và gửi `Page.reload` qua CDP (`%APPDATA%\Antigravity\DevToolsActivePort`).
- `uninstall.ps1` / `uninstall.bat`: Khôi phục `app.asar.pixel-backup` và xóa `resources\lumina-theme\` + `active-theme.json`.

### 2. Quy tắc an toàn bắt buộc cho AI

1. **KHÔNG tự chạy `.\install.ps1 -KillRunning` hoặc `.\uninstall.ps1 -KillRunning` từ terminal bên trong Antigravity:** Lệnh `-KillRunning` sẽ tắt tiến trình `Antigravity` (giết luôn phiên làm việc của chính bạn). Nếu cần cài mới / gỡ cài đặt / cập nhật `patch\pixelTheme.js`, hãy yêu cầu người dùng đóng Antigravity hoặc tự chạy lệnh từ một cửa sổ PowerShell/CMD bên ngoài.
2. **Tùy biến giao diện KHÔNG cần đóng Antigravity hay repack `app.asar`:** Sau khi đã cài 1 lần, mọi thao tác đổi hình nền, màu, preset, avatar hoặc sửa CSS đều dùng `.\customize-lumina.ps1` hoặc `.\switch-theme.ps1` (hot-reload an toàn ngay trong phiên AI).
3. **KHÔNG lưu ảnh lớn (hình nền > ~2 MB) vào CSS Custom Property (`--kn-*`):** Chromium cắt cụt CSS variable lớn hơn ~2 MB khiến hình nền bị đen thui. Luôn dùng `scripts/apply_lumina_config.js` (`lumina-theme/compiler.js`) để xuất rule trực tiếp (`html::before`, avatar `::before`) trong block `LUMINA-MEDIA` của `lumina-media.css`.
4. **Không sửa tay vào các block được quản lý tự động** (`LUMINA-CUSTOM-SURFACE` ở cuối `lumina-theme/lumina.css` và `LUMINA-MEDIA` trong `lumina-theme/lumina-media.css`). Nếu cần sửa CSS layout/component cố định, hãy sửa phía **trước** block `LUMINA-CUSTOM-SURFACE` trong `lumina.css`.
5. **PowerShell 5.1 & Encoding:** Khi nối nhiều lệnh trên Windows PowerShell 5.1, dùng `;` (không dùng `&&`). Nếu chỉnh sửa file `.ps1`, giữ nguyên **UTF-8 BOM**.
6. **Kiểm tra trước khi ghi file thật:** Khi test thay đổi logic script/config, ưu tiên chạy `node scripts/apply_lumina_config.js --dry-run` (và cờ thử nghiệm tương ứng) để xác nhận `braces` cân bằng và không ghi đè ngoài ý muốn theme hiện tại của người dùng.

### 3. Quy trình AI thực hiện cài đặt & tùy biến

#### A. Hướng dẫn người dùng cài đặt lần đầu (hoặc sau khi Antigravity tự update)
- Yêu cầu môi trường: Windows, Google Antigravity 2.x tại `%LOCALAPPDATA%\Programs\Antigravity`, Node.js (để chạy `npx @electron/asar` và scripts).
- Nếu chưa cài, hướng dẫn người dùng chạy trong **PowerShell bên ngoài** tại thư mục repo:
  ```powershell
  .\install.ps1 -KillRunning
  ```
- Sau đó mở lại Antigravity.

#### B. Tùy biến nhanh theo yêu cầu người dùng (chạy trực tiếp bằng shell)
- **Xem danh sách preset:**
  ```powershell
  node scripts/apply_lumina_config.js --list-presets
  ```
- **Đổi preset màu:**
  ```powershell
  .\customize-lumina.ps1 -Preset sakura-dusk
  ```
- **Đổi hình nền (hỗ trợ ảnh tĩnh & ảnh động GIF/WebP/APNG/AVIF) & vị trí canh ảnh:**
  ```powershell
  .\customize-lumina.ps1 -Wallpaper "path\to\wallpaper.gif" -WallpaperPosition "right top"
  ```
- **Tắt hình nền (dùng nền màu trơn theo preset):**
  ```powershell
  .\customize-lumina.ps1 -NoWallpaper
  ```
  *(Hoặc truyền `-Wallpaper NONE`, hoặc đặt `"wallpaper": "NONE"` / `"off"` / `""` trong `lumina.config.json`.)*
- **Đổi 2 avatar (tĩnh hoặc động):**
  ```powershell
  .\customize-lumina.ps1 -UserAvatar "path\to\user.webp" -AgentAvatar "path\to\agent.gif"
  ```
  - Để khôi phục icon sao 4 cánh vector cho Agent Avatar: `-AgentAvatar SVG_STAR`.
- **Chỉnh riêng từng mã màu hex qua CLI:**
  - `-DarkPrimary "#..."`
  - `-DarkBlue "#..."`
  - `-DarkAqua "#..."`
  - `-DarkSurface "#..."`
  - `-LightPrimary "#..."`
- **Chỉ tạo/cập nhật file trong repo mà chưa reload Antigravity:** thêm `-NoReload`.
- **Chỉnh toàn bộ bảng màu / chữ màn hình loading:** Sửa trực tiếp `lumina-theme/lumina.config.json` (`dark.*`, `light.*`, `agentAvatar.bgStops`, `agentAvatar.iconStops`, `loading.title`, `loading.subtitle`), sau đó chạy:
  ```powershell
  .\customize-lumina.ps1
  ```

#### C. Lưu ý tính di động (Portability) của `lumina.config.json`
Khi truyền đường dẫn ảnh nằm ngoài thư mục `lumina-theme/`, `apply_lumina_config.js` tự nhúng ảnh dạng Base64 Data URL vào `lumina-media.css` rồi đổi giá trị trong `lumina.config.json` thành `"KEEP_EMBEDDED"` để config không bị dính đường dẫn cục bộ nếu repo được push lên GitHub.

#### D. Xử lý lỗi thường gặp
- **Hình nền bị đen sau khi đổi ảnh:** Kiểm tra xem `lumina-media.css` có rule `html::before` trong block `LUMINA-MEDIA` hay không; chạy lại `node scripts/apply_lumina_config.js --wallpaper "<đường-dẫn>"` rồi `.\switch-theme.ps1`.
- **Hot-reload không đổi giao diện:** Đảm bảo `%APPDATA%\Antigravity\DevToolsActivePort` tồn tại và `switch-theme.ps1` chỉ reload target có URL `^https?:`; nếu chưa có CDP port, bảo người dùng bấm `Ctrl+R` trong Antigravity.

---

<a name="english"></a>
## 🇺🇸 English — AI Agent Instructions

### 1. Repository Architecture

- `install.ps1` / `install.bat`: Extracts `%LOCALAPPDATA%\Programs\Antigravity\resources\app.asar`, creates `app.asar.pixel-backup`, patches `dist/utils.js` & `dist/ipcHandlers.js`, injects `patch/pixelTheme.js`, repacks `app.asar`, deploys `lumina-theme/` to `resources\lumina-theme\`, and writes `resources\active-theme.json`.
- `patch/pixelTheme.js`: Runtime loader inside `app.asar` that injects two-layer CSS (`lumina-media.css` + `lumina.css`), WebGL2 & seasonal composer effects (`bgEffects.js`), `Settings -> Custom` & Quota/Context Window rings (`customSettingsPanel.js`), and custom `loading.html`.
- `lumina-theme/lumina.config.json`: Source of truth for preset, `style` (`sidebarOpacity`, `cardOpacity`, `scrimOpacity`, `backdropBlur`, `borderRadius`, `avatarSize`, `avatarRotate`, `fontPreset`, `bgEffect*`, `composerEffect*`, `showGeminiQuota`, `showContextWindow`), `dark`/`light` palettes, `wallpaper`, `wallpaperPosition`, `userAvatar`, `agentAvatar`, and `loading` text.
- `lumina-theme/lumina.css`: Main lightweight theme stylesheet (ends with script-managed block `LUMINA-CUSTOM-SURFACE`).
- `lumina-theme/lumina-media.css`: Dedicated stylesheet (`LUMINA-MEDIA-START/END`) holding embedded static or animated wallpaper/avatar Data URLs.
- `lumina-theme/loading.html`: Startup loading overlay HTML generated from `lumina.config.json`.
- `lumina-theme/compiler.js` & `scripts/apply_lumina_config.js`: Applies `lumina.config.json` + CLI overrides into `lumina.css`, `lumina-media.css`, and `loading.html`, detects static & animated formats (`GIF`, `Animated WebP`, `APNG`, `AVIF`) via `detectImageMeta`, optimizes large assets via `ffmpeg` (`libwebp` / `libwebp_anim`) without breaking animation frames, and validates balanced `{}` braces before writing.
- `customize-lumina.ps1` / `customize-lumina.bat`: PowerShell wrapper invoking `apply_lumina_config.js` followed by `switch-theme.ps1`.
- `switch-theme.ps1` / `switch-theme.bat`: Syncs `lumina-theme/*` to Antigravity `resources\lumina-theme\` and triggers CDP `Page.reload` via `%APPDATA%\Antigravity\DevToolsActivePort`.
- `uninstall.ps1` / `uninstall.bat`: Restores `app.asar.pixel-backup` and removes deployed theme files.

### 2. Mandatory Safety Rules for AI Agents

1. **NEVER run `.\install.ps1 -KillRunning` or `.\uninstall.ps1 -KillRunning` from an integrated terminal inside Antigravity:** It terminates the `Antigravity` process (killing your own active session). Instruct the user to run those from an **external PowerShell** window when installing, uninstalling, or updating `patch\pixelTheme.js`.
2. **Customization never requires repacking `app.asar`:** Once installed, always use `.\customize-lumina.ps1` or `.\switch-theme.ps1` for safe live updates.
3. **NEVER store large wallpapers (> ~2 MB) inside CSS custom properties (`--kn-*`):** Chromium truncates oversized CSS variables, resulting in a black background. Always let `scripts/apply_lumina_config.js` emit direct rules (`html::before`, avatar `::before`) inside `LUMINA-MEDIA` in `lumina-media.css`.
4. **Do not manually edit inside managed blocks** (`LUMINA-CUSTOM-SURFACE-START/END` in `lumina-theme/lumina.css` and `LUMINA-MEDIA-START/END` in `lumina-theme/lumina-media.css`); put permanent layout/component CSS edits before `LUMINA-CUSTOM-SURFACE-START`.
5. **PowerShell 5.1 & UTF-8 BOM:** Use `;` instead of `&&` in Windows PowerShell 5.1 commands, and preserve **UTF-8 BOM** when editing any `.ps1` file.
6. **Dry-run before mutating live config when testing:** Use `node scripts/apply_lumina_config.js --dry-run` to verify CSS byte size and balanced braces without overwriting user files.

### 3. Standard AI Runbooks

#### A. Initial Installation / After Antigravity Auto-Update
- Prerequisites: Windows, Google Antigravity 2.x (`%LOCALAPPDATA%\Programs\Antigravity`), Node.js.
- Prompt user to run in an **external PowerShell** window in repo root:
  ```powershell
  .\install.ps1 -KillRunning
  ```
- Re-launch Antigravity.

#### B. Programmatic Customization
- List presets:
  ```powershell
  node scripts/apply_lumina_config.js --list-presets
  ```
- Switch preset:
  ```powershell
  .\customize-lumina.ps1 -Preset sakura-dusk
  ```
- Set wallpaper (static or animated GIF/WebP/APNG/AVIF) & CSS `background-position`:
  ```powershell
  .\customize-lumina.ps1 -Wallpaper "path\to\bg.gif" -WallpaperPosition "center center"
  ```
- Disable wallpaper (solid theme background only):
  ```powershell
  .\customize-lumina.ps1 -NoWallpaper
  ```
  *(Equivalent to `-Wallpaper NONE` or `"wallpaper": "NONE"` / `"off"` / `""` in `lumina.config.json`.)*
- Set both avatars (static or animated; use `-AgentAvatar SVG_STAR` to restore the built-in gradient star):
  ```powershell
  .\customize-lumina.ps1 -UserAvatar "path\to\user.webp" -AgentAvatar "path\to\agent.gif"
  ```
- Quick hex overrides: `-DarkPrimary`, `-DarkBlue`, `-DarkAqua`, `-DarkSurface`, `-LightPrimary`.
- Full palette / gradient / loading text edit: Update `lumina-theme/lumina.config.json` (`dark.*`, `light.*`, `agentAvatar.bgStops`, `agentAvatar.iconStops`, `loading.title`, `loading.subtitle`), then run `.\customize-lumina.ps1` (pass `-NoReload` to skip CDP reload).

#### C. Config Portability Note
When an image path outside `lumina-theme/` is applied, `apply_lumina_config.js` embeds the image data URI into `lumina-media.css` and resets that config field to `"KEEP_EMBEDDED"` so `lumina.config.json` stays free of machine-specific paths.
