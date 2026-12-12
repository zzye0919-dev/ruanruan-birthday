import * as THREE from './three-0.160.0.min.js';

const TAU = Math.PI * 2;
const { lerp, clamp } = THREE.MathUtils;
const smooth = p => p * p * (3 - 2 * p);
const ease = p => (1 - Math.exp(-5 * p)) / (1 - Math.exp(-5));
const range = (min, max) => lerp(min, max, Math.random());

function shader(geometry, fragment, uniforms, options = {}, screen = false) {
  return new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = ${screen ? 'vec4(position.xy, 0., 1.)' : 'projectionMatrix * modelViewMatrix * vec4(position, 1.)'};
      }`,
    fragmentShader: fragment,
    ...options,
  }));
}

function sky() {
  const mesh = shader(new THREE.PlaneGeometry(2, 2), `
    varying vec2 vUv;
    uniform vec3 night, haze;
    uniform vec2 drift;
    void main() {
      vec2 p = vUv - .5;
      vec2 field = p - drift;
      float mist = exp(-4.5 * dot(field * vec2(.8, 1.5), field * vec2(.8, 1.5)));
      float horizon = exp(-12. * abs(field.y + .18));
      vec3 color = mix(night * .48, night, 1. - vUv.y);
      color += haze * (.31 * mist + .085 * horizon);
      color *= 1. - .6 * smoothstep(.13, .72, length(p));
      gl_FragColor = vec4(color, 1.);
      #include <colorspace_fragment>
    }`, {
    night: { value: new THREE.Color() }, haze: { value: new THREE.Color() },
    drift: { value: new THREE.Vector2() },
  }, { depthWrite: false, depthTest: false }, true);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}

function halo(color, strength, screen = false) {
  const mesh = shader(new THREE.PlaneGeometry(2, 2), `
    varying vec2 vUv;
    uniform vec3 tint;
    uniform vec2 shape, center;
    uniform float gain;
    void main() {
      vec2 p = (vUv - center) * shape;
      float r2 = dot(p, p);
      float light = .65 * exp(-4.5 * r2) + .35 * exp(-16. * r2);
      gl_FragColor = vec4(tint, gain * light * (1. - smoothstep(.6, 1., r2)));
      #include <colorspace_fragment>
    }`, {
    tint: { value: new THREE.Color(color) }, gain: { value: strength },
    shape: { value: new THREE.Vector2(2, 2) }, center: { value: new THREE.Vector2(.5, .5) },
  }, {
    transparent: true, depthWrite: false, depthTest: !screen, blending: THREE.AdditiveBlending,
  }, screen);
  if (screen) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 100;
  }
  return mesh;
}

function stars(capacity) {
  const positions = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  const sizes = new THREE.BufferAttribute(new Float32Array(capacity * 2), 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('tint', colors);
  geometry.setAttribute('sizeAndAlpha', sizes);
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, pixels: { value: 1 } },
    vertexShader: `
      uniform float time, pixels;
      attribute vec3 tint;
      attribute vec2 sizeAndAlpha;
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp(sizeAndAlpha.x * pixels * 15. / max(2., -p.z), 1., 48.);
        vTint = tint;
        vAlpha = sizeAndAlpha.y * (.76 + .24 * sin(time * 1.65 + position.x * 7. + position.z * 3.))
          * smoothstep(.55, 2.2, -p.z) * (1. - smoothstep(65., 142., -p.z));
      }`,
    fragmentShader: `
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        vec2 p = 2. * gl_PointCoord - 1.;
        float r2 = dot(p, p);
        float light = (.32 * exp(-3. * r2) + .68 * exp(-19. * r2)) * (1. - smoothstep(.58, 1., r2));
        gl_FragColor = vec4(mix(vTint, vec3(1., .92, .8), exp(-30. * r2)), light * vAlpha);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    write(i, x, y, z, tint, size, opacity) {
      positions.setXYZ(i, x, y, z);
      colors.setXYZ(i, tint.r, tint.g, tint.b);
      sizes.setXY(i, size, opacity);
    },
    update(count, time, pixels) {
      geometry.setDrawRange(0, count);
      positions.needsUpdate = colors.needsUpdate = sizes.needsUpdate = true;
      this.clock(time, pixels);
    },
    clock(time, pixels) {
      material.uniforms.time.value = time;
      material.uniforms.pixels.value = pixels;
    },
  };
}

