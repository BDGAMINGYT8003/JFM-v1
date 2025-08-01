import { create } from "zustand";

type Persisted = {
  pressed: boolean;
  startTs?: number; // when the button was pressed
  targetTs?: number; // epoch when countdown hits zero
  duration: number;  // seconds
}
type Store = Persisted & {
  setDuration: (s:number)=>void;
  markPressed: ()=>void;
  reset: ()=>void;
  hydrate: ()=>void;
}

const KEY = "self_destruct_state_v1";

export const useStore = create<Store>((set,get)=>({
  pressed:false, duration:1800,
  setDuration:(s)=>{ set({duration:s}); localStorage.setItem(KEY, JSON.stringify({...get(), duration:s})); },
  markPressed: ()=>{
    const now = Date.now();
    const dur = get().duration;
    const next = { ...get(), pressed:true, startTs:now, targetTs: now + dur*1000 };
    set(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  },
  reset: ()=>{
    const base = {pressed:false, startTs:undefined, targetTs:undefined, duration:1800};
    set(base); localStorage.setItem(KEY, JSON.stringify(base));
  },
  hydrate: ()=>{
    try{
      const raw = localStorage.getItem(KEY);
      if(raw){ const parsed = JSON.parse(raw); set(state=>({...state, ...parsed})); }
    }catch{}
  }
}));

export function persistPartial(){
  const s = useStore.getState();
  localStorage.setItem(KEY, JSON.stringify({pressed:s.pressed, startTs:s.startTs, targetTs:s.targetTs, duration:s.duration}));
}
