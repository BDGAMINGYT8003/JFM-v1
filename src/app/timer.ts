import { useStore } from "./state";
import { AudioManager } from "./audio";

export class Countdown {
  private raf?: number;
  private audio: AudioManager;
  private timerEl: HTMLElement;
  private lastWhole?: number;

  constructor(audio:AudioManager){
    this.audio = audio;
    this.timerEl = document.getElementById("timer")!;
  }

  private fmt(total:number){
    const s = Math.max(0, Math.floor(total));
    const hh = Math.floor(s/3600).toString().padStart(2,"0");
    const mm = Math.floor((s%3600)/60).toString().padStart(2,"0");
    const ss = Math.floor(s%60).toString().padStart(2,"0");
    return `${hh}:${mm}:${ss}`;
  }

  start(){
    cancelAnimationFrame(this.raf!);
    const loop = async ()=>{
      const { targetTs } = useStore.getState();
      if(!targetTs){ this.timerEl.textContent = this.fmt(useStore.getState().duration); this.raf=requestAnimationFrame(loop); return; }
      const remain = (targetTs - Date.now())/1000;
      this.timerEl.textContent = this.fmt(remain);
      // tick sound each whole second boundary
      const whole = Math.floor(remain);
      if(this.lastWhole !== whole){
        this.lastWhole = whole;
        this.timerEl.classList.remove("pulse"); void this.timerEl.offsetWidth; this.timerEl.classList.add("pulse");
        this.audio.playTick();
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
}