function makePlaque(milestone, badge, dateBadge) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const face = ctx.createRadialGradient(208, 162, 5, 258, 258, 240);
  face.addColorStop(0, '#4e2b52');
  face.addColorStop(.75, '#170f28');
  face.addColorStop(1, '#0c0919');
  ctx.beginPath();
  ctx.arc(256, 256, 234, 0, TAU);
  ctx.fillStyle = face;
  ctx.fill();
  for (const [radius, color, width] of [[229, '#bc8a56', 3], [211, '#ffd28b80', 1], [195, '#bd8b6a57', 1]]) {
    ctx.beginPath();
    ctx.arc(256, 256, radius, 0, TAU);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const angle = TAU * i / 60;
    const size = i % 5 ? 2 : 4;
    ctx.fillStyle = i % 5 ? '#e2b27e66' : '#ffdfae';
    ctx.fillRect(255 + 219 * Math.cos(angle), 255 + 219 * Math.sin(angle), size, size);
  }
  ctx.textAlign = 'center';
  const label = String(milestone ?? '');
  const sublabel = [badge, dateBadge].filter(Boolean).join(' · ');
  function fit(text, size, width, family) {
    ctx.font = 'bold ' + size + 'px ' + family;
    size = Math.floor(size * Math.min(1, width / Math.max(1, ctx.measureText(text).width)));
    ctx.font = 'bold ' + Math.max(1, size) + 'px ' + family;
    return size;
  }
  const baseline = 252 + fit(label, 258, 345, 'Georgia, serif') * .28;
  ctx.lineJoin = 'round';
  for (let offset = 11; offset > 0; offset--) {
    ctx.fillStyle = offset > 5 ? '#673324' : '#ba743a';
    ctx.fillText(label, 256 + offset * .42, baseline + offset);
  }
  const gold = ctx.createLinearGradient(0, 140, 0, 342);
  gold.addColorStop(0, '#fff7d9');
  gold.addColorStop(.47, '#ffd992');
  gold.addColorStop(.55, '#da8f47');
  gold.addColorStop(1, '#fff2c8');
  ctx.strokeStyle = '#ffeda6';
  ctx.lineWidth = 2.3;
  ctx.strokeText(label, 256, baseline);
  ctx.fillStyle = gold;
  ctx.fillText(label, 256, baseline);
  fit(sublabel, 24, 315, 'monospace');
  ctx.fillStyle = '#f0c58e';
  ctx.fillText(sublabel, 256, 381);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function metal(color, glow) {
  return new THREE.MeshStandardMaterial({
    color, emissive: glow, emissiveIntensity: .45, metalness: .64, roughness: .28,
  });
}

function portal(scene, meta, view) {
  const group = new THREE.Group();
  scene.add(group);
  const gold = metal(view.accent, view.accent);
  const violet = metal(view.accent2, view.accent2);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.42, .085, 24, 96), gold);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(1.18, .05, 16, 72), violet);
  inner.position.z = -.12;
  const outline = new THREE.Mesh(new THREE.TorusGeometry(1.53, .013, 8, 96),
    new THREE.MeshBasicMaterial({ color: '#edbd76' }));
  outline.position.z = -.06;
  const glow = halo('#f09c63', .23);
  glow.scale.set(2.85, 2.85, 1);
  glow.position.z = -.7;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.95), new THREE.MeshBasicMaterial({
    map: makePlaque(meta.milestone, meta.badge, meta.dateBadge), transparent: true, alphaTest: .4,
  }));
  plaque.position.z = -.23;
  const bevel = new THREE.Mesh(new THREE.CylinderGeometry(.89, .92, .11, 72), violet);
  bevel.rotation.x = Math.PI / 2;
  bevel.position.z = -.29;
  const orbit = new THREE.Group();
  const bead = new THREE.IcosahedronGeometry(.072, 1);
  const milestone = String(meta.milestone ?? '');
  const count = clamp(Number.parseInt(milestone, 10) || milestone.length * 3, 6, 18);
  for (let i = 0; i < count; i++) {
    const star = new THREE.Mesh(bead, gold);
    const a = i * TAU / count;
    star.position.set(Math.cos(a) * 1.66, Math.sin(a) * 1.66, .15 + Math.sin(a) * .09);
    orbit.add(star);
  }
  const key = new THREE.PointLight('#ffe2af', 24, 12);
  key.position.set(-2.5, 3.3, 4);
  const edge = new THREE.PointLight('#f08172', 13, 9);
  edge.position.set(2.7, -1.7, .8);
  const spot = new THREE.PointLight('#ffd18a', 0, 14);
  spot.position.set(.5, 1, 3.2);
  group.add(glow, rim, inner, outline, bevel, plaque, orbit, key, edge, spot);
  return { group, orbit };
}

