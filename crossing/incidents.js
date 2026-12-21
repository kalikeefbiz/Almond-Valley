import {arrive} from './people.js'
import {regions,sourceId} from './land.js'
import {mendCost} from './frontier.js'
import {YEAR} from '../src/data.js'

// Compose the report from the paused world. Display, affordability and the
// consequence all use this same calculation, including after a save restores.
const whole=Math.floor
const titles={
  slip:'The fence is going',
  caravan:'Six at the rail bridge',
  boiler:'Grinding at the well',
  fault:'The old vein has split',
  exhausted:'One more whistle',
  crossing:'The last span'
}
export function incident(sim,key=sim.S.incident) {
  const S=sim.S
  const room=(k,n)=>Math.max(0,Math.min(n,whole(sim.cap(k)-S.res[k])))
  const report=(witness,text,choices)=>({
    title:titles[key],witness,text,
    choices:choices.map(o=>({...o,blocked:o.blocked||sim.shortage(o.cost)}))
  })
  const fit=S.people.filter(p=>!p.sick&&!(p.restUntil>S.time)&&!(p.fenceUntil>S.time))
  const operator=fit.find(p=>p.post===0)||fit[0]
  switch(key){
    case 'slip':{
      const lodge=S.buildings.find(b=>b.type==='hunter'&&b.fit)
      if(!lodge||S.stocks.herd<15||fit.length<4)return
      const hunters=fit.filter(p=>p.post===lodge.id)
      if(!hunters.length)return
      const crew=[...hunters,...fit.filter(p=>p.post==null),...fit.filter(p=>p.post!=null&&p.post!==lodge.id)].slice(0,4)
      const lost=whole(S.stocks.herd*.58)
      return report(crew[0], 'The storm is tearing open the game fence. We have '+whole(S.res.food)+' meals for '+S.people.length+' people. Four of us could hold the line until dusk.',[
        {label:'Bring the hunters inside',detail:'Rest the hunters until 18:00. Lose '+lost+' of '+whole(S.stocks.herd)+' wild game. Gain 4 trust.',apply(){
          S.stocks.herd-=lost;lodge.breach=true;S.revision++
          for(const p of hunters){
            p.restUntil=S.time+18-S.hour
            sim.memory(p,'Sent home before the storm took the fence.')
          }
          sim.trust(4)
          return 'The herd scattered. The hunters are heading for shelter.'
        }},
        {label:'Hold the fence',detail:'Keep the herd. Four workers leave their posts until 18:00 and lose 18 health each.',apply(){
          for(const p of crew){
            p.fence=lodge.id;p.fenceOffset=[-2.55,-1.37,1.37,2.55][crew.indexOf(p)];p.fenceUntil=S.time+18-S.hour
            p.health-=18
            sim.memory(p,'Held the game fence in the dust storm.')
          }
          return crew[0].name+' took three others to hold the gate.'
        }}
      ])
    }
    case 'exhausted':{
      const weary=fit.filter(p=>p.fatigue>=35&&p.post!=null).sort((a,b)=>b.fatigue-a.fatigue)
      if(weary.length<3)return
      const n=weary.length
      return report(weary[0],'We’ve been pulling sixteen hours. '+n+' of us can barely stand. We need to stop before someone loses a hand.',[
        {label:'Blow the whistle',detail:'End extended shifts. Rest all '+n+' until 06:00 tomorrow. Gain 6 trust.',apply(){
          sim.policy('long',false)
          for(const p of weary){
            p.restUntil=S.time+30-S.hour
            sim.memory(p,'A day off after the long shifts.')
          }
          sim.trust(6)
          return weary[0].name+' led the tired crew home.'
        }},
        {label:'Send a hot meal to each post',detail:'Spend '+n+' meals and '+n+' water. Cut fatigue by 22. Keep long shifts.',cost:{food:n,water:n},apply(){
          for(const p of weary){p.fatigue-=22;sim.memory(p,'Warm bread halfway through a double shift.')}
          return 'The crew ate at their benches and carried on.'
        }},
        {label:'Keep them at their posts',detail:'Save the supplies. Each tired worker loses 8 health. Lose 8 trust.',apply(){
          sim.trust(-8)
          for(const p of weary){p.health-=8;sim.memory(p,'The whistle never sounded.')}
          return 'The benches are quiet except for the tools.'
        }}
      ])
    }
    case 'crossing':{
      const zone=S.regions.findIndex((r,i)=>r.stage>=2&&r.integrity>0&&r.integrity<29&&!S.jobs.some(j=>j.id===sourceId(i)))
      if(zone<0)return
      const id=sourceId(zone),r=S.regions[zone],site=regions[zone].name
      const witness=fit.find(p=>p.post===id)||fit.find(p=>p.post==null)||operator
      return {...report(witness,site+' is down to '+Math.ceil(r.integrity)+'%. The dust is stripping boards off the last span. '+(r.stage===3?'The spring is at half pressure.':'Our haulers need that road.'),[
        {label:'Put the crossing first',detail:'Commit 9 timber and 6 iron. Move the repair ahead of other orders.',
          blocked:S.jobs.length>=7?'Crew queue full':sim.shortage(mendCost),apply(){
            sim.mend(zone)
            sim.reorder(S.jobs.at(-1).uid)
            return 'Repair crews have orders for '+site+'.'
          }},
        {label:'Brace it with spare couplings',detail:'Spend 4 parts. Restore 26 points of crossing strength now.',cost:{parts:4},apply(){
          r.integrity+=26
          return 'The braces are holding at '+site+'.'
        }},
        {label:'Leave it to weather the storm',detail:'Save the materials. If the span fails, new loads'+(r.stage===3?' and water':'')+' stop until it’s fixed.',apply(){
          return 'The last span is still exposed at '+site+'.'
        }}
      ]),zone}
    }
    case 'caravan':{
      const free=Math.max(0,S.beds-S.people.length)
      return report(fit.find(p=>p.post==null)||operator,'Six people fled a dry basin. They want to settle here. We have '+free+' spare beds, '+whole(S.res.food)+' meals and '+whole(S.res.water)+' water.',[
        {label:'Take all six in',detail:'Six new workers. '+(free<6?(6-free)+' will sleep outside. ':'Everyone gets a bed. ')+'Gain 4 trust.',apply(){
          arrive(sim,6)
          sim.trust(4)
          return 'Six newcomers are walking down from the bridge.'
        }},
        {label:'Pack supplies for the pass',detail:'Give 26 meals and 20 water. Gain 9 trust.',cost:{food:26,water:20},apply(){sim.trust(9);return 'They left for the western pass with full canteens.'}},
        {label:'Turn them away',detail:'Keep our stores. Lose 11 trust.',apply(){sim.trust(-11);return 'The lamps outside the gate went out one by one.'}}
      ])
    }
    case 'boiler':{
      const parts=room('parts',24),iron=room('metal',70)
      const wheels=['turA','turB'].filter(k=>!S.hw.broken[k])
      if(!wheels.length||S.jobs.some(j=>wheels.includes(j.part)))return
      const replace=()=>{for(const k of wheels)S.hw.cond[k]=Math.min(100,S.hw.cond[k]+28)}
      const willStop=wheels.filter(k=>S.hw.cond[k]<=22).length
      return report(operator,'Grit has scored the turbine bearings. The railway has a matching set in its siding winch. Strip that winch and no train can stop here until it’s replaced.',[
        {label:'Strip the siding winch',detail:'Restore 28 condition per running wheel. Store '+parts+' parts and '+iron+' iron. Miss two trains.',apply(){
          replace();S.skip=2;sim.grant('parts',parts);sim.grant('metal',iron)
          return 'Bearings fitted. The next two trains will run through.'
        }},
        {label:'Cast our own bearings',detail:'Spend 18 iron. Restore 28 condition per running wheel. Keep the railway open.',cost:{metal:18},apply(){replace();return 'New bearings are in. The siding stays open.'}},
        {label:'Run on worn bearings',detail:'Each running wheel loses 22 condition.'+(willStop?' '+willStop+' will seize.':''),apply(){
          for(const k of wheels){
            S.hw.cond[k]=Math.max(0,S.hw.cond[k]-22)
            if(!S.hw.cond[k])S.hw.broken[k]=true
          }
          return willStop?'The grinding stopped. A turbine seized.':'We hear the hum of the bearings in our sleep.'
        }}
      ])
    }
    case 'fault':{
      const hw=S.hw,restore=Math.min(340,whole(hw.size-hw.aq)),loss=whole(hw.aq*.2)
      const parts=room('parts',8),iron=room('metal',26)
      const lines=S.regions.filter(r=>r.stage===3&&r.integrity>0).length
      return report(operator,'The rock below the drill has cracked. Our '+whole(hw.aq)+' remaining groundwater is draining away. '+(lines?lines+' spring '+(lines===1?'line is':'lines are')+' connected.':'No spring line is open.'),[
        {label:'Seal a side channel',detail:'Spend 30 iron and 9 parts to save '+restore+' water underground. The main leak continues.',blocked:!restore?'Aquifer full':'',cost:{metal:30,parts:9},apply(){hw.aq+=restore;return 'The side channel holds. We bought a little time.'}},
        {label:'Pull out the lower casing',detail:'Store '+iron+' iron and '+parts+' parts. Lose '+loss+' groundwater.',blocked:!parts&&!iron?'No room for a whole unit of iron or parts':'',apply(){
          hw.aq-=loss;sim.grant('metal',iron);sim.grant('parts',parts)
          return 'The salvaged casing is ready for new pipes.'
        }},
        {label:'Leave the casing intact',detail:'Keep supplies. Let the vein drain at its current rate.',apply(){return 'The crew withdrew. The old vein is still draining.'}}
      ])
    }
  }
}

