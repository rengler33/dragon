import { examples } from './generatedSites';
import { expect,it } from 'vitest';
import { Fog, Mesh, Raycaster, Vector3 } from 'three';
import { GlassGarden } from '../src/world/glassGarden';
import { gardenCenter, regionAt, wildZone } from '../src/world/regions';
import { landmarkAt } from '../src/world/landmarks';
import { islandsAt } from '../src/world/islands';
import { caveAt } from '../src/world/discoveries';
import { wonders } from '../src/world/wonders';
import { forestAt, groundAt, REGION } from '../src/world/terrain';

it('reserves lava slopes for basalt and vents, including in distant regions',()=>{
  const volcanic=new Set<string>();
  for(const {x,z} of examples('volcano',3)) for(let i=-8;i<=8;i++) for(let j=-8;j<=8;j++){
    const site=landmarkAt(x+i*256,z+j*256);
    if(!site || regionAt(site.x,site.z)!=='volcano') continue;
    volcanic.add(site.kind);
    expect(forestAt(site.x,site.z)).toBe(0);
  }
  expect(volcanic).toEqual(new Set(['basalt','vent']));
});

it('keeps ordinary sky scenery outside the glass and lava regions',()=>{
  for(let i=-7;i<=7;i++) for(let j=-7;j<=7;j++){
    const x=i*REGION,z=j*REGION;
    const cave=caveAt(x,z);
    if(cave) expect(wildZone(cave.x,cave.z,270)).toBe(false);
    for(const w of [...wonders(i,j),...islandsAt(x,z)]) expect(wildZone(w.x,w.z)).toBe(false);
  }
});

it('leaves a dragon-sized passage through the garden on a round trip',()=>{
  const garden=new GlassGarden(new Fog(0,200,1664));
  garden.update(0,0,0);
  expect(garden.group.children).toHaveLength(0);
  const [home,other]=examples('glass',2);
  for(const {x,z} of [home,other,home]){
    expect(regionAt(x,z)).toBe('glass');
    expect(groundAt(x,z)).toBe(0);
    expect(gardenCenter(x,z)).toMatchObject({x,z});
    garden.update(x,z,23);
    expect(garden.group.visible).toBe(true);
    garden.group.updateMatrixWorld(true);
    const objects=garden.group.children.filter(m=>m instanceof Mesh);
    expect(objects.length).toBeGreaterThan(20);
    for(const x of [-15,0,15]){
      const ray=new Raycaster(new Vector3(x,112,780),new Vector3(0,0,-1),0,1560);
      ray.ray.applyMatrix4(garden.group.matrixWorld);
      expect(ray.intersectObjects(objects)).toHaveLength(0);
    }
  }
  garden.update(0,0,61);
  expect(garden.group.visible).toBe(false);
});
