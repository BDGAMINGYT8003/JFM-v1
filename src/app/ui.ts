import { useStore } from "./state";

export function setupUI(apply: (secs:number)=>void, toggleAudio: ()=>boolean){
  const inp = document.getElementById("duration") as HTMLInputElement;
  const applyBtn = document.getElementById("apply") as HTMLButtonElement;
  const resetBtn = document.getElementById("reset") as HTMLButtonElement;
  const audioBtn = document.getElementById("audio") as HTMLButtonElement;

  // hydrate inputs from state
  const s = useStore.getState();
  inp.value = String(s.duration);

  applyBtn.onclick = ()=>{
    const val = Math.max(10, Math.min(86400, Number(inp.value)||1800));
    useStore.getState().pressed ? null : apply(val);
  };

  resetBtn.onclick = ()=>{
    useStore.getState().reset();
    location.reload();
  };

  audioBtn.onclick = ()=>{
    const enabled = toggleAudio();
    audioBtn.innerHTML = enabled
      ? '<i class="fa-solid fa-volume-high"></i>'
      : '<i class="fa-solid fa-volume-xmark"></i>';
  };
}
