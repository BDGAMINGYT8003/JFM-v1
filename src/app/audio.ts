export class AudioManager{
  private ctx?: AudioContext;
  private tickBuffer?: AudioBuffer;
  private enabled = true;

  async init(){
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    await this.ctx.resume().catch(()=>{});
    const el = document.getElementById("tick") as HTMLAudioElement;
    // Decode into buffer for precise scheduling
    const resp = await fetch(el.src, {cache:"force-cache"});
    const arr = await resp.arrayBuffer();
    this.tickBuffer = await this.ctx.decodeAudioData(arr);
  }
  toggle(){
    this.enabled = !this.enabled;
    return this.enabled;
  }
  async playTick(at?: number){
    if(!this.enabled || !this.ctx || !this.tickBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.tickBuffer;
    src.connect(this.ctx.destination);
    const t = at ?? this.ctx.currentTime;
    try{ src.start(t); }catch{}
  }
}
