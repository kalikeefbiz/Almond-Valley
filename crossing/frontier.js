import {regions,sourceId,clamp} from './land.js'

// Materials beyond the rim are inaccessible to town industry until a real
// carrier makes the round trip. Loads belong to the carrier while in transit.
export const reinforced={wood:30,metal:18,parts:5}
export const mendCost={wood:9,metal:6}
export const districts=[
  {feature:'An oasis in the wash',crossing:'Flood bridge',catalogue:'A spring runs under a shelf of basalt. Reeds have taken root in the shade.'},
  {feature:'An abandoned quarry',crossing:'Mine trestle',catalogue:'The old crane still stands. A vein of red iron runs beside the bore.'},
  {feature:'The lost rail yard',crossing:'Rail ramp',catalogue:'Wrecked wagons under the line. Fog nets catch the morning mist.'},
  {feature:'A hidden orchard',crossing:'Timber causeway',catalogue:'Junipers cling to a spring behind the burn. The roots reach deep.'}
]
export function outposts(sim,zone) {
  return [1,2].map(k=>sim.byId(sourceId(zone)+k)).filter(b=>b?.type&&b.progress==null)
}
export function freight(sim,thresh=104){
  const S=sim.S
  let best=null
  for(const key of ['wood','metal']){
    const stock=S.stocks[key]
    if(stock>=thresh||best&&best.stock<=stock)continue
    const zone=S.regions.findIndex(r=>r.cache?.[key]>0&&r.integrity>0)
    if(zone>=0)best={key,zone,stock}
  }
  return best
}
export function depot(sim,kind){
  const open=type=>sim.S.buildings.find(b=>b.type===type&&b.progress==null)
  return (open(kind==='metal'?'mine':'lumber')||open('warehouse'))?.id||0
}
export function collect(sim,actor,job,size){
  const r=sim.S.regions[job.zone]
  if(!r.integrity||!r.cache[job.key])return
  const n=Math.min(r.cache[job.key],size)
  r.cache[job.key]-=n
  actor.load={key:job.key,n,zone:job.zone}
}
export function unload(sim,actor){
  const {key,n,zone}=actor.load,r=sim.S.regions[zone]
  sim.S.stocks[key]+=n
  r.delivered=(r.delivered||0)+n
  if(!r.firstLoad){
    r.firstLoad=true
    sim.log('First load from '+regions[zone].name+' reached town.','good',sourceId(zone))
  }
  actor.load=null
}
export function supplyLabel(cargo) {
  return cargo.n+' '+(cargo.key==='wood'?'logs':'ore')+' from '+regions[cargo.zone].name
}
export function maintain(sim,dt){
  const S=sim.S,skill=sim.onDuty('utility')
  for(const [i,r] of S.regions.entries()){
    if(r.stage<2)continue
    const sites=outposts(sim,i)
    r.hamlet=sites.some(b=>b.type==='frontier'&&b.occupants)&&sites.some(b=>b.fit>0)
    const exposed=(r.raised?.29:1)*(r.hamlet?.6:1)
    const cost=(S.dust*39+(S.heat>.76?.81:.11))*exposed*dt/24
    const old=r.integrity
    r.integrity=clamp(old-cost,0,100)
    if(skill&&r.integrity<85&&S.res.parts>1){
      const recovery=skill*dt*.82
      r.integrity+=recovery
      sim.flow('parts',-recovery*.022)
    }
    if(old>=40&&r.integrity<40)sim.log(regions[i].name+' crossing damaged. Low pressure.','warn',sourceId(i))
    if(old>0&&!r.integrity)sim.log('Road and water cut at '+regions[i].name+'.','bad',sourceId(i))
  }
}
export function lineEfficiency(r){
  return r.integrity<=0?0:(r.integrity<40?.53:1)*(r.hamlet?1.2:1)
}
export function frontierOffer(sim,zone,raised=false){
  const S=sim.S,r=S.regions[zone],id=sourceId(zone)
  if(r.stage<2)return 'Secure this district first'
  if(raised&&r.raised)return 'Already reinforced'
  if(!raised&&r.integrity>=96)return 'Crossing in good condition'
  if(S.jobs.some(j=>j.id===id))return 'Crew dispatched'
  return sim.createJob('mend',id,(raised?'Reinforce ':'Mend ')+regions[zone].name,raised?reinforced:mendCost,raised?52:25,{zone,raised})
}
export function discovery(sim,j){
  const S=sim.S,r=S.regions[j.zone],name=regions[j.zone].name
  const party=S.people.filter(p=>p.task===j.uid&&!p.path.length)
  const machine=S.clickers.find(c=>c.acting&&c.task==='job'+j.uid)
  r.finder=party[0]?.name||(machine?'Clicker '+(machine.id+1):'Survey crew')
  for(const p of party)sim.memory(p,'Found water in '+name+'.')
  return r.finder+' found '+regions[j.zone].source+'.'
}
export function openRoad(sim,j){
  const S=sim.S,r=S.regions[j.zone],def=regions[j.zone]
  Object.assign(r,{raised:!!j.raised,integrity:100,cache:{wood:def.wood,metal:def.metal}})
  return def.name+' secured. The road and two plots are open.'
}
