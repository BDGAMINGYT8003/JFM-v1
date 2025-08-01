import * as THREE from "three";
import { OrbitControls } from "three-stdlib";
import { setGlassMaterial, CoverPhysics } from "./physics";
import { useStore, persistPartial } from "./state";

export class App3D {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  private controls: OrbitControls;

  private clock = new THREE.Clock();
  private coverPhys = new CoverPhysics();

  // meshes
  private base!: THREE.Mesh;
  private strip!: THREE.Mesh;
  private button!: THREE.Mesh;
  private cap!: THREE.Mesh;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  constructor(canvas:HTMLCanvasElement){
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:"high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera.position.set(0.9, 0.8, 1.2);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = Math.PI/4; this.controls.maxPolarAngle = Math.PI/2.1;
  }

  async init(){
    // lights
    const hemi = new THREE.HemisphereLight(0xffffff, 0x202020, 0.9);
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(1.5, 2.2, 1.2);
    dir.castShadow = true; dir.shadow.mapSize.set(2048,2048);
    this.scene.add(hemi, dir);

    // floor for subtle reflection
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(10,10),
      new THREE.MeshStandardMaterial({ color:0x0a0d12, roughness:0.9, metalness:0.0 })
    );
    floor.receiveShadow = true; floor.rotation.x = -Math.PI/2; floor.position.y = -0.01;
    this.scene.add(floor);

    // base with hazard striping
    const baseGeo = new THREE.BoxGeometry(1.4, 0.14, 1.4);
    const hazard = new THREE.MeshStandardMaterial({color:0x2b2b2b, roughness:0.6, metalness:0.2});
    const baseMat = hazard.clone(); baseMat.color.set(0x2d3138);
    this.base = new THREE.Mesh(baseGeo, baseMat); this.base.castShadow=true; this.base.receiveShadow=true;
    this.scene.add(this.base);

