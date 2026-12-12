import {arrive} from './people.js'

// Compose the report from the paused world. Display, affordability and the
// consequence all use this same calculation, including after a save restores.
const whole=Math.floor
const titles={
  slip:'The fence is going',
  caravan:'Six at the rail bridge',
  boiler:'Grinding at the well',
  fault:'The old vein has split'
}
export function incident(sim,key=sim.S.incident) {
  const S=sim.S
  const room=(k,n)=>Math.max(0,Math.min(n,whole(sim.cap(k)-S.res[k])))
  const report=(witness,text,choices)=>({
    title:titles[key],witness,text,
    choices:choices.map(o=>({...o,blocked:o.blocked||sim.shortage(o.cost)}))
  })
  const fit=S.people.filter(p=>!p.sick&&!(p.restUntil>S.time))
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
      const willStop=wheels.filter(k=>S.hw.cond[k]<=22).length
      return report(operator,'Grit has scored the turbine bearings. The railway has a matching set in its siding winch. Strip that winch and no train can stop here until it’s replaced.',[
        {label:'Strip the siding winch',detail:'Fit bearings and store '+parts+' spare parts and '+iron+' iron. Miss the next two trains.',apply(){
          S.skip=2;sim.grant('parts',parts);sim.grant('metal',iron)
          return 'Bearings fitted. The next two trains will run through.'
        }},
        {label:'Cast our own bearings',detail:'Spend 18 iron. Keep the railway open.',cost:{metal:18},apply(){return 'New bearings are in. The siding stays open.'}},
        {label:'Run on worn bearings',detail:'Each running wheel loses 22 condition.'+(willStop?' '+willStop+' will seize.':''),apply(){
          for(const k of wheels){
            S.hw.cond[k]=Math.max(0,S.hw.cond[k]-22)
            if(!S.hw.cond[k])S.hw.broken[k]=true
          }
          return willStop?'The grinding stopped. So did a wheel.':'We hear the hum of the bearings in our sleep.'
        }}
      ])
    }
    case 'fault':{
      const hw=S.hw,restore=Math.min(340,whole(hw.size-hw.aq)),loss=whole(hw.aq*.2)
      const parts=room('parts',8),iron=room('metal',26)
      const lines=S.regions.filter(r=>r.stage===3).length
      return report(operator,'The rock below the drill has cracked. Our '+whole(hw.aq)+' remaining groundwater is draining away. '+(lines?lines+' spring '+(lines===1?'line is':'lines are')+' connected.':'We have no other source.'),[
        {label:'Seal a side channel',detail:'Spend 30 iron and 9 parts to save '+restore+' water underground. The main leak continues.',blocked:!restore?'Aquifer full':'',cost:{metal:30,parts:9},apply(){hw.aq+=restore;return 'The side channel holds. We bought a little time.'}},
        {label:'Pull out the lower casing',detail:'Store '+iron+' iron and '+parts+' parts. Lose '+loss+' groundwater.',blocked:!parts&&!iron?'Stores full':'',apply(){
          hw.aq-=loss;sim.grant('metal',iron);sim.grant('parts',parts)
          return 'The salvaged casing is ready for new pipes.'
        }},
        {label:'Leave the casing intact',detail:'Keep supplies. Let the vein drain at its current rate.',apply(){return 'The crew withdrew. The old vein is still draining.'}}
      ])
    }
  }
}

export function seasonalEvents(sim){
  const S=sim.S
  if(S.won||S.day>49)return
  // Only one opportunity per event. A missed trigger is never queued up later.
  const key=({4:'slip',17:'caravan',34:'boiler',49:'fault'})[S.day]
  if(!key||S.heard[key]||S.hour!==(key==='slip'?12:9))return
  S.heard[key]=true
  if(key==='caravan'&&S.people.length>=65)return
  if(key==='slip'&&!S.dust)return
  const report=incident(sim,key)
  if(!report)return
  S.incident=key
  sim.log(report.title,'bad')
}
