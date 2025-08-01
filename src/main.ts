import { App3D } from "./app/App";
import { Countdown } from "./app/timer";
import { AudioManager } from "./app/audio";
import { setupUI } from "./app/ui";
import { useStore } from "./app/state";

// bootstrap
useStore.getState().hydrate();

const canvas = document.getElementById("scene") as HTMLCanvasElement;
const app = new App3D(canvas);
await app.init();

const audio = new AudioManager();
try { await audio.init(); } catch {}

const timer = new Countdown(audio);
timer.start();

setupUI(
  (secs:number)=>{ useStore.getState().setDuration(secs); },
  ()=> audio.toggle()
);

app.restorePressedIfNeeded();
app.update();

// Accessibility and mobile friendliness
document.addEventListener("gesturestart", e=>e.preventDefault());
document.addEventListener("gesturechange", e=>e.preventDefault());
document.addEventListener("gestureend", e=>e.preventDefault());
document.addEventListener("touchmove", e=>{ if(e.scale!==1) e.preventDefault(); }, { passive:false });

// When button pressed, ensure timer target is set on resume/page reload
window.addEventListener("pageshow", ()=>{
  const s = useStore.getState();
  if(s.pressed && s.targetTs && s.targetTs < Date.now()){
    // countdown finished; keep button down, time at 00:00:00
  }
});