function bursts(scene) {
  const sparkLimit = 384;
  const bed = stars(sparkLimit);
  scene.add(bed.points);
  const sparks = [];
  const rockets = [];
  const gift = new THREE.Group();
  scene.add(gift);
  const tones = ['#ffce7a', '#ff9d86', '#c7a8ff'].map(hex => new THREE.Color(hex));
  const gem = new THREE.OctahedronGeometry(.085);
  const materials = tones.map(tone => new THREE.MeshBasicMaterial({ color: tone, transparent: true }));
  const gems = Array.from({ length: 72 }, (_, i) => {
    const mesh = new THREE.Mesh(gem, materials[i % materials.length]);
    gift.add(mesh);
    return { mesh, velocity: new THREE.Vector3(), spin: new THREE.Vector3() };
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .025, 8, 72),
    new THREE.MeshBasicMaterial({ color: '#ffe0a7', transparent: true, depthWrite: false }));
  gift.add(ring);
  gift.visible = false;
  let giftTime = 0;

  function velocity(out, speed) {
    const y = range(-1, 1);
    const angle = range(0, TAU);
    const radius = Math.sqrt(1 - y * y) * speed;
    return out.set(Math.cos(angle) * radius, y * speed, Math.sin(angle) * radius);
  }

  return {
    clear() { sparks.length = rockets.length = 0; gift.visible = false; },
    launch(x, y, z, delay = 0) {
      rockets.push({ x, y: y - 3.7, z, vy: range(8.8, 10.7), age: -delay, tone: tones[rockets.length % tones.length] });
    },
    gift(x, y, z) {
      gift.visible = true;
      gift.position.set(x, y, z);
      giftTime = 0;
      for (const { mesh, velocity: v, spin } of gems) {
        mesh.position.set(0, 0, 0);
        mesh.rotation.set(range(0, TAU), range(0, TAU), range(0, TAU));
        mesh.scale.setScalar(range(.65, 1.55));
        velocity(v, range(1.5, 8.1));
        v.y += 1.7;
        spin.set(range(-7, 7), range(-7, 7), range(-7, 7));
      }
    },
    tick(dt, t, pixels) {
      let count = 0;
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.age += dt;
        if (r.age < 0) continue;
        r.y += r.vy * dt;
        r.vy -= 8 * dt;
        if (r.age < .53) {
          for (let j = 0; j < 7 && count < sparkLimit; j++) {
            bed.write(count++, r.x, r.y - j * .11, r.z, r.tone, 8 - j * .6, 1 - j * .13);
          }
          continue;
        }
        rockets.splice(i, 1);
        for (let j = 0; j < 48; j++) {
          sparks.push({ x: r.x, y: r.y, z: r.z, v: velocity(new THREE.Vector3(), range(1.5, 5.3)),
            age: 0, life: range(.72, 1.65), tone: r.tone, size: range(6, 12) });
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.age += dt;
        if (p.age >= p.life) { sparks.splice(i, 1); continue; }
        p.v.multiplyScalar(Math.exp(-1.15 * dt));
        p.v.y -= 1.9 * dt;
        p.x += dt * p.v.x;
        p.y += dt * p.v.y;
        p.z += dt * p.v.z;
        if (count < sparkLimit) bed.write(count++, p.x, p.y, p.z, p.tone, p.size, (1 - p.age / p.life) ** 1.5);
      }
      bed.update(count, t, pixels);
      if (!gift.visible) return;
      giftTime += dt;
      gift.visible = giftTime < 1.7;
      const drag = Math.exp(-1.55 * dt);
      materials.forEach(material => { material.opacity = 1 - smooth(clamp((giftTime - .55) / 1.15, 0, 1)); });
      gems.forEach(({ mesh, velocity: v, spin }) => {
        v.multiplyScalar(drag);
        v.y -= 5.7 * dt;
        mesh.position.addScaledVector(v, dt);
        mesh.rotation.x += dt * spin.x;
        mesh.rotation.y += dt * spin.y;
        mesh.rotation.z += dt * spin.z;
      });
      ring.scale.setScalar(.12 + 4.4 * (1 - Math.exp(-2.7 * giftTime)));
      ring.material.opacity = .72 * Math.max(0, 1 - giftTime / .72);
    },
  };
}

