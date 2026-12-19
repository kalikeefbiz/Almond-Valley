// An ordinary sequence of player orders. No writes to the economy or the clock.
import {Crossing} from '../crossing/game.js'
import {pathToFileURL} from 'node:url'

export function play(until=110,trace=false,ridge=false) {
  const c=new Crossing(),s=c.S
  const orders=[
    [1,'repair','turA'],[1,'slots',54,2],[2,'slots',53,1],[1,'build','farm',6],[1,'build','frontier',11],
    [3,'build','medical',10],[5,'upgrade',2],[6,'upgrade',4],[7,'build','mine',8],
    [9,'upgrade',5],[10,'voyage',3],[11,'voyage',3],[12,'upgrade',6],
    [14,'upgrade',11],[15,'build','utility',9],[16,'build','farm',1],
    [18,'voyage',3],[18,'build','watertower',16],[19,'voyage',1],[20,'voyage',1],
    [22,'voyage',1],[22,'upgrade',15],[23,'build','school',24],
    [24,'upgrade',12],[25,'build','market',26],[27,'build','fabrication',29],
    [29,'queueFrame'],[32,'build','station',28],[32,'upgrade',50],
    [33,'build','reclaim',27],[35,'upgrade',44],[37,'build','office',33],
    [39,'upgrade',10],[42,'build','shade',40],[43,'upgrade',1],
    [45,'build','warehouse',34],[46,'build','watertower',30]
  ]
  const research=['irrigation','insulation','service','survey','pipes','forestry','commons','rail','rigs','governor','reclaim','charter']
  if(ridge){
    orders.splice(orders.findIndex(a=>a[0]===33),0,[32,'road',1,'cut'])
    orders.splice(orders.findIndex(a=>a[0]===37),0,[36,'road',1,'trail'])
    orders.splice(orders.findIndex(a=>a[0]===39),0,[38,'build','warehouse',81],[39,'build','frontier',82])
    research.splice(research.indexOf('charter'),0,'winch')
    research.push('borer','mill','haulways','pumps')
  }
  const act=(k,...args)=>c[k](...args)
  let lastDay=0
  while(s.day<=until&&!s.lost){
    if(s.incident)c.resolve(s.incident==='caravan'?0:s.incident==='boiler'?1:0)
    if(s.incident)c.resolve(s.incident==='boiler'?2:1)
    if(s.ending){if(trace)console.log('Independence',s.day);break}
    const d=s.day
    if(lastDay!==d&&trace)console.log(d,s.people.length,s.sick,s.spare,s.unfilled,Math.floor(s.trust),
      Object.values(s.res).map(Math.floor).join('/'),s.jobs.length,s.study?.key||'-',Math.floor(s.hw.aq),
      s.regions.map(r=>r.stage).join(''),s.council?'Council':'',orders[0]?.slice(1).join(' ')||'')
    lastDay=d
    if(!s.council){
      if(d>=7&&s.stocks.herd<35)c.slots(14,0)
      if(d>=6&&c.byId(54).slots)c.slots(54,0)
      if(d>=8&&s.res.metal<60&&s.scrap>0)c.slots(57,2)
      if(d>=9&&s.res.metal>170)c.slots(8,1)
      if(d>=9&&s.res.metal<50&&c.byId(8))c.slots(8,3)
      if(s.res.wood>245)c.slots(13,2)
      if(s.res.wood<110)c.slots(13,4)
      if(s.clickers.length===2&&c.byId(29).slots)c.slots(29,0)
      if(s.clickers[1]?.rig==='master')act('fit',1,'agriculture',6)
      if(s.res.water<24&&d>2)c.policy('ration',true)
      if(s.res.water>60)c.policy('ration',false)
      if(c.online('station'))c.contract(s.res.food>240&&s.res.metal<110?'iron':'scrap')
      c.policy('gates',s.people.length>=(d<23?30:42))
      if(s.unfilled>0&&s.res.metal>100)c.slots(8,0)
      if(s.unfilled>0&&c.byId(24)?.slots)c.slots(24,0)
      if(research.length&&!s.study&&(!s.jobs.length||d<2||d>9)){
        if(!act('study',research[0]))research.shift()
      }
      for(const a of [...orders]){
        if(a[0]>d||s.jobs.length>=3)break
        const issue=act(...a.slice(1))
        if(!issue)orders.splice(orders.indexOf(a),1)
      }
      if(ridge){
        if(c.byId(81)?.wagon&&c.byId(89)&&c.byId(89).slots!==2)c.slots(89,2)
        if(c.byId(82)?.progress===null&&!s.regions[1].satellite)c.settle(1)
        if(s.time>=48*24-2)break
      }else if(c.online('office')&&s.people.length>=40&&s.day>50)c.delegate()
    }
    c.advance(6)
  }
  if(trace)console.log('Result',s.lost||s.won,s.day,orders,c.charter().filter(([,n,t])=>n<t))
  return c
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)play(110,true)
