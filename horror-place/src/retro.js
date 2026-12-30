import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const RETRO_H = 270;  // resolução interna do modo PS1
const MAX_H = 900;    // teto do modo normal
const snapRes = { value: new THREE.Vector2(0, 0) }; // 0 = sem tremor

// No modo PS1, "treme" os vértices numa grade grossa, como o hardware sem ponto flutuante.
function patch(m) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSnap = snapRes;
    s.vertexShader = 'uniform vec2 uSnap;\n' + s.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      if (uSnap.x > 0.0 && gl_Position.w > 0.0) {
        gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + 0.5) / uSnap * gl_Position.w;
      }`);
  };
  m.customProgramCacheKey = () => 'snap';
  return m;
}
// Relevo e aspereza vêm junto com a textura (ver tex() em textures.js).
export const surface = (o) => {
  const { normal, rough = 0.85 } = o.map?.userData || {};
  return patch(new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0, ...(normal && { normalMap: normal }), ...o }));
};
export const basic = (o) => patch(new THREE.MeshBasicMaterial(o));

export class RetroPost {
  constructor(renderer) {
    this.renderer = renderer;
    this.retro = false;
    this.scale = 1; this.slow = 0; this.frames = 0; // resolução adaptativa
    this.bloom = new UnrealBloomPass(new THREE.Vector2(480, 270), 0.32, 0.6, 1.1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tex: { value: null }, depth: { value: null }, res: { value: new THREE.Vector2(480, 270) },
        proj: { value: new THREE.Vector4() }, // tan(fov/2)*aspecto, tan(fov/2), near, far
        time: { value: 0 }, fear: { value: 0 }, fade: { value: 0 }, bright: { value: 1 }, retro: { value: 0 }, past: { value: 0 },
      },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `
        varying vec2 v; uniform sampler2D tex, depth; uniform vec2 res; uniform vec4 proj;
        uniform float time, fear, fade, bright, retro, past;
        float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
        float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
        vec3 viewPos(vec2 uv){
          float z = texture2D(depth, uv).r;
          float d = proj.z * proj.w / (proj.w - z * (proj.w - proj.z));
          return vec3((uv * 2. - 1.) * proj.xy * d, -d);
        }
        // Escurece cantos e frestas (oclusão ambiente em espaço de tela).
        float occlusion(vec2 uv){
          vec3 p = viewPos(uv);
          if (-p.z > 22.) return 1.;
          vec3 n = normalize(cross(dFdx(p), dFdy(p)));
          float a = hash(floor(uv * res)) * 6.283, sum = 0.;
          vec2 r = .45 / (-p.z * proj.xy * 2.);
          r = min(r, vec2(.16));
          for (int i = 0; i < 12; i++) {
            float k = (float(i) + .5) / 12.;
            float t = a + float(i) * 2.4;
            vec3 q = viewPos(uv + vec2(cos(t), sin(t)) * r * k) - p;
            float l2 = dot(q, q);
            sum += max(0., dot(q, n) - .012 * -p.z) / (l2 + .02) * step(l2, .4);
          }
          return max(.25, 1. - sum * .06);
        }
        void main(){
          vec2 uv = v;
          uv.x += sin(uv.y * 40. + time * 9.) * .0018 * fear;
          vec2 px = floor(uv * res);
          vec2 c = uv - .5;
          vec2 ca = c * (mix(.0008, .002, retro) + .01 * fear);
          vec3 col = vec3(texture2D(tex, uv + ca).r, texture2D(tex, uv).g, texture2D(tex, uv - ca).b);
          if (retro < .5) col *= occlusion(uv);
          col *= bright;
          col = col / (1. + col * .55);
          col = pow(max(col, 0.), vec3(1. / 2.2));
          float l = dot(col, vec3(.3, .59, .11));
          col = mix(col, vec3(l) * vec3(1.05, .97, .88), .22 + .3 * fear);
          col = mix(col, vec3(l) * vec3(1.18, .98, .7) + .03, past * .8); // lembrança em sépia
          float t = floor(time * 18.);
          col += (hash(px + t * 17.13) - .5) * (mix(.03, .055, retro) + .06 * fear);
          col *= 1. - dot(c, c) * (1.25 + 1.2 * fear);
          if (retro > .5) col = floor(col * 31. + bayer4(px)) / 31.;
          gl_FragColor = vec4(col * (1. - fade), 1.);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
  }

  setRetro(on) {
    if (this.retro === on && this.rt) return;
    this.retro = on;
    this.rt?.depthTexture.dispose(); this.rt?.dispose(); this.rt = null;
    if (this.w) this.resize(this.w, this.h);
  }

  resize(w, h) {
    this.w = w; this.h = h;
    const { renderer, retro } = this;
    renderer.setPixelRatio(retro ? 1 : Math.min(devicePixelRatio, MAX_H / h));
    renderer.setSize(w, h);
    renderer.domElement.style.imageRendering = retro ? 'pixelated' : 'auto';
    const rh = retro ? RETRO_H : Math.max(270, Math.round(renderer.domElement.height * this.scale));
    const rw = Math.max(160, Math.round((rh * w) / h));
    if (!this.rt) {
      const filter = retro ? THREE.NearestFilter : THREE.LinearFilter;
      this.rt = new THREE.WebGLRenderTarget(rw, rh, {
        minFilter: filter, magFilter: filter, type: THREE.HalfFloatType, samples: retro ? 0 : 2,
        depthTexture: new THREE.DepthTexture(rw, rh, THREE.UnsignedIntType),
      });
    } else this.rt.setSize(rw, rh);
    this.bloom.setSize(rw / 2, rh / 2); // o brilho é borrado mesmo; meia resolução basta
    const u = this.mat.uniforms;
    u.tex.value = this.rt.texture; u.depth.value = this.rt.depthTexture;
    u.res.value.set(rw, rh); u.retro.value = retro ? 1 : 0;
    snapRes.value.set(retro ? rw / 2 : 0, retro ? rh / 2 : 0);
  }

  // Baixa a resolução aos poucos se a máquina não der conta (menos de ~40 quadros por segundo).
  tune(ms) {
    if (this.retro || ms > 250) return; // aba escondida ou travada carregando
    this.frames++; if (ms > 25) this.slow++;
    if (this.frames < 90) return;
    if (this.slow > 60 && this.scale > 0.5) { this.scale = Math.max(0.5, this.scale * 0.8); this.resize(this.w, this.h); }
    this.frames = this.slow = 0;
  }

  render(scene, camera) {
    const t = Math.tan((camera.fov * Math.PI) / 360);
    this.mat.uniforms.proj.value.set(t * camera.aspect, t, camera.near, camera.far);
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);
    if (!this.retro) this.bloom.render(this.renderer, null, this.rt, 0, false);
    this.renderer.setRenderTarget(null);
    this.quad.render(this.renderer);
  }
}
