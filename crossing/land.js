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
export const starting = [
  ['heartwell',0],['workshop',3],['frontier',4],['frontier',5],
  ['frontier',12],['lumber',13],['hunter',14],['warehouse',7],['frontier',2],['frontier',15]
]
// Doorways are waypoints on two ring roads. Keep travel off construction lots,
// and distribute arrivals around the Heartwell rather than inside the reservoir.
export const door = (id, offset=0) => {
  const p=plots[id]
  return radial(p.a+offset/p.street,p.street)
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
const nearest = p=>{
  let k=0,d=Infinity
  for(let i=0;i<nodes.length;i++){let r=range(nodes[i],p);if(r<d){k=i;d=r}}
  return k
}
const paths = new Map()
export function route(from,end,side=0) {
  const start=nearest(from),target=nearest(end)
  const key=start*nodes.length+target
  if (!paths.has(key)) {
    const dist=nodes.map(()=>Infinity), prev=[],open=new Set([start])
    dist[start]=0
    while(open.size) {
      let i
      for(const k of open)if(i==null||dist[k]<dist[i])i=k
      open.delete(i)
      if(i===target)break
      for(const [k,d] of links[i])if(dist[i]+d<dist[k]){
        prev[k]=i;dist[k]=dist[i]+d;open.add(k)
      }
    }
    let path=[]
    for(let k=target;k!=null;k=prev[k])path.unshift(nodes[k])
    paths.set(key,path)
  }
  const path=paths.get(key).map(p=>{
    const l=Math.hypot(p.x,p.z)
    return {x:p.x+p.x/l*side,z:p.z+p.z/l*side}
  })
  if(path.length>1&&range(from,path[1])<range(path[0],path[1]))path.shift()
  if(path.length && range(from,path[0])<.7)path.shift()
  path.push(end)
  return path
}
export function move(person,meters) {
  let walked=0
  while(person.path.length && meters>.00001){
    const next=person.path[0], d=range(person,next)
    if (d>.02) person.face=Math.atan2(next.x-person.x,next.z-person.z)
    if(d<=meters) {person.x=next.x;person.z=next.z;person.path.shift();meters-=d;walked+=d}
    else {person.x+=(next.x-person.x)*meters/d;person.z+=(next.z-person.z)*meters/d;walked+=meters;break}
  }
  return walked
}

const trips=new Map()
export function roadDistance(from,to){
  const key=from*plots.length+to
  if(!trips.has(key)){
    const start=door(from)
    const points=[start,...route(start,door(to))]
    trips.set(key,points.reduce((d,p,i)=>i?d+range(p,points[i-1]):0,0))
  }
  return trips.get(key)
}
