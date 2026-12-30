import * as THREE from 'three';
import { START, cw } from './map.js';
import { beamTex } from './textures.js';

export const SPEED = { crouch: 1.35, walk: 2.6, run: 4.7 };
const NOISE = { crouch: 0.8, walk: 5, run: 14 }; // alcance do som dos passos, em metros

export class Player {
  constructor(world, camera, audio) {
    this.world = world; this.camera = camera; this.audio = audio;
    this.pos = { x: cw(START.x), z: cw(START.z) };
    this.yaw = 0; this.pitch = -0.05; // de costas para o portão
    this.eye = 1.62;
    this.stamina = 1; this.winded = false;
    this.battery = 1; this.lightOn = true;
    this.hidden = null;
    this.noise = 0; this.stepDist = 0; this.bob = 0; this.pantT = 0;
    this.crouching = false; this.running = false;

    this.lamp = new THREE.SpotLight(0xfff0cc, 0, 26, 0.64, 0.85, 1.2);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.set(1024, 1024);
    this.lamp.shadow.radius = 2.5;
    this.lamp.map = beamTex();
    this.lamp.shadow.camera.near = 0.3;
    this.lamp.shadow.bias = -0.002;
    this.lamp.shadow.normalBias = 0.03;
    world.scene.add(this.lamp, this.lamp.target);
    this.aim = new THREE.Vector3(0, 0, -1);
  }

  look(dx, dy, sens) {
    this.yaw -= dx * 0.0022 * sens;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * 0.0022 * sens));
    if (this.hidden) { // só dá para espiar pelas frestas
      const d = Math.atan2(Math.sin(this.yaw - this.hidden.yaw), Math.cos(this.yaw - this.hidden.yaw));
      this.yaw = this.hidden.yaw + Math.max(-0.6, Math.min(0.6, d));
      this.pitch = Math.max(-0.4, Math.min(0.4, this.pitch));
    }
  }

  hide(locker) {
    const [dx, dz] = locker.dir;
    this.hidden = { locker, yaw: Math.atan2(-dx, -dz), back: { ...this.pos } };
    this.yaw = this.hidden.yaw; this.pitch = 0;
    this.pos.x = locker.x + dx * 0.32; this.pos.z = locker.z + dz * 0.32;
    this.wasOn = this.lightOn; this.lightOn = false;
  }
  leave() {
    const { locker } = this.hidden;
    this.pos.x = locker.x + locker.dir[0] * 0.75; this.pos.z = locker.z + locker.dir[1] * 0.75;
    this.lightOn = this.wasOn;
    this.hidden = null;
  }

  update(dt, keys, time) {
    const { pos } = this;
    let f = 0, s = 0;
    if (!this.hidden) {
      f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    }
    const moving = !!(f || s);
    this.crouching = !this.hidden && !!keys.KeyC;
    const wantRun = !!(keys.ShiftLeft || keys.ShiftRight) && moving && !this.crouching;
    if (this.winded && this.stamina > 0.35) this.winded = false;
    this.running = wantRun && !this.winded;
    if (this.running) {
      this.stamina -= dt / 5.5;
      if (this.stamina <= 0) { this.stamina = 0; this.winded = true; }
    } else this.stamina = Math.min(1, this.stamina + dt / (moving ? 11 : 7));
    if (this.winded || this.stamina < 0.3) {
      this.pantT -= dt;
      if (this.pantT <= 0) { this.audio.pant(); this.pantT = 0.75; }
    }

    const mode = this.crouching ? 'crouch' : this.running ? 'run' : 'walk';
    this.noise = 0;
    if (moving) {
      const sp = SPEED[mode] * (f < 0 ? 0.75 : 1), n = Math.hypot(f, s);
      const sn = Math.sin(this.yaw), c = Math.cos(this.yaw);
      const ox = pos.x, oz = pos.z;
      pos.x += ((-sn * f + c * s) / n) * sp * dt;
      pos.z += ((-c * f - sn * s) / n) * sp * dt;
      this.world.resolve(pos, 0.3);
      const moved = Math.hypot(pos.x - ox, pos.z - oz);
      this.stepDist += moved; this.bob += moved * 4.2;
      if (moved > dt * 0.4) this.noise = NOISE[mode];
      if (this.stepDist > (this.running ? 1.75 : 1.35)) {
        this.stepDist = 0;
        this.audio.step(mode === 'run' ? 1 : mode === 'walk' ? 0.4 : 0.05);
      }
    }

    // câmera
    const eye = this.hidden ? 1.5 : this.crouching ? 0.95 : 1.62;
    this.eye += (eye - this.eye) * Math.min(1, dt * 9);
    this.camera.position.set(pos.x, this.eye + Math.sin(this.bob) * 0.035 + Math.sin(time * 1.4) * 0.008, pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bob / 2) * 0.006, 'YXZ');

    // lanterna, com um pequeno atraso em relação à mão
    if (this.lightOn) {
      this.battery = Math.max(0, this.battery - dt / 230);
      if (!this.battery) { this.lightOn = false; this.audio.click(); }
    }
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    this.aim.lerp(dir, Math.min(1, dt * 13)).normalize();
    let I = this.lightOn ? 55 : 0;
    if (this.battery < 0.15) I *= 0.45 + 0.35 * Math.sin(time * 6) * Math.sin(time * 2.3);
    this.lamp.intensity = Math.max(0, I);
    this.lamp.position.copy(this.camera.position)
      .add(new THREE.Vector3(0.18, -0.2, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw));
    this.lamp.target.position.copy(this.lamp.position).add(this.aim);
  }
}
