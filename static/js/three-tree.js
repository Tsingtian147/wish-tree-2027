/*
 * 新年祝福树 · 3D 模式（Three.js）
 * - 低多边形手绘感祝福树 + 雪顶 + 暖光 + 飘雪
 * - 挂件使用 SVG 贴图 Sprite，永远面向镜头，支持点击 / 轻触
 * - 触摸拖动旋转（限制角度，保持画面正面好看）
 * - Three.js 本地按需加载，加载失败时由 share.js 自动回退 2D
 */
(function (global) {
  'use strict';

  let threePromise = null;
  function loadThree() {
    if (global.THREE) return Promise.resolve(global.THREE);
    if (!threePromise) {
      threePromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/static/vendor/three.min.js';
        s.async = true;
        s.onload = () => (global.THREE ? resolve(global.THREE) : reject(new Error('THREE 加载失败')));
        s.onerror = () => reject(new Error('无法加载 3D 组件'));
        document.head.appendChild(s);
      });
    }
    return threePromise;
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // 与 scene.js 中的 2D 坐标保持一致
  const Y0 = 112, Y1 = 696;
  const worldY = (y) => 3.15 - ((y - Y0) / (Y1 - Y0)) * 5.85;
  const worldR = (hw) => hw * 0.0077;
  // 2D 树冠收窄后，3D 仍保留原来的树冠宽度与挂件比例（两套模式各自保持最佳观感）
  const WORLD_HW = [112, 178, 240, 290, 314];
  const X_RESTORE_3D = 1 / 0.8;
  const SIZE_COMPENSATE_3D = 1.075;

  const TIER_COLORS = [0x0c475b, 0x0f5769, 0x136877, 0x167884, 0x1a888c];

  function makeGlowTexture(THREE, stops) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    (stops || [
      [0, 'rgba(255,255,255,1)'],
      [0.22, 'rgba(255,242,205,.92)'],
      [0.55, 'rgba(255,206,120,.32)'],
      [1, 'rgba(255,206,120,0)'],
    ]).forEach(([p, col]) => g.addColorStop(p, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeMarkerTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 124);
    g.addColorStop(0, 'rgba(255,214,120,.32)');
    g.addColorStop(0.7, 'rgba(255,214,120,.12)');
    g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,22,50,.5)';
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#ffe6a8';
    ctx.setLineDash([24, 22]);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#fff4cf';
    ctx.beginPath();
    ctx.moveTo(128 - 34, 128);
    ctx.lineTo(128 + 34, 128);
    ctx.moveTo(128, 128 - 34);
    ctx.lineTo(128, 128 + 34);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeTagTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 76;
    const ctx = c.getContext('2d');
    const r = 26;
    ctx.beginPath();
    ctx.moveTo(20 + r, 12);
    ctx.arcTo(140, 12, 140, 64, r);
    ctx.arcTo(140, 64, 20, 64, r);
    ctx.arcTo(20, 64, 20, 12, r);
    ctx.arcTo(20, 12, 140, 12, r);
    ctx.closePath();
    ctx.fillStyle = '#fff4da';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2c2338';
    ctx.stroke();
    ctx.fillStyle = '#1d2b4d';
    ctx.font = '700 34px "WenKai", "KaiTi", "STKaiti", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('我的', 80, 41);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeTierGeometry(THREE, r, h, tierId) {
    const geo = new THREE.ConeGeometry(r, h, 30, 5, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = (y + h / 2) / h; // 0 = 底部, 1 = 树尖
      const ang = Math.atan2(z, x);
      const rad = Math.hypot(x, z);
      if (rad > 1e-4) {
        const wob = 1 + 0.032 * Math.sin(ang * 5 + tierId * 1.7 + t * 4.2) * (1 - t * 0.55);
        x *= wob; z *= wob;
        if (t < 0.045) {
          x *= 1 + 0.055 * Math.sin(ang * 7 + tierId * 1.3 + 0.6);
          z *= 1 + 0.055 * Math.sin(ang * 7 + tierId * 1.3 + 0.6);
          y += Math.sin(ang * 7 + tierId * 0.9) * 0.1 + 0.02;
        }
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function makeSnowBandGeometry(THREE, r, h, tierId, bandH) {
    // 盖在树冠下沿的一圈“积雪裙边”：始终比树冠大一圈，不会露出穿模的尖角
    const rTop = r * (1 - bandH / h) * 1.085 + 0.045;
    const rBot = r * 1.075 + 0.03;
    const geo = new THREE.CylinderGeometry(rTop, rBot, bandH, 44, 2, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = (y + bandH / 2) / bandH; // 0 下沿, 1 上沿
      const ang = Math.atan2(z, x);
      const nr = 1 + 0.026 * Math.sin(ang * 7 + tierId * 1.3 + 0.6) * (1 - t * 0.35);
      x *= nr; z *= nr;
      if (t < 0.12) y += Math.sin(ang * 7 + tierId * 0.9) * 0.08;
      else if (t > 0.88) y += Math.sin(ang * 7 + tierId * 0.9 + 1.1) * 0.028;
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function create(canvas, callbacks) {
    const cb = callbacks || {};
    const api = {
      ready: null,
      error: null,
      _ctrl: null,
      setState(state) {
        if (this._ctrl) this._ctrl.setState(state);
        else this._pendingState = state;
      },
      start() {
        this._wantRun = true;
        if (this._ctrl) this._ctrl.start();
      },
      stop() {
        this._wantRun = false;
        if (this._ctrl) this._ctrl.stop();
      },
      resize() {
        if (this._ctrl) this._ctrl.resize();
      },
      pulseWish(id) {
        if (this._ctrl) this._ctrl.pulseWish(id);
      },
      destroy() {
        if (this._ctrl) this._ctrl.destroy();
      },
    };
    api._wantRun = false;
    api._pendingState = null;

    api.ready = loadThree().then((THREE) => {
      const ctrl = init(THREE, canvas, cb);
      api._ctrl = ctrl;
      if (api._pendingState) ctrl.setState(api._pendingState);
      ctrl.resize();
      if (api._wantRun) ctrl.start();
      return api;
    }).catch((err) => {
      api.error = err;
      throw err;
    });
    return api;
  }

  function init(THREE, canvas, cb) {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    camera.position.set(0, 0.5, 12.7);
    camera.lookAt(0, 0.12, 0);

    // ---- 灯光 ----
    const hemi = new THREE.HemisphereLight(0xc6dcff, 0x1b2450, 1.05);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.55);
    keyLight.position.set(-4.8, 7.5, 8.5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x86b2ff, 0.35);
    fillLight.position.set(5.5, 2.5, -4);
    scene.add(fillLight);
    const warmLight = new THREE.PointLight(0xffb45e, 9, 11, 2);
    warmLight.position.set(0.3, 1.0, 2.8);
    scene.add(warmLight);
    const rimLight = new THREE.PointLight(0x62d6c8, 3, 10, 2);
    rimLight.position.set(-2.6, 1.8, 2.2);
    scene.add(rimLight);

    // ---- 贴图缓存 ----
    const textureLoader = new THREE.TextureLoader();
    const ornTextures = {};
    function getOrnTexture(id) {
      if (ornTextures[id]) return ornTextures[id];
      const url = global.WishOrnaments.standaloneDataUrl(id, 256);
      const tex = textureLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      ornTextures[id] = tex;
      return tex;
    }
    const glowTex = makeGlowTexture(THREE);
    const flakeTex = makeGlowTexture(THREE, [
      [0, 'rgba(255,255,255,1)'],
      [0.35, 'rgba(255,255,255,.85)'],
      [0.7, 'rgba(230,242,255,.25)'],
      [1, 'rgba(230,242,255,0)'],
    ]);
    const markerTex = makeMarkerTexture(THREE);
    const tagTex = makeTagTexture(THREE);

    // ---- 场景根节点 ----
    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    // ---- 雪地 ----
    const moundGeo = new THREE.SphereGeometry(2.75, 32, 12);
    const moundMat = new THREE.MeshStandardMaterial({ color: 0xdce9fb, roughness: 0.95, metalness: 0 });
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.scale.set(1, 0.17, 0.62);
    mound.position.set(0, -3.52, 0.05);
    treeGroup.add(mound);

    // ---- 树干 ----
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e452c, roughness: 0.92, flatShading: true });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.42, 1.05, 8, 1), trunkMat);
    trunk.position.set(0, -3.1, 0);
    treeGroup.add(trunk);
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.3, 8, 1), trunkMat);
    root.position.set(0, -3.48, 0);
    treeGroup.add(root);

    // ---- 树冠 ----
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xe9f2ff, roughness: 0.95, metalness: 0, flatShading: true });
    const TIERS = global.WishScene.TIERS;
    TIERS.forEach((tier) => {
      const topY = worldY(tier.top);
      const botY = worldY(tier.bottom);
      const h = topY - botY;
      const r = worldR(WORLD_HW[tier.id] ?? tier.hw);
      const mat = new THREE.MeshStandardMaterial({
        color: TIER_COLORS[tier.id % TIER_COLORS.length],
        roughness: 0.86,
        metalness: 0.02,
        flatShading: true,
      });
      const cone = new THREE.Mesh(makeTierGeometry(THREE, r, h, tier.id), mat);
      cone.position.y = (topY + botY) / 2;
      treeGroup.add(cone);

      const bandH = 0.25;
      const rim = new THREE.Mesh(makeSnowBandGeometry(THREE, r, h, tier.id, bandH), snowMat);
      rim.position.y = botY + bandH / 2 - 0.005;
      treeGroup.add(rim);


    });

    // ---- 树顶星 ----
    const starShape = new THREE.Shape();
    const R_OUT = 0.43, R_IN = 0.195;
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? R_OUT : R_IN;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.13, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.036, bevelSegments: 2, curveSegments: 2,
    });
    starGeo.center();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffc246, emissive: 0xff8a1c, emissiveIntensity: 0.18, roughness: 0.5, metalness: 0.2, flatShading: true,
    });
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(0, 3.56, 0.06);
    treeGroup.add(star);

    const starGlowMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd27a, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    });
    const starGlow = new THREE.Sprite(starGlowMat);
    starGlow.scale.set(2.35, 2.35, 1);
    starGlow.position.set(0, 3.56, 0.0);
    starGlow.renderOrder = 1;
    treeGroup.add(starGlow);

    const starLight = new THREE.PointLight(0xffcf7a, 4.5, 8, 2);
    starLight.position.set(0, 3.4, 1.2);
    treeGroup.add(starLight);

    // ---- 树上的暖色小灯（Points） ----
    (function addFairyLights() {
      const positions = [];
      let seed = 77123;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      TIERS.forEach((tier) => {
        const topY = worldY(tier.top), botY = worldY(tier.bottom);
        const rBase = worldR(tier.hw);
        const count = 12 + tier.id * 4;
        for (let i = 0; i < count; i++) {
          const t = 0.22 + rnd() * 0.7;
          const y = botY + (topY - botY) * t;
          const rad = rBase * (1 - t) * 0.97 + 0.05;
          const a = rnd() * Math.PI * 2;
          positions.push(Math.sin(a) * rad, y, Math.cos(a) * rad);
        }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        map: glowTex, color: 0xffe2a0, size: 0.24, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
      });
      const pts = new THREE.Points(geo, mat);
      pts.renderOrder = 2;
      treeGroup.add(pts);
    })();

    // ---- 飘雪 ----
    const SNOW_COUNT = window.innerWidth < 620 ? 190 : 300;
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowData = [];
    {
      let seed = 99881;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      for (let i = 0; i < SNOW_COUNT; i++) {
        const x = (rnd() - 0.5) * 11;
        const y = rnd() * 8.6 - 3.6;
        const z = (rnd() - 0.5) * 6.5 - 0.5;
        snowPos[i * 3] = x; snowPos[i * 3 + 1] = y; snowPos[i * 3 + 2] = z;
        snowData.push({ speed: 0.16 + rnd() * 0.34, drift: 0.25 + rnd() * 0.5, phase: rnd() * 6.28, amp: 0.08 + rnd() * 0.14 });
      }
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMatPts = new THREE.PointsMaterial({
      map: flakeTex, color: 0xffffff, size: 0.13, transparent: true, opacity: 0.85,
      depthWrite: false, sizeAttenuation: true,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMatPts);
    scene.add(snowPoints);

    // ---- 挂件层 ----
    const ornGroup = new THREE.Group();
    treeGroup.add(ornGroup);
    const ornamentMap = new Map(); // wishId -> obj
    let wishById = new Map();
    let state = null;

    function slotWorld(slot) {
      const tier = TIERS[slot.tier];
      const cy = worldY(slot.y);
      const topY = worldY(tier.top), botY = worldY(tier.bottom);
      const t = (cy - botY) / (topY - botY); // 0 底 1 顶
      const rBase = worldR(WORLD_HW[tier.id] ?? tier.hw);
      const u = ((slot.x - 300) * X_RESTORE_3D) / 300;
      const angle = u * 1.32;
      const rad = rBase * (1 - t) * 0.94 + 0.16;
      return new THREE.Vector3(Math.sin(angle) * rad, cy, Math.cos(angle) * rad);
    }

    function buildOrnament(wish) {
      const slot = global.WishScene.SLOTS[wish.slot] || global.WishScene.SLOTS[0];
      const center = slotWorld(slot);
      const hang = 0.36;
      const anchor = new THREE.Vector3(center.x, center.y + hang, center.z + 0.02);
      const baseSize = slot.size * 0.0138 * SIZE_COMPENSATE_3D;
      const mat = new THREE.SpriteMaterial({
        map: getOrnTexture(wish.ornament), transparent: true, depthWrite: false, alphaTest: 0.015,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(baseSize, baseSize, 1);
      sprite.position.copy(center);
      sprite.userData = { kind: 'ornament', wishId: wish.id };
      sprite.renderOrder = 10;
      ornGroup.add(sprite);

      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([anchor.x, anchor.y, anchor.z, center.x, center.y + baseSize * 0.32, center.z], 3));
      const lineMat = new THREE.LineBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.55 });
      const line = new THREE.Line(lineGeo, lineMat);
      ornGroup.add(line);

      const obj = {
        wishId: wish.id, slotId: wish.slot, ornament: wish.ornament, baseSize, anchor, center, hang,
        sprite, line, lineGeo, lineMat, mat, phase: slot.phase, born: performance.now(),
        mine: !!wish.mine, tag: null, glow: null, pulseUntil: 0,
      };

      if (wish.mine) {
        const gMat = new THREE.SpriteMaterial({
          map: glowTex, color: 0xffdd8a, transparent: true, opacity: 0.5,
          blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const glow = new THREE.Sprite(gMat);
        glow.scale.set(baseSize * 1.85, baseSize * 1.85, 1);
        glow.position.copy(center);
        glow.position.z -= 0.02;
        glow.renderOrder = 8;
        ornGroup.add(glow);
        obj.glow = glow;

        const tMat = new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthWrite: false, depthTest: false });
        const tag = new THREE.Sprite(tMat);
        tag.scale.set(0.5, 0.24, 1);
        tag.position.set(center.x, center.y - baseSize * 0.5 - 0.11, center.z + 0.03);
        tag.renderOrder = 12;
        ornGroup.add(tag);
        obj.tag = tag;
      }
      return obj;
    }

    function removeOrnament(obj) {
      ornGroup.remove(obj.sprite);
      ornGroup.remove(obj.line);
      obj.lineGeo.dispose();
      obj.lineMat.dispose();
      if (obj.glow) { ornGroup.remove(obj.glow); obj.glow.material.dispose(); }
      if (obj.tag) { ornGroup.remove(obj.tag); obj.tag.material.dispose(); }
      obj.mat.dispose();
    }

    // ---- 空位 + 标记 ----
    const markerMat = new THREE.SpriteMaterial({
      map: markerTex, transparent: true, depthWrite: false, depthTest: false, opacity: 1,
    });
    const marker = new THREE.Sprite(markerMat);
    marker.scale.set(1.22, 1.22, 1);
    marker.visible = false;
    marker.renderOrder = 20;
    marker.userData = { kind: 'marker' };
    treeGroup.add(marker);
    let markerSlot = null;

    // ---- 交互：旋转 + 点击 ----
    let yaw = 0, targetYaw = 0, pitch = 0, targetPitch = 0;
    let dragging = false, pointerId = null, lastX = 0, lastY = 0, downX = 0, downY = 0, moved = 0;
    let hoverCheckAt = 0;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    function setRay(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
    }

    function pick(clientX, clientY) {
      setRay(clientX, clientY);
      const targets = [marker];
      ornamentMap.forEach((o) => targets.push(o.sprite));
      const hits = raycaster.intersectObjects(targets, false);
      if (!hits.length) return null;
      return hits[0].object.userData;
    }

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      pointerId = e.pointerId;
      lastX = downX = e.clientX;
      lastY = downY = e.clientY;
      moved = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      canvas.classList.add('is-dragging');
    }
    function onPointerMove(e) {
      if (dragging && e.pointerId === pointerId) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        moved += Math.abs(dx) + Math.abs(dy);
        targetYaw = clamp(targetYaw + dx * 0.0062, -0.8, 0.8);
        targetPitch = clamp(targetPitch + dy * 0.0036, -0.22, 0.3);
        return;
      }
      // 桌面端悬停指针样式
      const now = performance.now();
      if (now - hoverCheckAt > 90) {
        hoverCheckAt = now;
        const hit = pick(e.clientX, e.clientY);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
      }
    }
    function onPointerUp(e) {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      canvas.classList.remove('is-dragging');
      if (moved < 8) {
        const hit = pick(e.clientX, e.clientY);
        if (hit) {
          if (hit.kind === 'marker' && cb.onAddClick) cb.onAddClick();
          else if (hit.kind === 'ornament' && cb.onOrnamentClick) cb.onOrnamentClick(hit.wishId);
        }
      }
    }
    function onPointerCancel(e) {
      if (e.pointerId === pointerId) {
        dragging = false;
        canvas.classList.remove('is-dragging');
      }
    }
    function onPointerLeave() {
      if (!dragging) canvas.style.cursor = 'grab';
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);

    // ---- 状态同步 ----
    function setState(next) {
      state = next || state || {};
      const wishes = Array.isArray(state.wishes) ? state.wishes : [];
      const newIds = new Set(wishes.map((w) => w.id));
      // 删除已经不存在的挂件
      for (const [id, obj] of Array.from(ornamentMap.entries())) {
        if (!newIds.has(id)) {
          removeOrnament(obj);
          ornamentMap.delete(id);
        }
      }
      wishById = new Map(wishes.map((w) => [w.id, w]));
      // 新增挂件；已存在的挂件如果被本人修改了挂件样式，原地换贴图并重新弹一下
      wishes.forEach((w) => {
        const existing = ornamentMap.get(w.id);
        if (!existing) {
          const obj = buildOrnament(w);
          ornamentMap.set(w.id, obj);
        } else if (existing.ornament !== w.ornament) {
          existing.ornament = w.ornament;
          existing.mat.map = getOrnTexture(w.ornament);
          existing.mat.needsUpdate = true;
          existing.born = performance.now();
        }
      });
      // 空位标记
      const canAdd = !!state.submissionsOpen && state.used < state.capacity;
      const nextSlot = canAdd ? global.WishScene.nextFreeSlot(wishes.map((w) => w.slot)) : null;
      if (nextSlot !== null && nextSlot !== undefined) {
        const slot = global.WishScene.SLOTS[nextSlot];
        const p = slotWorld(slot);
        marker.position.set(p.x, p.y, p.z + 0.1);
        marker.visible = true;
        markerSlot = nextSlot;
      } else {
        marker.visible = false;
        markerSlot = null;
      }
    }

    // ---- 动画循环 ----
    let running = false, rafId = 0, lastT = 0;
    let destroyed = false;

    function frame(now) {
      if (!running || destroyed) return;
      rafId = requestAnimationFrame(frame);
      const t = now / 1000;
      const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
      lastT = now;

      // 旋转与俯仰
      const autoYaw = Math.sin(t * 0.34) * 0.09;
      yaw = lerp(yaw, targetYaw + autoYaw, 1 - Math.pow(0.001, dt));
      pitch = lerp(pitch, targetPitch, 1 - Math.pow(0.001, dt));
      treeGroup.rotation.y = yaw;
      camera.position.y = 0.5 + pitch * 2.4;
      camera.lookAt(0, 0.12, 0);

      // 树顶星
      star.rotation.y = t * 0.55;
      const pulse = 0.9 + Math.sin(t * 1.8) * 0.1;
      starGlow.scale.set(2.35 * pulse, 2.35 * pulse, 1);
      starGlowMat.opacity = 0.46 + Math.sin(t * 1.8) * 0.08;
      starLight.intensity = 4.5 + Math.sin(t * 1.8) * 1.2;

      // 空位标记呼吸
      if (marker.visible) {
        const s = 1.22 + Math.sin(t * 2.4) * 0.09;
        marker.scale.set(s, s, 1);
        markerMat.opacity = 0.82 + Math.sin(t * 2.4) * 0.16;
      }

      // 挂件摆动
      ornamentMap.forEach((o) => {
        const age = (now - o.born) / 1000;
        let scaleMul = 1;
        if (age < 0.7) {
          // 弹出动画（带回弹）
          const k = clamp(age / 0.7, 0, 1);
          const s = 1.70158;
          const e = 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
          scaleMul = Math.max(0.001, e);
        }
        if (o.pulseUntil > now) {
          const k = (o.pulseUntil - now) / 1000;
          scaleMul *= 1 + 0.16 * Math.abs(Math.sin(k * Math.PI * 3));
        }
        o.sprite.scale.set(o.baseSize * scaleMul, o.baseSize * scaleMul, 1);

        const sw = Math.sin(t * 1.15 + o.phase);
        const sw2 = Math.sin(t * 0.92 + o.phase * 1.3);
        const x = o.anchor.x + sw * 0.035;
        const z = o.anchor.z + Math.cos(t * 0.8 + o.phase) * 0.02;
        const y = o.anchor.y - o.hang + sw2 * 0.008;
        o.sprite.position.set(x, y, z);
        o.mat.rotation = sw * 0.055;

        const arr = o.lineGeo.attributes.position.array;
        arr[0] = o.anchor.x; arr[1] = o.anchor.y; arr[2] = o.anchor.z;
        arr[3] = x; arr[4] = y + o.baseSize * 0.33 * scaleMul; arr[5] = z;
        o.lineGeo.attributes.position.needsUpdate = true;

        if (o.glow) {
          o.glow.position.set(x, y, z - 0.02);
          const gs = o.baseSize * (1.85 + Math.sin(t * 2 + o.phase) * 0.08) * scaleMul;
          o.glow.scale.set(gs, gs, 1);
        }
        if (o.tag) {
          o.tag.position.set(x, y - o.baseSize * 0.5 * scaleMul - 0.11, z + 0.03);
        }
      });

      // 飘雪
      const arr = snowGeo.attributes.position.array;
      for (let i = 0; i < SNOW_COUNT; i++) {
        const d = snowData[i];
        let y = arr[i * 3 + 1] - d.speed * dt;
        let x = arr[i * 3] + Math.sin(t * 0.7 + d.phase) * d.amp * dt + d.drift * 0.08 * dt;
        if (y < -3.7) { y = 5.0; }
        if (x > 5.6) x = -5.6;
        arr[i * 3] = x;
        arr[i * 3 + 1] = y;
      }
      snowGeo.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
    }

    function resize() {
      const parent = canvas.parentElement;
      const w = Math.max(1, parent ? parent.clientWidth : canvas.clientWidth);
      const h = Math.max(1, parent ? parent.clientHeight : canvas.clientHeight);
      const aspect = w / h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = aspect;
      camera.position.z = aspect < 0.82 ? 13.25 : 12.65;
      camera.updateProjectionMatrix();
    }

    function start() {
      if (running || destroyed) return;
      running = true;
      lastT = performance.now();
      rafId = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }
    function pulseWish(id) {
      const o = ornamentMap.get(id);
      if (o) {
        o.pulseUntil = performance.now() + 1500;
        targetYaw = 0;
        targetPitch = 0;
      }
    }
    function destroy() {
      destroyed = true;
      stop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      ornamentMap.forEach((o) => removeOrnament(o));
      ornamentMap.clear();
      renderer.dispose();
    }

    return { setState, start, stop, resize, pulseWish, destroy, _getWish: (id) => wishById.get(id) };
  }

  global.WishTree3D = { create };
})(window);
