<div align="center">

# Toi cai README cung vai cot ra, noi chung la tk chu tut phe vat
# Up len github cho 1 minh tk Tuan Anh su dung
# ✦ agy cua Dung

**Bộ giao diện tùy biến toàn diện & tối ưu hiệu năng cho Google Antigravity 2.x (Windows)**

[![Version](https://img.shields.io/badge/Version-2.2.0-e6a9bd?style=for-the-badge)](./package.json)
[![Platform](https://img.shields.io/badge/Windows-Antigravity%202.x-38bdf8?style=for-the-badge&logo=windows)](./install.ps1)
[![Node](https://img.shields.io/badge/Node.js-Zero--Dep%20Studio-52b788?style=for-the-badge&logo=node.js)](./scripts/studio_server.js)
[![WebGL2](https://img.shields.io/badge/WebGL2-60%20FPS-a78bfa?style=for-the-badge)](./lumina-theme/bgEffects.js)
[![License](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](./LICENSE)

[Giao diện](#-giao-diện-thực-tế) ·
[Tính năng](#-tính-năng-nổi-bật) ·
[Hiệu ứng Mùa](#-6-hiệu-ứng-khung-nhập-theo-mùa--lễ-hội-auto-seasonal) ·
[Ảnh động](#-hỗ-trợ-ảnh-tĩnh--ảnh-động) ·
[Quota & Context](#-3-vòng-tròn-gemini-quota--context-window) ·
[14 Preset](#-14-bộ-preset-màu-dark--light) ·
[Cài đặt](#-cài-đặt-nhanh) ·
[Kiến trúc & Hiệu năng](#-kiến-trúc--tối-ưu-hiệu-năng)

</div>

> [!NOTE]
> **Ghi nhận ý tưởng & nền tảng gốc:** Ý tưởng ban đầu, kiến trúc injector `app.asar`, loader `patch/pixelTheme.js` và cơ chế CDP Hot-Reload thuộc về repo gốc **[Tuna285/Antigravity-Theme](https://github.com/Tuna285/Antigravity-Theme)** (cùng nền tảng tham khảo từ [AreSet01/antigravity-theme](https://github.com/AreSet01/antigravity-theme)). Dự án **`agy cua Dung`** được phát triển & tùy biến mở rộng thêm từ nền tảng đó.

---

## 📸 Giao diện thực tế

<p align="center">
  <img src="./docs/screenshots/home-preview.jpg" alt="agy cua Dung - Home UI với wallpaper, hiệu ứng mùa và 3 vòng Quota/Context" width="100%" />
</p>
<p align="center">
  <em>Giao diện chính với hình nền tùy biến, hiệu ứng viền tuyết đóng băng trên khung nhập và cụm 3 vòng <code>5h · W · Ctx</code></em>
</p>

<details>
<summary>🌊 Xem thêm màn hình Loading WebGL2 (Water Surface Ripple)</summary>
<br />
<p align="center">
  <img src="./docs/screenshots/loading-screen.jpg" alt="agy cua Dung - Màn hình Loading WebGL2" width="100%" />
</p>
<p align="center">
  <em>Màn hình khởi động với shader gợn sóng nước WebGL2 theo màu preset</em>
</p>
</details>

---

## ✨ Tính năng nổi bật

| Nhóm tính năng | Chi tiết |
| :--- | :--- |
| **Live Settings & Web Studio** | Chỉnh trực tiếp trong **`Settings -> Custom`** hoặc giao diện web tại `http://127.0.0.1:4789` (`open-studio.bat`), không cần cài thêm thư viện ngoài, **CDP Hot-Reload 0.1s**. |
| **Ảnh tĩnh & Ảnh động** | Hỗ trợ **GIF, Animated WebP, APNG, Animated AVIF**, cùng PNG, JPG, WebP, SVG, BMP cho cả **Hình nền** và **2 Avatar** (tự nhận diện frame động & giữ nguyên chuyển động). |
| **14 Preset (Dark + Light)** | Đầy đủ các bảng màu tinh chỉnh sẵn cả Dark Mode & Light Mode, đổi màu tức thì hoặc tùy chỉnh từng mã hex riêng + chữ màn hình Loading. |
| **3 Hiệu ứng Nền WebGL2** | `cosmic-nebula`, `water-surface`, `sakura-aether` chạy 60 FPS phủ lên trên wallpaper hiện tại, hỗ trợ bật/tắt tương tác **Hover** & **Click**. |
| **6 Hiệu ứng Khung nhập** | Chế độ **`auto-seasonal`** tự đổi theo lịch mùa & lễ hội Việt Nam, có vật lý tích tụ trên viền trên & góc khung chat khi nghỉ, tự bắn văng khi gõ và quét sạch khi gửi. |
| **3 Vòng Quota & Context** | Hiển thị trực tiếp **`[ 5h ] [ W ] [ Ctx ]`** cạnh nút chọn model với glass popover xem chi tiết Quota Gemini và lượng token Context Window theo thời gian thực. |
| **Bề mặt & Kiểu chữ** | Thanh trượt `sidebarOpacity`, `cardOpacity`, `scrimOpacity`, `backdropBlur` (`0–24px`), `borderRadius` (`4–24px`), `avatarSize`/`avatarRotate`, và 4 bộ `fontPreset`. |

---

## 🗓️ 6 Hiệu ứng Khung nhập theo Mùa & Lễ hội (`auto-seasonal`)

Khi bật `composerEffect: "auto-seasonal"`, hệ thống ưu tiên nhận diện ngày hiện tại (hỗ trợ cả Âm lịch Tết & Trung Thu nhiều năm) hoặc cho phép bạn chọn cố định từng mùa:

| ID | Tên hiển thị | Khung thời gian tự động | Hiệu ứng khi nghỉ (Idle) | Phản ứng khi gõ & gửi tin |
| :--- | :--- | :--- | :--- | :--- |
| `tet-blossom` | 🧧 **Tết & Xuân** | `-14 ngày .. +12 ngày` quanh Mùng 1 Tết | Cành mai/đào thủy mặc ở góc + bụi nhũ vàng + cánh hoa rơi đọng thành hàng trên viền | Gõ nhấc 3–4 cánh hoa đang đậu kèm tia vàng; gửi quét sạch & bắn pháo hoa đôi |
| `mid-autumn` | 🏮 **Trung Thu** | `±10 ngày` quanh Rằm tháng 8 Âm lịch | Hào quang trăng rằm + đèn trời bay lên + hạt trăng vàng đọng dọc viền trên | Gõ bắn văng 6 hạt sáng parabol; gửi thả 3 đèn trời nhỏ + 20 tia sáng |
| `halloween-mist` | 🎃 **Halloween** | `20/10 – 02/11` | Tơ nhện & gai khô ở 2 góc + làn khói ma mị đọng dày dần trên mép trên | Gõ xua tan khói & bật tia tím/cam; gửi phóng 5 cánh dơi lướt kèm 16 tàn lửa |
| `noel-frost` | ❄️ **Đông & Noel** | `01/12 – 05/01` | Đóng băng tinh thể ở 2 góc + tuyết rơi đọng gờ trắng trên đỉnh khung chat | Gõ hất tung bông tuyết từ chỗ dày nhất & tan nhẹ góc băng; gửi thổi bay 96% lớp tuyết |
| `summer-tide` | 🌊 **Mùa Hè & Biển Xanh** | `01/05 – 31/08` | Sóng xanh ngọc vỗ nhẹ + bọt biển dày dần ở mép trên + giọt nước/ánh nắng ở góc | Gõ tạo gợn sóng `rimImpulse` & bắn 7 giọt nước phản quang; gửi tung 26 giọt bọt sóng |
| `autumn-leaves` | 🍁 **Mùa Thu & Lá Rụng** | `01/09 – 30/11` *(ngoài Trung Thu & Halloween)* | Nhánh thu ở 2 góc + lá phong đa sắc rơi và xếp lớp trên mép khung chat | Gõ hất 3–4 chiếc lá đang đọng bay xoay parabol; gửi thổi bay toàn bộ lá & tia hổ phách |

> Ngoài 6 chủ đề trên, luôn có chế độ `none` (**Tắt hiệu ứng**) nếu bạn muốn khung nhập tĩnh hoàn toàn. Khi bật bất kỳ hiệu ứng nào, tuyết mặc định của Antigravity sẽ tự động ẩn để tránh xếp chồng.

---

## 🎞️ Hỗ trợ Ảnh tĩnh & Ảnh động

Trình biên dịch ảnh trong `lumina-theme/compiler.js` kiểm tra **chữ ký byte (magic bytes & container chunks)** thay vì chỉ dựa vào đuôi file:

| Định dạng | Cách nhận diện nhị phân | Cách xử lý & tối ưu |
| :--- | :--- | :--- |
| **GIF** (`GIF87a` / `GIF89a`) | Đếm `Image Descriptor` (`0x2C` >= 2 frame) | Giữ nguyên animation; nếu ảnh lớn (> 1.2 MB wallpaper / > 250 KB avatar) sẽ thử nén bằng `ffmpeg` (`libwebp_anim`) và **chỉ dùng khi còn chunk `ANIM` hợp lệ** |
| **Animated WebP** | Đọc chunk `VP8X` cờ `0x02` hoặc `ANIM` / `ANMF` | Giữ nguyên 100%, không để `ffmpeg` ghi đè làm phẳng frame |
| **APNG** (`.apng` / `.png`) | Đọc PNG chunk `acTL` trước `IDAT` (`numFrames > 1`) | Tự sửa MIME `application/octet-stream` khi kéo thả trên Windows; hỗ trợ chuyển WebP động an toàn hoặc giữ nguyên PNG gốc |
| **AVIF / AVIS** (`.avif`) | Đọc ISO BMFF `ftyp` (`avis` động / `avif` tĩnh) | Giữ nguyên container gọn nhẹ gốc, gán đúng MIME `image/avif` |
| **PNG / JPG / BMP / SVG** | Đọc magic bytes tương ứng | Tự thu gọn kích thước WebP (`libwebp`) bằng `ffmpeg` khi file lớn, hoặc giữ UTF-8/SVG gốc |

---

## 📊 3 Vòng tròn: Gemini Quota & Context Window

```text
  [ ◐ 5h ]  [ ◐ W ]  [ ◔ Ctx ]     Gemini 4 Hydrogen  ▾
```

- **`5h` & `W` (Weekly)**: Hiển thị phần trăm quota còn lại cho **Gemini** (tự động lọc bỏ các bucket của Claude / GPT / OpenAI / Anthropic / OSS), cập nhật định kỳ + khi focus cửa sổ.
- **`Ctx` (Context Window)**: Đọc trực tiếp từ React Context / `agentStateProvider` của Antigravity theo cơ chế push gần như 0 CPU; khi bật, tự ẩn nút `[data-testid="context-usage-indicator"]` mặc định để giao diện gọn một cụm duy nhất.
- **Glass Hover Popover**: Rê chuột để xem đồng hồ đếm ngược Reset Quota từng bucket và thanh phân bổ token Context Window (`System / Tools`, `Chat`, `Free` + cảnh báo compaction). Cả hai công tắc có thể bật/tắt độc lập trong `Settings -> Custom` và Web Studio.

---

## 🎨 14 Bộ Preset Màu (Dark + Light)

| Preset | Phong cách chủ đạo | Preset | Phong cách chủ đạo |
| :--- | :--- | :--- | :--- |
| `claude-editorial` | Than ấm & cam đất kiểu Claude.ai *(mặc định gợi ý Serif)* | `sakura-dusk` | Tím mận hoàng hôn & hồng hoa anh đào dịu mắt |
| `catppuccin-mocha` | Tông pastel mauve, sapphire & lavender êm dịu | `midnight-aqua` | Xanh hải thẳm sâu & mint phát sáng |
| `rose-pine` | Rừng thông trầm, kem ấm & ánh vàng dịu | `astral-sunbringer` | Không gian xanh-đỏ tương phản cao + viền glow |
| `cyberpunk-neon` | Đô thị đêm neon cyan, vàng & magenta sắc nét | `crimson-velvet` | Rượu vang obsidian, hồng champagne & ruby |
| `glass-aurora` | Kính mờ cực quang trong trẻo trên nền tối | `matcha-komorebi` | Xanh thông Kyoto nắng sớm, matcha & ngọc bích |
| `kanagawa-wave` | Sóng lớn Kanagawa xanh thẫm & vàng cá chép | `amber-obsidian` | Đá núi lửa xám khói, vàng hổ phách & đồng ấm |
| `kanagawa-dragon` | Đá mực trầm tĩnh & xanh lá xô thơm | `nordic-frost` | Đêm Bắc Cực, xanh băng glacier & tím aurora |

---

## 🚀 Cài đặt nhanh

**Yêu cầu:** Windows, **Google Antigravity 2.x** (`%LOCALAPPDATA%\Programs\Antigravity`), **Node.js** *(khuyên dùng thêm `ffmpeg` trong `PATH` để tự nén ảnh nền lớn)*.

### Bước 1 · Cài patch `app.asar` (chỉ làm 1 lần sau mỗi bản cập nhật Antigravity)

> [!IMPORTANT]
> Chạy lệnh `-KillRunning` từ một cửa sổ **PowerShell hoặc CMD bên ngoài Antigravity** (không chạy bên trong terminal tích hợp của Antigravity vì lệnh sẽ đóng tiến trình Antigravity hiện tại). Sau khi Antigravity tự update phiên bản mới, chỉ cần chạy lại `.\install.ps1 -KillRunning`.

```powershell
cd agy-cua-dung
npm install
.\install.ps1 -KillRunning
```

*(Hoặc đóng hoàn toàn Antigravity rồi click đúp `install.bat`.)*

### Bước 2 · Mở giao diện tùy biến

- **Ngay trong app:** Mở Antigravity → **`Settings -> Custom`** (`agy cua Dung`).
- **Web Studio GUI (`http://127.0.0.1:4789`):** Click đúp **`open-studio.bat`** hoặc chạy:

```powershell
.\open-studio.ps1
```

<details>
<summary>🛠️ Tùy biến nhanh qua CLI, Reload & Gỡ cài đặt</summary>

```powershell
# Mở menu tương tác CLI
.\customize-lumina.ps1 -Menu

# Đổi nhanh preset & độ mờ kính
.\customize-lumina.ps1 -Preset astral-sunbringer -Blur 8 -CardOpacity 0.76

# Đổi hình nền (ảnh tĩnh hoặc ảnh động GIF/WebP/APNG/AVIF) & avatar
.\customize-lumina.ps1 -Wallpaper "D:\Pictures\animated-bg.gif" -UserAvatar "D:\Pictures\avatar.webp"
.\customize-lumina.ps1 -NoWallpaper

# Xem danh sách 14 preset
node scripts/apply_lumina_config.js --list-presets

# Đồng bộ lại theme & hot-reload qua CDP
.\switch-theme.ps1
```

**Gỡ cài đặt & khôi phục `app.asar` gốc** *(chạy từ PowerShell bên ngoài Antigravity)*:

```powershell
.\uninstall.ps1 -KillRunning
```

</details>

---

## ⚡ Kiến trúc & Tối ưu Hiệu năng

```mermaid
flowchart LR
    A["lumina.config.json"] --> B["compiler.js<br/>(Binary GIF/WebP/APNG/AVIF + CSS)"]
    B --> C["lumina.css (~69 KB)<br/>Tokens & Layout"]
    B --> D["lumina-media.css<br/>Wallpaper & Avatars"]
    B --> E["loading.html<br/>Startup Splash"]
    C & D & E --> F["patch/pixelTheme.js + CDP 0.1s<br/>Google Antigravity 2.x"]
```

- **Kiến trúc CSS 2 lớp**: Ảnh nền và avatar Data URL nằm tách trong `lumina-media.css` nên mọi thao tác kéo slider, đổi preset hay đổi hiệu ứng chỉ ghi lại ~69 KB CSS và cập nhật qua CDP trong ~0.1s mà không đọc/ghi lại nhiều MB base64.
- **Canvas Composer 0 Gradient/frame khi Idle**: Toàn bộ 6 hiệu ứng mùa sử dụng offscreen glow/petal/leaf/bokeh/halo sprites dựng sẵn (`0.00` `createRadialGradient`/`createLinearGradient` mỗi frame khi nghỉ), cache lớp góc `drawInnerLayer` (`0` lần vẽ lại khi idle), bảng tra đường cong viền `O(1)` và cache `isLightMode`.
- **Deep Sleep khi không dùng cửa sổ**: Bộ điều phối `window.__agyPowerState` tạm dừng vòng lặp WebGL2 / Canvas `requestAnimationFrame`, ngắt `MutationObserver`, bỏ `backdrop-filter` nặng và dừng polling ngay khi thu nhỏ, ẩn tab hoặc mất focus.

---

## 🤝 Credits & Giấy phép

- Kiến trúc injector `app.asar`, loader `patch/pixelTheme.js` và quy trình CDP Hot-Reload được tham khảo từ [Tuna285/Antigravity-Theme](https://github.com/Tuna285/Antigravity-Theme) và [AreSet01/antigravity-theme](https://github.com/AreSet01/antigravity-theme).
- Phát hành theo giấy phép **[MIT License](./LICENSE)**.
