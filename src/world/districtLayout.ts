import { isExpedition, waterLevel, pan } from './expeditions';
import { lagoonPlan } from './tidewater';
import { brook, cottages, mill } from './highCountry';
import { fjordAxis, riverBend, riverBridges, type District } from './districts';
import { groundAt, heightAt } from './terrain';
import { hash01 } from './noise';
import { finish, type Steps } from './steps';

export const rand=(i:number,k=0)=>hash01(i,k,9123);
// Both the rendered pillar and its steering volume need the same profile.
export function chimneySeed(zone:District,index:number){
  return 1+index%10+10*(zone.seed%100000);
}

// Share the footprint of the tall scenery with the steering assist. Reserve
// a clear route down the valley and space around the bridge openings.
type Plant = {kind:'oak'|'elder'|'lodge'|'hall'|'pine'|'birch'|'pagoda'|'courtyard'|'blossom'|'cypress'|'lily'|'tower'|'tree'|'rock'; x:number; z:number; y:number;
  scale:number; yaw:number; height:number; radius:number; variant:number};
// Variable spans share their endpoints with the gatehouse positions.
export function crossings(zone:District){
  if(!zone.seed) return [-385,330].map(z=>({z,half:192}));
  const count=1+Math.floor(hash01(9,1,zone.seed)*3);
  return Array.from({length:count},(_,i)=>({
    z:(i-(count-1)/2)*480+(hash01(i,52,zone.seed)-.5)*220,
    half:165+hash01(i,53,zone.seed)*86,
  }));
}
const layouts=new WeakMap<District,Plant[]>();
export function layout(zone:District) {
  return finish(layoutSteps(zone));
}

