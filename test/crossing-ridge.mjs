// A second campaign using only UI-equivalent orders. The first season's
// road leaves the forge starved of iron. Move the actual crew, then resume.
import assert from 'node:assert/strict'
import {Crossing} from '../crossing/game.js'
import {play} from './crossing-run.mjs'

const save=play(105,false,true).serialize()
const c=new Crossing(JSON.parse(save)),s=c.S
const iron=90,coal=89,zone=1
const projects=[
  ['build','mine',88,89],['build','station',28],['build','fabrication',29],
  ['build','office',33],['automate',55],['road',zone,'widen'],['automate',59],
  ['build','warehouse',34],['build','watertower',30],['upgrade',10],['build','shade',40],['build','watertower',84],['build','generator',85],['automate',iron]
]
const tech=['borer','mill','haulways','pumps','terraces']
// Supply the freight fleet and the boiler before expanding the basin.
c.slots(coal,3)
c.slots(iron,2)
c.settle(zone)
c.slots(13,3)
c.slots(3,3)
c.policy('gates',true)
for(let tick=0;tick<400&&!s.lost&&!s.ending;tick++){
  if(s.incident)c.resolve(1)
  if(s.incident)c.resolve(0)
  if(!s.council){
    if(!c.byId(25).slots)c.slots(25,2)
    if(c.byId(20).slots===0)c.slots(20,2)
    if(s.res.metal>35&&c.byId(3).slots===0)c.slots(3,3)
    while(tech.length&&s.tech[tech[0]])tech.shift()
    if(c.byId(82)?.progress===null&&!s.regions[zone].satellite)c.settle(zone)
    if(tech.length&&!s.study&&c.byId(3).slots&&!c.study(tech[0]))tech.shift()
    if(c.online('station'))c.contract(s.res.food>210&&s.res.metal<65?'iron':'scrap')
    if(c.byId(iron).automated){
      c.slots(iron,2)
      if(!c.byId(coal).slots)c.slots(coal,1)
    }
    if(c.byId(55).automated)c.slots(13,2)
    if(c.byId(29)?.slots)c.slots(29,0)
    if(!s.study&&!tech.length)c.slots(24,0)
    if(s.res.wood>48&&projects.length&&!s.jobs.length&&(projects[0][0]!=='automate'||projects[0][1]!==iron||s.regions[zone].shipped>300)){
      const [key,...args]=projects[0]
      if((key==='upgrade'&&c.byId(args[0]).lv>1)||(key==="build"&&c.byId(args[1])?.type===args[0])||!c[key](...args))projects.shift()
    }
    if(!projects.length&&s.regions[1].shipped>300&&c.online('office')&&!tech.length&&!s.jobs.length)c.delegate()
  }
  c.advance(6)
}
const r=s.regions[zone]
console.log({founded:r.founded,freight:r.shipped,independence:s.won,residents:s.people.length})
assert(r.paved&&r.shipped>300&&r.satellite)
assert([55,59,iron].every(id=>c.byId(id).automated))
assert(s.won&&!s.lost)
