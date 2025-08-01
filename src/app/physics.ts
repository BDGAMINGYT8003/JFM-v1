import * as THREE from "three";

export type CoverState = {
  pose: number; // 0 closed, 1 fully slid aside
  velocity: number;
  canInteract: boolean;
}

export class CoverPhysics {
  state: CoverState = { pose:0, velocity:0, canInteract:true };
  private friction = 6.0;        // higher = stops faster
  private stiffness = 120.0;     // spring at bounds
  private dtClamp = 1/60;

  dragStartX = 0;
  dragging = false;

  update(dt:number){
    const s = this.state;
    // integrate simple 1D cover slider along X
    s.pose += s.velocity * dt;
    // bounds with spring
    if(s.pose < 0){ s.velocity += (0 - s.pose) * this.stiffness * dt; }
    if(s.pose > 1){ s.velocity += (1 - s.pose) * this.stiffness * dt; }
    // damping
    s.velocity *= Math.max(0, 1 - this.friction*dt);
    s.pose = Math.min(1, Math.max(0, s.pose));
  }

  onPointerDown(x:number){ this.dragging=true; this.dragStartX=x; }
  onPointerMove(x:number, sensitivity=0.004){
    if(!this.dragging) return;
    const dx = (x - this.dragStartX) * sensitivity;
    this.state.velocity += dx*60; // inject velocity from drag
    this.dragStartX = x;
  }
  onPointerUp(){ this.dragging=false; }
}

export function setGlassMaterial(mat: THREE.MeshPhysicalMaterial){
  mat.transparent = true;
  mat.roughness = 0.15;
  mat.metalness = 0.0;
  mat.clearcoat = 1;
  mat.clearcoatRoughness = 0.1;
  mat.transmission = 0.9;
  mat.thickness = 0.25;
  mat.ior = 1.45;
}
