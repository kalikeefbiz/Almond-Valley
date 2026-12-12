import {seasonName,seasonTemp,YEAR} from '../src/data.js'
import {clamp,TAU} from './land.js'
import {trades} from './book.js'
import {arrive,staff} from './people.js'

export const storms=[
  {from:3.47,duration:.49},{from:12.18,duration:.83},{from:25.32,duration:.42},
  {from:36.1,duration:1.43},{from:44.23,duration:.53}
]
export function weather(day) {
  const doy=(day+15)%YEAR, hour=Math.round(day*96)%96/4,year=Math.floor(day/YEAR)
  const wind=storms.find(s=>(day%YEAR)>=s.from&&(day%YEAR)<s.from+s.duration)
  const dust=wind?clamp(Math.sin(Math.PI*((day%YEAR)-wind.from)/wind.duration)*1.34):0
  const peak=seasonTemp(doy,year)+Math.cos(day*1.66)*1.34
  const temp=peak-4.5+Math.cos((hour-14)/24*TAU)*6.5+dust*3
  const heat=clamp((temp-32)/17)
  return {dust,temp,heat,season:seasonName(doy),hour,year:year+1,day:Math.floor(day)+1}
}

export const dilemmas={
  slip:{
    title:'The wash is giving way',source:5,
    text:'The wind has peeled the roof off the hunting lodge. Nell can lead a salvage party through the storm. She’s asking for four hands.',
    choices:[
      {label:'Call them to shelter',detail:'Lose the cached game. Keep the hunters safe.',apply(sim){sim.S.stocks.herd*=.42;sim.trust(4);return 'The party made it back. Sand took the hides and half the game.'}},
      {label:'Send a rescue party',detail:'Bring home 36 meals. Four people risk fever.',apply(sim){
        sim.grant('food',36)
        for(const p of [...sim.S.people].sort((a,b)=>Number(b.post===14)-Number(a.post===14)).slice(0,4)){
          p.health=Math.max(3,p.health-28);sim.memory(p,'Went into the wash to save the harvest.')
        }
        return 'Covered in ash, the hunters dragged the last crate through the gate.'
      }}
    ]
  },
  caravan:{
    title:'Shelter at the viaduct',source:7,
    text:'Six people walked here from a dry basin. Iris has brought them to the tracks. They can work immediately. They will also need to eat tonight.',
    choices:[
      {label:'Open the gates',detail:'Six new residents, whether or not beds are ready.',apply(sim){arrive(sim,6);sim.trust(4);return 'Iris led six people down the rail road.'}},
      {label:'Give them provisions',detail:'Send them on with 26 meals and 20 water. Gain trust.',cost:{food:26,water:20},apply(sim){sim.trust(9);return 'They left for the western pass with full canteens.'}},
      {label:'Keep the gates shut',detail:'Preserve stores. The valley loses trust.',apply(sim){sim.trust(-11);return 'The lamps outside the gate went out one by one.'}}
    ]
  },
  boiler:{
    title:'A whistle in the dark',source:9,
    text:'The bearing shells are scarred. Harlan wants to strip the old freight engine for spares. For the next two stops the train would have to pass us by.',
    choices:[
      {label:'Break down the engine',detail:'Receive 24 parts and 70 iron. Miss two trains.',apply(sim){sim.S.skip=2;sim.grant('parts',24);sim.grant('metal',70);return 'The platform is dark. The foundry has what it needs.'}},
      {label:'Keep the rail open',detail:'Leave the engine in place. Pay for new bearings.',cost:{metal:18},apply(){return 'The High Noon line stays open.'}},
      {label:'Let them run hot',detail:'Both wheels lose 22 condition.',apply(sim){for(const k in sim.S.hw.cond)sim.S.hw.cond[k]=Math.max(0,sim.S.hw.cond[k]-22);return 'We hear the hum of the bearings in our sleep.'}}
    ]
  },
  fault:{
    title:'The old vein has split',source:1,
    text:'A year of drilling has cracked the rock under our feet. The old water table is draining into the fault. The survey crew has one proposal.',
    choices:[
      {label:'Pack the fissure',detail:'Recover 340 groundwater once. Depletion will continue.',cost:{metal:30,parts:9},apply(sim){sim.S.hw.aq=Math.min(sim.S.hw.size,sim.S.hw.aq+340);return 'The fissure still leaks. We bought a little time.'}},
      {label:'Salvage the lower casing',detail:'Recover 26 iron and 8 parts. Lose 20% of remaining groundwater.',apply(sim){sim.S.hw.aq*=.8;sim.grant('metal',26);sim.grant('parts',8);return 'The salvaged iron is ready for new pipes.'}}
    ]
  }
}

export function seasonalEvents(sim) {
  const S=sim.S
  if(S.year>2||S.won)return
  const match=(d,key,test=true)=>{
    if(S.day===d&&S.hour>=9&&test&&!S.heard[key]){
      S.heard[key]=true;S.incident=key
      sim.log(dilemmas[key].title,'bad')
    }
  }
  match(4,'slip',!!sim.byId(14)&&sim.byId(14).type==='hunter')
  match(17,'caravan',S.people.length<65)
  match(34,'boiler')
  match(49,'fault')
}

