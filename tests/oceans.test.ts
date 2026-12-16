import { oceanHeight, shoreDistance } from '../src/world/continents';
import { examples } from './generatedSites';
import {it,expect} from 'vitest';
import {Group,Mesh,Raycaster,Vector3} from 'three';
import {flightFloor,heightAt} from '../src/world/terrain';
import {marineSite} from '../src/world/marineSites';
import {MarineLife} from '../src/world/marine';
import {arrive,destinations} from '../src/game/destinations';
import {stepFlight} from '../src/game/flight';
import {skirtIslands} from '../src/world/islands';
import {districtAt,nearbySites} from '../src/world/districts';
import {bay} from '../src/world/bay';
import {coasts,coast,arches} from '../src/world/coasts';
import {mapFeatures,MAP_TILE} from '../src/world/mapTile';

it('mixes large oceans with continents and shallows',()=>{
  let count=0,wet=0,deep=0;
  for(let x=-128000;x<=128000;x+=1280)for(let z=-128000;z<=128000;z+=1280){
    const h=heightAt(x,z);
    count++;
    if(h<0)wet++;
    if(h< -60)deep++;
  }
  expect(wet/count).toBeGreaterThan(.35);
  // Open crossings replace the old scatter of offshore islets.
  expect(wet/count).toBeLessThan(.45);
  expect(deep/count).toBeGreaterThan(.22);
});

it('streams the eight coastlines and marks the extra regional sites on the map',()=>{
  const styles=new Set<string>();
  for(const style of coasts){
    const [zone]=examples('bay',1,d=>coast(d)===style);
    styles.add(coast(zone));
    const site=bay(new Group(),zone);
    site.update(20);
    expect(site.group.children.length).toBeGreaterThan(0);
    site.dispose();
    const province=zone;
    expect(districtAt(province.x,province.z)?.zone).toEqual(province);
    expect(mapFeatures(Math.floor(province.x/MAP_TILE),Math.floor(province.z/MAP_TILE)))
      .toContainEqual({x:province.x,z:province.z,icon:province.kind});
  }
  expect(styles).toEqual(new Set(coasts));
});

it('leaves a clear wingspan through both sea caves',()=>{
  const zone=districtAt(12000,8000)!.zone;
  const site=bay(new Group(),zone);
  site.update(12);
  site.group.updateMatrixWorld(true);
  for(const a of arches)for(const offset of [-28,0,28]){
    const ray=new Raycaster(new Vector3(a.x+offset,78,a.z+220),new Vector3(0,0,-1),0,440);
    expect(ray.intersectObjects(site.group.children.filter(m=>m instanceof Mesh))).toHaveLength(0);
    for(let z=-220;z<220;z+=8)expect(heightAt(zone.x+a.x+offset,zone.z+a.z+z)).toBeLessThan(0);
  }
  site.dispose();
});

it.each([0,1,2])('flies through Jade Bay from Jump at speed %i',v=>{
  const s=arrive(destinations.find(d=>d.name==='Jade Bay')!);
  for(let k=0;k<3400 && s.z>7500;k++){
    stepFlight(s,{steerX:0,steerY:0,boost:v?1:0,fastTravel:v===2},1/60,flightFloor,skirtIslands);
    if(s.scraping)throw new Error('Blocked channel');
  }
  expect(s.z).toBeLessThanOrEqual(7500);
  expect(s.y).toBeCloseTo(78);
});

it('keeps wildlife and fleets on water and unloads them inland',()=>{
  const ocean=new MarineLife();
  const seen=new Set<string>();
  for(let i=9;i<=84 && seen.size<5;i++)for(let j=0;j<60;j++){
    const site=marineSite(i,j);
    if(!site||seen.has(site.kind))continue;
    seen.add(site.kind);
    ocean.update(site.x,site.z,0);
    const group=ocean.group.children.find(g=>g.position.x===site.x)!;
    expect(group).toBeDefined();
    for(let t=0;t<180;t+=3){
      ocean.update(site.x,site.z,t);
      for(const obj of group.children){
        const x=site.x+obj.position.x,z=site.z+obj.position.z;
        expect(heightAt(x,z)).toBeLessThan(0);
        expect(flightFloor(x,z)).toBeGreaterThan(obj.position.y);
      }
    }
  }
  expect(seen.size).toBe(5);
  ocean.update(0,0,0);
  expect(ocean.group.children).toHaveLength(0);
});

it('breaks the old 32 km alignment in both directions',()=>{
  for(const [dx,dz] of [[32000,0],[0,32000]]){
    let changed=0,total=0;
    for(let x=-80000;x<=80000;x+=2000)for(let z=-80000;z<=80000;z+=2000){
      if((shoreDistance(x,z)>0)!==(shoreDistance(x+dx,z+dz)>0))changed++;
      total++;
    }
    expect(changed/total).toBeGreaterThan(.32);
  }
});

it('keeps landmark centres, streamed scenery and map icons in sync across cell edges',()=>{
  const seen=new Set<string>();
  for(let x=-81000;x<=81000;x+=9000)for(let z=-81000;z<=81000;z+=9000){
    for(const site of nearbySites(x,z)){
      const key=site.x+','+site.z;
      if(seen.has(key))continue;
      seen.add(key);
      for(const [dx,dz] of [[3100,0],[-3100,0],[0,3100],[0,-3100]]){
        expect(nearbySites(site.x+dx,site.z+dz)).toContainEqual(site);
      }
      const icons=mapFeatures(Math.floor(site.x/MAP_TILE),Math.floor(site.z/MAP_TILE));
      expect(icons).toContainEqual({icon:site.kind,x:site.x,z:site.z});
      if('seed' in site)expect(districtAt(site.x,site.z)?.zone).toEqual(site);
    }
  }
  expect(seen.size).toBeGreaterThan(80);
});

it('keeps deep ocean crossings free of emergent reefs and random destinations',()=>{
  let samples=0;
  for(let x=-81000;x<=81000;x+=750)for(let z=-81000;z<=81000;z+=750){
    if(Math.hypot(x,z)<14500 || shoreDistance(x,z)>-3200)continue;
    const shape={cut:0,peaks:0,granite:0,dome:0,plateau:0};
    if(oceanHeight(x,z,500,shape)>-100)throw Error('Shallow ridge in deep ocean');
    samples++;
  }
  expect(samples).toBeGreaterThan(1000);
  for(let x=-81000;x<=81000;x+=9000)for(let z=-81000;z<=81000;z+=9000){
    for(const site of nearbySites(x,z)){
      if('seed' in site && !site.seed)continue;
      expect(shoreDistance(site.x,site.z)).toBeGreaterThanOrEqual(-1200);
    }
  }
});