    // add top plate disc and stripes quad
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.62,0.06, 64),
      new THREE.MeshStandardMaterial({ color:0xa0a5ad, roughness:0.4, metalness:0.5 }));
    plate.position.y = 0.1; plate.castShadow=true; plate.receiveShadow=true; this.scene.add(plate);

    const stripesTex = makeHazardTexture();
    stripesTex.wrapS = stripesTex.wrapT = THREE.RepeatWrapping;
    stripesTex.repeat.set(3,3);
    const stripesMat = new THREE.MeshStandardMaterial({ map: stripesTex, roughness:0.7, metalness:0.3 });
    this.strip = new THREE.Mesh(new THREE.PlaneGeometry(1.25,1.25), stripesMat);
    this.strip.rotation.x = -Math.PI/2; this.strip.position.y = 0.13; this.strip.receiveShadow = true;
    this.scene.add(this.strip);

    // button (red)
    const btnMat = new THREE.MeshPhysicalMaterial({ color:0xff3b3b, roughness:0.3, metalness:0.1, clearcoat:0.6 });
    this.button = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,0.14,64), btnMat);
    this.button.position.set(0, 0.2, 0); this.button.castShadow = true; this.scene.add(this.button);

    // white bezel
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,0.08,64),
      new THREE.MeshStandardMaterial({ color:0xf0f3f9, roughness:0.25, metalness:0.1 }));
    bezel.position.set(0,0.16,0); bezel.receiveShadow=true; bezel.castShadow=true; this.scene.add(bezel);

    // glass cover (a box missing bottom)
    const capMat = new THREE.MeshPhysicalMaterial({ color:0xffffff });
    setGlassMaterial(capMat);
    const capGeo = new THREE.BoxGeometry(0.95,0.45,0.95);
    this.cap = new THREE.Mesh(capGeo, capMat); this.cap.position.set(0.0,0.47,0.0);
    this.cap.castShadow = true; this.cap.renderOrder = 1;
    this.scene.add(this.cap);

    window.addEventListener("resize", ()=>this.resize());
    this.resize();

    // pointer interactions
    const start = (e:PointerEvent)=>{ this.canvas.setPointerCapture(e.pointerId); this.coverPhys.onPointerDown(e.clientX); };
    const move = (e:PointerEvent)=>{ this.coverPhys.onPointerMove(e.clientX); };
    const end = (e:PointerEvent)=>{ this.coverPhys.onPointerUp(); };
    this.canvas.addEventListener("pointerdown", start);
    this.canvas.addEventListener("pointermove", move);
    this.canvas.addEventListener("pointerup", end);
    this.canvas.addEventListener("pointercancel", end);

    // click on button
    this.canvas.addEventListener("click", (e)=>{
      if(useStore.getState().pressed) return;
      // only if cover moved aside enough
      if(this.coverPhys.state.pose < 0.85) return;
      // raycast to button
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left)/rect.width)*2-1;
      this.pointer.y = -((e.clientY - rect.top)/rect.height)*2+1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObject(this.button, false);
      if(hit.length){
        this.latchButton();
        useStore.getState().markPressed();
        // small particle burst
        this.spawnBurst(hit[0].point);
      }
    });
  }

  private latchButton(){
    // animate button pressing then lock it
    const tl = { t:0 };
    const downY = 0.12;
    const startY = this.button.position.y;
    const anim = ()=>{
      tl.t += 0.12;
      const k = Math.min(1, tl.t);
      this.button.position.y = THREE.MathUtils.lerp(startY, downY, k);
      if(k<1) requestAnimationFrame(anim);
    }; anim();
  }

  private particles?: THREE.Points;
  private spawnBurst(origin: THREE.Vector3){
    const count = 150;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count*3);
    const vel = new Float32Array(count*3);
    for(let i=0;i<count;i++){
      pos[i*3+0] = origin.x; pos[i*3+1] = origin.y; pos[i*3+2] = origin.z;
      const v = new THREE.Vector3().randomDirection().multiplyScalar(THREE.MathUtils.randFloat(0.6,1.6));
      vel[i*3+0]=v.x; vel[i*3+1]=v.y; vel[i*3+2]=v.z;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos,3));
    geo.setAttribute("velocity", new THREE.BufferAttribute(vel,3));
    const mat = new THREE.PointsMaterial({ color:0xff3b3b, size:0.02, transparent:true, opacity:0.95 });
    this.particles = new THREE.Points(geo, mat);
    this.scene.add(this.particles);
    setTimeout(()=>{ if(this.particles){ this.scene.remove(this.particles); this.particles.geometry.dispose(); (this.particles.material as any).dispose(); this.particles=undefined; } }, 1200);
  }

  resize(){
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setSize(w,h,false);
    this.camera.aspect = w/h; this.camera.updateProjectionMatrix();
  }

  update(){
    const dt = Math.min(1/30, this.clock.getDelta());
    this.controls.update();

    // cover physics and transform: slide along +X to "open"
    this.coverPhys.update(dt);
    const pose = this.coverPhys.state.pose; // 0..1
    const slideX = THREE.MathUtils.lerp(0, 0.7, pose);
    const tilt = THREE.MathUtils.lerp(0, -0.12, pose);
    this.cap.position.x = slideX;
    this.cap.rotation.y = tilt;

    // button becomes un-interactable after pressed
    if(useStore.getState().pressed){
      this.coverPhys.state.canInteract = false;
    }

    // subtle reactive lighting
    this.button.material.emissive = new THREE.Color(0x330000);
    (this.button.material as any).emissiveIntensity = THREE.MathUtils.lerp(0.2, 1.2, pose);

    // if pressed persist occasionally
    if(useStore.getState().pressed) persistPartial();

    // particles update
    if(this.particles){
      const geo = this.particles.geometry as THREE.BufferGeometry;
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const vel = geo.attributes.velocity as THREE.BufferAttribute;
      for(let i=0;i<pos.count;i++){
        vel.setY(i, vel.getY(i) - 9.8*dt*0.4);
        pos.setX(i, pos.getX(i)+vel.getX(i)*dt);
        pos.setY(i, pos.getY(i)+vel.getY(i)*dt);
        pos.setZ(i, pos.getZ(i)+vel.getZ(i)*dt);
      }
      pos.needsUpdate = true; vel.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(()=>this.update());
  }

  // public API
  setDuration(sec:number){ /* handled via UI; no-op in 3D */ }

  restorePressedIfNeeded(){
    const s = useStore.getState();
    if(s.pressed){
      // lock button down visually
      this.button.position.y = 0.12;
      // keep cover anywhere; it remains non-functional
    }
  }
}

// utility: generate hazard stripes texture procedurally
function makeHazardTexture(size=512){
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.fillStyle = "#2b2b2b";
  g.fillRect(0,0,size,size);
  const stripe = size/12;
  for(let i=-size;i<size*2;i+=stripe){
    g.fillStyle = "#ffd200";
    g.beginPath();
    g.moveTo(i,0); g.lineTo(i+stripe,0); g.lineTo(i,size); g.lineTo(i-stripe,size); g.closePath(); g.fill();
  }
  g.globalCompositeOperation = "multiply";
  g.fillStyle="#00000088"; g.fillRect(0,0,size,size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
