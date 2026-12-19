import {lineStaffed} from './fields.js'
import {trades} from './book.js'
import {arrive} from './people.js'
import {convene,foundingRecord} from './charter.js'

export function train(sim){
  const S=sim.S
  if(S.skip>0){
    S.skip--;S.missedDay=S.day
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
    ['Maintain working spring lines',S.buildings.filter(b=>lineStaffed(sim,b)&&S.regions[sim.plot(b.id).zone].integrity>=40).length,2],
    ['Reach 40 residents',n,40],
    ['A bed for everyone',S.beds,n],
    ['Staff the clinic and service yard',Number(sim.online('medical'))+Number(sim.online('utility')),2],
    ['Seat all three elected stewards',Number(sim.online('office')&&S.council&&Object.values(S.hall.members).filter(m=>sim.person(m.id)&&!sim.person(m.id).sick).length===3),1],
    ['Trust at 70 or higher',Math.floor(S.trust),70],
    ['Three days of meals',Math.floor(S.res.food),n*3],
    ['Water reserve for three days',Math.floor(S.res.water),n*4],
    ['Full rations, regular hours and healthy wheels',Number(!S.policy.ration&&!S.policy.long&&S.hw.cond.turA>=30&&S.hw.cond.turB>=30),1],
    ['Keep everyone fit to work',n-S.sick,n],
    ['Sustainable timber and food systems',Number(S.tech.forestry&&sim.online('farm')),1]
  ]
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
  convene(sim)
}

export function verdict(sim,dt){
  const S=sim.S
  S.despair=S.trust<18?S.despair+dt:0
  if(S.people.length<10||S.despair>=24){
    if(S.people.length>=10&&sim.society.compact.alternative()){
      const t=S.society.table
      const speaker=sim.person(t.lead)
      S.removed=true
      S.lost='After a day without public confidence, the majority turned to '+speaker.name+'. The Common Table fed them when the public bins ran dry. You have been relieved of the keys.'
      sim.society.record(S.lost,'bad',t.lead)
      return
    }
    S.lost=S.people.length<10?'Too few hands remain to run the Heartwell. The last families take the trail out.':'The people have lost faith in the crossing. They board the next train together.'
    return
  }
  if(!S.won&&S.summers>=2) {
    const missing=checks(sim).find(([,n,t])=>n<t)
    if(!missing){
      if(!S.stable){S.pauseReason=null;sim.log('The independent watch has begun. Six days without orders.','good')}
      S.stable+=dt
    }else{
      if(S.stable>=6)sim.log('The watch stopped. '+missing[0]+'.','warn')
      S.pauseReason=missing[0]
      S.stable=0
    }
    if(S.stable>=144){
      S.won=S.day
      S.ending=true
      foundingRecord(sim)
      sim.log('The valley governs itself. Six days in balance.','freedom')
    }
  }
}
