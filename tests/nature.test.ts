import { expect,it } from 'vitest';
import { landmarkAt } from '../src/world/landmarks';
import { outcropAt,ROCK_CELL } from '../src/world/outcrops';
import { roadDistance } from '../src/world/roads';
import { flightFloor } from '../src/world/terrain';
import { regionAt } from '../src/world/regions';

it('keeps stone circles rare among ruins, and ground plants below two metres',()=>{
  let circles=0,ruins=0,plants=0;
  for(let i=-40;i<40;i++) for(let j=-40;j<40;j++){
    const site=landmarkAt(i*256,j*256);
    if(!site) continue;
    if(site.kind==='stones') circles++;
    if(['abbey','aqueduct','gatehouse','colonnade','watchtower'].includes(site.kind)) ruins++;
    if(site.kind==='mushrooms'||site.kind==='flowers'){
      expect(site.top-site.y).toBeLessThan(2);
      plants++;
    }
  }
  expect(plants).toBeGreaterThan(100);
  expect(circles).toBeGreaterThan(0);
  expect(ruins).toBeGreaterThan(circles*8);
});

it('keeps boulders clear of roads and includes them in low flight assistance',()=>{
  let count=0;
  for(let i=-10;i<=10;i++) for(let j=-10;j<=10;j++){
    const group=outcropAt(i*ROCK_CELL,j*ROCK_CELL);
    if(!group) continue;
    expect(regionAt(group.x,group.z)).not.toBe('glass');
    for(const rock of group.rocks){
      expect(roadDistance(rock.x,rock.z)).toBeGreaterThan(rock.w+12);
      expect(flightFloor(rock.x,rock.z)).toBeGreaterThanOrEqual(rock.y+rock.rise-0.001);
      count++;
    }
  }
  expect(count).toBeGreaterThan(200);
});
