import { createFlightState, FLIGHT, type FlightState } from './flight';
import { flightFloor } from '../world/terrain';

const key='dragon.flight.v1';
export function restore(raw:string|null) {
  try {
    const p=JSON.parse(raw??'null');
    if(!p || ![p.x,p.y,p.z,p.yaw,p.pitch,p.speed,p.roll,p.time].every(Number.isFinite)
      || Math.max(Math.abs(p.x),Math.abs(p.z))>1e10 || Math.abs(p.pitch)>1.6
      || Math.abs(p.roll)>1.6 || p.speed<0 || p.speed>200 || p.time<0) return;
    const state=createFlightState(p.x,Math.max(flightFloor(p.x,p.z)+FLIGHT.minClearance,Math.min(p.y,FLIGHT.ceiling)),p.z,p.yaw);
    return {state:Object.assign(state,{pitch:p.pitch,roll:p.roll,speed:p.speed}),time:p.time as number,
      hour:Number.isFinite(p.hour)&&p.hour>=0&&p.hour<24?p.hour as number:undefined};
  } catch { return; }
}

export function resume(params:URLSearchParams) {
  // Explicit travel links start at their destination. A refresh there still resumes.
  const reload=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
  if(reload?.type!=='reload' && ['x','z','yaw','y','home'].some(k=>params.has(k))) return;
  try { return restore(localStorage.getItem(key)); } catch { return; }
}

export function autosave(state:FlightState,time:()=>number,hour:()=>number){
  const save=()=>{
    try { localStorage.setItem(key,JSON.stringify({...state,time:time(),hour:hour()})); } catch { /* Private storage may be disabled. */ }
  };
  setInterval(()=>{if(!document.hidden) save();},2000);
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) save();});
  if(import.meta.hot) import.meta.hot.on('vite:beforeFullReload',save);
}
