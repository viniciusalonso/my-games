import * as THREE from 'three';

// Poeira suspensa: só aparece dentro do facho da lanterna.
const BOX = 7, COUNT = 700;

export class Dust {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: COUNT * 3 }, () => Math.random() * BOX), 3));
    this.u = {
      time: { value: 0 }, lampPos: { value: new THREE.Vector3() }, lampDir: { value: new THREE.Vector3() },
      power: { value: 0 }, height: { value: 1080 },
    };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float time, power, height; uniform vec3 lampPos, lampDir; varying float a;
        void main(){
          vec3 p = position;
          float s = fract(p.x * 7.13 + p.z * 3.7);
          p += vec3(sin(time * .21 + p.y * 3.) * .25, -time * (.02 + s * .03), cos(time * .17 + p.x * 3.) * .25);
          p = mod(p - cameraPosition, ${BOX}.) - ${BOX / 2} + cameraPosition;
          vec3 d = p - lampPos; float l = length(d);
          float cone = smoothstep(.82, .97, dot(d / l, lampDir));
          vec4 mv = viewMatrix * vec4(p, 1.);
          a = cone * power * (.25 + .75 * s) * smoothstep(.3, .9, l) * (1. - smoothstep(2., 3.4, l));
          gl_PointSize = clamp((.003 + .004 * s) * height / -mv.z, 1., height * .008);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float a;
        void main(){
          float r = length(gl_PointCoord - .5) * 2.;
          gl_FragColor = vec4(vec3(1., .93, .78) * a * max(0., 1. - r * r), 1.);
        }`,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  update(time, lamp, height) {
    this.u.time.value = time; this.u.height.value = height;
    this.u.lampPos.value.copy(lamp.position);
    this.u.lampDir.value.copy(lamp.target.position).sub(lamp.position).normalize();
    this.u.power.value = Math.min(1, lamp.intensity / 55) * 0.45;
  }
}
