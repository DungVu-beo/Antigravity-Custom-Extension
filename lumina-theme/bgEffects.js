(() => {
  if (window.__agyBgEffect) return "already-present";

  const powerState = (() => {
    if (window.__agyPowerState) return window.__agyPowerState;
    let hidden = Boolean(document.hidden);
    let blurred = typeof document.hasFocus === "function" ? !document.hasFocus() : false;
    let osSuspended = false;
    const subs = new Set();

    const computeIdle = () => hidden || blurred || osSuspended;
    let lastIdle = computeIdle();

    const applyIdleClass = (idle) => {
      try {
        document.documentElement.classList.toggle("agy-window-idle", idle);
      } catch {}
    };

    const notify = () => {
      hidden = Boolean(document.hidden);
      const nextIdle = computeIdle();
      applyIdleClass(nextIdle);
      if (nextIdle !== lastIdle) {
        lastIdle = nextIdle;
      }
      for (const fn of subs) {
        try { fn(nextIdle, { hidden, blurred, osSuspended }); } catch {}
      }
    };

    window.addEventListener("blur", (e) => {
      if (e && e.target && e.target !== window && e.target !== document) return;
      blurred = true;
      notify();
    }, { passive: true });
    window.addEventListener("focus", () => {
      blurred = false;
      osSuspended = false;
      notify();
    }, { passive: true });
    window.addEventListener("pointerdown", () => {
      if (blurred || osSuspended) {
        blurred = false;
        osSuspended = false;
        notify();
      }
    }, { passive: true, capture: true });
    document.addEventListener("visibilitychange", () => {
      hidden = Boolean(document.hidden);
      if (!hidden && typeof document.hasFocus === "function" && document.hasFocus()) {
        blurred = false;
        osSuspended = false;
      }
      notify();
    });

    applyIdleClass(lastIdle);

    const api = {
      isIdle: computeIdle,
      isHidden: () => Boolean(document.hidden) || osSuspended,
      setOsSuspended: (flag) => {
        const next = Boolean(flag);
        if (osSuspended === next && computeIdle() === lastIdle) return;
        osSuspended = next;
        if (!next && typeof document.hasFocus === "function" && document.hasFocus()) {
          blurred = false;
        }
        notify();
      },
      subscribe: (fn) => {
        if (typeof fn === "function") subs.add(fn);
        return () => subs.delete(fn);
      },
    };
    window.__agyPowerState = api;
    return api;
  })();

  const EFFECT_PRESETS = {
    none: {
      label: "Tắt hiệu ứng (Tĩnh)",
      subtitle: "Chỉ dùng hình nền / nền màu hiện tại",
      colors: null,
    },
    "cosmic-nebula": {
      label: "Cosmic Liquid Nebula",
      subtitle: "WebGL2 60 FPS · Tinh vân lỏng + 3 lớp sao parallax + bẻ cong ánh sao",
      mode: 0,
      colors: [
        [0.0, 0.941, 1.0],    // #00f0ff
        [0.427, 0.157, 0.851],// #6d28d9
        [0.859, 0.153, 0.467],// #db2777
      ],
      starTint: [0.85, 0.94, 1.0],
      dissipation: 0.965,
      velDissipation: 0.975,
      curlStrength: 18.0,
      maxLuminance: 0.35,
      starDensity: 1.0,
    },
    "water-surface": {
      label: "Water Surface Ripple",
      subtitle: "WebGL2 60 FPS · Màng nước chuyển động nhẹ + gợn sóng & tương tác chạm",
      mode: 1,
      colors: [
        [0.22, 0.74, 0.97],   // #38bdf8
        [0.49, 0.83, 0.99],   // #7dd3fc
        [0.65, 0.95, 0.99],   // #a5f3fc
      ],
      starTint: [0.75, 0.95, 1.0],
      dissipation: 0.968,
      velDissipation: 0.980,
      curlStrength: 8.5,
      maxLuminance: 0.28,
      starDensity: 0.0,
    },
    "sakura-aether": {
      label: "Sakura Aether Mist",
      subtitle: "WebGL2 60 FPS · Sương lụa Sakura + bụi sao dịu mắt",
      mode: 0,
      colors: [
        [0.957, 0.447, 0.714],// #f472b6
        [0.902, 0.765, 0.518],// #e6c384
        [0.478, 0.659, 0.624],// #7aa89f
      ],
      starTint: [1.0, 0.92, 0.96],
      dissipation: 0.967,
      velDissipation: 0.976,
      curlStrength: 14.0,
      maxLuminance: 0.33,
      starDensity: 0.85,
    },
  };

  const VERT_SRC = `#version 300 es
    precision highp float;
    layout(location = 0) in vec2 aPosition;
    out vec2 vUv;
    void main() {
      vUv = aPosition * 0.5 + 0.5;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  const SPLAT_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uTarget;
    uniform float uAspect;
    uniform vec2 uPoint;
    uniform vec3 uValue;
    uniform float uRadius;
    out vec4 outColor;
    void main() {
      vec2 p = vUv - uPoint;
      p.x *= uAspect;
      float splat = exp(-dot(p, p) / max(uRadius, 0.00001));
      vec3 base = texture(uTarget, vUv).xyz;
      outColor = vec4(base + splat * uValue, 1.0);
    }
  `;

  const CURL_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uVelocity;
    uniform vec2 uTexelSize;
    out vec4 outColor;
    void main() {
      float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).y;
      float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).y;
      float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).x;
      float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).x;
      float vorticity = R - L - T + B;
      outColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
    }
  `;

  const VORTICITY_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform vec2 uTexelSize;
    uniform float uCurlStrength;
    uniform float uDt;
    uniform float uTime;
    out vec4 outColor;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    vec2 curlNoise(vec2 p) {
      float e = 0.02;
      float n1 = noise(vec2(p.x, p.y + e));
      float n2 = noise(vec2(p.x, p.y - e));
      float n3 = noise(vec2(p.x + e, p.y));
      float n4 = noise(vec2(p.x - e, p.y));
      return vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
    }

    void main() {
      float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
      float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
      float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
      float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
      float cL = texture(uCurl, vUv - vec2(uTexelSize.x, 0.0)).x;
      float cR = texture(uCurl, vUv + vec2(uTexelSize.x, 0.0)).x;
      float cT = texture(uCurl, vUv + vec2(0.0, uTexelSize.y)).x;
      float cB = texture(uCurl, vUv - vec2(0.0, uTexelSize.y)).x;
      float C = texture(uCurl, vUv).x;

      vec2 force = 0.5 * vec2(abs(cT) - abs(cB), abs(cR) - abs(cL));
      force /= length(force) + 0.0001;
      force *= uCurlStrength * C;

      vec2 vel = texture(uVelocity, vUv).xy;
      float speed = length(vel);
      vec2 cn = curlNoise(vUv * 4.5 + vec2(uTime * 0.08, -uTime * 0.06));
      vel += (force + cn * (0.35 + speed * 0.65)) * uDt;
      vel = clamp(vel, -1000.0, 1000.0);
      outColor = vec4(vel, 0.0, 1.0);
    }
  `;

  const DIVERGENCE_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uVelocity;
    uniform vec2 uTexelSize;
    out vec4 outColor;
    void main() {
      float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
      float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
      float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
      float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
      vec2 C = texture(uVelocity, vUv).xy;
      if (vUv.x - uTexelSize.x < 0.0) L = -C.x;
      if (vUv.x + uTexelSize.x > 1.0) R = -C.x;
      if (vUv.y + uTexelSize.y > 1.0) T = -C.y;
      if (vUv.y - uTexelSize.y < 0.0) B = -C.y;
      outColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }
  `;

  const PRESSURE_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;
    uniform vec2 uTexelSize;
    out vec4 outColor;
    void main() {
      float L = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
      float R = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
      float T = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
      float B = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
      float div = texture(uDivergence, vUv).x;
      outColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
    }
  `;

  const GRADIENT_SUB_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;
    uniform vec2 uTexelSize;
    out vec4 outColor;
    void main() {
      float L = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
      float R = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
      float T = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
      float B = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
      vec2 vel = texture(uVelocity, vUv).xy;
      vel -= 0.5 * vec2(R - L, T - B);
      outColor = vec4(vel, 0.0, 1.0);
    }
  `;

  const ADVECT_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform vec2 uTexelSize;
    uniform float uDt;
    uniform float uDissipation;
    out vec4 outColor;
    void main() {
      vec2 coord = vUv - uDt * texture(uVelocity, vUv).xy * uTexelSize;
      vec4 res = texture(uSource, clamp(coord, vec2(0.001), vec2(0.999)));
      float decay = pow(uDissipation, uDt * 60.0);
      outColor = res * decay;
    }
  `;

  const COMPOSITE_FRAG = `#version 300 es
    precision highp float;
    in vec2 vUv;
    uniform sampler2D uDye;
    uniform sampler2D uVelocity;
    uniform vec2 uResolution;
    uniform vec2 uMouse;
    uniform float uTime;
    uniform float uHasWallpaper;
    uniform float uMaxLuminance;
    uniform float uStarDensity;
    uniform vec3 uStarTint;
    uniform float uEffectMode;
    uniform float uIntensity;
    uniform vec4 uRipples[4];
    out vec4 outColor;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec2 hash22(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.xx + p3.yz) * p3.zy);
    }

    float waterWaveHeight(vec2 p, float t) {
      float w1 = sin(p.x * 6.2 + t * 0.85 + cos(p.y * 4.4 - t * 0.55) * 1.1);
      float w2 = sin(p.y * 5.8 - t * 0.72 + sin(p.x * 3.7 + t * 0.48) * 1.0);
      float w3 = sin((p.x * 0.72 - p.y * 0.68) * 9.6 + t * 1.15);
      float w4 = cos((p.x * 0.64 + p.y * 0.76) * 12.8 - t * 0.92);
      return (w1 + w2) * 0.34 + (w3 + w4) * 0.16;
    }

    float starLayer(vec2 uv, float scale, float density, float timeSeed, float sizeScale) {
      vec2 gv = fract(uv * scale) - 0.5;
      vec2 id = floor(uv * scale);
      float rnd = hash12(id);
      if (rnd > density) return 0.0;
      vec2 offset = (hash22(id) - 0.5) * 0.68;
      float d = length(gv - offset);
      float twinkle = 0.62 + 0.38 * sin(uTime * (1.2 + rnd * 2.5) + rnd * 62.83 + timeSeed);
      float core = smoothstep(0.11 * sizeScale, 0.012 * sizeScale, d);
      float halo = exp(-d * (14.0 / sizeScale)) * 0.32;
      return (core + halo) * twinkle * (0.45 + 0.55 * rnd);
    }

    void main() {
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 vel = texture(uVelocity, vUv).xy;
      float inten = clamp(uIntensity, 0.05, 1.5);

      // Accumulate concentric click ripple waves (up to 4 simultaneous ripples)
      float clickWave = 0.0;
      vec2 clickNormal = vec2(0.0);
      for (int i = 0; i < 4; i++) {
        vec4 rp = uRipples[i];
        if (rp.w > 0.001) {
          vec2 delta = vUv - rp.xy;
          vec2 cDelta = vec2(delta.x * aspect, delta.y);
          float d = length(cDelta);
          float radius = rp.z * 0.46;
          float band = exp(-pow((d - radius) * 11.5, 2.0));
          float ringOsc = 0.55 + 0.45 * cos((d - radius) * 58.0);
          float fade = exp(-rp.z * 1.45) * rp.w;
          float val = band * ringOsc * fade;
          clickWave += val;
          clickNormal += (cDelta / (d + 0.02)) * val;
        }
      }

      if (uEffectMode > 0.5) {
        // Gentle Moving Water Surface Membrane + Optical Caustics + Ripples
        vec2 wp = vec2(vUv.x * aspect, vUv.y) + vel * 0.00075 + clickNormal * 0.018;
        float eps = 0.014;
        float hC = waterWaveHeight(wp, uTime);
        float hX = waterWaveHeight(wp + vec2(eps, 0.0), uTime);
        float hY = waterWaveHeight(wp + vec2(0.0, eps), uTime);
        vec2 grad = vec2(hX - hC, hY - hC) / eps;

        float slope = length(grad);
        float caustic = pow(clamp(1.0 - abs(hC) * 1.45, 0.0, 1.0), 3.0) * 0.52 + smoothstep(0.35, 1.35, slope) * 0.28;
        float shimmer = 0.5 + 0.5 * sin(wp.x * 3.2 + wp.y * 2.7 + uTime * 0.45);
        vec3 dyeWater = max(texture(uDye, vUv).rgb, vec3(0.0)) * 0.55;

        vec3 waterCol = mix(vec3(0.08, 0.42, 0.68), vec3(0.45, 0.88, 0.99), clamp(caustic + shimmer * 0.35, 0.0, 1.0));
        vec3 gleamCol = vec3(0.70, 0.95, 1.0) * (caustic * 0.42 + clickWave * 0.58);
        vec3 membrane = (waterCol * 0.22 + gleamCol + dyeWater * 0.68) * inten;

        float lum = dot(membrane, vec3(0.2126, 0.7152, 0.0722));
        float cap = uMaxLuminance * min(inten, 1.25);
        if (lum > cap && lum > 0.0001) {
          membrane *= cap / lum;
        }

        if (uHasWallpaper > 0.5) {
          float waveAlpha = clamp((caustic * 0.34 + clickWave * 0.48 + length(dyeWater) * 0.32 + 0.04) * inten, 0.0, 0.68);
          outColor = vec4(membrane, waveAlpha);
        } else {
          vec3 abyss = mix(vec3(0.018, 0.068, 0.125), vec3(0.036, 0.125, 0.205), clamp(vUv.y * 0.8 + shimmer * 0.2, 0.0, 1.0));
          outColor = vec4(clamp(abyss + membrane, 0.0, 1.0), 1.0);
        }
        return;
      }

      // Gravitational lensing around cursor + fluid ripple refraction
      vec2 toCursor = vUv - uMouse;
      vec2 corrCursor = vec2(toCursor.x * aspect, toCursor.y);
      float dist = length(corrCursor);
      float lensStrength = exp(-dist * dist * 34.0) * 0.022;
      vec2 lensOffset = (corrCursor / (dist + 0.035)) * lensStrength;
      lensOffset.x /= aspect;

      vec2 refractUv = vUv - lensOffset - vel * 0.00055 - clickNormal * 0.012;

      // 3-Layer Depth Parallax Starfield (far, mid, near)
      vec2 mouseShift = (uMouse - 0.5);
      vec2 p1 = vec2(refractUv.x * aspect, refractUv.y) + mouseShift * vec2(0.012, 0.012);
      vec2 p2 = vec2(refractUv.x * aspect, refractUv.y) + mouseShift * vec2(0.028, 0.028);
      vec2 p3 = vec2(refractUv.x * aspect, refractUv.y) + mouseShift * vec2(0.052, 0.052);

      float s1 = starLayer(p1, 46.0, 0.24 * uStarDensity, 1.1, 0.72) * 0.55;
      float s2 = starLayer(p2 + 7.3, 28.0, 0.16 * uStarDensity, 2.7, 0.95) * 0.80;
      float s3 = starLayer(p3 + 19.1, 14.0, 0.10 * uStarDensity, 4.3, 1.25) * 1.05;

      // Subtle chromatic star color variation + gravitational rim shimmer + click shockwave glow
      float totalStars = clamp(s1 + s2 + s3, 0.0, 1.0);
      vec3 starCol = mix(uStarTint, vec3(0.65, 0.88, 1.0), s3) * totalStars * 0.78;
      float lensRing = exp(-pow((dist - 0.11) * 16.0, 2.0)) * 0.045;
      starCol += vec3(0.15, 0.65, 0.95) * (lensRing + clickWave * 0.34);

      // Liquid Nebula Dye with strict soft luminance cap (~35%)
      vec3 dye = max(texture(uDye, vUv).rgb, vec3(0.0));
      float dyeLum = dot(dye, vec3(0.2126, 0.7152, 0.0722));
      if (dyeLum > uMaxLuminance) {
        dye *= uMaxLuminance / max(dyeLum, 0.0001);
      }
      // Subtle ambient shimmer in swirls
      dye *= 0.92 + 0.08 * sin(uTime * 1.8 + (vUv.x + vUv.y) * 6.0);

      vec3 effectCol = (dye + starCol) * inten;
      float effectLum = dot(effectCol, vec3(0.2126, 0.7152, 0.0722));
      float maxColLum = 0.44 * min(inten, 1.25);
      if (effectLum > maxColLum && effectLum > 0.0001) {
        effectCol *= maxColLum / effectLum;
      }

      if (uHasWallpaper > 0.5) {
        // Keep user's custom wallpaper completely visible behind the stars & liquid nebula (premultiplied alpha)
        float maxChan = max(effectCol.r, max(effectCol.g, effectCol.b));
        float alpha = clamp(maxChan * 1.25, 0.0, 0.85);
        outColor = vec4(effectCol, alpha);
      } else {
        // Deep space #04050c backdrop when wallpaper is disabled
        vec3 deepSpace = vec3(4.0 / 255.0, 5.0 / 255.0, 12.0 / 255.0);
        float radialGlow = exp(-dist * dist * 6.0) * 0.035 * inten;
        vec3 bg = deepSpace + vec3(0.05, 0.08, 0.18) * radialGlow;
        outColor = vec4(clamp(bg + effectCol, 0.0, 1.0), 1.0);
      }
    }
  `;

  function createShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error("Shader compile error: " + log);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = createShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = createShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error("Program link error: " + log);
    }
    const uniforms = {};
    const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(prog, i);
      if (info) uniforms[info.name] = gl.getUniformLocation(prog, info.name);
    }
    return { program: prog, uniforms };
  }

  function supportsRenderTarget(gl, internalFormat, format, type) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
    return ok;
  }

  function createFbo(gl, w, h, internalFormat, format, type, filter) {
    gl.activeTexture(gl.TEXTURE0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    return {
      tex,
      fbo,
      width: w,
      height: h,
      texelSizeX: 1.0 / w,
      texelSizeY: 1.0 / h,
      attach(unit) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        return unit;
      },
      destroy() {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(tex);
      },
    };
  }

  function createDoubleFbo(gl, w, h, internalFormat, format, type, filter) {
    let fbo1 = createFbo(gl, w, h, internalFormat, format, type, filter);
    let fbo2 = createFbo(gl, w, h, internalFormat, format, type, filter);
    return {
      width: w,
      height: h,
      texelSizeX: 1.0 / w,
      texelSizeY: 1.0 / h,
      get read() { return fbo1; },
      get write() { return fbo2; },
      swap() {
        const tmp = fbo1;
        fbo1 = fbo2;
        fbo2 = tmp;
      },
      destroy() {
        fbo1.destroy();
        fbo2.destroy();
      },
    };
  }

  function createInstance(mountTarget, instanceOpts = {}) {
    let container = mountTarget || null;
    const targetZ = instanceOpts.zIndex !== undefined ? instanceOpts.zIndex : 0;
    let canvas = null;
    let gl = null;
    let programs = null;
    let quadVao = null;
    let quadVbo = null;
    let targets = null;
    let rafId = 0;
    let idleTimerId = 0;
    let resizeObs = null;
    let activePresetKey = "none";
    let hasWallpaper = true;
    let effectIntensity = 0.85;
    let interactHover = true;
    let interactClick = true;
    let explicitIntensity = false;
    let explicitHover = false;
    let explicitClick = false;
    let cssSyncTimers = [];
    let deepSleepTimer = 0;
    let powerUnsub = null;
    let running = false;
    let windowBlurred = false;
    let fluidSleeping = true;
    let deepSleeping = false;
    let fluidActiveUntilWall = 0;
    let lastActivityWall = 0;
    let lastDrawWall = 0;
    let pausedAtWall = 0;

    const ripples = [
      { x: 0.5, y: 0.5, birth: -10, strength: 0 },
      { x: 0.5, y: 0.5, birth: -10, strength: 0 },
      { x: 0.5, y: 0.5, birth: -10, strength: 0 },
      { x: 0.5, y: 0.5, birth: -10, strength: 0 },
    ];
    let rippleCursor = 0;
    const rippleUniformBuf = new Float32Array(16);

    const pointer = {
      x: 0.5,
      y: 0.5,
      prevX: 0.5,
      prevY: 0.5,
      dx: 0,
      dy: 0,
      moved: false,
      huePhase: 0,
    };

    let lastTime = 0;
    let simTime = 0;
    let fboConfig = null;

    const isDocRoot = !container || container === document.body || container === document.documentElement;

    function isActive() {
      return running && !document.hidden && !windowBlurred && (!isDocRoot || !powerState.isIdle());
    }

    function clearDeepSleepTimer() {
      if (deepSleepTimer) {
        clearTimeout(deepSleepTimer);
        deepSleepTimer = 0;
      }
    }

    function destroyFboTargets() {
      if (!targets) return;
      targets.velocity.destroy();
      targets.dye.destroy();
      targets.divergence.destroy();
      targets.curl.destroy();
      targets.pressure.destroy();
      targets = null;
    }

    function enterDeepSleep() {
      deepSleepTimer = 0;
      if (isActive() || !gl || !canvas || deepSleeping) return;
      deepSleeping = true;
      fluidSleeping = true;
      destroyFboTargets();
      if (canvas.width !== 1 || canvas.height !== 1) {
        canvas.width = 1;
        canvas.height = 1;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, 1, 1);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.flush();
      canvas.style.visibility = "hidden";
    }

    function scheduleDeepSleep(delayMs) {
      if (deepSleeping || !gl || deepSleepTimer) return;
      deepSleepTimer = setTimeout(enterDeepSleep, delayMs);
    }

    function cancelScheduledFrame() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (idleTimerId) {
        clearTimeout(idleTimerId);
        idleTimerId = 0;
      }
    }

    function scheduleNextFrame(idle) {
      if (!isActive() || rafId || idleTimerId) return;
      if (idle) {
        idleTimerId = setTimeout(() => {
          idleTimerId = 0;
          if (isActive() && !rafId) {
            rafId = requestAnimationFrame(step);
          }
        }, 45);
      } else {
        rafId = requestAnimationFrame(step);
      }
    }

    function wakeFluid(durationSec = 2.8) {
      const now = performance.now();
      fluidSleeping = false;
      fluidActiveUntilWall = Math.max(fluidActiveUntilWall, now + durationSec * 1000);
      lastActivityWall = now;
      lastDrawWall = 0;
      if (idleTimerId && isActive()) {
        clearTimeout(idleTimerId);
        idleTimerId = 0;
        if (!rafId) rafId = requestAnimationFrame(step);
      }
    }

    function initGl() {
      if (gl) return true;
      canvas = document.createElement("canvas");
      canvas.id = "agy-bg-effect-canvas";
      const isDocBody = !container || container === document.body || container === document.documentElement;
      canvas.style.cssText = isDocBody
        ? `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${targetZ};`
        : `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${targetZ};`;

      const parent = isDocBody ? (document.body || document.documentElement) : container;
      if (parent.firstChild) parent.insertBefore(canvas, parent.firstChild);
      else parent.appendChild(canvas);

      gl = canvas.getContext("webgl2", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: "default",
      });
      if (!gl) {
        console.warn("[agy-bg-effect] WebGL2 unavailable");
        destroy();
        return false;
      }

      gl.getExtension("EXT_color_buffer_float");
      gl.getExtension("EXT_color_buffer_half_float");
      const floatLin = gl.getExtension("OES_texture_float_linear");

      if (supportsRenderTarget(gl, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)) {
        fboConfig = { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: gl.LINEAR };
      } else if (supportsRenderTarget(gl, gl.RGBA32F, gl.RGBA, gl.FLOAT)) {
        fboConfig = { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: floatLin ? gl.LINEAR : gl.NEAREST };
      } else {
        fboConfig = { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR };
      }

      try {
        programs = {
          splat: createProgram(gl, VERT_SRC, SPLAT_FRAG),
          curl: createProgram(gl, VERT_SRC, CURL_FRAG),
          vorticity: createProgram(gl, VERT_SRC, VORTICITY_FRAG),
          divergence: createProgram(gl, VERT_SRC, DIVERGENCE_FRAG),
          pressure: createProgram(gl, VERT_SRC, PRESSURE_FRAG),
          gradSub: createProgram(gl, VERT_SRC, GRADIENT_SUB_FRAG),
          advect: createProgram(gl, VERT_SRC, ADVECT_FRAG),
          composite: createProgram(gl, VERT_SRC, COMPOSITE_FRAG),
        };
      } catch (err) {
        console.error("[agy-bg-effect] WebGL2 init error:", err);
        destroy();
        return false;
      }

      quadVao = gl.createVertexArray();
      gl.bindVertexArray(quadVao);
      quadVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      resizeCanvas();
      initFbos();
      bindEvents();
      return true;
    }

    function initFbos() {
      if (!gl) return;
      const w = Math.max(1, canvas.width);
      const h = Math.max(1, canvas.height);
      const aspect = w / h;
      const simBase = 128;
      const dyeBase = 320;
      const simW = aspect >= 1 ? Math.round(simBase * Math.min(aspect, 2.2)) : simBase;
      const simH = aspect >= 1 ? simBase : Math.round(simBase / Math.max(aspect, 0.45));
      const dyeW = aspect >= 1 ? Math.round(dyeBase * Math.min(aspect, 2.2)) : dyeBase;
      const dyeH = aspect >= 1 ? dyeBase : Math.round(dyeBase / Math.max(aspect, 0.45));

      if (
        targets &&
        targets.velocity.width === simW &&
        targets.velocity.height === simH &&
        targets.dye.width === dyeW &&
        targets.dye.height === dyeH
      ) {
        return;
      }
      if (targets) {
        targets.velocity.destroy();
        targets.dye.destroy();
        targets.divergence.destroy();
        targets.curl.destroy();
        targets.pressure.destroy();
      }

      const { internal, format, type, filter } = fboConfig;
      targets = {
        velocity: createDoubleFbo(gl, simW, simH, internal, format, type, filter),
        dye: createDoubleFbo(gl, dyeW, dyeH, internal, format, type, filter),
        divergence: createFbo(gl, simW, simH, internal, format, type, gl.NEAREST),
        curl: createFbo(gl, simW, simH, internal, format, type, gl.NEAREST),
        pressure: createDoubleFbo(gl, simW, simH, internal, format, type, gl.NEAREST),
      };
    }

    function clearFluidTargets() {
      if (!gl || !targets) return;
      const clearPair = (dfbo) => {
        for (const fboObj of [dfbo.read, dfbo.write]) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, fboObj.fbo);
          gl.viewport(0, 0, fboObj.width, fboObj.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
      };
      clearPair(targets.velocity);
      clearPair(targets.dye);
      clearPair(targets.pressure);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    function resizeCanvas() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const rect = container && container !== document.body && container !== document.documentElement
        ? container.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      const w = Math.max(2, Math.floor(rect.width * dpr));
      const h = Math.max(2, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }

    function blit(target) {
      if (target) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        gl.viewport(0, 0, target.width, target.height);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.bindVertexArray(quadVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function getNormalizedPoint(e) {
      const rect = container && container !== document.body && container !== document.documentElement
        ? container.getBoundingClientRect()
        : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      if (rect.width <= 0 || rect.height <= 0) return null;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = 1.0 - (e.clientY - rect.top) / rect.height;
      if (nx < -0.08 || nx > 1.08 || ny < -0.08 || ny > 1.08) return null;
      return {
        x: Math.max(0, Math.min(1, nx)),
        y: Math.max(0, Math.min(1, ny)),
      };
    }

    function onMouseMove(e) {
      if (!canvas || !isActive() || !interactHover) return;
      const pt = getNormalizedPoint(e);
      if (!pt) return;

      pointer.prevX = pointer.x;
      pointer.prevY = pointer.y;
      pointer.x = pt.x;
      pointer.y = pt.y;
      pointer.dx = Math.max(-0.4, Math.min(0.4, (pointer.x - pointer.prevX) * 6.5));
      pointer.dy = Math.max(-0.4, Math.min(0.4, (pointer.y - pointer.prevY) * 6.5));
      if (Math.abs(pointer.dx) > 0.0001 || Math.abs(pointer.dy) > 0.0001) {
        pointer.moved = true;
        wakeFluid(2.8);
      } else {
        lastActivityWall = performance.now();
      }
    }

    function triggerRippleAt(nx, ny, strength = 1.0) {
      const slot = ripples[rippleCursor % ripples.length];
      rippleCursor++;
      slot.x = nx;
      slot.y = ny;
      slot.birth = simTime;
      slot.strength = strength;
      wakeFluid(2.6);
      if (!gl || !programs || !targets) return;
      const preset = EFFECT_PRESETS[activePresetKey];
      if (!preset || !preset.colors) return;
      const col = samplePresetColor(preset, pointer.huePhase + 0.65);
      // Inject gentle 6-spoke radial droplet velocity splash into fluid simulation
      const dirs = 6;
      for (let i = 0; i < dirs; i++) {
        const ang = (Math.PI * 2 * i) / dirs;
        const rvx = Math.cos(ang) * 0.075 * strength;
        const rvy = Math.sin(ang) * 0.075 * strength;
        splat(nx, ny, rvx, rvy, i === 0 ? col : [col[0] * 0.35, col[1] * 0.35, col[2] * 0.35]);
      }
    }

    function onPointerDown(e) {
      if (!canvas || !running || document.hidden) return;
      if (windowBlurred) {
        onWindowFocus();
      }
      if (!interactClick) return;
      const pt = getNormalizedPoint(e);
      if (!pt) return;
      pointer.x = pt.x;
      pointer.y = pt.y;
      triggerRippleAt(pt.x, pt.y, 1.0);
    }

    function onResize() {
      if (deepSleeping || !isActive()) return;
      resizeCanvas();
      initFbos();
      lastActivityWall = performance.now();
      lastDrawWall = 0;
    }

    function syncPlaybackState() {
      if (!isActive()) {
        if (!pausedAtWall) pausedAtWall = performance.now();
        cancelScheduledFrame();
        const hiddenNow = Boolean(document.hidden) || (isDocRoot && powerState.isHidden());
        if (canvas && hiddenNow) {
          canvas.style.visibility = "hidden";
        }
        scheduleDeepSleep(hiddenNow ? 2000 : 10000);
      } else {
        clearDeepSleepTimer();
        if (deepSleeping && gl && canvas) {
          deepSleeping = false;
          canvas.style.visibility = "";
          resizeCanvas();
          initFbos();
          lastDrawWall = 0;
        } else if (canvas && canvas.style.visibility === "hidden") {
          canvas.style.visibility = "";
        }
        if (!rafId && !idleTimerId) {
          const now = performance.now();
          if (pausedAtWall) {
            const pausedMs = Math.max(0, now - pausedAtWall);
            if (fluidActiveUntilWall > pausedAtWall) {
              fluidActiveUntilWall += pausedMs;
            }
            if (lastActivityWall > 0) {
              lastActivityWall += pausedMs;
            }
            pausedAtWall = 0;
          }
          lastTime = now;
          if (!lastActivityWall) lastActivityWall = now;
          lastDrawWall = 0;
          rafId = requestAnimationFrame(step);
        }
      }
    }

    function onVisibility() {
      syncPlaybackState();
    }

    function onWindowBlur(e) {
      if (e && e.target && e.target !== window && e.target !== document) return;
      windowBlurred = true;
      syncPlaybackState();
    }

    function onWindowFocus() {
      windowBlurred = false;
      syncPlaybackState();
    }

    function bindEvents() {
      window.addEventListener("mousemove", onMouseMove, { passive: true, capture: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true, capture: true });
      window.addEventListener("resize", onResize, { passive: true });
      window.addEventListener("blur", onWindowBlur, { passive: true });
      window.addEventListener("focus", onWindowFocus, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);
      if (isDocRoot && !powerUnsub) {
        powerUnsub = powerState.subscribe(() => syncPlaybackState());
      }
      if (container && container !== document.body && container !== document.documentElement && typeof ResizeObserver === "function") {
        resizeObs = new ResizeObserver(onResize);
        resizeObs.observe(container);
      }
    }

    function unbindEvents() {
      window.removeEventListener("mousemove", onMouseMove, { capture: true });
      window.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      if (powerUnsub) {
        powerUnsub();
        powerUnsub = null;
      }
      if (resizeObs) {
        resizeObs.disconnect();
        resizeObs = null;
      }
    }

    function splat(x, y, dx, dy, colorRgb) {
      const aspect = canvas.width / Math.max(canvas.height, 1);
      const sp = programs.splat;
      gl.useProgram(sp.program);
      gl.uniform1f(sp.uniforms.uAspect, aspect);
      gl.uniform2f(sp.uniforms.uPoint, x, y);

      gl.uniform1i(sp.uniforms.uTarget, targets.velocity.read.attach(0));
      gl.uniform3f(sp.uniforms.uValue, dx * 420.0, dy * 420.0, 0.0);
      gl.uniform1f(sp.uniforms.uRadius, 0.0022);
      blit(targets.velocity.write);
      targets.velocity.swap();

      gl.uniform1i(sp.uniforms.uTarget, targets.dye.read.attach(0));
      gl.uniform3f(sp.uniforms.uValue, colorRgb[0], colorRgb[1], colorRgb[2]);
      gl.uniform1f(sp.uniforms.uRadius, 0.0034);
      blit(targets.dye.write);
      targets.dye.swap();
    }

    function samplePresetColor(preset, phase) {
      const cols = preset.colors;
      const t = ((phase % 3) + 3) % 3;
      const i0 = Math.floor(t);
      const i1 = (i0 + 1) % 3;
      const f = t - i0;
      const c0 = cols[i0];
      const c1 = cols[i1];
      return [
        (c0[0] + (c1[0] - c0[0]) * f) * 0.42,
        (c0[1] + (c1[1] - c0[1]) * f) * 0.42,
        (c0[2] + (c1[2] - c0[2]) * f) * 0.42,
      ];
    }

    function step(now) {
      rafId = 0;
      if (!isActive() || !gl) return;
      if (!targets) {
        resizeCanvas();
        initFbos();
      }
      if (!targets) return;
      const preset = EFFECT_PRESETS[activePresetKey];
      if (!preset || !preset.colors) return;

      let hasActiveRipple = false;
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const age = simTime - rp.birth;
        const active = rp.strength > 0 && age >= 0 && age < 4.5;
        if (active) hasActiveRipple = true;
        rippleUniformBuf[i * 4 + 0] = rp.x;
        rippleUniformBuf[i * 4 + 1] = rp.y;
        rippleUniformBuf[i * 4 + 2] = active ? age : 0.0;
        rippleUniformBuf[i * 4 + 3] = active ? rp.strength : 0.0;
      }

      const wallNow = performance.now();
      const fluidActive = pointer.moved || wallNow < fluidActiveUntilWall;
      const isIdle = !fluidActive && !hasActiveRipple && (wallNow - lastActivityWall > 3500);
      lastDrawWall = wallNow;

      const dt = Math.min(0.05, Math.max(0.001, (now - (lastTime || now)) / 1000));
      lastTime = now;
      simTime += dt;

      gl.disable(gl.BLEND);

      if (fluidActive) {
        fluidSleeping = false;
        if (pointer.moved) {
          pointer.moved = false;
          pointer.huePhase += Math.min(0.45, Math.hypot(pointer.dx, pointer.dy) * 1.4 + 0.04);
          const col = samplePresetColor(preset, pointer.huePhase);
          splat(pointer.x, pointer.y, pointer.dx, pointer.dy, col);
        }

        // 1. Curl
        const curlP = programs.curl;
        gl.useProgram(curlP.program);
        gl.uniform2f(curlP.uniforms.uTexelSize, targets.velocity.texelSizeX, targets.velocity.texelSizeY);
        gl.uniform1i(curlP.uniforms.uVelocity, targets.velocity.read.attach(0));
        blit(targets.curl);

        // 2. Vorticity + Curl-Noise Swirl
        const vortP = programs.vorticity;
        gl.useProgram(vortP.program);
        gl.uniform2f(vortP.uniforms.uTexelSize, targets.velocity.texelSizeX, targets.velocity.texelSizeY);
        gl.uniform1i(vortP.uniforms.uVelocity, targets.velocity.read.attach(0));
        gl.uniform1i(vortP.uniforms.uCurl, targets.curl.attach(1));
        gl.uniform1f(vortP.uniforms.uCurlStrength, preset.curlStrength);
        gl.uniform1f(vortP.uniforms.uDt, dt);
        gl.uniform1f(vortP.uniforms.uTime, simTime);
        blit(targets.velocity.write);
        targets.velocity.swap();

        // 3. Divergence
        const divP = programs.divergence;
        gl.useProgram(divP.program);
        gl.uniform2f(divP.uniforms.uTexelSize, targets.velocity.texelSizeX, targets.velocity.texelSizeY);
        gl.uniform1i(divP.uniforms.uVelocity, targets.velocity.read.attach(0));
        blit(targets.divergence);

        // 4. Pressure Jacobi Solve (adaptive iterations: 4 for water ripple, 6 for nebula swirl)
        const presP = programs.pressure;
        gl.useProgram(presP.program);
        gl.uniform2f(presP.uniforms.uTexelSize, targets.velocity.texelSizeX, targets.velocity.texelSizeY);
        gl.uniform1i(presP.uniforms.uDivergence, targets.divergence.attach(0));
        const pressIters = preset.mode === 1 ? 4 : 6;
        for (let i = 0; i < pressIters; i++) {
          gl.uniform1i(presP.uniforms.uPressure, targets.pressure.read.attach(1));
          blit(targets.pressure.write);
          targets.pressure.swap();
        }

        // 5. Gradient Subtract
        const gradP = programs.gradSub;
        gl.useProgram(gradP.program);
        gl.uniform2f(gradP.uniforms.uTexelSize, targets.velocity.texelSizeX, targets.velocity.texelSizeY);
        gl.uniform1i(gradP.uniforms.uPressure, targets.pressure.read.attach(0));
        gl.uniform1i(gradP.uniforms.uVelocity, targets.velocity.read.attach(1));
        blit(targets.velocity.write);
        targets.velocity.swap();

        // 6. Advect Velocity
        const advP = programs.advect;
        gl.useProgram(advP.program);
        gl.uniform2f(advP.uniforms.uTexelSize, targets.velocity.texelSizeX, targets.velocity.texelSizeY);
        gl.uniform1i(advP.uniforms.uVelocity, targets.velocity.read.attach(0));
        gl.uniform1i(advP.uniforms.uSource, targets.velocity.read.attach(0));
        gl.uniform1f(advP.uniforms.uDt, dt);
        gl.uniform1f(advP.uniforms.uDissipation, preset.velDissipation);
        blit(targets.velocity.write);
        targets.velocity.swap();

        // 7. Advect Nebula Dye (dissipates over 1.5 - 2s)
        gl.uniform2f(advP.uniforms.uTexelSize, targets.dye.texelSizeX, targets.dye.texelSizeY);
        gl.uniform1i(advP.uniforms.uVelocity, targets.velocity.read.attach(0));
        gl.uniform1i(advP.uniforms.uSource, targets.dye.read.attach(1));
        gl.uniform1f(advP.uniforms.uDt, dt);
        gl.uniform1f(advP.uniforms.uDissipation, preset.dissipation);
        blit(targets.dye.write);
        targets.dye.swap();
      } else if (!fluidSleeping) {
        clearFluidTargets();
        fluidSleeping = true;
      }

      // 8. Final Composite to Screen
      const compP = programs.composite;
      gl.useProgram(compP.program);
      gl.uniform1i(compP.uniforms.uDye, targets.dye.read.attach(0));
      gl.uniform1i(compP.uniforms.uVelocity, targets.velocity.read.attach(1));
      gl.uniform2f(compP.uniforms.uResolution, canvas.width, canvas.height);
      gl.uniform2f(compP.uniforms.uMouse, pointer.x, pointer.y);
      gl.uniform1f(compP.uniforms.uTime, simTime);
      gl.uniform1f(compP.uniforms.uHasWallpaper, hasWallpaper ? 1.0 : 0.0);
      gl.uniform1f(compP.uniforms.uMaxLuminance, preset.maxLuminance);
      gl.uniform1f(compP.uniforms.uStarDensity, preset.starDensity);
      gl.uniform3f(compP.uniforms.uStarTint, preset.starTint[0], preset.starTint[1], preset.starTint[2]);
      gl.uniform1f(compP.uniforms.uEffectMode, preset.mode || 0);
      gl.uniform1f(compP.uniforms.uIntensity, effectIntensity);
      const ripLoc = compP.uniforms["uRipples[0]"] || compP.uniforms.uRipples;
      if (ripLoc) gl.uniform4fv(ripLoc, rippleUniformBuf);
      blit(null);

      if (isActive()) {
        scheduleNextFrame(isIdle);
      }
    }

    function start() {
      if (!initGl()) return;
      if (!running) {
        running = true;
        windowBlurred = false;
        const preset = EFFECT_PRESETS[activePresetKey];
        if (preset && preset.colors) {
          wakeFluid(2.8);
          splat(0.32, 0.56, 0.06, 0.04, samplePresetColor(preset, 0.2));
          splat(0.68, 0.42, -0.05, 0.05, samplePresetColor(preset, 1.4));
          if (preset.mode === 1) {
            triggerRippleAt(0.55, 0.48, 0.75);
          }
        }
      }
      syncPlaybackState();
    }

    function clearCssSyncTimers() {
      while (cssSyncTimers.length) {
        clearTimeout(cssSyncTimers.pop());
      }
    }

    function syncVarsFromCss() {
      if (container && container !== document.body && container !== document.documentElement) return;
      try {
        const cs = getComputedStyle(document.documentElement);
        if (!explicitIntensity) {
          const rawInt = parseFloat(cs.getPropertyValue("--agy-fx-intensity"));
          if (Number.isFinite(rawInt) && rawInt >= 0.1 && rawInt <= 1.5) {
            effectIntensity = rawInt;
          }
        }
        if (!explicitHover) {
          const rawH = cs.getPropertyValue("--agy-fx-hover").trim();
          if (rawH === "0" || rawH === "1") interactHover = rawH !== "0";
        }
        if (!explicitClick) {
          const rawC = cs.getPropertyValue("--agy-fx-click").trim();
          if (rawC === "0" || rawC === "1") interactClick = rawC !== "0";
        }
      } catch {}
    }

    function destroy() {
      running = false;
      windowBlurred = false;
      fluidSleeping = true;
      deepSleeping = false;
      fluidActiveUntilWall = 0;
      lastDrawWall = 0;
      pausedAtWall = 0;
      clearDeepSleepTimer();
      clearCssSyncTimers();
      cancelScheduledFrame();
      unbindEvents();
      destroyFboTargets();
      if (gl && programs) {
        for (const p of Object.values(programs)) {
          gl.deleteProgram(p.program);
        }
        if (quadVbo) gl.deleteBuffer(quadVbo);
        if (quadVao) gl.deleteVertexArray(quadVao);
        programs = null;
      }
      if (canvas) {
        canvas.remove();
        canvas = null;
      }
      gl = null;
    }

    function setConfig(cfg = {}) {
      const nextKey = EFFECT_PRESETS[cfg.effect] ? cfg.effect : "none";
      const prevKey = activePresetKey;
      hasWallpaper = cfg.hasWallpaper !== false;
      clearCssSyncTimers();

      if (typeof cfg.intensity === "number" && Number.isFinite(cfg.intensity)) {
        explicitIntensity = true;
        effectIntensity = Math.max(0.1, Math.min(1.5, cfg.intensity));
      } else {
        explicitIntensity = false;
      }
      if (typeof cfg.interactHover === "boolean") {
        explicitHover = true;
        interactHover = cfg.interactHover;
      } else {
        explicitHover = false;
      }
      if (typeof cfg.interactClick === "boolean") {
        explicitClick = true;
        interactClick = cfg.interactClick;
      } else {
        explicitClick = false;
      }

      if (!explicitIntensity || !explicitHover || !explicitClick) {
        syncVarsFromCss();
        cssSyncTimers.push(setTimeout(syncVarsFromCss, 150));
        cssSyncTimers.push(setTimeout(syncVarsFromCss, 650));
        cssSyncTimers.push(setTimeout(syncVarsFromCss, 1500));
      }

      activePresetKey = nextKey;
      if (nextKey === "none") {
        destroy();
      } else {
        lastActivityWall = performance.now();
        lastDrawWall = 0;
        if (nextKey !== prevKey) {
          wakeFluid(2.8);
        }
        start();
        if (nextKey !== prevKey && EFFECT_PRESETS[nextKey] && EFFECT_PRESETS[nextKey].mode === 1 && running) {
          triggerRippleAt(0.55, 0.5, 0.75);
        }
      }
    }

    return {
      setConfig,
      destroy,
      status: () => ({
        running,
        paused: !isActive(),
        windowBlurred,
        fluidSleeping,
        deepSleeping,
        windowIdle: powerState.isIdle(),
        idleThrottled: running && isActive() && !pointer.moved && performance.now() >= fluidActiveUntilWall && (performance.now() - lastActivityWall > 3500),
        effect: activePresetKey,
        hasWallpaper,
        intensity: effectIntensity,
        interactHover,
        interactClick,
        hasGl: Boolean(gl),
      }),
    };
  }

  const defaultInstance = createInstance(null);
  window.__agyBgEffect = {
    PRESETS: EFFECT_PRESETS,
    setConfig: (cfg) => defaultInstance.setConfig(cfg),
    destroy: () => defaultInstance.destroy(),
    status: () => defaultInstance.status(),
    createInstance,
  };

  // ============================================================================
  // Composer Effects v2 (YDd 4-Tier Corner Engine + Physical Multi-Depth Top)
  // ============================================================================
  const COMPOSER_FX_META = {
    none: { label: "Tắt hiệu ứng (Tĩnh)", category: "mode" },
    "auto-seasonal": { label: "Tự động theo mùa", category: "mode" },
    "noel-frost": { label: "Đông & Noel", category: "event" },
    "tet-blossom": { label: "Tết & Xuân", category: "event" },
    "summer-tide": { label: "Mùa Hè & Biển Xanh", category: "event" },
    "autumn-leaves": { label: "Mùa Thu & Lá Rụng", category: "event" },
    "mid-autumn": { label: "Trung Thu", category: "event" },
    "halloween-mist": { label: "Halloween", category: "event" },
  };

  // Mùng 1 Tết & Rằm Trung Thu (2025-2035)
  const TET_DATES = [
    "2025-01-29", "2026-02-17", "2027-02-06", "2028-01-26", "2029-02-13",
    "2030-02-03", "2031-01-23", "2032-02-11", "2033-01-31", "2034-02-19",
    "2035-02-08",
  ];
  const MID_AUTUMN_DATES = [
    "2025-10-06", "2026-09-25", "2027-09-15", "2028-10-03", "2029-09-22",
    "2030-09-12", "2031-10-01", "2032-09-19", "2033-09-08", "2034-09-27",
    "2035-09-16",
  ];

  function toLocalDayMs(y, m, d) {
    return new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
  }

  function parseIsoLocalDayMs(str) {
    const parts = str.split("-").map(Number);
    return toLocalDayMs(parts[0], parts[1], parts[2]);
  }

  function resolveSeasonalEffect(dateInput) {
    const d = dateInput instanceof Date ? dateInput : dateInput ? new Date(dateInput) : new Date();
    if (Number.isNaN(d.getTime())) return "none";
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const todayMs = toLocalDayMs(year, month, day);
    const DAY_MS = 86400000;

    // 1. Tết & Xuân (-14d .. +12d quanh Mùng 1 Tết)
    for (let i = 0; i < TET_DATES.length; i++) {
      const tetMs = parseIsoLocalDayMs(TET_DATES[i]);
      const diff = Math.round((todayMs - tetMs) / DAY_MS);
      if (diff >= -14 && diff <= 12) return "tet-blossom";
    }

    // 2. Trung Thu (±10d quanh Rằm tháng 8 Âm lịch)
    for (let i = 0; i < MID_AUTUMN_DATES.length; i++) {
      const maMs = parseIsoLocalDayMs(MID_AUTUMN_DATES[i]);
      const diff = Math.round((todayMs - maMs) / DAY_MS);
      if (diff >= -10 && diff <= 10) return "mid-autumn";
    }

    // 3. Halloween (20/10 - 02/11)
    if ((month === 10 && day >= 20) || (month === 11 && day <= 2)) return "halloween-mist";

    // 4. Đông & Noel (01/12 - 05/01)
    if (month === 12 || (month === 1 && day <= 5)) return "noel-frost";

    // 5. Mùa Hè & Biển Xanh (01/05 - 31/08)
    if (month >= 5 && month <= 8) return "summer-tide";

    // 6. Mùa Thu & Lá Rụng (01/09 - 30/11, ngoài Trung Thu & Halloween)
    if (month >= 9 && month <= 11) return "autumn-leaves";

    return "none";
  }

  const cfxState = {
    modeKey: "auto-seasonal",
    resolvedKey: "none",
    intensity: 0.9,
    typing: true,
    corners: true,
    explicitEffect: false,
    explicitIntensity: false,
    explicitTyping: false,
    explicitCorners: false,
    instances: new Map(),
    obs: null,
    obsConnected: false,
    mountRaf: 0,
    cssTimers: [],
    reducedMotion: false,
  };

  try {
    const rmMq = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    cfxState.reducedMotion = Boolean(rmMq && rmMq.matches);
    if (rmMq && typeof rmMq.addEventListener === "function") {
      rmMq.addEventListener("change", (ev) => {
        cfxState.reducedMotion = Boolean(ev.matches);
        for (const inst of cfxState.instances.values()) inst.onConfigChange();
      });
    }
  } catch {}

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function mulberry32(seed) {
    let a = seed | 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isLightMode(cardEl) {
    try {
      if (cardEl && cardEl.closest && cardEl.closest(".theme-light")) return true;
      return Boolean(document.body && document.body.classList.contains("theme-light"));
    } catch {
      return false;
    }
  }

  function resolveComposerEffectKey(modeKey) {
    if (!modeKey || modeKey === "none") return "none";
    if (modeKey === "auto-seasonal") return resolveSeasonalEffect(new Date());
    return COMPOSER_FX_META[modeKey] ? modeKey : "auto-seasonal";
  }

  function updateRootComposerAttr() {
    try {
      if (cfxState.resolvedKey && cfxState.resolvedKey !== "none") {
        document.documentElement.setAttribute("data-agy-composer-fx-active", "1");
      } else {
        document.documentElement.removeAttribute("data-agy-composer-fx-active");
      }
    } catch {}
  }

  function syncComposerVarsFromCss() {
    try {
      const cs = getComputedStyle(document.documentElement);
      let changed = false;
      if (!cfxState.explicitEffect) {
        const rawFx = cs.getPropertyValue("--agy-composer-fx").replace(/["']/g, "").trim();
        if (rawFx) {
          const safeFx = COMPOSER_FX_META[rawFx] ? rawFx : "auto-seasonal";
          if (safeFx !== cfxState.modeKey) {
            cfxState.modeKey = safeFx;
            changed = true;
          }
        }
      }
      if (!cfxState.explicitIntensity) {
        const rawInt = parseFloat(cs.getPropertyValue("--agy-composer-fx-intensity"));
        if (Number.isFinite(rawInt)) {
          const clamped = Math.max(0.2, Math.min(1.5, rawInt));
          if (Math.abs(clamped - cfxState.intensity) > 0.001) {
            cfxState.intensity = clamped;
            changed = true;
          }
        }
      }
      if (!cfxState.explicitTyping) {
        const rawT = cs.getPropertyValue("--agy-composer-fx-typing").trim();
        if (rawT === "0" || rawT === "1") {
          const b = rawT !== "0";
          if (b !== cfxState.typing) {
            cfxState.typing = b;
            changed = true;
          }
        }
      }
      if (!cfxState.explicitCorners) {
        const rawC = cs.getPropertyValue("--agy-composer-fx-corners").trim();
        if (rawC === "0" || rawC === "1") {
          const b = rawC !== "0";
          if (b !== cfxState.corners) {
            cfxState.corners = b;
            changed = true;
          }
        }
      }
      const nextResolved = resolveComposerEffectKey(cfxState.modeKey);
      if (nextResolved !== cfxState.resolvedKey || changed) {
        cfxState.resolvedKey = nextResolved;
        updateRootComposerAttr();
        applyComposerEffectToAll();
      }
    } catch {}
  }

  function curveOffsetY(localX, width, radius) {
    if (radius <= 1) return 0;
    const r = Math.min(radius, width * 0.45);
    if (localX < r) {
      const d = r - localX;
      return r - Math.sqrt(Math.max(0, r * r - d * d));
    }
    const rightD = width - localX;
    if (rightD < r) {
      const d = r - rightD;
      return r - Math.sqrt(Math.max(0, r * r - d * d));
    }
    return 0;
  }

  // ---- LRU Caches for YDd 4-tier Corner Geometry ----
  const cornerSpeckCache = new Map();
  const cornerMotifCache = new Map();
  function lruGet(map, key) {
    const v = map.get(key);
    if (v !== undefined) { map.delete(key); map.set(key, v); }
    return v;
  }
  function lruSet(map, key, val) {
    if (map.size >= 16) {
      const first = map.keys().next().value;
      if (first !== undefined) map.delete(first);
    }
    map.set(key, val);
  }

  function getCornerGeometry(fxKey, seed, scale, radius) {
    const sKey = `${seed}:${scale.toFixed(3)}`;
    let specks = lruGet(cornerSpeckCache, sKey);
    if (!specks) {
      const maxD = 175 * scale;
      const rnd = mulberry32(seed);
      const count = Math.round(1200 * scale);
      specks = [];
      for (let i = 0; i < count; i++) {
        const dist = Math.pow(rnd(), 1.7) * maxD;
        const ang = (rnd() * Math.PI) / 2;
        const p = rnd();
        const big = rnd() < 0.08;
        specks.push({
          x: Math.cos(ang) * dist,
          y: Math.sin(ang) * dist,
          d: dist,
          baseAlpha: 0.05 + p * 0.3,
          size: big ? 1.4 : 0.8,
        });
      }
      lruSet(cornerSpeckCache, sKey, specks);
    }

    const mKey = `${fxKey}:${sKey}:${radius.toFixed(1)}`;
    let motif = lruGet(cornerMotifCache, mKey);
    if (!motif) {
      const rnd = mulberry32(seed + 99);
      const ferns = [];
      for (let h = radius - 2; h < 150 * scale; h += 9 + rnd() * 7) {
        ferns.push({ x: h, y: 0, a: Math.PI / 2 + (rnd() - 0.5) * 0.9, d: h });
      }
      for (let h = radius - 2; h < 84 * scale + 12; h += 9 + rnd() * 7) {
        ferns.push({ x: 0, y: h, a: (rnd() - 0.5) * 0.9, d: h * 1.7 });
      }
      for (let h = 0; h < 2; h++) {
        const k = Math.PI + ((h + 0.5) / 2) * (Math.PI / 2);
        ferns.push({
          x: radius + Math.cos(k) * radius,
          y: radius + Math.sin(k) * radius,
          a: k + Math.PI + (rnd() - 0.5) * 0.4,
          d: 30 * scale,
        });
      }
      const mappedFerns = ferns.map((m, idx) => {
        const near = 1 - clamp01(m.d / (150 * scale));
        const len = (5 + 24 * Math.pow(near, 1.3)) * Math.pow(scale, 0.5) * (0.6 + rnd() * 0.7);
        return {
          seed: seed * 13 + idx * 101,
          x: m.x,
          y: m.y,
          a: m.a,
          len,
          near,
          baseAlpha: 0.1 + 0.3 * near,
        };
      });

      // Condensation droplets & caustic arcs for summer-tide
      const drops = [];
      const dropCount = Math.max(4, Math.round(14 * scale));
      for (let i = 0; i < dropCount; i++) {
        const dDist = 10 + Math.pow(rnd(), 1.35) * (135 * scale);
        const ang = 0.08 + rnd() * (Math.PI / 2 - 0.16);
        drops.push({
          x: Math.cos(ang) * dDist,
          y: Math.sin(ang) * dDist,
          r: (1.5 + Math.pow(rnd(), 1.6) * 3.1) * Math.pow(scale, 0.45),
          near: 1 - clamp01(dDist / (145 * scale)),
        });
      }

      const caustics = [];
      const cCount = Math.max(3, Math.round(7 * scale));
      for (let i = 0; i < cCount; i++) {
        const rBase = (18 + i * 19) * scale;
        caustics.push({
          cx: rBase * (0.3 + rnd() * 0.6),
          cy: rBase * (0.2 + rnd() * 0.5),
          r: (18 + rnd() * 26) * scale,
          a0: rnd() * 1.4,
          a1: 0.7 + rnd() * 1.1,
        });
      }

      motif = { ferns: mappedFerns, drops, caustics };
      lruSet(cornerMotifCache, mKey, motif);
    }

    return { specks, ...motif };
  }

  // Recursive dendritic branch (faithful to Antigravity WDd)
  function drawDendriteBranch(ctx, seed, x0, y0, angle, len, depth, baseAlpha, reveal, opts) {
    if (reveal <= 0 || len < 2.5) return;
    const rnd = mulberry32(seed);
    const segs = Math.max(3, Math.round(len / 4.5));
    const stepLen = len / segs;
    let cx = x0;
    let cy = y0;
    let a = angle;

    for (let d = 1; d <= segs; d++) {
      a += (rnd() - 0.5) * (opts.jitter ?? 0.16);
      const t = d / segs;
      const tPrev = (d - 1) / segs;
      const wRand = rnd();
      const cRand = rnd();
      const nx = cx + Math.cos(a) * stepLen;
      const ny = cy + Math.sin(a) * stepLen;

      if (tPrev < reveal) {
        const segVis = clamp01((reveal - tPrev) * segs);
        ctx.globalAlpha = clamp01(baseAlpha * (1 - t * 0.7));
        ctx.lineWidth = Math.max(0.45, ((opts.baseWidth ?? 1.05) - depth * 0.28) * (1 - t * 0.45));
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (nx - cx) * segVis, cy + (ny - cy) * segVis);
        ctx.stroke();

        if (opts.tipColor && depth === 0 && d === segs && wRand < 0.55) {
          ctx.save();
          ctx.fillStyle = wRand < 0.28 ? opts.tipColor : (opts.tipColor2 || opts.tipColor);
          ctx.globalAlpha = clamp01(baseAlpha * 1.55 * reveal);
          ctx.beginPath();
          ctx.arc(nx, ny, 1.55 + cRand * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if ((depth < 1 || (depth < 2 && len > 13)) && d < segs && segVis >= 1) {
          const childLen = len * (opts.childScale ?? 0.36) * (1 - t * 0.8) * (0.7 + wRand * 0.6);
          const childReveal = clamp01(((reveal - t) / (1 - t + 0.001)) * 1.15);
          const nextSeed = (seed * 31 + d * 7) % 2147483000;
          const spread = opts.spread ?? 0.95;
          drawDendriteBranch(ctx, nextSeed + 1, nx, ny, a + spread, childLen, depth + 1, baseAlpha * 0.8, childReveal, opts);
          drawDendriteBranch(ctx, nextSeed + 2, nx, ny, a - spread, childLen * (0.6 + cRand * 0.6), depth + 1, baseAlpha * 0.8, childReveal, opts);
        }
      }
      cx = nx;
      cy = ny;
    }
  }

  const CORNER_PALETTES = {
    "noel-frost": {
      dark: { hazeRgb: "196,224,255", hazeA0: 0.13, hazeA1: 0.05, speckRgb: "230,242,255", speckScale: 1, motifRgb: "226,240,255", motifScale: 1, rimRgb: "235,246,255", rimA: 0.42 },
      light: { hazeRgb: "110,162,218", hazeA0: 0.14, hazeA1: 0.055, speckRgb: "74,128,188", speckScale: 0.85, motifRgb: "62,118,182", motifScale: 1.05, rimRgb: "92,152,216", rimA: 0.42 },
    },
    "tet-blossom": {
      dark: { hazeRgb: "245,158,11", hazeA0: 0.12, hazeA1: 0.045, speckRgb: "253,224,71", speckScale: 0.95, motifRgb: "251,191,36", motifScale: 0.92, rimRgb: "253,224,71", rimA: 0.42 },
      light: { hazeRgb: "217,119,6", hazeA0: 0.12, hazeA1: 0.045, speckRgb: "185,28,28", speckScale: 0.85, motifRgb: "146,64,14", motifScale: 0.95, rimRgb: "217,119,6", rimA: 0.42 },
    },
    "summer-tide": {
      dark: { hazeRgb: "56,189,248", hazeA0: 0.13, hazeA1: 0.05, speckRgb: "186,230,253", speckScale: 0.95, motifRgb: "125,211,252", motifScale: 1, rimRgb: "165,243,252", rimA: 0.44 },
      light: { hazeRgb: "14,165,233", hazeA0: 0.13, hazeA1: 0.05, speckRgb: "2,132,199", speckScale: 0.9, motifRgb: "14,116,144", motifScale: 1.02, rimRgb: "56,189,248", rimA: 0.45 },
    },
    "autumn-leaves": {
      dark: { hazeRgb: "234,88,12", hazeA0: 0.12, hazeA1: 0.045, speckRgb: "253,186,116", speckScale: 0.92, motifRgb: "245,158,11", motifScale: 0.95, rimRgb: "251,146,60", rimA: 0.42 },
      light: { hazeRgb: "194,65,12", hazeA0: 0.12, hazeA1: 0.045, speckRgb: "180,83,9", speckScale: 0.85, motifRgb: "154,52,18", motifScale: 0.98, rimRgb: "234,88,12", rimA: 0.42 },
    },
    "mid-autumn": {
      dark: { hazeRgb: "253,224,71", hazeA0: 0.11, hazeA1: 0.04, speckRgb: "254,240,138", speckScale: 0.95, motifRgb: "253,230,138", motifScale: 0.88, rimRgb: "254,249,195", rimA: 0.38 },
      light: { hazeRgb: "217,119,6", hazeA0: 0.11, hazeA1: 0.04, speckRgb: "180,83,9", speckScale: 0.85, motifRgb: "161,98,7", motifScale: 0.92, rimRgb: "217,119,6", rimA: 0.38 },
    },
    "halloween-mist": {
      dark: { hazeRgb: "168,85,247", hazeA0: 0.13, hazeA1: 0.05, speckRgb: "216,180,254", speckScale: 0.92, motifRgb: "216,180,254", motifScale: 1, rimRgb: "192,132,252", rimA: 0.38 },
      light: { hazeRgb: "126,34,206", hazeA0: 0.13, hazeA1: 0.05, speckRgb: "107,33,168", speckScale: 0.88, motifRgb: "88,28,135", motifScale: 1.05, rimRgb: "147,51,234", rimA: 0.38 },
    },
  };

  function drawCornerCluster(ctx, fxKey, ox, oy, sx, sy, scale, seed, grow, radius, pal, intensity) {
    const reach = 175 * scale * (0.25 + 0.75 * grow);
    if (reach <= 1) return;
    const rad = Math.max(1, Math.min(radius, reach));
    const geom = getCornerGeometry(fxKey, seed, scale, rad);
    const k = clamp01(grow * clamp01(intensity));

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(sx, sy);

    // Tier 1: Soft optical haze
    const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    haze.addColorStop(0, `rgba(${pal.hazeRgb},${(pal.hazeA0 * k).toFixed(4)})`);
    haze.addColorStop(0.45, `rgba(${pal.hazeRgb},${(pal.hazeA1 * k).toFixed(4)})`);
    haze.addColorStop(1, `rgba(${pal.hazeRgb},0)`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, reach, reach);

    // Tier 2: ~1200 pow-distributed micro-specks in 8 opacity buckets
    const speckCap = 0.35 * pal.speckScale * k;
    if (speckCap > 0.002) {
      const bins = [[], [], [], [], [], [], [], []];
      for (let i = 0; i < geom.specks.length; i++) {
        const sp = geom.specks[i];
        if (sp.d > reach) continue;
        const idx = Math.min(7, Math.floor(((1 - sp.d / reach) * sp.baseAlpha * pal.speckScale * k / speckCap) * 8));
        if (idx >= 0) bins[idx].push(sp);
      }
      ctx.fillStyle = `rgb(${pal.speckRgb})`;
      for (let b = 0; b < 8; b++) {
        const arr = bins[b];
        if (!arr.length) continue;
        ctx.globalAlpha = clamp01(((b + 0.5) / 8) * speckCap);
        for (let i = 0; i < arr.length; i++) {
          const sp = arr[i];
          ctx.fillRect(sp.x, sp.y, sp.size, sp.size);
        }
      }
    }

    // Tier 3: Theme-specific procedural crystallization / optical caustics / ink twigs / web
    if (fxKey === "noel-frost") {
      ctx.strokeStyle = `rgb(${pal.motifRgb})`;
      for (let i = 0; i < geom.ferns.length; i++) {
        const f = geom.ferns[i];
        drawDendriteBranch(ctx, f.seed, f.x, f.y, f.a, f.len, 0, f.baseAlpha * pal.motifScale, clamp01(k * 1.7 - (1 - f.near) * 0.7), { spread: 0.95, jitter: 0.16, childScale: 0.36 });
      }
    } else if (fxKey === "tet-blossom") {
      ctx.strokeStyle = "rgba(120, 53, 15, 0.72)";
      const budA = "#facc15";
      const budB = "#fb7185";
      for (let i = 0; i < geom.ferns.length; i += 2) {
        const f = geom.ferns[i];
        drawDendriteBranch(ctx, f.seed, f.x, f.y, f.a, f.len * 1.18, 0, f.baseAlpha * pal.motifScale, clamp01(k * 1.65 - (1 - f.near) * 0.65), {
          spread: 0.62,
          jitter: 0.24,
          baseWidth: 1.15,
          childScale: 0.44,
          tipColor: budA,
          tipColor2: budB,
        });
      }
    } else if (fxKey === "autumn-leaves") {
      ctx.strokeStyle = "rgba(120, 53, 15, 0.7)";
      for (let i = 0; i < geom.ferns.length; i += 2) {
        const f = geom.ferns[i];
        drawDendriteBranch(ctx, f.seed, f.x, f.y, f.a, f.len * 1.12, 0, f.baseAlpha * pal.motifScale, clamp01(k * 1.65 - (1 - f.near) * 0.65), {
          spread: 0.68,
          jitter: 0.22,
          baseWidth: 1.1,
          childScale: 0.42,
          tipColor: "#f59e0b",
          tipColor2: "#dc2626",
        });
      }
    } else if (fxKey === "summer-tide") {
      // Optical caustic light filaments
      ctx.strokeStyle = `rgb(${pal.motifRgb})`;
      ctx.lineWidth = 0.85;
      for (let i = 0; i < geom.caustics.length; i++) {
        const c = geom.caustics[i];
        if (c.r > reach) continue;
        ctx.globalAlpha = clamp01(0.16 * pal.motifScale * k);
        ctx.beginPath();
        ctx.arc(c.cx, c.cy, c.r, c.a0, c.a0 + c.a1);
        ctx.stroke();
      }
      // Realistic sea-spray condensation droplets clinging to glass
      for (let i = 0; i < geom.drops.length; i++) {
        const dr = geom.drops[i];
        if (Math.hypot(dr.x, dr.y) > reach * 0.86) continue;
        const dA = clamp01((0.35 + 0.48 * dr.near) * k);
        // Subtle shadow meniscus
        ctx.globalAlpha = dA * 0.28;
        ctx.strokeStyle = "rgba(12, 74, 110, 0.75)";
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(dr.x, dr.y, dr.r, 0, Math.PI * 2);
        ctx.stroke();
        // Translucent aqua body
        ctx.globalAlpha = dA * 0.22;
        ctx.fillStyle = `rgb(${pal.motifRgb})`;
        ctx.fill();
        // Bottom bright refraction arc
        ctx.globalAlpha = dA * 0.68;
        ctx.strokeStyle = "rgba(224, 247, 255, 0.9)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(dr.x, dr.y, Math.max(0.5, dr.r - 0.5), 0.25, Math.PI - 0.25);
        ctx.stroke();
        // Specular glint
        ctx.globalAlpha = dA * 0.9;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(dr.x - dr.r * 0.42, dr.y - dr.r * 0.42, 1.1, 1.1);
      }
    } else if (fxKey === "mid-autumn") {
      // Flowing wispy silk cloud curves
      ctx.strokeStyle = `rgb(${pal.motifRgb})`;
      for (let i = 0; i < geom.caustics.length; i++) {
        const c = geom.caustics[i];
        if (c.r > reach) continue;
        ctx.globalAlpha = clamp01(0.18 * pal.motifScale * k);
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.arc(c.cx * 0.7, c.cy * 0.7, c.r * 0.85, c.a0, c.a0 + c.a1 * 0.8);
        ctx.stroke();
      }
    } else if (fxKey === "halloween-mist") {
      // Fine asymmetric radial & curved web strands + bramble tendrils
      ctx.strokeStyle = `rgb(${pal.motifRgb})`;
      const spokes = 6;
      const webReach = Math.min(reach * 0.72, 108 * scale);
      ctx.lineWidth = 0.65;
      for (let s = 0; s <= spokes; s++) {
        const ang = 0.04 + (s / spokes) * (Math.PI / 2 - 0.08);
        ctx.globalAlpha = clamp01(0.26 * pal.motifScale * k);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * webReach, Math.sin(ang) * webReach);
        ctx.stroke();
      }
      for (const ringFrac of [0.24, 0.44, 0.66, 0.88]) {
        const rr = webReach * ringFrac;
        ctx.globalAlpha = clamp01((0.3 - ringFrac * 0.14) * pal.motifScale * k);
        ctx.beginPath();
        for (let s = 0; s <= spokes; s++) {
          const ang = 0.04 + (s / spokes) * (Math.PI / 2 - 0.08);
          const px = Math.cos(ang) * rr;
          const py = Math.sin(ang) * rr;
          if (s === 0) ctx.moveTo(px, py);
          else {
            const pAng = 0.04 + ((s - 0.5) / spokes) * (Math.PI / 2 - 0.08);
            ctx.quadraticCurveTo(Math.cos(pAng) * rr * 0.84, Math.sin(pAng) * rr * 0.84, px, py);
          }
        }
        ctx.stroke();
      }
      // Subtle gnarled bramble edge shoots
      for (let i = 0; i < geom.ferns.length; i += 3) {
        const f = geom.ferns[i];
        drawDendriteBranch(ctx, f.seed, f.x, f.y, f.a, f.len * 0.85, 0, f.baseAlpha * 0.8 * pal.motifScale, clamp01(k * 1.5 - (1 - f.near) * 0.6), { spread: 0.78, jitter: 0.3, baseWidth: 0.85, childScale: 0.38 });
      }
    }

    // Tier 4: 1px precision corner rim highlight hugging border-radius
    ctx.globalAlpha = 1;
    const rim = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * 0.9);
    rim.addColorStop(0, `rgba(${pal.rimRgb},${(pal.rimA * k).toFixed(4)})`);
    rim.addColorStop(1, `rgba(${pal.rimRgb},0)`);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(reach, 0.5);
    ctx.lineTo(rad, 0.5);
    ctx.arc(rad, rad, Math.max(0.5, rad - 0.5), -Math.PI / 2, Math.PI, true);
    ctx.lineTo(0.5, reach);
    ctx.stroke();

    ctx.restore();
  }

  // ---- Pre-rendered radial glow sprites (replace per-particle createRadialGradient each frame) ----
  const glowSpriteCache = new Map();
  function getGlowSprite(stops) {
    const key = stops.join("|");
    let spr = glowSpriteCache.get(key);
    if (spr) return spr;
    const S = 64;
    spr = document.createElement("canvas");
    spr.width = S;
    spr.height = S;
    const g2 = spr.getContext("2d");
    if (g2) {
      const g = g2.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]);
      g2.fillStyle = g;
      g2.fillRect(0, 0, S, S);
    }
    if (glowSpriteCache.size >= 32) glowSpriteCache.delete(glowSpriteCache.keys().next().value);
    glowSpriteCache.set(key, spr);
    return spr;
  }
  function drawGlowSprite(ctx, spr, x, y, radius, alpha) {
    if (!(alpha > 0.01) || !(radius > 0)) return;
    ctx.globalAlpha = clamp01(alpha);
    ctx.drawImage(spr, x - radius, y - radius, radius * 2, radius * 2);
  }
  const LANTERN_HALO_STOPS = [0, "rgba(255, 214, 120, 0.42)", 0.5, "rgba(251, 146, 60, 0.14)", 1, "rgba(251, 146, 60, 0)"];
  const MOON_HALO_DARK = getGlowSprite([0, "rgba(254, 249, 195, 0.44)", 0.28, "rgba(253, 224, 71, 0.16)", 1, "rgba(253, 224, 71, 0)"]);
  const MOON_HALO_LIGHT = getGlowSprite([0, "rgba(251, 191, 36, 0.42)", 0.28, "rgba(245, 158, 11, 0.20)", 1, "rgba(253, 224, 71, 0)"]);
  const MIST_SPRITE_A = getGlowSprite([0, "rgba(249, 115, 22, 1)", 1, "rgba(249, 115, 22, 0)"]);
  const MIST_SPRITE_B = getGlowSprite([0, "rgba(147, 51, 234, 1)", 1, "rgba(147, 51, 234, 0)"]);
  const BOKEH_SPRITE_LIGHT = getGlowSprite([0, "rgba(14, 165, 233, 0.65)", 1, "rgba(56, 189, 248, 0)"]);
  const BOKEH_SPRITE_DARK = getGlowSprite([0, "rgba(224, 247, 255, 0.8)", 1, "rgba(56, 189, 248, 0)"]);
  const EMBER_ORANGE_SPRITE = getGlowSprite([0, "#ffffff", 0.35, "#fb923c", 1, "rgba(0,0,0,0)"]);
  const EMBER_VIOLET_SPRITE = getGlowSprite([0, "#ffffff", 0.35, "#c084fc", 1, "rgba(0,0,0,0)"]);
  const MA_GOLD_SPRITE = getGlowSprite([0, "#fef9c3", 0.35, "#fbbf24", 1, "rgba(0,0,0,0)"]);
  const MA_AMBER_SPRITE = getGlowSprite([0, "#fef9c3", 0.35, "#f59e0b", 1, "rgba(0,0,0,0)"]);

  // ---- Pre-rendered offscreen Petal & Autumn Leaf Sprites (zero gradients/curves per frame) ----
  const petalSpriteCache = new Map();
  function getPetalSprite(colA, colB) {
    const key = `${colA}|${colB}`;
    let spr = petalSpriteCache.get(key);
    if (spr) return spr;
    const S = 32;
    spr = document.createElement("canvas");
    spr.width = S;
    spr.height = S;
    const pctx = spr.getContext("2d");
    if (pctx) {
      const len = 24;
      pctx.translate(S / 2, S / 2);
      const g = pctx.createLinearGradient(0, -len * 0.6, 0, len * 0.6);
      g.addColorStop(0, colA);
      g.addColorStop(1, colB);
      pctx.fillStyle = g;
      pctx.beginPath();
      pctx.moveTo(0, -len * 0.55);
      pctx.bezierCurveTo(len * 0.62, -len * 0.42, len * 0.58, len * 0.36, 0, len * 0.55);
      pctx.bezierCurveTo(-len * 0.44, len * 0.28, -len * 0.38, -len * 0.36, 0, -len * 0.55);
      pctx.closePath();
      pctx.fill();
    }
    if (petalSpriteCache.size >= 16) petalSpriteCache.delete(petalSpriteCache.keys().next().value);
    petalSpriteCache.set(key, spr);
    return spr;
  }

  function drawTumblingPetal(ctx, x, y, len, rot, pitch, colA, colB, alpha) {
    if (!(alpha > 0.01) || !(len > 0.2)) return;
    const pitchScale = 0.22 + 0.78 * Math.abs(Math.cos(pitch));
    const half = (len / 24) * 16;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, pitchScale);
    ctx.globalAlpha = clamp01(alpha);
    ctx.drawImage(getPetalSprite(colA, colB), -half, -half, half * 2, half * 2);
    ctx.restore();
  }

  const AUTUMN_LEAF_PALETTES = [
    ["#fde047", "#d97706", "rgba(120,53,15,0.45)"],
    ["#fdba74", "#ea580c", "rgba(124,45,18,0.45)"],
    ["#fca5a5", "#dc2626", "rgba(127,29,29,0.45)"],
    ["#fef08a", "#eab308", "rgba(133,77,14,0.4)"],
  ];
  const leafSpriteCache = new Map();
  function getLeafSprite(paletteIdx) {
    const idx = Math.abs(paletteIdx | 0) % AUTUMN_LEAF_PALETTES.length;
    let spr = leafSpriteCache.get(idx);
    if (spr) return spr;
    const [colA, colB, vein] = AUTUMN_LEAF_PALETTES[idx];
    const S = 36;
    spr = document.createElement("canvas");
    spr.width = S;
    spr.height = S;
    const lctx = spr.getContext("2d");
    if (lctx) {
      lctx.translate(S / 2, S / 2);
      const r = 13;
      const g = lctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, colA);
      g.addColorStop(1, colB);
      lctx.fillStyle = g;
      lctx.beginPath();
      // Crisp 3-lobed autumn leaf silhouette + stem
      lctx.moveTo(0, -r);
      lctx.quadraticCurveTo(r * 0.34, -r * 0.45, r * 0.88, -r * 0.25);
      lctx.quadraticCurveTo(r * 0.62, r * 0.22, r * 0.32, r * 0.46);
      lctx.lineTo(0, r * 0.72);
      lctx.lineTo(-r * 0.32, r * 0.46);
      lctx.quadraticCurveTo(-r * 0.62, r * 0.22, -r * 0.88, -r * 0.25);
      lctx.quadraticCurveTo(-r * 0.34, -r * 0.45, 0, -r);
      lctx.closePath();
      lctx.fill();
      lctx.strokeStyle = vein;
      lctx.lineWidth = 1;
      lctx.lineCap = "round";
      lctx.beginPath();
      lctx.moveTo(0, r * 0.96);
      lctx.lineTo(0, -r * 0.62);
      lctx.moveTo(0, r * 0.14);
      lctx.lineTo(r * 0.45, -r * 0.14);
      lctx.moveTo(0, r * 0.14);
      lctx.lineTo(-r * 0.45, -r * 0.14);
      lctx.stroke();
    }
    leafSpriteCache.set(idx, spr);
    return spr;
  }

  function drawAutumnLeaf(ctx, x, y, len, rot, pitch, paletteIdx, alpha) {
    if (!(alpha > 0.01) || !(len > 0.2)) return;
    const pitchScale = 0.28 + 0.72 * Math.abs(Math.cos(pitch));
    const half = (len / 13) * 18;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, pitchScale);
    ctx.globalAlpha = clamp01(alpha);
    ctx.drawImage(getLeafSprite(paletteIdx), -half, -half, half * 2, half * 2);
    ctx.restore();
  }

  function drawSkyLanternMini(ctx, x, y, s, sway, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.globalAlpha = clamp01(alpha);
    // Warm soft halo (cached sprite)
    const hr = s * 2.4;
    if (hr > 0) ctx.drawImage(getGlowSprite(LANTERN_HALO_STOPS), -hr, -hr, hr * 2, hr * 2);
    // Paper lantern trapezoid
    ctx.fillStyle = "rgba(251, 146, 60, 0.85)";
    ctx.beginPath();
    ctx.moveTo(-s * 0.46, -s * 0.68);
    ctx.lineTo(s * 0.46, -s * 0.68);
    ctx.lineTo(s * 0.32, s * 0.52);
    ctx.lineTo(-s * 0.32, s * 0.52);
    ctx.closePath();
    ctx.fill();
    // Candle core
    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.arc(0, s * 0.32, Math.max(0.8, s * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSilhouetteBat(ctx, x, y, s, flap, color, alpha) {
    const wy = Math.sin(flap) * s * 0.42;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = clamp01(alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.14);
    ctx.quadraticCurveTo(s * 0.48, -s * 0.7 + wy, s, -s * 0.14 + wy);
    ctx.quadraticCurveTo(s * 0.62, s * 0.14, s * 0.34, s * 0.22);
    ctx.lineTo(0, s * 0.35);
    ctx.lineTo(-s * 0.34, s * 0.22);
    ctx.quadraticCurveTo(-s * 0.62, s * 0.14, -s, -s * 0.14 + wy);
    ctx.quadraticCurveTo(-s * 0.48, -s * 0.7 + wy, 0, -s * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function createComposerFxInstance(cardEl) {
    const PAD_X = 18;
    const TOP_H = 124;
    const RIM_Y = 98;

    const topWrap = document.createElement("div");
    topWrap.setAttribute("data-agy-cfx-top", "1");
    topWrap.style.cssText =
      `position:absolute;left:-${PAD_X}px;top:-${RIM_Y}px;width:calc(100% + ${PAD_X * 2}px);height:${TOP_H}px;pointer-events:none;z-index:4;overflow:visible;`;
    const topCanvas = document.createElement("canvas");
    topCanvas.setAttribute("aria-hidden", "true");
    topCanvas.style.cssText = "display:block;width:100%;height:100%;pointer-events:none;";
    topWrap.appendChild(topCanvas);

    const innerWrap = document.createElement("div");
    innerWrap.setAttribute("data-agy-cfx-inner", "1");
    innerWrap.style.cssText =
      "position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:2;";
    const innerCanvas = document.createElement("canvas");
    innerCanvas.setAttribute("aria-hidden", "true");
    innerCanvas.style.cssText = "display:block;width:100%;height:100%;pointer-events:none;";
    innerWrap.appendChild(innerCanvas);

    try {
      const cardCs = getComputedStyle(cardEl);
      if (cardCs.position === "static") cardEl.style.position = "relative";
      if (cardCs.overflow === "hidden") cardEl.style.overflow = "visible";
    } catch {}

    cardEl.appendChild(innerWrap);
    cardEl.appendChild(topWrap);

    const topCtx = topCanvas.getContext("2d");
    const innerCtx = innerCanvas.getContext("2d");

    let cardW = 0;
    let cardH = 0;
    let topRadius = 18;
    let botRadius = 18;
    let ridge = new Float32Array(0);
    let cornerCurve = new Float32Array(0);
    let ridgePath = null;
    let ridgeDirty = true;
    let ambientParticles = [];
    let burstParticles = [];
    let rafId = 0;
    let lastTick = 0;
    let inView = true;
    let dead = false;
    let currentFxKey = "";
    let lastTypeBurstAt = 0;
    let textLen = 0;
    let cornerGrow = cfxState.reducedMotion ? 1 : 0;
    let targetCornerGrow = 1;
    let activeUntil = 0;
    let rimImpulse = 0;
    let lightCache = false;
    let lightCheckedAt = -1e9;
    let settledItems = [];
    let surfaceBuild = 0.58;
    let seededInitialPile = false;
    const decorGradCache = new Map();
    function decorGrad(key, builder) {
      let g = decorGradCache.get(key);
      if (g) return g;
      g = builder();
      if (decorGradCache.size >= 16) decorGradCache.delete(decorGradCache.keys().next().value);
      decorGradCache.set(key, g);
      return g;
    }
    function curveAt(x) {
      const k = x | 0;
      if (cornerCurve.length === cardW && k >= 0 && k < cardW) return cornerCurve[k];
      return curveOffsetY(x, cardW, topRadius);
    }

    function seedSettledItems(fxKey) {
      if (cardW <= 24) return;
      seededInitialPile = true;
      if (fxKey !== "autumn-leaves" && fxKey !== "tet-blossom") return;
      const span = Math.max(20, cardW - 36);
      const count = 12;
      for (let i = 0; i < count; i++) {
        const lx = 18 + ((i + 0.2 + Math.random() * 0.6) / count) * span;
        settledItems.push({
          lx,
          yOff: 0.9 + (i % 3) * 0.85 + Math.random() * 0.6,
          r: fxKey === "autumn-leaves" ? 3.1 + Math.random() * 1.9 : 2.5 + Math.random() * 1.8,
          rot: (Math.random() - 0.5) * 0.9,
          pitch: 0.45 + Math.random() * 0.65,
          kind: Math.floor(Math.random() * 4),
          alpha: 0.72 + Math.random() * 0.24,
        });
      }
    }

    function landParticleOnRim(lx, r, kind, maxItems) {
      let near = 0;
      for (let i = 0; i < settledItems.length; i++) {
        if (Math.abs(settledItems[i].lx - lx) < 13) near++;
      }
      const item = {
        lx,
        yOff: Math.min(3.8, 0.8 + near * 0.65 + Math.random() * 0.55),
        r: Math.max(2.2, Math.min(4.8, r)),
        rot: (Math.random() - 0.5) * 0.95,
        pitch: 0.45 + Math.random() * 0.65,
        kind,
        alpha: 0.75 + Math.random() * 0.22,
      };
      if (settledItems.length >= maxItems) settledItems.shift();
      settledItems.push(item);
    }

    function computeTargetCornerGrow(len) {
      return 1 - Math.min(1, len / 24) * 0.92;
    }

    function rebuildSnowGeometry() {
      const len = Math.max(2, cardW);
      ridge = new Float32Array(len);
      cornerCurve = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        const edgeFade = clamp01((Math.min(i, len - 1 - i) - 10) / 18);
        const w = 1.4 + 0.9 * Math.sin(i * 0.045 + 1) + 0.55 * Math.sin(i * 0.13 + 4) + 0.32 * Math.sin(i * 0.31);
        ridge[i] = Math.max(0.28, w) * edgeFade;
        cornerCurve[i] = curveOffsetY(i, len, topRadius);
      }
      ridgePath = null;
      ridgeDirty = true;
    }

    function measure() {
      if (dead || !cardEl.isConnected) return;
      const rect = cardEl.getBoundingClientRect();
      const nw = Math.max(0, Math.round(rect.width));
      const nh = Math.max(0, Math.round(rect.height));
      if (nw <= 0 || nh <= 0) return;
      try {
        const cs = getComputedStyle(cardEl);
        const prevTopRadius = topRadius;
        topRadius = parseFloat(cs.borderTopLeftRadius) || 18;
        botRadius = parseFloat(cs.borderBottomLeftRadius) || topRadius;
        if (Math.abs(prevTopRadius - topRadius) > 0.5 && cardW > 0) rebuildSnowGeometry();
      } catch {}

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = nw + PAD_X * 2;
      const targetTopW = Math.round(tw * dpr);
      const targetTopH = Math.round(TOP_H * dpr);
      const targetInnerW = Math.round(nw * dpr);
      const targetInnerH = Math.round(nh * dpr);
      if (nw !== cardW || topCanvas.width !== targetTopW || topCanvas.height !== targetTopH) {
        cardW = nw;
        topCanvas.width = targetTopW;
        topCanvas.height = targetTopH;
        decorGradCache.clear();
        if (topCtx) topCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (ridge.length !== Math.max(2, nw)) rebuildSnowGeometry();
        if (!seededInitialPile && (currentFxKey === "autumn-leaves" || currentFxKey === "tet-blossom")) {
          seedSettledItems(currentFxKey);
        }
      }
      if (nh !== cardH || innerCanvas.width !== targetInnerW || innerCanvas.height !== targetInnerH) {
        cardH = nh;
        innerCanvas.width = targetInnerW;
        innerCanvas.height = targetInnerH;
        if (innerCtx) innerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    function spawnAmbientParticle(p, fxKey, fromEdge) {
      const totalW = Math.max(120, cardW + PAD_X * 2);
      p = p || {};
      const depth = 0.3 + Math.random() * 0.7;
      p.depth = depth;
      p.x = Math.random() * totalW;
      p.ph = Math.random() * Math.PI * 2;
      p.sw = 0.7 + Math.random() * 1.2;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * 1.9;
      p.pitch = Math.random() * Math.PI * 2;
      p.vpitch = 1.6 + Math.random() * 2.2;
      p.kind = Math.floor(Math.random() * 4);

      if (fxKey === "noel-frost") {
        p.y = fromEdge ? -4 : Math.random() * (RIM_Y - 2);
        p.vy = (11 + Math.random() * 14) * (0.65 + depth * 0.55);
        p.vx = (Math.random() - 0.5) * 4;
        p.r = 0.65 + depth * 1.15;
        p.a = 0.28 + depth * 0.54;
      } else if (fxKey === "tet-blossom") {
        p.y = fromEdge ? -6 : Math.random() * (RIM_Y - 4);
        p.vy = (12 + Math.random() * 13) * (0.65 + depth * 0.5);
        p.vx = 5 + Math.random() * 8;
        p.r = 2.6 + depth * 2.6;
        p.a = 0.38 + depth * 0.52;
      } else if (fxKey === "autumn-leaves") {
        p.y = fromEdge ? -6 : Math.random() * (RIM_Y - 4);
        p.vy = (13 + Math.random() * 14) * (0.65 + depth * 0.5);
        p.vx = 4 + (Math.random() - 0.5) * 10;
        p.r = 3.2 + depth * 2.6;
        p.a = 0.48 + depth * 0.44;
      } else if (fxKey === "summer-tide") {
        // Fine sunlit sea-spray & floating bokeh sparkles near the wave crest
        p.y = fromEdge ? RIM_Y - 2 : 24 + Math.random() * (RIM_Y - 24);
        p.vy = -(5 + Math.random() * 8) * (0.7 + depth * 0.45);
        p.vx = 6 + Math.random() * 8;
        p.r = 0.9 + depth * 1.8;
        p.a = 0.25 + depth * 0.5;
      } else if (fxKey === "mid-autumn") {
        p.y = fromEdge ? RIM_Y - 2 : Math.random() * RIM_Y;
        p.vy = -(8 + Math.random() * 11) * (0.65 + depth * 0.5);
        p.vx = 2.5 + (Math.random() - 0.5) * 4;
        p.r = 2.6 + depth * 3.0;
        p.a = 0.35 + depth * 0.55;
      } else {
        // halloween-mist: drifting ember motes + wisps
        p.y = fromEdge ? RIM_Y - 3 : 20 + Math.random() * (RIM_Y - 20);
        p.vy = -(7 + Math.random() * 9) * (0.6 + depth * 0.5);
        p.vx = (Math.random() - 0.5) * 8;
        p.r = 0.8 + depth * 1.5;
        p.a = 0.3 + depth * 0.52;
      }
      return p;
    }

    function resetParticlesForEffect(fxKey) {
      currentFxKey = fxKey;
      ambientParticles = [];
      burstParticles = [];
      settledItems = [];
      surfaceBuild = 0.58;
      seededInitialPile = false;
      if (!fxKey || fxKey === "none") return;
      const count =
        fxKey === "noel-frost" ? 32
        : fxKey === "tet-blossom" ? 20
        : fxKey === "autumn-leaves" ? 20
        : fxKey === "summer-tide" ? 20
        : fxKey === "mid-autumn" ? 16
        : 22;
      for (let i = 0; i < count; i++) {
        ambientParticles.push(spawnAmbientParticle({}, fxKey, false));
      }
      rebuildSnowGeometry();
      seedSettledItems(fxKey);
    }

    function spawnBurst(kind) {
      if (dead || currentFxKey === "none" || cfxState.reducedMotion) return;
      if (kind === "type" && !cfxState.typing) return;
      const len = Math.max(24, cardW || 240);
      const isSend = kind === "send";
      activeUntil = Math.max(activeUntil, performance.now() + (isSend ? 1850 : 900));

      const pushRimParticle = (opts) => {
        if (burstParticles.length >= 84) return;
        const rx = opts.rx !== undefined ? opts.rx : (12 + Math.random() * Math.max(8, len - 24));
        const surfY = RIM_Y + curveAt(rx);
        burstParticles.push({
          x: PAD_X + rx,
          y: surfY - (opts.yOff ?? 2),
          vx: opts.vx,
          vy: opts.vy,
          life: 0,
          max: opts.max,
          r: opts.r,
          rot: opts.rot ?? Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 5.0,
          pitch: opts.pitch ?? Math.random() * Math.PI,
          vpitch: 4 + Math.random() * 4,
          shape: opts.shape || "dot",
          streak: Boolean(opts.streak),
          drag: opts.drag ?? 0.3,
          gravity: opts.gravity ?? 72,
          kind: opts.kind ?? 0,
        });
      };

      if (currentFxKey === "noel-frost") {
        if (ridge.length > 16) {
          const keep = isSend ? 0.04 : 0.76;
          for (let i = 0; i < ridge.length; i++) ridge[i] *= keep;
          ridgeDirty = true;
        }
        const count = isSend ? 24 : 6;
        for (let i = 0; i < count; i++) {
          let rx = 12 + Math.random() * Math.max(8, len - 24);
          if (ridge.length > 24) {
            for (let s = 0; s < 2; s++) {
              const cand = 12 + Math.random() * Math.max(8, len - 24);
              if (ridge[cand | 0] > ridge[rx | 0]) rx = cand;
            }
          }
          pushRimParticle({
            rx,
            yOff: 2,
            vx: (Math.random() - 0.5) * (isSend ? 64 : 48),
            vy: -(isSend ? 18 + Math.random() * 46 : 12 + Math.random() * 30),
            max: isSend ? 0.75 + Math.random() * 0.6 : 0.62 + Math.random() * 0.53,
            r: 0.75 + Math.random() * 0.9,
            shape: "dot",
            drag: 0.22,
            gravity: 72,
            kind: i % 2,
          });
        }
      } else if (currentFxKey === "autumn-leaves") {
        const takeCount = isSend ? settledItems.length : Math.min(4, settledItems.length);
        for (let i = 0; i < takeCount; i++) {
          const idx = isSend ? 0 : Math.floor(Math.random() * settledItems.length);
          const it = settledItems.splice(idx, 1)[0];
          if (!it) break;
          pushRimParticle({
            rx: it.lx,
            yOff: it.yOff,
            vx: (Math.random() - 0.5) * (isSend ? 84 : 56),
            vy: -(isSend ? 24 + Math.random() * 46 : 16 + Math.random() * 34),
            max: isSend ? 0.85 + Math.random() * 0.5 : 0.72 + Math.random() * 0.45,
            r: it.r,
            rot: it.rot,
            pitch: it.pitch,
            shape: "leaf",
            drag: isSend ? 0.45 : 0.48,
            gravity: isSend ? 60 : 64,
            kind: it.kind,
          });
        }
        const extraSparks = isSend ? 14 : (takeCount < 2 ? 4 : 2);
        for (let i = 0; i < extraSparks; i++) {
          pushRimParticle({
            yOff: 2,
            vx: (Math.random() - 0.5) * (isSend ? 70 : 48),
            vy: -(isSend ? 20 + Math.random() * 40 : 14 + Math.random() * 28),
            max: 0.58 + Math.random() * 0.42,
            r: 0.95 + Math.random() * 0.65,
            shape: i % 3 === 0 && takeCount < 2 ? "leaf" : "spark",
            drag: 0.38,
            gravity: 66,
            kind: i % 4,
          });
        }
      } else if (currentFxKey === "tet-blossom") {
        if (isSend) {
          // Dual mini sparkler firework bursts firing velocity-stretched hair trails
          const centers = [0.24 * len, 0.76 * len];
          for (const cx of centers) {
            const sy = RIM_Y + curveAt(cx) - 18 - Math.random() * 22;
            for (let j = 0; j < 14; j++) {
              if (burstParticles.length >= 84) break;
              const ang = (j / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
              const spd = 34 + Math.random() * 58;
              burstParticles.push({
                x: PAD_X + cx,
                y: sy,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 14,
                life: 0,
                max: 0.65 + Math.random() * 0.45,
                r: 1.0 + Math.random() * 0.9,
                shape: "streak",
                streak: true,
                drag: 2.1,
                gravity: 52,
                rot: 0,
                vrot: 0,
                pitch: 0,
                vpitch: 0,
                kind: j % 3,
              });
            }
          }
          const swept = settledItems.length;
          for (let i = 0; i < swept; i++) {
            const it = settledItems.shift();
            if (!it) break;
            pushRimParticle({
              rx: it.lx,
              yOff: it.yOff,
              vx: (Math.random() - 0.5) * 72,
              vy: -(22 + Math.random() * 42),
              max: 0.8 + Math.random() * 0.48,
              r: it.r,
              rot: it.rot,
              pitch: it.pitch,
              shape: "petal",
              drag: 0.42,
              gravity: 66,
              kind: it.kind,
            });
          }
          for (let i = swept; i < 8; i++) {
            pushRimParticle({
              yOff: 2,
              vx: (Math.random() - 0.5) * 60,
              vy: -(20 + Math.random() * 38),
              max: 0.78 + Math.random() * 0.45,
              r: 2.2 + Math.random() * 1.1,
              shape: "petal",
              drag: 0.42,
              gravity: 68,
              kind: i % 2,
            });
          }
        } else {
          const takeCount = Math.min(4, settledItems.length);
          for (let i = 0; i < takeCount; i++) {
            const idx = Math.floor(Math.random() * settledItems.length);
            const it = settledItems.splice(idx, 1)[0];
            if (!it) break;
            pushRimParticle({
              rx: it.lx,
              yOff: it.yOff,
              vx: (Math.random() - 0.5) * 54,
              vy: -(16 + Math.random() * 34),
              max: 0.7 + Math.random() * 0.46,
              r: it.r,
              rot: it.rot,
              pitch: it.pitch,
              shape: "petal",
              drag: 0.42,
              gravity: 68,
              kind: it.kind,
            });
          }
          const extra = takeCount < 2 ? 4 : 2;
          for (let i = 0; i < extra; i++) {
            pushRimParticle({
              yOff: 2,
              vx: (Math.random() - 0.5) * 50,
              vy: -(14 + Math.random() * 30),
              max: 0.62 + Math.random() * 0.4,
              r: i === 0 && takeCount === 0 ? 2.2 : 0.95 + Math.random() * 0.55,
              shape: i === 0 && takeCount === 0 ? "petal" : "spark",
              drag: 0.4,
              gravity: 68,
              kind: i % 2,
            });
          }
        }
      } else if (currentFxKey === "summer-tide") {
        surfaceBuild = isSend ? 0.12 : Math.max(0.18, surfaceBuild * 0.74);
        rimImpulse = isSend ? 1.0 : Math.min(1, rimImpulse + 0.36);
        if (!isSend) {
          for (let i = 0; i < 7; i++) {
            pushRimParticle({
              yOff: 3.5,
              vx: (Math.random() - 0.5) * 56,
              vy: -(18 + Math.random() * 34),
              max: 0.56 + Math.random() * 0.4,
              r: 0.95 + Math.random() * 0.9,
              shape: "droplet",
              drag: 0.45,
              gravity: 88,
              kind: i % 2,
            });
          }
        } else {
          for (let i = 0; i < 26; i++) {
            const isStreak = i < 14;
            pushRimParticle({
              yOff: 3.5,
              vx: (Math.random() - 0.5) * 74,
              vy: -(28 + Math.random() * 56),
              max: 0.68 + Math.random() * 0.48,
              r: isStreak ? 0.9 + Math.random() * 0.8 : 1.1 + Math.random() * 1.1,
              shape: isStreak ? "streak" : "droplet",
              streak: isStreak,
              drag: 0.65,
              gravity: 92,
              kind: i % 2,
            });
          }
        }
      } else if (currentFxKey === "mid-autumn") {
        surfaceBuild = isSend ? 0.14 : Math.max(0.18, surfaceBuild * 0.74);
        if (!isSend) {
          for (let i = 0; i < 6; i++) {
            pushRimParticle({
              yOff: 2,
              vx: (Math.random() - 0.5) * 48,
              vy: -(14 + Math.random() * 30),
              max: 0.65 + Math.random() * 0.45,
              r: 0.95 + Math.random() * 0.7,
              shape: "glow-spark",
              drag: 0.32,
              gravity: 66,
              kind: i % 2,
            });
          }
        } else {
          for (let i = 0; i < 20; i++) {
            pushRimParticle({
              yOff: 2,
              vx: (Math.random() - 0.5) * 62,
              vy: -(24 + Math.random() * 46),
              max: 0.78 + Math.random() * 0.5,
              r: 1.05 + Math.random() * 0.85,
              shape: "glow-spark",
              drag: 0.35,
              gravity: 62,
              kind: i % 2,
            });
          }
          for (let i = 0; i < 3; i++) {
            pushRimParticle({
              yOff: 4,
              vx: (Math.random() - 0.5) * 18,
              vy: -(18 + Math.random() * 14),
              max: 1.3 + Math.random() * 0.5,
              r: 3.4 + Math.random() * 1.4,
              shape: "lantern",
              drag: 0.25,
              gravity: -14,
              kind: i,
            });
          }
        }
      } else {
        // halloween-mist
        surfaceBuild = isSend ? 0.14 : Math.max(0.18, surfaceBuild * 0.74);
        rimImpulse = isSend ? 1.0 : Math.min(1, rimImpulse + 0.34);
        if (!isSend) {
          for (let i = 0; i < 6; i++) {
            pushRimParticle({
              yOff: 2,
              vx: (Math.random() - 0.5) * 52,
              vy: -(15 + Math.random() * 32),
              max: 0.62 + Math.random() * 0.43,
              r: 0.95 + Math.random() * 0.7,
              shape: "glow-spark",
              drag: 0.32,
              gravity: 70,
              kind: i % 2,
            });
          }
        } else {
          for (let i = 0; i < 5; i++) {
            pushRimParticle({
              yOff: 4,
              vx: (Math.random() - 0.5) * 56,
              vy: -(22 + Math.random() * 26),
              max: 1.0 + Math.random() * 0.45,
              r: 1.8 + Math.random() * 0.9,
              shape: "bat",
              drag: 0.3,
              gravity: -12,
              kind: i,
            });
          }
          for (let i = 0; i < 16; i++) {
            pushRimParticle({
              yOff: 2,
              vx: (Math.random() - 0.5) * 66,
              vy: -(22 + Math.random() * 44),
              max: 0.72 + Math.random() * 0.48,
              r: 1.0 + Math.random() * 0.8,
              shape: "glow-spark",
              drag: 0.35,
              gravity: 68,
              kind: i % 2,
            });
          }
        }
      }
      scheduleFrame();
    }

    function readEditableTextLen(el) {
      if (!el) return 0;
      const raw = typeof el.value === "string" ? el.value : (el.textContent || "");
      return raw.replace(/[\u200B\u00A0\r\n]/g, "").trim().length;
    }

    function syncEditableState(triggerTyping) {
      if (dead) return;
      const el = cardEl.querySelector('[contenteditable="true"], textarea, input');
      if (!el) return;
      const nextLen = readEditableTextLen(el);
      const prevLen = textLen;
      textLen = nextLen;
      targetCornerGrow = computeTargetCornerGrow(nextLen);
      const now = performance.now();
      activeUntil = Math.max(activeUntil, now + 900);
      if (nextLen === 0 && prevLen >= 2) {
        spawnBurst("send");
      } else if ((triggerTyping || nextLen !== prevLen) && now - lastTypeBurstAt >= 85) {
        lastTypeBurstAt = now;
        spawnBurst("type");
      }
      scheduleFrame();
    }

    function onCardKeyDown(e) {
      if (dead || currentFxKey === "none") return;
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        const el = cardEl.querySelector('[contenteditable="true"], textarea, input');
        if (readEditableTextLen(el) > 0 || textLen > 0) {
          spawnBurst("send");
          textLen = 0;
          targetCornerGrow = computeTargetCornerGrow(0);
          scheduleFrame();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        if (e.key !== "Backspace" && e.key !== "Delete") return;
      }
      const isEditKey =
        e.key.length === 1 ||
        e.key === " " ||
        e.key === "Backspace" ||
        e.key === "Delete" ||
        e.key === "Process";
      if (!isEditKey) return;
      if (e.key === "Backspace" || e.key === "Delete") {
        const el = cardEl.querySelector('[contenteditable="true"], textarea, input');
        if (readEditableTextLen(el) === 0 && textLen === 0) return;
      }
      const now = performance.now();
      if (now - lastTypeBurstAt >= 85) {
        lastTypeBurstAt = now;
        spawnBurst("type");
      }
      activeUntil = Math.max(activeUntil, now + 900);
      scheduleFrame();
      Promise.resolve().then(() => syncEditableState(false));
    }

    function onCardInput() {
      syncEditableState(true);
    }

    cardEl.addEventListener("keydown", onCardKeyDown, true);
    cardEl.addEventListener("beforeinput", onCardInput, true);
    cardEl.addEventListener("input", onCardInput, true);
    cardEl.addEventListener("compositionupdate", onCardInput, true);

    let innerSig = "";
    function drawInnerLayer(fxKey, intensity, light) {
      if (!innerCtx || cardW <= 0 || cardH <= 0) return;
      // Corner frost is static unless grow/size/theme/mode changes: skip the ~1200-speck redraw otherwise
      const visible = cfxState.corners && fxKey && fxKey !== "none" && cornerGrow >= 0.01;
      const sig = visible
        ? `${fxKey}|${intensity}|${light ? 1 : 0}|${Math.round(cornerGrow * 200)}|${innerCanvas.width}x${innerCanvas.height}|${topRadius}|${botRadius}`
        : `off|${innerCanvas.width}x${innerCanvas.height}`;
      if (sig === innerSig) return;
      innerSig = sig;
      innerCtx.clearRect(0, 0, cardW, cardH);
      if (!visible) return;

      const scale = Math.min(1, (cardW * 0.92) / (175 * 1.36));
      if (scale <= 0) return;
      const palEntry = CORNER_PALETTES[fxKey] || CORNER_PALETTES["noel-frost"];
      const pal = light ? palEntry.light : palEntry.dark;

      drawCornerCluster(innerCtx, fxKey, cardW, 0, -1, 1, scale, 7, cornerGrow, topRadius, pal, intensity);
      drawCornerCluster(innerCtx, fxKey, 0, cardH, 1, -1, 0.36 * scale, 23, cornerGrow, botRadius, pal, intensity);
    }

    function drawTopDecor(fxKey, timeSec, intensity, light) {
      const ctx = topCtx;
      if (!ctx || cardW <= 20) return;

      if (fxKey === "noel-frost") {
        // Pure Antigravity Gaussian snow drift along curved top border (no rainbow bulbs)
        if (ridge.length > 24) {
          if (ridgeDirty || !ridgePath) {
            const p = new Path2D();
            p.moveTo(PAD_X + 12, RIM_Y + curveAt(12) + 0.6);
            for (let i = 12; i < cardW - 12; i++) {
              p.lineTo(PAD_X + i, RIM_Y + cornerCurve[i] - ridge[i]);
            }
            for (let i = cardW - 13; i >= 12; i--) {
              p.lineTo(PAD_X + i, RIM_Y + cornerCurve[i] + 0.6);
            }
            p.closePath();
            ridgePath = p;
            ridgeDirty = false;
          }
          const grad = decorGrad(`noel:${light ? 1 : 0}`, () => {
            const g = ctx.createLinearGradient(0, RIM_Y - 7, 0, RIM_Y + 4);
            g.addColorStop(0, light ? "rgba(235, 245, 255, 0.98)" : "rgba(255, 255, 255, 0.98)");
            g.addColorStop(1, light ? "rgba(168, 204, 240, 0.92)" : "rgba(206, 224, 246, 0.95)");
            return g;
          });
          ctx.save();
          ctx.globalAlpha = clamp01(0.95 * intensity);
          ctx.fillStyle = grad;
          ctx.fill(ridgePath);
          if (light) {
            ctx.strokeStyle = "rgba(92, 152, 216, 0.38)";
            ctx.lineWidth = 0.75;
            ctx.stroke(ridgePath);
          }
          ctx.restore();
        }
      } else if (fxKey === "tet-blossom") {
        // Refined gold-crimson silk rim sheen + settled petals along top rim
        ctx.save();
        const g = decorGrad(`tet:${cardW}`, () => {
          const lg = ctx.createLinearGradient(PAD_X + 12, 0, PAD_X + cardW - 12, 0);
          lg.addColorStop(0, "rgba(239, 68, 68, 0)");
          lg.addColorStop(0.22, "rgba(239, 68, 68, 0.42)");
          lg.addColorStop(0.5, "rgba(250, 204, 21, 0.62)");
          lg.addColorStop(0.78, "rgba(239, 68, 68, 0.42)");
          lg.addColorStop(1, "rgba(239, 68, 68, 0)");
          return lg;
        });
        ctx.strokeStyle = g;
        ctx.globalAlpha = clamp01(0.72 * intensity);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 12; i < cardW - 12; i += 4) {
          const sy = RIM_Y + curveAt(i) - 0.5;
          if (i === 12) ctx.moveTo(PAD_X + i, sy);
          else ctx.lineTo(PAD_X + i, sy);
        }
        ctx.stroke();
        ctx.restore();
        for (let i = 0; i < settledItems.length; i++) {
          const it = settledItems[i];
          const isMai = it.kind % 2 === 0;
          drawTumblingPetal(
            ctx,
            PAD_X + it.lx,
            RIM_Y + curveAt(it.lx) - it.yOff,
            it.r * 1.9,
            it.rot,
            it.pitch,
            isMai ? "#fef08a" : "#ffe4e6",
            isMai ? "#eab308" : "#fb7185",
            it.alpha * intensity * (light ? 0.92 : 1)
          );
        }
      } else if (fxKey === "autumn-leaves") {
        // Warm copper-amber rim sheen + resting autumn foliage layer along top border
        ctx.save();
        const ag = decorGrad(`autumn:${cardW}`, () => {
          const lg = ctx.createLinearGradient(PAD_X + 12, 0, PAD_X + cardW - 12, 0);
          lg.addColorStop(0, "rgba(217, 119, 6, 0)");
          lg.addColorStop(0.28, "rgba(245, 158, 11, 0.36)");
          lg.addColorStop(0.55, "rgba(234, 88, 12, 0.52)");
          lg.addColorStop(0.82, "rgba(220, 38, 38, 0.36)");
          lg.addColorStop(1, "rgba(217, 119, 6, 0)");
          return lg;
        });
        ctx.strokeStyle = ag;
        ctx.globalAlpha = clamp01(0.68 * intensity);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 12; i < cardW - 12; i += 4) {
          const sy = RIM_Y + curveAt(i) - 0.5;
          if (i === 12) ctx.moveTo(PAD_X + i, sy);
          else ctx.lineTo(PAD_X + i, sy);
        }
        ctx.stroke();
        ctx.restore();
        for (let i = 0; i < settledItems.length; i++) {
          const it = settledItems[i];
          drawAutumnLeaf(
            ctx,
            PAD_X + it.lx,
            RIM_Y + curveAt(it.lx) - it.yOff,
            it.r * 1.18,
            it.rot,
            it.pitch,
            it.kind,
            it.alpha * intensity * (light ? 0.94 : 1)
          );
        }
      } else if (fxKey === "summer-tide") {
        // Diagonal subtle sunbeam wash above the sea wave (cached linear gradient)
        ctx.save();
        const sun = decorGrad(`sun:${cardW}:${light ? 1 : 0}`, () => {
          const lg = ctx.createLinearGradient(PAD_X + cardW * 0.72, 10, PAD_X + cardW * 0.44, RIM_Y + 4);
          lg.addColorStop(0, light ? "rgba(254, 240, 138, 0.14)" : "rgba(254, 249, 195, 0.11)");
          lg.addColorStop(1, "rgba(56, 189, 248, 0)");
          return lg;
        });
        ctx.fillStyle = sun;
        ctx.globalAlpha = clamp01(intensity);
        ctx.beginPath();
        ctx.moveTo(PAD_X + cardW * 0.56, 10);
        ctx.lineTo(PAD_X + cardW * 0.88, 10);
        ctx.lineTo(PAD_X + cardW * 0.68, RIM_Y + 4);
        ctx.lineTo(PAD_X + cardW * 0.28, RIM_Y + 4);
        ctx.closePath();
        ctx.fill();

        // Back & front ocean swells
        const ampBoost = 1 + rimImpulse * 0.55;
        const backGrad = decorGrad(`waveB:${light ? 1 : 0}`, () => {
          const wg = ctx.createLinearGradient(0, RIM_Y - 8, 0, RIM_Y + 2);
          wg.addColorStop(0, light ? "rgba(14, 165, 233, 0.52)" : "rgba(56, 189, 248, 0.44)");
          wg.addColorStop(1, light ? "rgba(2, 132, 199, 0.72)" : "rgba(8, 145, 178, 0.62)");
          return wg;
        });
        const frontGrad = decorGrad(`waveF:${light ? 1 : 0}`, () => {
          const wg = ctx.createLinearGradient(0, RIM_Y - 7, 0, RIM_Y + 2);
          wg.addColorStop(0, light ? "rgba(103, 232, 249, 0.76)" : "rgba(125, 211, 252, 0.68)");
          wg.addColorStop(1, light ? "rgba(14, 165, 233, 0.72)" : "rgba(6, 182, 212, 0.68)");
          return wg;
        });
        for (let layer = 0; layer < 2; layer++) {
          const isFront = layer === 1;
          ctx.beginPath();
          for (let i = 12; i <= cardW - 12; i += 4) {
            const fade = clamp01((Math.min(i, cardW - 1 - i) - 12) / 22);
            const w1 = Math.sin(i * 0.032 - timeSec * (isFront ? 2.1 : -1.35) + layer * 1.9);
            const w2 = Math.sin(i * 0.071 + timeSec * (isFront ? 1.4 : 0.9));
            const ripple = isFront ? Math.sin(i * 0.14 - timeSec * 9.5) * rimImpulse * 1.45 * fade : 0;
            const h = (isFront ? 3.1 + (w1 * 1.65 + w2 * 0.7) * ampBoost : 4.2 + (w1 * 1.4 + w2 * 0.6) * ampBoost) * fade + ripple;
            const sy = RIM_Y + curveAt(i) - Math.max(0.4, h);
            if (i === 12) ctx.moveTo(PAD_X + i, sy);
            else ctx.lineTo(PAD_X + i, sy);
          }
          for (let i = cardW - 12; i >= 12; i -= 6) {
            ctx.lineTo(PAD_X + i, RIM_Y + curveAt(i) + 0.8);
          }
          ctx.closePath();

          if (!isFront) {
            ctx.globalAlpha = clamp01(0.88 * intensity);
            ctx.fillStyle = backGrad;
            ctx.fill();
          } else {
            ctx.globalAlpha = clamp01(0.92 * intensity);
            ctx.fillStyle = frontGrad;
            ctx.fill();

            // Lacy white seafoam crest thickening with idle surfaceBuild
            ctx.beginPath();
            for (let i = 14; i <= cardW - 14; i += 4) {
              const fade = clamp01((Math.min(i, cardW - 1 - i) - 14) / 22);
              const w1 = Math.sin(i * 0.032 - timeSec * 2.1 + 1.9);
              const w2 = Math.sin(i * 0.071 + timeSec * 1.4);
              const ripple = Math.sin(i * 0.14 - timeSec * 9.5) * rimImpulse * 1.45 * fade;
              const h = (3.1 + (w1 * 1.65 + w2 * 0.7) * ampBoost) * fade + ripple;
              const sy = RIM_Y + curveAt(i) - Math.max(0.4, h);
              if (i === 14) ctx.moveTo(PAD_X + i, sy);
              else ctx.lineTo(PAD_X + i, sy);
            }
            ctx.strokeStyle = light ? "rgba(255, 255, 255, 0.92)" : "rgba(224, 247, 255, 0.9)";
            ctx.lineWidth = 0.8 + surfaceBuild * 0.95;
            ctx.globalAlpha = clamp01((0.58 + surfaceBuild * 0.34) * intensity);
            ctx.stroke();

            // Seafoam bubbles accumulating along crest when idle
            const bubbleStep = surfaceBuild > 0.65 ? 18 : 26;
            const bubbleR = 0.85 + surfaceBuild * 0.45;
            ctx.fillStyle = "#ffffff";
            for (let i = 24; i < cardW - 24; i += bubbleStep) {
              const bx = PAD_X + i + Math.sin(timeSec * 1.2 + i) * 3;
              const fade = clamp01((Math.min(i, cardW - 1 - i) - 14) / 22);
              const w1 = Math.sin(i * 0.032 - timeSec * 2.1 + 1.9);
              const ripple = Math.sin(i * 0.14 - timeSec * 9.5) * rimImpulse * 1.45 * fade;
              const h = (3.1 + w1 * 1.65 * ampBoost) * fade + ripple;
              const by = RIM_Y + curveAt(i) - Math.max(0.5, h);
              ctx.globalAlpha = clamp01((0.28 + 0.4 * surfaceBuild + 0.28 * Math.sin(timeSec * 2.5 + i)) * intensity * fade);
              ctx.beginPath();
              ctx.arc(bx, by, bubbleR, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.restore();
      } else if (fxKey === "mid-autumn") {
        // Cached moonlight halo + cached linear rim + idle settled golden stardust beads
        const mx = PAD_X + cardW - 60;
        const my = RIM_Y - 50;
        ctx.save();
        drawGlowSprite(ctx, light ? MOON_HALO_LIGHT : MOON_HALO_DARK, mx, my, 42, intensity);

        const rimG = decorGrad(`moonRim:${cardW}`, () => {
          const lg = ctx.createLinearGradient(PAD_X + 14, 0, PAD_X + cardW - 14, 0);
          lg.addColorStop(0, "rgba(253, 224, 71, 0)");
          lg.addColorStop(0.65, "rgba(253, 224, 71, 0.25)");
          lg.addColorStop(0.88, "rgba(254, 249, 195, 0.52)");
          lg.addColorStop(1, "rgba(253, 224, 71, 0)");
          return lg;
        });
        ctx.globalAlpha = clamp01((0.65 + 0.35 * surfaceBuild) * intensity);
        ctx.strokeStyle = rimG;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = 14; i < cardW - 14; i += 4) {
          const sy = RIM_Y + curveAt(i) - 0.5;
          if (i === 14) ctx.moveTo(PAD_X + i, sy);
          else ctx.lineTo(PAD_X + i, sy);
        }
        ctx.stroke();

        // Settled golden starlight beads along moonlit rim
        const beadCount = Math.round(6 + surfaceBuild * 16);
        const span = Math.max(20, cardW - 40);
        ctx.fillStyle = light ? "#d97706" : "#fef9c3";
        for (let b = 0; b < beadCount; b++) {
          const bx = 20 + ((b + 0.5) / beadCount) * span;
          const by = RIM_Y + curveAt(bx) - 1.2;
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(timeSec * 1.9 + b * 1.7));
          ctx.globalAlpha = clamp01(0.45 * surfaceBuild * tw * intensity);
          ctx.fillRect(PAD_X + bx, by, 1.5, 1.5);
        }
        ctx.restore();
      } else if (fxKey === "halloween-mist") {
        // Volumetric pooled mist puffs modulated by idle surfaceBuild + typing rimImpulse
        ctx.save();
        const puffCount = Math.max(6, Math.round(cardW / 44));
        const density = 0.38 + surfaceBuild * 0.62;
        for (let i = 0; i < puffCount; i++) {
          const span = Math.max(60, cardW - 36);
          const ox = ((i * (span / puffCount) + timeSec * (i % 2 === 0 ? 11 : -8)) % span + span) % span + 18;
          const fade = clamp01((Math.min(ox, cardW - 1 - ox) - 10) / 26);
          const py = RIM_Y + curveAt(ox) - 2 - (i % 3) * 1.8;
          const pr = (16 + (i % 3) * 6) * (0.85 + surfaceBuild * 0.25 + rimImpulse * 0.45);
          const mistA = Math.min(0.48, 0.22 * density * fade * intensity * (1 + rimImpulse * 0.45));
          drawGlowSprite(ctx, i % 3 === 0 ? MIST_SPRITE_A : MIST_SPRITE_B, PAD_X + ox, py, pr, mistA);
        }
        ctx.restore();
      }
    }

    function stepAndDrawTop(fxKey, timeSec, dt, intensity, light) {
      if (!topCtx || cardW <= 0) return;
      const totalW = cardW + PAD_X * 2;
      topCtx.clearRect(0, 0, totalW, TOP_H);
      if (!fxKey || fxKey === "none") return;

      for (let i = 0; i < ambientParticles.length; i++) {
        const p = ambientParticles[i];
        const prevY = p.y;
        if (dt > 0) {
          p.x += (p.vx + Math.sin(timeSec * p.sw + p.ph) * (5 + p.depth * 3)) * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          p.pitch += p.vpitch * dt;

          if (fxKey === "noel-frost") {
            const lx = Math.round(p.x - PAD_X);
            if (lx > 10 && lx < cardW - 10 && ridge.length === cardW) {
              const surfY = RIM_Y + cornerCurve[lx] - ridge[lx];
              if (prevY < surfY && p.y >= surfY) {
                let changed = false;
                for (let dx = -5; dx <= 5; dx++) {
                  const rx = lx + dx;
                  if (rx >= 10 && rx < cardW - 10) {
                    const cap = 5.8 * clamp01((Math.min(rx, cardW - 1 - rx) - 10) / 20);
                    const next = Math.min(cap, ridge[rx] + 0.28 * p.r * Math.exp(-(dx * dx) / 8));
                    if (next > ridge[rx]) { ridge[rx] = next; changed = true; }
                  }
                }
                if (changed) ridgeDirty = true;
                spawnAmbientParticle(p, fxKey, true);
                continue;
              }
            }
          } else if (fxKey === "autumn-leaves" || fxKey === "tet-blossom") {
            const lx = p.x - PAD_X;
            if (lx > 14 && lx < cardW - 14) {
              const surfY = RIM_Y + curveAt(lx) - 1.5;
              if (prevY < surfY && p.y >= surfY) {
                landParticleOnRim(lx, p.r, p.kind, fxKey === "tet-blossom" ? 34 : 32);
                spawnAmbientParticle(p, fxKey, true);
                continue;
              }
            }
          }

          if (p.vy < 0 && p.y < -12) spawnAmbientParticle(p, fxKey, true);
          else if (p.vy >= 0 && p.y > RIM_Y + 18) spawnAmbientParticle(p, fxKey, true);
          if (p.x > totalW + 14) p.x = -10;
          else if (p.x < -14) p.x = totalW + 10;
        }

        const edgeFadeY = clamp01(p.y / 20) * (p.y > RIM_Y + 3 ? clamp01(1 - (p.y - (RIM_Y + 3)) / 16) : 1);
        const alpha = p.a * intensity * edgeFadeY * (light ? 0.86 : 1);
        if (alpha <= 0.015) continue;

        if (fxKey === "noel-frost") {
          topCtx.save();
          topCtx.globalAlpha = clamp01(alpha);
          topCtx.fillStyle = light ? "rgb(110,162,218)" : "#ffffff";
          topCtx.beginPath();
          topCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          topCtx.fill();
          topCtx.restore();
        } else if (fxKey === "tet-blossom") {
          const isMai = p.kind % 2 === 0;
          drawTumblingPetal(
            topCtx, p.x, p.y, p.r * 1.9, p.rot, p.pitch,
            isMai ? "#fef08a" : "#ffe4e6",
            isMai ? "#eab308" : "#fb7185",
            alpha
          );
        } else if (fxKey === "autumn-leaves") {
          drawAutumnLeaf(topCtx, p.x, p.y, p.r * 1.15, p.rot, p.pitch, p.kind, alpha);
        } else if (fxKey === "summer-tide") {
          if (p.kind === 0) {
            // Tiny refractive sea-spray water droplet
            topCtx.save();
            topCtx.globalAlpha = clamp01(alpha * 0.72);
            topCtx.fillStyle = light ? "rgba(56, 189, 248, 0.78)" : "rgba(186, 230, 253, 0.82)";
            topCtx.beginPath();
            topCtx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
            topCtx.fill();
            topCtx.fillStyle = "#ffffff";
            topCtx.fillRect(p.x - p.r * 0.35, p.y - p.r * 0.35, 0.9, 0.9);
            topCtx.restore();
          } else {
            // Soft sunlit ocean bokeh mote (cached sprite)
            drawGlowSprite(topCtx, light ? BOKEH_SPRITE_LIGHT : BOKEH_SPRITE_DARK, p.x, p.y, p.r * 2.2, alpha * 0.55);
            topCtx.globalAlpha = 1;
          }
        } else if (fxKey === "mid-autumn") {
          if (p.kind === 0) {
            const tw = 0.4 + 0.6 * Math.abs(Math.sin(timeSec * 2.1 + p.ph));
            topCtx.save();
            topCtx.globalAlpha = clamp01(alpha * tw);
            topCtx.fillStyle = light ? "#d97706" : "#fef9c3";
            topCtx.fillRect(p.x, p.y, 1.3, 1.3);
            topCtx.restore();
          } else {
            drawSkyLanternMini(topCtx, p.x, p.y, p.r, Math.sin(timeSec * 1.4 + p.ph) * 0.08, alpha * 0.88);
          }
        } else {
          // halloween-mist: floating ember ash motes (bats only appear during send burst)
          const pulse = 0.45 + 0.55 * Math.sin(timeSec * 2.6 + p.ph);
          drawGlowSprite(topCtx, p.kind % 2 === 0 ? EMBER_ORANGE_SPRITE : EMBER_VIOLET_SPRITE, p.x, p.y, p.r * 2.8, alpha * pulse * 0.72);
          topCtx.globalAlpha = 1;
        }
      }

      // Draw curved surface wave / snow drift / rim cleanly
      drawTopDecor(fxKey, timeSec, intensity, light);

      // Step & draw burst particles (physical streaks, splash droplets, 3D petals, bats)
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const bp = burstParticles[i];
        const prevX = bp.x;
        const prevY = bp.y;
        if (dt > 0) {
          bp.life += dt;
          if (bp.life >= bp.max) { burstParticles.splice(i, 1); continue; }
          const damp = Math.exp(-(bp.drag || 0) * dt);
          bp.vx *= damp;
          bp.vy = bp.vy * damp + bp.gravity * dt;
          bp.x += bp.vx * dt;
          bp.y += bp.vy * dt;
          bp.rot += bp.vrot * dt;
          bp.pitch += bp.vpitch * dt;
        }
        const t = bp.life / bp.max;
        const fade = clamp01((1 - t * t) * clamp01(intensity));
        const shape = bp.shape || (bp.streak ? "streak" : "dot");
        if (shape === "streak") {
          // Velocity-stretched hair-thin trail (Tết sparkler / Summer wave spray)
          topCtx.save();
          if (fxKey === "tet-blossom") {
            topCtx.strokeStyle = t < 0.3 ? "#fef9c3" : bp.kind === 0 ? "#facc15" : bp.kind === 1 ? "#fb7185" : "#ef4444";
          } else {
            topCtx.strokeStyle = bp.kind % 2 === 0 ? "#e0f2fe" : "#38bdf8";
          }
          topCtx.globalAlpha = fade;
          topCtx.lineWidth = bp.r;
          topCtx.lineCap = "round";
          topCtx.beginPath();
          topCtx.moveTo(prevX, prevY);
          topCtx.lineTo(bp.x, bp.y);
          topCtx.stroke();
          topCtx.restore();
        } else if (shape === "petal") {
          const isMai = bp.kind % 2 === 0;
          drawTumblingPetal(
            topCtx, bp.x, bp.y, bp.r * 2.1, bp.rot, bp.pitch,
            isMai ? "#fef08a" : "#ffe4e6",
            isMai ? "#eab308" : "#fb7185",
            fade
          );
        } else if (shape === "leaf") {
          drawAutumnLeaf(topCtx, bp.x, bp.y, bp.r * 1.18, bp.rot, bp.pitch, bp.kind, fade);
        } else if (shape === "spark") {
          topCtx.save();
          topCtx.globalAlpha = fade;
          topCtx.fillStyle = fxKey === "autumn-leaves"
            ? (bp.kind % 2 === 0 ? "#fbbf24" : "#f97316")
            : (bp.kind % 2 === 0 ? "#fef08a" : "#fb7185");
          topCtx.beginPath();
          topCtx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
          topCtx.fill();
          topCtx.restore();
        } else if (shape === "droplet") {
          topCtx.save();
          topCtx.globalAlpha = fade * 0.88;
          topCtx.fillStyle = bp.kind % 2 === 0
            ? (light ? "rgba(56, 189, 248, 0.86)" : "rgba(224, 247, 255, 0.9)")
            : (light ? "rgba(14, 165, 233, 0.85)" : "rgba(125, 211, 252, 0.88)");
          topCtx.beginPath();
          topCtx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
          topCtx.fill();
          topCtx.fillStyle = "#ffffff";
          topCtx.fillRect(bp.x - bp.r * 0.36, bp.y - bp.r * 0.36, 0.9, 0.9);
          topCtx.restore();
        } else if (shape === "glow-spark") {
          const spr = fxKey === "mid-autumn"
            ? (bp.kind % 2 === 0 ? MA_GOLD_SPRITE : MA_AMBER_SPRITE)
            : (bp.kind % 2 === 0 ? EMBER_ORANGE_SPRITE : EMBER_VIOLET_SPRITE);
          const core = fxKey === "mid-autumn" ? "#fef9c3" : "#ffffff";
          topCtx.save();
          drawGlowSprite(topCtx, spr, bp.x, bp.y, bp.r * 2.9, fade);
          topCtx.globalAlpha = fade;
          topCtx.fillStyle = core;
          topCtx.beginPath();
          topCtx.arc(bp.x, bp.y, Math.max(0.55, bp.r * 0.65), 0, Math.PI * 2);
          topCtx.fill();
          topCtx.restore();
        } else if (shape === "lantern") {
          drawSkyLanternMini(topCtx, bp.x, bp.y, bp.r, Math.sin(timeSec * 2 + bp.rot) * 0.1, fade * 0.92);
        } else if (shape === "bat") {
          drawSilhouetteBat(topCtx, bp.x, bp.y, bp.r * 2.2, timeSec * 15 + bp.rot, light ? "#4c1d95" : "#c084fc", fade * 0.9);
        } else {
          topCtx.save();
          topCtx.globalAlpha = fade;
          topCtx.fillStyle = light ? "#5c98d8" : "#ffffff";
          topCtx.beginPath();
          topCtx.arc(bp.x, bp.y, bp.r * 0.85, 0, Math.PI * 2);
          topCtx.fill();
          topCtx.restore();
        }
      }
    }

    function cancelFrame() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      lastTick = 0;
    }

    function isActive() {
      return !dead && cardEl.isConnected && inView && !powerState.isIdle() && cfxState.resolvedKey !== "none";
    }

    function tick(now) {
      rafId = 0;
      if (!isActive()) { lastTick = 0; return; }
      const burstBusy = burstParticles.length > 0 || rimImpulse > 0.01 || Math.abs(targetCornerGrow - cornerGrow) > 0.01 || now < activeUntil;
      const minInterval = burstBusy ? 14 : 32;
      if (lastTick > 0 && now - lastTick < minInterval) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = lastTick > 0 ? Math.min(0.05, (now - lastTick) * 0.001) : 0.016;
      lastTick = now;

      if (rimImpulse > 0) {
        rimImpulse *= Math.exp(-4.2 * dt);
        if (rimImpulse < 0.005) rimImpulse = 0;
      }

      if (now >= activeUntil && dt > 0 && surfaceBuild < 1) {
        const fx = cfxState.resolvedKey;
        if (fx === "summer-tide" || fx === "mid-autumn" || fx === "halloween-mist") {
          surfaceBuild = Math.min(1, surfaceBuild + dt * 0.085);
        }
      }

      const cDelta = targetCornerGrow - cornerGrow;
      if (Math.abs(cDelta) > 0.003) {
        cornerGrow += cDelta * Math.min(1, dt * (cDelta > 0 ? 1.1 : 3.4));
      } else {
        cornerGrow = targetCornerGrow;
      }

      if (now - lightCheckedAt > 500) {
        lightCache = isLightMode(cardEl);
        lightCheckedAt = now;
      }
      const light = lightCache;
      drawInnerLayer(cfxState.resolvedKey, cfxState.intensity, light);
      stepAndDrawTop(cfxState.resolvedKey, now * 0.001, dt, cfxState.intensity, light);

      if (!cfxState.reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function scheduleFrame() {
      if (cfxState.reducedMotion) {
        if (isActive()) {
          const now = performance.now();
          cornerGrow = 1;
          drawInnerLayer(cfxState.resolvedKey, cfxState.intensity, isLightMode(cardEl));
          stepAndDrawTop(cfxState.resolvedKey, now * 0.001, 0, cfxState.intensity, isLightMode(cardEl));
        }
        return;
      }
      if (!rafId && isActive()) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function onConfigChange() {
      const fx = cfxState.resolvedKey;
      if (!fx || fx === "none") {
        cancelFrame();
        if (topCtx) topCtx.clearRect(0, 0, topCanvas.width, topCanvas.height);
        if (innerCtx) innerCtx.clearRect(0, 0, innerCanvas.width, innerCanvas.height);
        return;
      }
      if (fx !== currentFxKey) {
        resetParticlesForEffect(fx);
      }
      measure();
      scheduleFrame();
    }

    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
      measure();
      scheduleFrame();
    }) : null;
    if (ro) ro.observe(cardEl);

    const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      inView = last ? Boolean(last.isIntersecting) : true;
      if (inView) scheduleFrame();
      else cancelFrame();
    }, { rootMargin: "120px" }) : null;
    if (io) io.observe(cardEl);

    measure();
    syncEditableState(false);
    if (cfxState.resolvedKey && cfxState.resolvedKey !== "none") {
      resetParticlesForEffect(cfxState.resolvedKey);
      scheduleFrame();
    }

    return {
      onConfigChange,
      scheduleFrame,
      cancelFrame,
      triggerBurst: () => spawnBurst("send"),
      getStats: () => ({
        settled: settledItems.length,
        surfaceBuild: Number(surfaceBuild.toFixed(3)),
        burst: burstParticles.length,
        cornerGrow: Number(cornerGrow.toFixed(3)),
      }),
      destroy: () => {
        dead = true;
        cancelFrame();
        decorGradCache.clear();
        settledItems.length = 0;
        cardEl.removeEventListener("keydown", onCardKeyDown, true);
        cardEl.removeEventListener("beforeinput", onCardInput, true);
        cardEl.removeEventListener("input", onCardInput, true);
        cardEl.removeEventListener("compositionupdate", onCardInput, true);
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        try { topWrap.remove(); } catch {}
        try { innerWrap.remove(); } catch {}
      },
    };
  }

  function findComposerCardFromFooter(footer) {
    if (!footer || !footer.isConnected) return null;
    const direct = footer.closest('.surface-composer, [data-agy-composer-preview="1"], [class*="bg-card-border"]');
    if (direct && !direct.classList.contains("agy-user-bubble-frame")) return direct;
    let cur = footer.parentElement;
    for (let i = 0; i < 6 && cur && cur !== document.body; i++) {
      if (
        cur.offsetWidth >= 240 &&
        cur.offsetHeight >= 56 &&
        cur.offsetHeight <= 460 &&
        cur.querySelector('[contenteditable="true"], textarea')
      ) {
        try {
          if (parseFloat(getComputedStyle(cur).borderTopLeftRadius) >= 6) return cur;
        } catch {}
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function collectComposerCards() {
    const cards = new Set();
    const footers = document.getElementsByClassName("agy-composer-footer");
    for (let i = 0; i < footers.length; i++) {
      const card = findComposerCardFromFooter(footers[i]);
      if (card) cards.add(card);
    }
    const previews = document.querySelectorAll('[data-agy-composer-preview="1"]');
    for (let i = 0; i < previews.length; i++) {
      if (previews[i] && previews[i].isConnected) cards.add(previews[i]);
    }
    return cards;
  }

  function reconcileComposerMounts() {
    for (const [card, inst] of Array.from(cfxState.instances.entries())) {
      if (!card.isConnected || cfxState.resolvedKey === "none") {
        inst.destroy();
        cfxState.instances.delete(card);
      }
    }
    if (cfxState.resolvedKey === "none") return;

    const cards = collectComposerCards();
    for (const card of cards) {
      if (!cfxState.instances.has(card)) {
        cfxState.instances.set(card, createComposerFxInstance(card));
      } else {
        cfxState.instances.get(card).onConfigChange();
      }
    }
  }

  function applyComposerEffectToAll() {
    reconcileComposerMounts();
    for (const inst of cfxState.instances.values()) {
      inst.onConfigChange();
    }
  }

  function scheduleComposerMount() {
    if (cfxState.mountRaf) return;
    cfxState.mountRaf = requestAnimationFrame(() => {
      cfxState.mountRaf = 0;
      reconcileComposerMounts();
    });
  }

  const liveFootersCollection = document.getElementsByClassName("agy-composer-footer");
  function needsComposerMountCheck() {
    if (cfxState.resolvedKey === "none") return false;
    for (const card of cfxState.instances.keys()) {
      if (!card.isConnected) return true;
    }
    return liveFootersCollection.length > cfxState.instances.size;
  }

  function ensureComposerObserver() {
    if (!cfxState.obs) {
      cfxState.obs = new MutationObserver(() => {
        if (needsComposerMountCheck()) scheduleComposerMount();
      });
    }
    if (!cfxState.obsConnected && !document.hidden) {
      const target = document.body || document.documentElement;
      if (target) {
        cfxState.obs.observe(target, { childList: true, subtree: true });
        cfxState.obsConnected = true;
      }
    }
  }

  function disconnectComposerObserver() {
    if (cfxState.obs && cfxState.obsConnected) {
      cfxState.obs.disconnect();
      cfxState.obsConnected = false;
    }
  }

  powerState.subscribe((idle) => {
    if (idle) {
      disconnectComposerObserver();
      for (const inst of cfxState.instances.values()) inst.cancelFrame();
    } else {
      ensureComposerObserver();
      if (cfxState.resolvedKey !== "none") scheduleComposerMount();
      for (const inst of cfxState.instances.values()) inst.scheduleFrame();
    }
  });

  function clearComposerCssTimers() {
    while (cfxState.cssTimers.length) clearTimeout(cfxState.cssTimers.pop());
  }

  function setComposerConfig(cfg = {}) {
    clearComposerCssTimers();
    if (cfg.effect !== undefined) {
      cfxState.explicitEffect = true;
      cfxState.modeKey = cfg.effect === "none" ? "none" : COMPOSER_FX_META[cfg.effect] ? cfg.effect : "auto-seasonal";
    } else {
      cfxState.explicitEffect = false;
    }
    if (typeof cfg.intensity === "number" && Number.isFinite(cfg.intensity)) {
      cfxState.explicitIntensity = true;
      cfxState.intensity = Math.max(0.2, Math.min(1.5, cfg.intensity));
    } else {
      cfxState.explicitIntensity = false;
    }
    if (typeof cfg.typing === "boolean") {
      cfxState.explicitTyping = true;
      cfxState.typing = cfg.typing;
    } else {
      cfxState.explicitTyping = false;
    }
    if (typeof cfg.corners === "boolean") {
      cfxState.explicitCorners = true;
      cfxState.corners = cfg.corners;
    } else {
      cfxState.explicitCorners = false;
    }

    if (!cfxState.explicitEffect || !cfxState.explicitIntensity || !cfxState.explicitTyping || !cfxState.explicitCorners) {
      syncComposerVarsFromCss();
      cfxState.cssTimers.push(setTimeout(syncComposerVarsFromCss, 150));
      cfxState.cssTimers.push(setTimeout(syncComposerVarsFromCss, 650));
      cfxState.cssTimers.push(setTimeout(syncComposerVarsFromCss, 1500));
    }

    cfxState.resolvedKey = resolveComposerEffectKey(cfxState.modeKey);
    updateRootComposerAttr();
    if (cfxState.resolvedKey === "none") {
      disconnectComposerObserver();
      applyComposerEffectToAll();
    } else {
      ensureComposerObserver();
      applyComposerEffectToAll();
    }
  }

  window.__agyComposerEffect = {
    META: COMPOSER_FX_META,
    resolveSeasonalEffect,
    setConfig: setComposerConfig,
    getConfig: () => ({
      effect: cfxState.modeKey,
      resolvedEffect: cfxState.resolvedKey,
      intensity: cfxState.intensity,
      typing: cfxState.typing,
      corners: cfxState.corners,
    }),
    getResolvedEffect: () => cfxState.resolvedKey,
    triggerDemoBurst: () => {
      if (cfxState.resolvedKey === "none") return false;
      reconcileComposerMounts();
      for (const inst of cfxState.instances.values()) inst.triggerBurst();
      return cfxState.instances.size > 0;
    },
    getStats: () => Array.from(cfxState.instances.values()).map((inst) => inst.getStats()),
    remount: () => reconcileComposerMounts(),
  };

  syncComposerVarsFromCss();
  if (cfxState.resolvedKey !== "none") {
    ensureComposerObserver();
    scheduleComposerMount();
  }

  return "installed";
})();
