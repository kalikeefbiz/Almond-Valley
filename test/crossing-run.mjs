import {types} from '../crossing/book.js'
// An ordinary sequence of player orders. No writes to the economy or the clock.
import {Crossing} from '../crossing/game.js'
import {pathToFileURL} from 'node:url'

export function play(until=110,trace=false,ridge=false,{stopAtWatch=false,housingFirst=false,founding=false}={}) {
  const c=founding?Crossing.found():new Crossing(),s=c.S
  const orders=[
    [1,'repair','turA'],[1,'build','foundry',25],[1,'slots',54,3],[1,'build','mine',20,53],[2,'build','kitchen',22],[2,'build','farm',6],[4,'build','frontier',11],
    [3,'build','medical',10],[5,'upgrade',2],[6,'upgrade',4],[7,'build','station',28],[10,'build','salvage',23],
    [9,'upgrade',5],[10,'voyage',3],[11,'voyage',3],[12,'upgrade',6],
    [14,'upgrade',11],[16,'build','kitchen',17],[15,'build','utility',9],[16,'build','farm',1],
    [18,'voyage',3],[18,'build','watertower',16],[19,'voyage',1],[20,'voyage',1],
    [22,'voyage',1],[22,'upgrade',15],[23,'build','school',24],
    [24,'upgrade',12],[25,'build','market',26],[27,'build','fabrication',29],
    [29,'queueFrame'],[32,'upgrade',50],
    [33,'build','reclaim',27],[35,'upgrade',44],[37,'build','office',33],
    [39,'upgrade',10],[42,'build','shade',40],[43,'upgrade',1],
    [45,'build','warehouse',34],[46,'build','watertower',30]
  ]
  if(founding){
    // A fresh settlement has to commission its own timber and cargo routes.
    orders.splice(1,0,[1,'build','lumber',13,55],[1,'street',0,96])
    orders.splice(orders.findIndex(a=>a[0]===5),0,[5,'build','warehouse',7])
    orders.splice(orders.findIndex(a=>a[0]===9),0,[12,'street',12,404])
  }
  const research=['irrigation','forestry','insulation','winch','rail','service','survey','pipes','commons','rigs','governor','reclaim','charter']
  // Keep the early housing path for the Copper Reel playthrough.
  if(housingFirst)research.splice(1,3,'insulation','winch','forestry')
  if(ridge){
    orders.splice(orders.findIndex(a=>a[0]===33),0,[32,'road',1,'cut'])
    orders.splice(orders.findIndex(a=>a[0]===37),0,[36,'road',1,'trail'])
    orders.splice(orders.findIndex(a=>a[0]===39),0,[38,'build','warehouse',81],[39,'build','frontier',82])

    research.push('borer','mill','haulways','pumps')
  }
  const act=(k,...args)=>c[k](...args)
  let lastDay=0
  while(s.day<=until&&!s.lost){
    if(s.incident)c.resolve(s.incident==='caravan'?0:s.incident==='boiler'?1:0)
    if(s.incident)c.resolve(s.incident==='boiler'?2:1)
    if(stopAtWatch&&s.stable>0)break
    if(s.ending){if(trace)console.log('Independence',s.day);break}
    const d=s.day
    if(lastDay!==d&&trace)console.log(d,s.people.length,s.sick,s.spare,s.unfilled,Math.floor(s.trust),
      Object.values(s.res).map(Math.floor).join('/'),s.jobs.length,s.study?.key||'-',Math.floor(s.hw.aq),
      s.regions.map(r=>r.stage).join(''),s.council?'Council':'',orders[0]?.slice(1).join(' ')||'')
    lastDay=d
    if(!s.council){
      // Replant early and protect the boiler and freight fleet once coal runs low.
      if(d>=10)c.policy('fuel',true)
      if(founding&&d>=3)c.forging(3,true)
      if(!founding&&d>=3)c.slots(14,d<12&&s.stocks.herd>15?2:0)
      if(d>=3&&d<10){c.slots(13,3);c.slots(54,2);c.slots(20,2)}
      if(s.res.parts>=(d>70?24:12)&&!s.study)c.slots(3,0)
      if(s.study||s.res.parts<(d>70?16:founding?12:6))c.slots(3,3)
      if(d>=10&&s.stocks.coal>0)c.slots(20,3)
      if(founding&&s.stocks.coal<54&&c.byId(123).reserve){
        c.slots(123,s.res.coal<24?4:2)
        if(s.stocks.coal<=0)c.slots(20,1)
      }
      if(s.scrap<=0)c.slots(23,0)
      if(s.stocks.coal<=0){c.slots(25,0);c.slots(54,0)}
      if(s.res.water<55&&d>10)c.policy('ration',true)
      if(d>=10&&s.stocks.metal>0&&s.stocks.coal>0)c.slots(54,s.res.coal>6?3:1)

      if(c.online('salvage')&&s.scrap>0)c.slots(57,2)


      if(s.res.wood>245)c.slots(13,2)
      if(d>=10&&s.res.wood<110)c.slots(13,4)
      if(s.clickers.length===3&&c.byId(29).slots)c.slots(29,0)
      if(s.clickers[2]?.rig==='master')act('fit',2,'agriculture',6)
      if(s.res.water<24&&d>2)c.policy('ration',true)
      if(s.res.water>60)c.policy('ration',false)
      if(c.online('station'))c.contract(s.res.food>175&&s.res.metal<55&&s.res.wood>35?'iron':'scrap')
      c.policy('gates',s.people.length>=(d<28?30:42))
      if(s.unfilled>0&&c.byId(24)?.slots)c.slots(24,0)
      if((s.res.parts>=9||d<9)&&(!s.tech.rail||c.byId(28))&&research.length&&!s.study&&(!s.jobs.length||d<2||d>9)){
        if(!act('study',research[0]))research.shift()
      }
      for(const a of [...orders]){
        if(d>=11&&!c.byId(28)&&s.tech.rail&&a[1]!=='slots'&&a[3]!==28&&a[3]!==10)continue
        if(d>17&&s.regions[3].stage<3&&!['voyage'].includes(a[1])&&![9,10,1,17,28].includes(a[3]))continue
        if(a[0]>d||s.jobs.length>=3)break
        if(ridge&&d>31&&s.res.wood<24+(a[1]==='build'?types[a[2]].cost.wood||0:35))continue
        // Once water storage is secure, fund the council before optional expansion.
        if(!ridge&&c.count('watertower')&&s.tech.charter&&a[1]==='build'&&a[2]!=='office'&&!c.byId(33))continue
        if(d>=14&&a[1]==='build'&&s.res.wood<(types[a[2]].cost.wood||0)+20)continue
        const issue=act(...a.slice(1))
        if(!issue)orders.splice(orders.indexOf(a),1)
      }
      if(ridge){
        if(c.byId(81)?.wagon&&!c.byId(20).slots)c.slots(20,2)
        if(d<94&&c.byId(81)?.wagon&&c.byId(89)&&c.byId(89).slots!==2)c.slots(89,2)
        if(d>=94&&c.byId(89)?.slots)c.slots(89,0)
        if(c.byId(82)?.progress===null&&!s.regions[1].satellite)c.settle(1)
        if(s.time>=105*24-2)break
      }else if(c.online('office')&&s.people.length>=40&&s.day>50)c.delegate()
    }
    c.advance(6)
  }
  if(trace)console.log('Result',s.lost||s.won,s.day,orders,c.charter().filter(([,n,t])=>n<t))
  return c
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {S}=play(110,true)
  if(!S.won||S.lost)throw new Error('Regular campaign did not reach independence')
}