/** layout(), pausing as it samples the ground. */
export function* layoutSteps(zone:District):Steps<Plant[]> {
  const saved=layouts.get(zone);
  if(saved) return saved;
  const list:Plant[]=[];
  const roll=(i:number,k=0)=>hash01(i,k,9123^zone.seed);
  function add(kind:Plant['kind'],x:number,z:number,scale:number,yaw:number,height:number,radius:number,variant=0,y=groundAt(zone.x+x,zone.z+z)){
    list.push({kind,x,z,scale,yaw,height:height*scale,radius:radius*scale,variant,y});
  }
  if(isExpedition(zone.kind)){
    const k=zone.kind;
    const forest=k==='moonwood';
    const count=forest?2200:k==='vlei'?405:k==='sonora'?860:k==='mars'?1350:3100;
    for(let i=0;i<count;i++){
      if(!(i&31))yield;
      const x=roll(i,33)*1820-910,z=roll(i,41)*1820-910;
      if(x*x+z*z>903**2)continue;
      const y=heightAt(zone.x+x,zone.z+z);
      if(y<2)continue;
      const s=.62+roll(i,51)*.87;
      if(k==='mars'){
        add('rock',x,z,s*(i%14?.49:1.45),i,0,0,i%4,y);
        continue;
      }
      if(Math.abs(x)<79)continue;
      if(k==='vlei' && pan(x,z,zone.phase)>.78)continue;
      if(k==='beehives' && (y>56||i%4))continue;
      if(k==='fuji' && y>146)continue;
      if(k==='karstlakes'||k==='torrent'){
        if(y<waterLevel(k,x,z,zone.phase)+4 || Math.abs(heightAt(zone.x+x,zone.z+z+5)-y)>6)continue;
      }
      if(forest){
        const tree=i%5===0;
        if(tree && Math.abs(x)<161+Math.max(0,-z)*.103)continue;
        if(!tree && i%4>1)continue;
        add(tree?'tree':'rock',x,z,s,i,tree?263:25,tree?23:5,tree?0:1+i%3,y);
      }else add('tree',x,z,s,i,k==='sonora'?29:39,k==='sonora'?6:11,i%4,y);
    }
  }else if(zone.kind==='lagoon'){
    const {trees,homes}=lagoonPlan(zone);
    for(const [x,,z] of trees)add('tree',x,z,1,0,280,59,0,0);
    for(const h of homes)add('lodge',h.x,h.z,h.scale,h.yaw,77,57,0,0);
  }else if(zone.kind==='hollow'){
    for(const p of cottages)add('lodge',p.x,p.z,1,p.yaw,43,46,p.variant);
    add('tower',mill.x,mill.z,1,0,85,32,6);
    for(let i=0;i<550;i++){
      if(!(i&31))yield;
      const x=roll(i,31)*1540-770,z=roll(i,87)*1620-810;
      if(Math.abs(x-brook(z))<102 || Math.hypot(x,z)>890)continue;
      if(Math.hypot(x-mill.x,z-mill.z)<84 || cottages.some(p=>Math.hypot(x-p.x,z-p.z)<73))continue;
      if(i%4===0){
        for(let j=0;j<6;j++)add('rock',x+roll(i,j)*31,z+roll(i,j+9)*29,1,i+j,0,0,7);
      }else add('oak',x,z,.55+roll(i,8)*.82,i,43,18);
    }
  }else if(zone.kind==='glacial'||zone.kind==='tussock'){
    const lake=zone.kind==='glacial';
    if(!lake)add('hall',-239,-62,1,0,66,69,1);
    for(let i=0;i<(lake?9600:2300);i++){
      if(!(i&31))yield;
      const x=roll(i,3)*1690-845,z=roll(i,4)*1750-875;
      if(Math.abs(x)<72 || Math.hypot(x,z)>920)continue;
      const h=heightAt(zone.x+x,zone.z+z);
      if(h<3||h>224)continue;
      if(lake){
        if(h<16 && i%5)continue;
        if(Math.abs(heightAt(zone.x+x+6,zone.z+z)-h)>7)continue;
        add('tree',x,z,.5+roll(i,7)*.84,i,37,13,i%3,h);
      }else if(Math.hypot(x+239,z+62)>118){
        add('rock',x,z,.62+roll(i,6)*1.1,i,0,0,i%7?0:2,h);
      }
    }
  }else if(zone.kind==='cove'){
    // Keep the north-south channel clear even as the ships swing at anchor.
    for(const [x,z,h,r] of [[-149,89,104,64],[153,-177,74,53],[-272,-108,83,43]])
      add('rock',x,z,1,0,h,r,0,0);
    for(let i=-3;i<=3;i++)add('lodge',298,i*54,1,0,68,46,0,0);
    for(let i=0;i<1550;i++){
      if(!(i&31))yield;
      const x=roll(i,2)*1540-770,z=roll(i,3)*1540-770;
      if(Math.abs(x)<122 || (x>0 && x<367 && Math.abs(z)<212))continue;
      const h=heightAt(zone.x+x,zone.z+z);
      if(h<3 || Math.hypot(x+272,z+108)<56)continue;
      if([[6,0],[-6,0],[0,6],[0,-6]].some(([u,v])=>
        Math.abs(heightAt(zone.x+x+u,zone.z+z+v)-h)>5))continue;
      const s=.86+roll(i,4)*1.36;
      add('tree',x,z,s,i,16,4,0,h);
    }
  }else if(zone.kind==='aurora'||zone.kind==='falls'||zone.kind==='paddies'||zone.kind==='geysers'||zone.kind==='reef'){
    const count=zone.kind==='aurora'?1900:zone.kind==='reef'?2500:1000;
    for(let i=0;i<count;i++){
      if(!(i&31))yield;
      const x=roll(i,27)*1780-890,z=roll(i,28)*1780-890,r=Math.hypot(x,z);
      if(r>895)continue;
      const h=heightAt(zone.x+x,zone.z+z);
      if(zone.kind==='reef'){
        if(h< -14||h> -2)continue;
        add('rock',x,z,.56+roll(i,9)*.89,i,0,0,i%4,Math.min(-7,h));
        continue;
      }
      if(h<3 || Math.abs(x)<90)continue;
      const scale=.55+roll(i,32)*.8;
      if(zone.kind==='paddies'&&r<651){
        if(h<21||i%3||list.some(p=>Math.hypot(x-p.x,z-p.z)<71))continue;
        if([[12,10],[-12,10],[12,-10],[-12,-10]].some(([u,v])=>
          Math.abs(heightAt(zone.x+x+u,zone.z+z+v)-h)>2))continue;
        add('lodge',x,z,.9+roll(i,58)*.21,x>0?-1.4:1.4,34,19,5,h);
        continue;
      }
      if(zone.kind==='falls' && (h<80||h<waterLevel('falls',x,z,zone.phase)+5))continue;
      if(zone.kind==='geysers'&&h<35)continue;
      add('tree',x,z,scale,i,58,14,i%4,h);
    }
  }else if(zone.kind==='baobabs'){
    for(let i=0;i<280;i++){
      if(!(i&31))yield;
      const z=i<28?Math.floor(i/2)*112-730:roll(i,80)*1600-800;
      const side=i%2?1:-1;
      const x=side*(i<28?105+roll(i,81)*23:232+roll(i,81)*540)+30*Math.sin(z/143+zone.phase);
      const s=i<28?.88+roll(i,82)*.29:.39+roll(i,82)*.65;
      if(Math.hypot(x,z)>877||list.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+s*48))continue;
      add('tree',x,z,s,i,172,46,i%5);
    }
  }else if(zone.kind==='icefall'){
    for(const side of [-1,1])for(let i=-16;i<=16;i++)for(let k=0;k<4;k++){
      const z=i*46+roll(i,k)*18;
      const x=side*(158+49*k+51*Math.sin(z/155+zone.phase+side)+roll(i,37)*24);
      const s=.8+.43*roll(i,k+side*19);
      add('rock',x,z,s,i,174,45,(i+16+k)%5,0);
    }
    for(let i=0;i<26;i++){
      if(!(i&31))yield;
      const x=(i%2?1:-1)*(63+roll(i,76)*55),z=roll(i,69)*1500-750;
      if(list.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+24))continue;
      add('rock',x,z,.22+roll(i,32)*.21,i,54,48,5,0);
    }
  }else if(zone.kind==='dunes'||zone.kind==='windows'||zone.kind==='flamingos'){
    for(let i=0;i<370;i++){
      if(!(i&31))yield;
      const x=roll(i,18)*1640-820,z=roll(i,19)*1640-820;
      if(Math.hypot(x,z)>850||Math.abs(x)<102)continue;
      const y=groundAt(zone.x+x,zone.z+z);
      if(zone.kind==='dunes'){
        if(y>2 && y<9 && i%3===0)add('tree',x,z,.55+roll(i,20)*.57,i,44,18,i%5,y);
      }else if(zone.kind==='windows'){
        if(Math.abs(x)>285&&i%3===0)add('rock',x,z,.5+roll(i,20)*.9,i,134,49,i%5,y);
      }else if(y>9 && i%2)add('tree',x,z,.6+roll(i,20)*.6,i,47,29,i%5,y);
    }
  }else if(zone.kind==='redwoods'||zone.kind==='pillars'||zone.kind==='socotra'){
    const forest=zone.kind==='redwoods',peaks=zone.kind==='pillars';
    for(let i=0;i<(forest?1350:peaks?290:540);i++){
      if(!(i&31))yield;
      const x=roll(i,17)*1720-860,z=roll(i,18)*1720-860;
      if(Math.hypot(x,z)>875 || Math.abs(x)<(peaks?131:forest?64:77))continue;
      if(!peaks && Math.abs(z+45*Math.sin(x/134))<47)continue;
      if(forest && Math.abs(Math.abs(x)-341-51*Math.sin(z/151))<46)continue;
      const scale=(peaks?.52:forest?.68:.53)+roll(i,19)*(peaks?.87:.66);
      const clearance=(peaks?58:forest?24:39)*scale;
      // Reserve the river corridor for the full span of the resident Sunwing.
      if(peaks && !zone.seed && Math.abs(x)-clearance<122)continue;
      if(list.some(p=>(p.x-x)**2+(p.z-z)**2<(clearance+p.radius)**2))continue;
      const y=groundAt(zone.x+x,zone.z+z);
      if(y<4)continue;
      add(peaks?'rock':'tree',x,z,scale,roll(i,20)*6.28,peaks?343:forest?267:69,
        peaks?58:forest?16:36,i%5,y);
    }
  }else if(zone.kind==='basalt'){
    // Seven-column clusters share their footprint with steering. Adjacent
    // clusters overlap at the edges to form continuous stepped headlands.
    for(let j=-14;j<=14;j++)for(const side of [-1,1])for(let k=0;k<7;k++){
      const z=j*53+(k%2)*26;
      const x=side*(127+k*48+47*Math.sin(z/153+zone.phase)+26*Math.cos(z/86));
      if(Math.hypot(x,z)>850 || Math.abs(x)<99)continue;
      const h=12+(k+1)*20*(.78+.33*Math.sin(z/77+side)+.22*Math.sin(z/36+k*.3))+roll(j,side*k)*22;
      add('rock',x,z,1,0,h,34,(j+15+k)%5,0);
    }
  }else if(zone.kind==='grove'){
    // Preserve a broad north-south passage, a cross trail through the
    // central glade and two bends where the trail splits around the trees.
    for(let i=0;i<2100;i++){
      if(!(i&31))yield;
      const x=roll(i,51)*1800-900,z=roll(i,52)*1800-900;
      const r=Math.hypot(x,z);
      if(r>920 || r<168 || Math.abs(x)<79 || Math.abs(z)<74)continue;
      if(Math.abs(Math.abs(x)-335-85*Math.sin(z/154+zone.phase))<66)continue;
      const scale=.88+roll(i,53)*.45;
      if(list.some(p=>(p.x-x)**2+(p.z-z)**2<(42*scale+38*p.scale)**2))continue;
      add('oak',x,z,scale,roll(i,54)*6.28,245,30,i%5);
    }
  }else if(zone.kind==='fjord'){
    // Keep the water and the glade beyond its head clear for a straight flight.
    for(const side of [-1,1]){
      const castleZ=side>0?92:413;
      add('hall',fjordAxis(zone,castleZ)+side*220,castleZ,side>0?1.1:.77,-side*Math.PI/2,158,63);
      for(let j=0;j<15;j++){
        const z=-128+j*51+roll(j,side)*8;
        if(Math.abs(z-castleZ)<72) continue;
        const s=.85+.25*roll(j,side+4);
        add('lodge',fjordAxis(zone,z)+side*151,z,s,-side*Math.PI/2,31,24,j%5);
      }
    }
    for(let i=0;i<3;i++){
      if(!(i&31))yield;
      for(const side of [-1,1]){
        add('elder',side*106,-340-190*i+side*12,1,-side*Math.PI/2,184,51,i);
      }
    }
    for(let i=0;i<850;i++){
      if(!(i&31))yield;
      const x=roll(i,31)*1480-740,z=roll(i,32)*1520-855;
      if(Math.abs(x)<74 || Math.hypot(x,z)>904 || (z>-255 && Math.abs(x-fjordAxis(zone,z))<208))continue;
      const y=groundAt(zone.x+x,zone.z+z);
      if(y<5 || y>300 || list.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+12))continue;
      const s=.6+roll(i,33)*1.03;
      if(z< -227 && i%4) add('birch',x,z,s,i,73,20,i%3,y);
      else add('pine',x,z,s,i,79,19,i%2,y);
    }
  }else if(zone.kind==='river'){
    const bridges=riverBridges(zone);
    // Stagger the landmarks on opposite banks and let smaller homes
    // line the waterfront between them. Keep the bridge approaches open.
    const first=roll(1,83)<.5?1:-1;
    for(const side of [-1,1]){
      for(let row=-6;row<=6;row++){
        const z=row*91+12*(roll(row,side)-.5);
        const bank=riverBend(zone,z),yaw=-side*Math.PI/2;
        const tower=side===first ? Math.abs(row)===5 : row===-2;
        if(tower) add('pagoda',bank+side*165,z,1.54+.55*roll(row,23),yaw,70,27);
        else if(bridges.every(b=>Math.abs(z-b.z)>54))
          add('courtyard',bank+side*136,z,.86+.16*roll(row,side+16),yaw,33,49,roll(row,side+6)>.55?1:0);
        if(roll(row,side+43)<.83)
          add('courtyard',bank+side*252,z,.84+.18*roll(row,side+38),yaw,33,49,1);
      }
      for(let i=0;i<100;i++){
        if(!(i&31))yield;
        const z=roll(i,side+21)*1320-660;
        const distance=i<28?86:315+roll(i,side+50)*312;
        if(distance<100 && bridges.some(b=>Math.abs(z-b.z)<34)) continue;
        const x=riverBend(zone,z)+side*distance;
        if(Math.hypot(x,z)>890 || list.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius+12)) continue;
        add('blossom',x,z,.7+roll(i,side+3)*.65,i,39,19,i%3);
      }
    }
  } else if(zone.kind==='marsh'){
    for(let i=0;i<Math.round(234*zone.width);i++){
      if(!(i&31))yield;
      const x=roll(i,43)*1460-730,z=roll(i,28)*1460-730;
      const h=groundAt(zone.x+x,zone.z+z);
      if(h>0 && Math.abs(x)>84) add('cypress',x,z,.6+roll(i)*.95,i,76,35);
      else if(!h && roll(i,23)<.64) add('lily',x,z,.64+roll(i)*.73,i,0,0);
    }
  } else if(zone.kind==='spire'){
    const spans=crossings(zone);
    for(const {z,half} of spans)for(const side of [-1,1])add('tower',side*half,z,1,0,280,45,0,67);
    const towerInterval=zone.seed?5+Math.floor(roll(0,88)*6):7;
    for(let i=0;i<96;i++){
      if(!(i&31))yield;
      const x=(220+roll(i,81)*490)*(i%2?1:-1),z=roll(i,29)*1410-705;
      if(zone.seed ? spans.some(b=>Math.abs(z-b.z)<110) : Math.abs(Math.abs(z)-350)<95)continue;
      // Low orchard trees along the banks frame the two gatehouses.
      if(i%towerInterval) add('tree',x,z,(1.6+roll(i))*(Math.abs(x)<335?.5:1),i,78,39);
      else add('tower',x,z,.7+roll(i)*.56,i,280,45,1+i%2);
    }
  } else if(zone.kind==='chimneys'){
    for(let i=0;i<Math.round(94*zone.width);i++){
      if(!(i&31))yield;
      const z=roll(i,28)*1450-725;
      const x=(i%2?1:-1)*(110+roll(i,42)*520)+48*Math.sin(z/(142*zone.stretch)+zone.phase);
      if(Math.abs(x)<100) continue;
      const width=Math.max(1,.59+roll(i,26)*.68);
      const height=(86+rand(chimneySeed(zone,i))*94)*(.72+roll(i,72)*.68);
      add('rock',x,z,.61+roll(i)*.82,i,height,47*width,i);
    }
  }
  layouts.set(zone,list);
  return list;
}
