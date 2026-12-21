// A surveyed plot faces the nearer street. All positions are in metres.
// Angle zero looks out along the south road, with the station behind the well.
export const TAU = Math.PI * 2
export const radial = (a, r) => ({x: Math.sin(a)*r, z: Math.cos(a)*r})
export const range = (a,b)=>Math.hypot(a.x-b.x, a.z-b.z)
export const clamp = (v,min=0,max=1)=>Math.max(min, Math.min(max,v))
export const regions = [
  {name:'South Wash', source:'Glasswater', note:'A band of green persists beyond the salt flats.', water:34, metal:180, wood:420},
  {name:'Red Mesa', source:'Red Rock bore', note:'Copper stains the cliff. Heavy drill work and an iron seam.', water:42, metal:660, wood:60},
  {name:'Noon Viaduct', source:'Fog catchers', note:'Mist collects on the trestles before dawn. The rail yard holds scrap.', water:24, metal:420, wood:180},
  {name:'West Grove', source:'Juniper spring', note:'A high canopy above last year’s burn. Strong spring, shallow roots.', water:31, metal:95, wood:720}
]
export const plots=[]
function plot(a,r,extra={}) {
  const id=plots.length
  plots.push({id,a,r,...radial(a,r),rot:a+Math.PI,zone:Math.round(a*4/TAU)%4,
    street:r-6, ...extra})
}
plot(0,0,{rot:0,street:15.5})
for(const [num,r] of [[16,21.5],[24,33.5]]){
  for(let i=0;i<num;i++)plot((i+.5)*TAU/num,r)
}
for(let i=0;i<4;i++){
  let a=i*TAU/4
  plot(a,55,{source:true})
  for(const s of [-1,1])plot(a+s*.221,47,{outpost:true})
}
export const sourceId = i=>41+3*i
// These plot ids follow the original 53, so old construction and routes keep
// their addresses. The work face is on the road side of the exposed material.
export const localFields=[
  ['coal','Blackstep seam',6,49,186],
  ['metal','Cinder lode',20,48,386],
  ['wood','Juniper hollow',39,48,325],
  ['herd','Pronghorn flats',44,49,143],
  ['scrap','Broken siding',29,57,74]
].map(([kind,name,spoke,r,limit])=>{
  const id=plots.length
  plot(TAU*spoke/48,r,{field:true,street:r-4.18,kind,name,limit,spoke})
  return id
})
// A spring can be worked before a main reaches it. Its loading bank and
// the line's intake have independent addresses, rosters and inventories.
export const springId=i=>58+i
for(let i=0;i<4;i++){
  const lateral=[-7.1,-7.7,8.1,6.9][i]
  const a=i*TAU/4+Math.atan2(lateral,55)
  const r=Math.hypot(55,lateral)
  plot(a,r,{zone:i,kind:'spring',name:regions[i].source,street:r-4.18,field:true,limit:regions[i].water*1.5})
}
// Outlying settlements share the same continuous world. Each has a ring
// street, a clear approach between the plots, and three spurs to work faces.
// The first 62 addresses are never renumbered, including on old saves.
export const basinDepth=188
export const terrain=[
  {name:'Saffron Bend',pass:'Salt Cut',coal:310,fields:['Ochre seam','Delta iron','Willow flats'],note:'A long bend in the old river. Thick willow stands flank a shallow seam.'},
  {name:'Ironstep',pass:'Red Narrows',coal:230,fields:['Redcap seam','Mother lode','Scree grove'],note:'A rust-red shelf rich in iron. Bring timber to get a mine started.'},
  {name:'Crown Siding',pass:'Trestle Pass',coal:760,fields:['Crown coalfield','Rail vein','Windbreak'],note:'An abandoned spur marks the largest coalfield in the high country.'},
  {name:'Pinebreak',pass:'Juniper Gap',coal:165,fields:['Loam seam','Shale iron','Old forest'],note:'Beyond the fire scar the old forest stands. Iron is scarce here.'}
]
export function districtPoint(i,x,z){
  return [{x,z},{x:z,z:-x},{x:-x,z:-z},{x:-z,z:x}][i]
}
export function around(center,a,r){
  const d=radial(a,r)
  if(center){d.x+=center.x;d.z+=center.z}
  return d
}
export const basins=terrain.map((def,zone)=>{
  const a=zone*TAU/4,center=districtPoint(zone,0,basinDepth)
  const side=zone<2?1:-1
  // Skirt the intake, pass under a clear trestle arch, then wind through
  // two narrows. Construction crews use these very points as work fronts.
  const spine=[[0,49],[6*side,50],[6.6*side,55],[4*side,62],[1,71],
    [-2,83],[-2.6,97],[1,109],[2.6,121],[-1,136],[-2.6,148],[0,159],[0,171.5]]
    .map(([x,z])=>districtPoint(zone,x,z))
  const gates=[4,8].map((k,section)=>{
    const id=plots.length
    plot(a,section?121:71,{...spine[k],zone,gate:true,section,street:section?121:71})
    return id
  })
  function site(angle,r,attrs){
    const id=plots.length
    plot(angle,r,{...around(center,angle,r),center,far:true,zone,...attrs})
    return id
  }
  const lots=Array.from({length:10},(_,k)=>site(a+(k+.5)*TAU/10,22.5,{spoke:2*k+1}))
  const fields=['coal','metal','wood'].map((kind,k)=>{
    const spoke=[0,4,16][k]
    return site(a+spoke*TAU/20,38,{field:true,street:33.82,name:def.fields[k],kind,spoke,
      limit:k?regions[zone][kind]:def.coal})
  })
  return {zone,center,spine,gates,lots,fields,a}
})
// More land between the well and the four passes. Append addresses so a
// caravan, a job or a resident from an established save keeps its destination.
export const wildFields=[]
for(const [kind,name,spoke,r,limit] of [
  ['wood','Saltbrush wash',5.5,95,224],
  ['coal','Ember shelf',15.5,96,278],
  ['metal','Copperwind lode',20.5,110,252],
  ['wood','Rainshadow bend',32.5,80,172],
  ['scrap','Abandoned trestle',28.5,80,54],
  ['herd','Longhorn flats',41.5,128,143]
]){
  wildFields.push(plots.length)
  plot(TAU*spoke/48,r,{field:true,wild:true,kind,name,limit,street:r-5,spoke})
}
export const outerLots=[]
for(const [radius,count] of [[66,32],[81,48],[96,48],[111,48]]){
  for(let i=0;i<count;i++){
    const a=(i+.5)*TAU/count,q=radial(a,radius)
    if(Math.min(Math.abs(q.x),Math.abs(q.z))<10||Math.abs(q.z+62)<7)continue
    if(plots.some(p=>range(p,q)<10.3))continue
    outerLots.push(plots.length)
    plot(a,radius,{extension:true})
  }
}
export function openPlot(S,p){
  if(!p||p.extension&&!S.founding||p.source||p.gate||p.field||!p.id)return false
  const r=S.regions[p.zone]
  return p.far?r.pass>=2:!p.outpost||r.stage>=2
}
export const outside=p=>basins.find(d=>range(d.center,p)<58)
export const starting = [
  ['heartwell',0],['workshop',3],['frontier',4],['frontier',5],
  ['frontier',12],['lumber',13],['hunter',14],['warehouse',7],['frontier',2],['frontier',15]
]
// Doorways are waypoints on two ring roads. Keep travel off construction lots,
// and distribute arrivals around the Heartwell rather than inside the reservoir.
export const door = (id,offset=0,advance=0) => {
  const p=plots[id],r=p.street+advance
  if(p.gate)return {x:p.x,z:p.z}
  return around(p.center,p.a+offset/r,r)
}
// The route network ends at the curb. This last segment runs to the
// unloading cradle or dispatch steps, using the model's local +Z frontage.
const docks={
  lumber:[[-3.4,2],[3.2,1.8]],hunter:[[-3.2,1.5],[1.6,3.6]],
  foundry:[[-3.4,.4],[3.2,1.8]],warehouse:[[-2.8,3.6],[2.6,3.5]],
  salvage:[[-3.2,1.5],[3.2,1.8]],kitchen:[[-3.2,1.5],[1.6,3.6]]
}
export function dock(b,out=false){
  const p=plots[b.id],anchor=docks[b.type]?.[+out]
  if(!anchor)return door(b.id)
  const [x,z]=anchor,s=Math.sin(p.rot),c=Math.cos(p.rot)
  return {x:p.x+x*c+z*s,z:p.z-x*s+z*c}
}
// Two bedrolls per canvas shelter, off the tread of the south road.
// Overflow households shelter on the verge of the outer track.
export function campSpot(i){
  const s=i%2===0?1:-1
  return i<2?{x:1.32*s,z:18.55,a:Math.PI-s*.27}:radialTent(.163*s*(1+Math.floor((i-2)*.5)))
}
function radialTent(a){return {...radial(a,43.82),a:a+Math.PI}}
const nodes=[], links=[]
function join(a,b) {
  const d=range(nodes[a],nodes[b])
  links[a].push([b,d]);links[b].push([a,d])
}
const edge=[]
for (const [j,r] of [15.5,27.5,41,49].entries()) {
  edge[j]=nodes.length
  const n=j===3?4:48
  for(let i=0;i<n;i++) {
    const k=nodes.length
    nodes.push(radial(i*TAU/n,r));links[k]=[]
    if (i>0&&j!==3) join(k,k-1)
    if (i===n-1&&j!==3) join(k,edge[j])
    if (j>0 && i%(n/4)===0) join(k,edge[j-1]+i*48/n)
  }
}
function addNode(pt,parent){
  const id=nodes.length
  nodes.push(pt);links.push([])
  if(parent!=null)join(parent,id)
  return id
}
for(const id of localFields)addNode(door(id),edge[2]+plots[id].spoke)
for(let i=0;i<4;i++)addNode(door(springId(i)),edge[3]+i)
for(const d of basins){
  let parent=edge[3]+d.zone
  for(const p of d.spine.slice(1))parent=addNode(p,parent)
  const ring=[]
  for(let i=0;i<20;i++){
    const node=i===10?parent:addNode(around(d.center,d.a+i*TAU/20,16.5))
    if(i)join(node,ring[i-1])
    ring.push(node)
  }
  join(ring[0],ring[19])
  for(const id of d.fields)addNode(door(id),ring[plots[id].spoke])
}
const legacyCount=nodes.length
// Unsurfaced junctions are walking routes. Only the apron is built at
// founding. Paid segments change the cost used by the same pathfinder.
const streets=new Set()
export const junctions=[]
export const streetEdges=[]
export const junction=id=>nodes[id]
export const edgeKey=(a,b)=>a<b?a+'-'+b:b+'-'+a
function survey(a,b){
  const id=edgeKey(a,b)
  if(streets.has(id))return
  streets.add(id)
  streetEdges.push([a,b])
}
// Cross between the actual gaps in each row. Keep old saves on their
// original four spokes even when calculating a new route after load.
const crossings=new Set()
for(const [ring,step] of [[0,3],[48,2]])for(let i=0;i<48;i+=step){
  if(i%12===0)continue
  join(ring+i,ring+i+48)
  crossings.add(edgeKey(ring+i,ring+i+48))
}
for(let i=0;i<144;i++){
  if(i<48?i%3===0:i%2===0||i<96&&i%3===0)junctions.push(i)
  for(const [j] of links[i])if(j<144&&j>i)survey(i,j)
}
const rings=[edge[2]]
for(const r of [60,75,90,105]){
  const ring=nodes.length,prev=rings.at(-1)
  rings.push(ring)
  for(let i=0;i<48;i++){
    const k=addNode(radial(i*TAU/48,r))
    junctions.push(k)
    // Gaps in the radial lots leave room for through traffic.
    if((r!==75||i%3===0)&&i%12!==0&&
      (r!==60||!plots.some(p=>(p.field||p.outpost)&&p.r<60&&range(p,radial(i*TAU/48,p.r))<5.3))){
      join(k,prev+i);survey(k,prev+i)
    }
  }
  for(let i=0;i<48;i++){
    const a=ring+i,b=ring+(i+1)%48
    join(a,b);survey(a,b)
  }
}
for(const id of wildFields){
  const p=plots[id],ring=rings.reduce((a,b)=>Math.abs(p.street-Math.hypot(nodes[b].x,nodes[b].z))<Math.abs(p.street-Math.hypot(nodes[a].x,nodes[a].z))?b:a)
  addNode(door(id),ring+Math.floor(p.spoke))
}
const nearest=(p,S)=>{
  let k=0,d=Infinity
  const n=S?.founding?nodes.length:legacyCount
  for(let i=0;i<n;i++){
    const dx=nodes[i].x-p.x,dz=nodes[i].z-p.z,r=dx*dx+dz*dz
    if(r<d){k=i;d=r}
  }
  return k
}
const legacyPaths=new Map(), networks=new WeakMap()
function network(S){
  if(!S?.founding)return legacyPaths
  if(!networks.has(S))networks.set(S,new Map())
  return networks.get(S)
}
export const streetFactor=(S,a,b)=>S?.streets?.[edgeKey(a,b)]?2:1
function shortest(start,target,S,plan=false){
  const cache=network(S),key=plan?'plan'+start+':'+target:start*nodes.length+target
  if(cache.has(key))return cache.get(key)
  const dist=[],prev=[],open=new Set([start])
  dist[start]=0
  while(open.size){
    let i
    for(const k of open)if(i==null||dist[k]<dist[i])i=k
    open.delete(i)
    if(i===target)break
    for(const [k,d] of links[i]){
      if(!S?.founding&&(k>=legacyCount||crossings.has(edgeKey(i,k))))continue
      if(plan&&!streets.has(edgeKey(i,k)))continue
      const value=dist[i]+d/(plan?1:streetFactor(S,i,k))
      if(dist[k]==null||value<dist[k]){
        prev[k]=i;dist[k]=value;open.add(k)
      }
    }
  }
  const path=[]
  if(dist[target]!=null)for(let k=target;k!=null;k=prev[k])path.unshift(k)
  cache.set(key,path)
  return path
}
export function streetPlan(S,a,b){
  if(!S.founding||!junctions.includes(a)||!junctions.includes(b)||a===b)return null
  const way=shortest(a,b,S,true),edges=[]
  let length=0
  for(let i=1;i<way.length;i++){
    const u=way[i-1],v=way[i],key=edgeKey(u,v)
    if(u<48&&v<48||S.streets[key])continue
    edges.push(key)
    length+=range(nodes[u],nodes[v])
  }
  const overlap=S.jobs.some(j=>j.edges?.some(k=>edges.includes(k)))
  return {way,edges,length:Math.ceil(length),work:Math.max(4,Math.ceil(length*.36)),
    cost:{wood:Math.ceil(length/9)},issue:overlap?'Builders already working on this stretch':!edges.length?'Already connected by road':''}
}
export function finishStreet(S,j){
  for(const key of j.edges)S.streets[key]=true
  networks.delete(S)
}
export function route(from,end,side=0,S){
  const ids=shortest(nearest(from,S),nearest(end,S),S)
  const path=ids.map((id,i)=>{
    const p=nodes[id],l=Math.hypot(p.x,p.z)
    const point={x:p.x+p.x/l*side,z:p.z+p.z/l*side}
    if(i&&streetFactor(S,ids[i-1],id)>1)point.road=true
    return point
  })
  if(path.length>1&&range(from,path[1])<range(path[0],path[1]))path.shift()
  if(path.length && range(from,path[0])<.7)path.shift()
  path.push(end)
  return path
}
// A closed bridge stops traffic at the break. Workers repairing a span
// approach it from their own bank. Local travel stays possible on both sides.
const axis=p=>Math.max(Math.abs(p.x),Math.abs(p.z))
export function zoneAt(p){
  return Math.abs(p.x)>Math.abs(p.z)?(p.x>0?1:3):(p.z>0?0:2)
}
export function move(person,meters,S) {
  if(S){
    const distance=axis(person)
    const district=S.regions[zoneAt(person)]
    if(distance>59&&distance<168&&(!S.founding||Math.min(Math.abs(person.x),Math.abs(person.z))<6))meters*=district.grid&&district.integrity>0?3.35:1.87
    person.stranded=false
  }
  let walked=0
  while(person.path.length && meters>.00001){
    const next=person.path[0], d=range(person,next)
    if(S&&Math.min(Math.abs(person.x),Math.abs(person.z))<3&&S.regions[zoneAt(person)].integrity<=0&&(axis(person)-45.5)*(axis(next)-45.5)<0){
      person.stranded=true
      break
    }
    if (d>.02) person.face=Math.atan2(next.x-person.x,next.z-person.z)
    const factor=next.road?2:1
    if(d<=meters*factor) {person.x=next.x;person.z=next.z;person.path.shift();meters-=d/factor;walked+=d}
    else {person.x+=(next.x-person.x)*meters*factor/d;person.z+=(next.z-person.z)*meters*factor/d;walked+=meters*factor;break}
  }
  return walked
}

export function roadDistance(from,to,S,weighted=false){
  const trips=network(S)
  const key=(weighted?'time':'d')+from+':'+to
  if(!trips.has(key)){
    const start=door(from)
    const points=[start,...route(start,door(to),0,S)]
    trips.set(key,points.reduce((d,p,i)=>i?d+range(p,points[i-1])/(weighted&&p.road?2:1):0,0))
  }
  return trips.get(key)
}
