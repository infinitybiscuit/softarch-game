// The player: a hard-hatted engineer who can run and jump, plus simple
// box collisions (stand on tops, get pushed out of sides, ride moving platforms).
import * as THREE from 'three';
import { person } from './build.js';

const SPEED = 6.2;       // metres per second
const JUMP = 10.5;       // take-off speed
const GRAVITY = -26;
const R = 0.38;          // body radius
const H = 1.75;          // body height
const STEP = 0.35;       // ledges lower than this are stepped up onto

export class Player {
  constructor(scene) {
    this.mesh = person({ body: 0xd9822b, hat: 0xffd23f });
    scene.add(this.mesh);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.spawn = new THREE.Vector3();
    this.grounded = false;
    this.on = null;          // the solid we are standing on
    this.coyote = 0;         // a moment of grace to jump after leaving a ledge
    this.facing = Math.PI;
    this.walk = 0;
    this.falls = 0;
  }

  place(p, facing = Math.PI) {
    this.pos.copy(p); this.spawn.copy(p); this.vel.set(0, 0, 0); this.facing = facing; this.on = null;
  }

  update(dt, move, jump, solids) {
    // Ride along with whatever we're standing on.
    if (this.on && this.grounded) this.pos.add(this.on.delta);

    // Ease towards the wanted speed (snappy on the ground, floaty in the air).
    const accel = (this.grounded ? 40 : 14) * dt;
    this.vel.x += THREE.MathUtils.clamp(move.x * SPEED - this.vel.x, -accel * SPEED, accel * SPEED);
    this.vel.z += THREE.MathUtils.clamp(move.z * SPEED - this.vel.z, -accel * SPEED, accel * SPEED);

    if (jump && (this.grounded || this.coyote > 0)) { this.vel.y = JUMP; this.grounded = false; this.coyote = 0; }
    this.vel.y = Math.max(-40, this.vel.y + GRAVITY * dt);

    // Sideways first, pushing out of any walls...
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    for (const s of solids) if (s.solid) this.pushOut(s.box);

    // ...then up and down, landing on tops and bumping heads on undersides.
    const prevY = this.pos.y;
    this.pos.y += this.vel.y * dt;
    this.grounded = false; this.on = null;
    for (const s of solids) {
      if (!s.solid) continue;
      const b = s.box;
      const m = R * 0.7;
      if (this.pos.x < b.min.x - m || this.pos.x > b.max.x + m || this.pos.z < b.min.z - m || this.pos.z > b.max.z + m) continue;
      if (this.vel.y <= 0 && prevY >= b.max.y - STEP && this.pos.y <= b.max.y) {
        this.pos.y = b.max.y; this.vel.y = 0; this.grounded = true; this.on = s;
      } else if (this.vel.y > 0 && prevY + H <= b.min.y + 0.05 && this.pos.y + H > b.min.y) {
        this.pos.y = b.min.y - H; this.vel.y = 0;
      }
    }
    this.coyote = this.grounded ? 0.12 : this.coyote - dt;

    if (this.pos.y < -30) { this.place(this.spawn, this.facing); this.falls++; this.onFall?.(); }

    // Face the way we're moving, and swing the legs.
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 0.5) {
      const want = Math.atan2(this.vel.x, this.vel.z) + Math.PI;
      let d = want - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * Math.min(1, dt * 14);
    }
    this.walk += dt * sp * 1.6;
    const swing = this.grounded ? Math.sin(this.walk) * Math.min(1, sp / SPEED) * 0.7 : 0.35;
    const u = this.mesh.userData;
    u.legL.rotation.x = swing; u.legR.rotation.x = -swing;
    u.armL.rotation.x = -swing; u.armR.rotation.x = swing;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.facing;
  }

  pushOut(b) {
    if (this.pos.y >= b.max.y - STEP || this.pos.y + H <= b.min.y) return;
    if (this.pos.x <= b.min.x - R || this.pos.x >= b.max.x + R || this.pos.z <= b.min.z - R || this.pos.z >= b.max.z + R) return;
    const px1 = b.max.x + R - this.pos.x, px2 = this.pos.x - (b.min.x - R);
    const pz1 = b.max.z + R - this.pos.z, pz2 = this.pos.z - (b.min.z - R);
    const px = Math.min(px1, px2), pz = Math.min(pz1, pz2);
    if (px < pz) { this.pos.x += px1 < px2 ? px1 : -px2; this.vel.x = 0; }
    else { this.pos.z += pz1 < pz2 ? pz1 : -pz2; this.vel.z = 0; }
  }
}