export function train(sim){
  const S=sim.S
  if(S.skip>0){
    S.skip--
    sim.log('Platform closed for repairs. The train ran through.','warn')
    return
  }
  const available=Math.max(0,S.beds-S.people.length)
  const arrivals=S.policy.gates?0:Math.min(88-S.people.length,available,S.trust<36?0:S.trust<55?2:sim.online('market')?6:4)
  let summary=''
  if(sim.online('station')){
    const trade=trades[S.trade]
    if(!sim.shortage(trade.give)){
      sim.pay(trade.give)
      for(const k in trade.take)sim.grant(k,trade.take[k])
      summary=trade.name+' delivered. '
    }else summary='Rail contract missed. '+sim.shortage(trade.give)+'. '
  }
  if(arrivals>0) {
    arrive(sim,arrivals)
    sim.log(summary+arrivals+' new workers arrived on the High Noon line.','good')
    sim.dirty=true
  }else sim.log(summary+(S.policy.gates?'The gates are closed.':available?'Nobody boarded for the valley.':'No free beds for arrivals.'),'info')
}

export function checks(sim) {
  const S=sim.S,n=S.people.length
  return [
    ['Survive two Double Noons',S.summers,2],
    ['Maintain working spring lines',S.buildings.filter(b=>b.type==='intake'&&b.fit===2).length,2],
    ['Reach 40 residents',n,40],
    ['A bed for everyone',S.beds,n],
    ['Staff the clinic and service yard',Number(sim.online('medical'))+Number(sim.online('utility')),2],
    ['Entrust shifts to a staffed council',Number(sim.online('office')&&S.council),1],
    ['Trust at 70 or higher',Math.floor(S.trust),70],
    ['Three days of meals',Math.floor(S.res.food),n*3],
    ['Water reserve for three days',Math.floor(S.res.water),n*4],
    ['Full rations, regular hours and healthy wheels',Number(!S.policy.ration&&!S.policy.long&&S.hw.cond.turA>=30&&S.hw.cond.turB>=30),1],
    ['Keep everyone fit to work',n-S.sick,n],
    ['Sustainable timber and food systems',Number(S.tech.forestry&&sim.online('farm')),1]
  ]
}

function council(sim){
  const S=sim.S
  if(!S.council||!sim.online('office'))return
  S.policy.long=false;S.policy.ration=false;S.hw.overdrive=false
  S.policy.rest=S.heat>.69&&S.res.food>S.people.length*4
  S.policy.gates=S.people.length>=44||S.res.food<S.people.length*2||S.res.water<S.people.length*2
  if(sim.online('station'))S.trade=S.res.food<S.people.length*2&&S.res.metal>=19?'food':'scrap'
  // With few available workers, return exhausted industries to the reserve.
  for(const b of S.buildings){
    if(b.type==='hunter'&&S.stocks.herd<65)b.slots=0
    if(b.type==='mine'&&S.stocks.metal<2)b.slots=0
    if(b.type==='fabrication'&&!S.frame)b.slots=0
  }
  staff(sim)
  for(const type of ['heartwell','intake','medical','farm','lumber','utility','workshop','station','market','reclaim']) {
    for(const b of S.buildings.filter(b=>b.type===type&&b.progress==null)){
      if(S.spare>0)sim.slots(b.id,b.slots+S.spare)
    }
  }
}

export function daybreak(sim) {
  const S=sim.S
  S.yesterday=S.net;S.net={}
  S.history.push({day:S.day-1,res:{...S.res},net:S.yesterday,trust:S.trust,n:S.people.length,aq:S.hw.aq})
  if(S.history.length>48)S.history.shift()
  if(sim.doy()===20){
    sim.log('Double Noon. Ten days under both suns.','bad')
    S.before=S.memorial.length
  }
  if(sim.doy()===30){
    S.summers++
    const lost=S.memorial.length-S.before
    if(!lost)sim.trust(7)
    sim.log('Double Noon passed. '+(lost?lost+' names added to the memorial.':'Everyone survived.'),'good')
  }
  if(S.day===43&&!S.regions.some(r=>r.stage===3))sim.log('The well shakes with every stroke. Connect another source before year two.','bad',0)
  council(sim)
}

export function verdict(sim,dt){
  const S=sim.S
  if(S.won)return
  S.despair=S.trust<18?S.despair+dt:0
  if(S.people.length<10||S.despair>=24){
    S.lost=S.people.length<10?'Too few hands remain to run the Heartwell. The last families take the trail out.':'The people have lost faith in the crossing. They board the next train together.'
    return
  }
  if(S.summers>=2) {
    const ready=checks(sim).every(([,n,t])=>n>=t)
    if(ready)S.stable+=dt
    else S.stable=0
    if(S.stable>=144){
      S.won=S.day
      S.ending=true
      sim.log('The valley governs itself. Six days in balance.','good')
    }
  }
}
