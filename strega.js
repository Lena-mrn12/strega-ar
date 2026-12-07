/* La Strega — composants A-Frame
 *  - strega-parole : fait « parler » le modèle (mouvement de bouche par déformation des vertex)
 *  - strega-souffle : respiration + léger balancement
 *  - bougie        : lumière vacillante
 *  - apparition    : fondu à l'apparition du marqueur
 */

/* Réglages de la bouche (espace du modèle). Modifiables avec ?debug */
window.STREGA_BOUCHE = window.STREGA_BOUCHE || {
  x: 0.0, y: 0.9, z: 0.08,      // centre de la bouche (commissures, ligne entre les lèvres)
  rx: 0.035, ry: 0.05, rz: 0.06, // rayon de la zone influencée (largeur, hauteur mâchoire, profondeur)
  ouverture: 0.012,              // ouverture max (unités du modèle)
  recul: 0.25,                   // la mâchoire recule un peu en s'ouvrant (vers -z)
  sombre: 0.85                   // assombrit la fente de la bouche quand elle s'ouvre
};

AFRAME.registerComponent('strega-parole', {
  schema: { actif: { default: false } },

  init: function () {
    const B = window.STREGA_BOUCHE;
    this.u = {
      uMouth: { value: new THREE.Vector3(B.x, B.y, B.z) },
      uRadius: { value: new THREE.Vector3(B.rx, B.ry, B.rz) },
      uOpen: { value: 0 },
      uMaxOpen: { value: B.ouverture },
      uBack: { value: B.recul },
      uDark: { value: B.sombre }
    };
    this.parole = { syll: 0, syllDur: 0.15, amp: 0, phraseLeft: 0, pause: 0.8 };
    this.ouv = 0;
    this.el.addEventListener('model-loaded', () => this.patch());
  },

  patch: function () {
    const u = this.u;
    const mesh = this.el.getObject3D('mesh');
    if (!mesh) return;
    mesh.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        m.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, u);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
              uniform vec3 uMouth; uniform vec3 uRadius; uniform float uOpen; uniform float uBack;
              varying float vGap;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              {
                vec3 d = (position - uMouth) / uRadius;
                float fallXZ = 1.0 - smoothstep(0.5, 1.0, length(vec2(d.x, d.z)));
                float fallY  = 1.0 - smoothstep(0.6, 1.0, -d.y);           // la mâchoire jusqu'au menton
                float sous   = 1.0 - smoothstep(-0.04, 0.06, d.y);          // seulement sous la ligne des lèvres
                float w = fallXZ * fallY * sous;
                transformed.y -= uOpen * w;
                transformed.z -= uOpen * uBack * w;
                vGap = (1.0 - smoothstep(0.25, 0.6, length(vec2(d.x, d.z * 0.5)))) *
                       (1.0 - smoothstep(0.0, 0.15, abs(d.y)));
              }`);
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
              uniform float uOpen; uniform float uMaxOpen; uniform float uDark; varying float vGap;`)
            .replace('#include <dithering_fragment>', `#include <dithering_fragment>
              gl_FragColor.rgb *= 1.0 - clamp(uOpen / uMaxOpen, 0.0, 1.0) * vGap * uDark;`);
        };
        m.customProgramCacheKey = () => 'strega-parole';
        m.needsUpdate = true;
      });
    });
    this.el.emit('strega-prete');
  },

  /* Enveloppe de parole procédurale : syllabes de 0,1–0,25 s, phrases de 5 à 16 syllabes, silences. */
  tick: function (t, dt) {
    dt = Math.min(dt || 16, 50) / 1000;
    const p = this.parole;
    let cible = 0;
    if (this.data.actif) {
      if (p.phraseLeft <= 0) {
        p.pause -= dt;
        if (p.pause <= 0) { p.phraseLeft = 5 + Math.floor(Math.random() * 12); p.syll = 1; }
      } else {
        p.syll += dt / p.syllDur;
        if (p.syll >= 1) {
          p.syll = 0; p.phraseLeft--;
          p.syllDur = 0.1 + Math.random() * 0.15;
          p.amp = Math.random() < 0.15 ? 0.15 : 0.35 + Math.random() * 0.65; // consonnes fermées parfois
          if (p.phraseLeft <= 0) p.pause = 0.45 + Math.random() * 1.1;
        }
        cible = p.amp * Math.pow(Math.sin(Math.PI * p.syll), 0.7);
      }
    }
    // lissage (la mâchoire a de l'inertie)
    const k = cible > this.ouv ? 22 : 14;
    this.ouv += (cible - this.ouv) * Math.min(1, k * dt);
    const force = /[?&]bouche=([\d.]+)/.exec(location.search);
    if (force) this.ouv = +force[1];
    this.u.uOpen.value = this.ouv * window.STREGA_BOUCHE.ouverture;
    this.u.uMaxOpen.value = window.STREGA_BOUCHE.ouverture;
  },

  /* utilisé par le mode debug */
  majReglages: function () {
    const B = window.STREGA_BOUCHE;
    this.u.uMouth.value.set(B.x, B.y, B.z);
    this.u.uRadius.value.set(B.rx, B.ry, B.rz);
    this.u.uBack.value = B.recul;
    this.u.uDark.value = B.sombre;
  }
});