// One choice per situation. Weather and actual strain open the opportunity,
// an eight-day quiet period lets consequences land, and nothing queues up.
export function seasonalEvents(sim){
  const S=sim.S,hw=S.hw,n=S.people.length,records=S.decisions||[]
  if(S.won||S.lost||S.incident||n<10||S.hour%0.5||S.hour<6||S.hour>=18)return
  if(records.at(-1)?.at>S.time-8*24||records.filter(r=>r.at>S.time-YEAR*24).length>=3)return
  const workingLines=S.buildings.filter(b=>b.type==='intake'&&b.fit>=2&&S.regions[sim.plot(b.id).zone].integrity>=40)
  const opportunities=[
    ['crossing',S.dust>.24],
    ['slip',!S.founding&&S.dust>=.24&&S.hour<=15&&S.stocks.herd>=15&&sim.active('hunter')],
    ['exhausted',S.policy.long&&S.hour>=9],
    ['fault',S.year>1&&hw.aq>35&&hw.aq<hw.size*.65&&hw.drawn>0&&workingLines.length<2],
    ['boiler',S.firstRepair&&!S.skip&&!sim.trainHere()&&['turA','turB'].some(k=>!hw.broken[k]&&hw.cond[k]<=38)],
    ['caravan',S.summers>0&&n<65&&S.trust>=54&&!S.policy.gates&&S.dust<.05&&S.temp<40&&
        S.res.food>2*n&&S.res.water>n&&S.hour>=10&&!sim.trainHere()]
  ]
  for(const [key,now] of opportunities){
    if(!now||S.heard[key])continue
    const event=incident(sim,key)
    if(!event)continue
    S.heard[key]=true
    S.incident=key
    sim.log(event.title,'bad')
    return
  }
}