export function createCinemaStage({ canvas, acts, meta, onReady, onFallback }) {
  if (new URLSearchParams(location.search).get('cinema') === '0' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches || !acts.length) return null;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!gl || gl.isContextLost()) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  const camera = new THREE.PerspectiveCamera(47, 1, .1, 153);
  const scene = new THREE.Scene();
  const background = sky();
  const light = halo('#ffe8c1', 0, true);
  scene.add(background, light);
  const views = new Map(acts.map((act, index) => [act.id, {
    z: 8 - index * 16,
    night: new THREE.Color(act.theme?.skyNight || '#0b1021'),
    haze: new THREE.Color(act.theme?.skyHaze || '#342758'),
    accent: act.theme?.accent || '#ffbb82',
    accent2: act.theme?.accent2 || '#9dc9ff',
    climax: act.climax,
    type: act.type,
  }]));
  const first = views.values().next().value;
  const opening = [...views.values()].find(view => view.type === 'premiere');
  const entry = opening && portal(scene, meta, opening);
  if (entry) entry.group.position.set(0, .25, opening.z - 5.1);
  const field = stars(120 * views.size);
  scene.add(field.points);
  let count = 0;
  for (const view of views.values()) {
    const tones = [view.accent, view.accent2, '#fff0d2'].map(color => new THREE.Color(color));
    for (let i = 0; i < 120; i++) {
      field.write(count++, range(-15, 15), range(-8, 9), view.z - range(2, 24),
        tones[i % tones.length], range(1.8, 10), range(.24, .82));
    }
  }
  const effects = bursts(scene);
  const controller = new AbortController();
  const { signal } = controller;
  const night = first.night.clone();
  const haze = first.haze.clone();
  let target = first;
  let z = first.z;
  let flight;
  let frame = 0;
  let last = 0;
  let time = 0;
  let next = 0;
  let pixels = 1;
  let suspended = false;
  let destroyed = false;
  let ready = false;
  let enabled = true;

  function resize() {
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
    pixels = Math.min(devicePixelRatio || 1, 1.65, Math.sqrt(3200000 / (width * height)));
    renderer.setPixelRatio(pixels);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  function schedule() {
    if (!frame && !suspended && !destroyed && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function fail(event) {
    event?.preventDefault();
    destroy();
    onFallback?.();
  }

  function tick(now) {
    frame = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016;
    last = now;
    time += dt;
    let glow = 0;
    if (flight) {
      flight.elapsed += dt;
      const progress = clamp(flight.elapsed / .64, 0, 1);
      z = lerp(flight.z, target.z, ease(progress));
      night.lerpColors(flight.night, target.night, smooth(progress));
      haze.lerpColors(flight.haze, target.haze, smooth(progress));
      glow = Math.sin(Math.PI * progress) * (target.climax || target.type === 'ritual' ? .44 : .14);
      if (progress === 1) flight = null;
    }
    if (enabled && !flight && target.climax && time >= next) {
      effects.launch(range(-5, 5), range(1.2, 3), target.z - range(8, 13));
      next = time + range(3.2, 5.4);
    }
    if (entry) entry.orbit.rotation.z = time * .13;
    camera.position.set(Math.sin(time * .22) * .14, Math.cos(time * .19) * .10, z);
    background.material.uniforms.night.value.copy(night);
    background.material.uniforms.haze.value.copy(haze);
    light.material.uniforms.gain.value = glow;
    field.clock(time, pixels);
    effects.tick(dt, time, pixels);
    try {
      renderer.render(scene, camera);
      if (gl.isContextLost()) throw Error('WebGL context lost');
    } catch { fail(); return; }
    if (!ready) {
      ready = true;
      onReady?.();
    }
    schedule();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stop();
    controller.abort();
    const resources = new Set();
    scene.traverse(node => {
      if (node.geometry) resources.add(node.geometry);
      if (node.material?.map) resources.add(node.material.map);
      if (node.material) resources.add(node.material);
    });
    resources.forEach(resource => resource.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  }

  try {
    resize();
    field.update(count, time, pixels);
    window.addEventListener('resize', resize, { signal });
    canvas.addEventListener('webglcontextlost', fail, { signal });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : schedule(), { signal });
    schedule();
  } catch (error) {
    destroy();
    throw error;
  }

  return {
    setAct(id, { instant = false } = {}) {
      const view = views.get(id);
      if (!view) return;
      target = view;
      effects.clear();
      next = time + .35;
      if (instant || target.z === z) {
        flight = null;
        z = target.z;
        night.copy(target.night);
        haze.copy(target.haze);
      } else {
        flight = { z, night: night.clone(), haze: haze.clone(), elapsed: 0 };
      }
    },
    setFireworksEnabled(value) { enabled = value; if (!value) effects.clear(); },
    triggerPartyLight() {
      if (enabled) for (const [index, x] of [-3.4, 3.8, -.6].entries()) {
        effects.launch(x, 1.65 + index * .38, z - 7.5 - index * 1.7, index * .16);
      }
    },
    triggerGiftBurst(id) {
      const view = views.get(id);
      if (enabled && view?.type === 'gifts') effects.gift(0, .1, view.z - 5.1);
    },
    suspend() { suspended = true; stop(); },
    resume() { suspended = false; resize(); schedule(); },
    destroy,
  };
}