AFRAME.registerComponent('strega-souffle', {
  tick: function (t) {
    const s = t / 1000, o = this.el.object3D;
    o.scale.y = o.userData.sy0 === undefined ? (o.userData.sy0 = o.scale.y) : o.userData.sy0 * (1 + 0.006 * Math.sin(s * 1.5));
    o.rotation.y = THREE.MathUtils.degToRad(1.8 * Math.sin(s * 0.37) + 0.8 * Math.sin(s * 0.91));
  }
});

AFRAME.registerComponent('bougie', {
  schema: { base: { default: 1.1 } },
  tick: function (t) {
    const s = t / 1000;
    const f = 0.82 + 0.1 * Math.sin(s * 7.3) + 0.06 * Math.sin(s * 13.1 + 1.7) + 0.05 * (Math.random() - 0.5);
    this.el.object3D.children.forEach((l) => { if (l.isLight) l.intensity = this.data.base * f; });
  }
});

/* Fondu d'apparition (de l'ombre vers la présence) */
AFRAME.registerComponent('apparition', {
  schema: { duree: { default: 1600 } },
  init: function () { this.t0 = null; this.fini = false; this.mats = []; },
  lancer: function () {
    if (this.fini || this.t0 !== null) return;
    const mesh = this.el.getObject3D('mesh'); if (!mesh) return;
    mesh.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { m.transparent = true; m.opacity = 0; this.mats.push(m); }); });
    this.t0 = performance.now();
  },
  tick: function () {
    if (this.t0 === null || this.fini) return;
    const a = Math.min(1, (performance.now() - this.t0) / this.data.duree);
    const e = a * a * (3 - 2 * a);
    this.mats.forEach((m) => { m.opacity = e; });
    if (a >= 1) { this.mats.forEach((m) => { m.transparent = false; m.opacity = 1; m.needsUpdate = true; }); this.fini = true; this.el.emit('apparue'); }
  }
});

/* Panneau de réglage de la bouche : ajouter ?debug à l'URL */
window.strepaDebug = function (stregaEl) {
  if (!/[?&]debug/.test(location.search)) return;
  const B = window.STREGA_BOUCHE;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;background:rgba(0,0,0,.75);color:#ddd;font:12px monospace;padding:8px;border-radius:6px;max-width:260px';
  const champs = [['x', -0.3, 0.3], ['y', 0, 1.2], ['z', -0.3, 0.3], ['rx', 0.005, 0.15], ['ry', 0.005, 0.15], ['rz', 0.005, 0.2], ['ouverture', 0, 0.05], ['recul', 0, 1], ['sombre', 0, 1]];
  const sortie = document.createElement('pre'); sortie.style.cssText = 'white-space:pre-wrap;margin:6px 0 0';
  champs.forEach(([k, a, b]) => {
    const l = document.createElement('label'); l.style.display = 'block';
    const r = document.createElement('input'); r.type = 'range'; r.min = a; r.max = b; r.step = (b - a) / 400; r.value = B[k]; r.style.width = '150px';
    const v = document.createElement('span'); v.textContent = ' ' + k + ' ' + (+B[k]).toFixed(3);
    r.oninput = () => { B[k] = +r.value; v.textContent = ' ' + k + ' ' + B[k].toFixed(3); maj(); };
    l.append(r, v); box.append(l);
  });
  box.append(sortie); document.body.append(box);
  const repere = document.createElement('a-sphere');
  repere.setAttribute('radius', 0.006); repere.setAttribute('color', 'red'); repere.setAttribute('material', 'shader: flat; depthTest: false');
  stregaEl.appendChild(repere);
  function maj() {
    repere.object3D.position.set(B.x, B.y, B.z);
    stregaEl.components['strega-parole'].majReglages();
    sortie.textContent = 'window.STREGA_BOUCHE = ' + JSON.stringify(B);
  }
  setTimeout(maj, 300);
};
