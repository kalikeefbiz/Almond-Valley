import assert from 'node:assert/strict'
import test from 'node:test'
import {Crossing} from '../crossing/game.js'
import {play} from './crossing-run.mjs'
import {range,plots,door,route} from '../crossing/land.js'

test('Orders need walking crews and materials. Cancelling restores the site.',()=>{
  const sim=new Crossing(),s=sim.S
  assert.equal(s.people.length,24)
  assert.equal(s.unhoused,4)
  const wood=s.res.wood
  assert.equal(sim.build('farm',10),'')
  assert.ok(sim.build('farm',10))
  sim.advance(.25)
  assert.equal(sim.byId(10).progress,0)
  assert(s.people.some(p=>p.task&&p.path.length))
  assert(s.res.wood<wood)
  sim.cancel(s.jobs[0].uid)
  assert(!sim.byId(10))
  assert.equal(sim.canBuild('farm',10),'')
  assert(s.res.wood>=wood-1)
})
test('Roads never cross the central plant',()=>{
  for(const a of plots)for(const b of plots){
    const path=route(door(a.id),door(b.id))
    assert.ok(path.every(p=>range(p,plots[0])>13.6))
  }
})
test('Ignoring the west wheel brings down the founding party',()=>{
  const c=new Crossing()
  c.advance(48)
  assert.ok(c.S.sick)
  c.advance(96)
  if(c.S.incident)c.resolve(0)
  c.advance(96)
  assert.ok(c.S.lost)
})
test('Water is restored through repair, learning competes with making parts',()=>{
  const c=new Crossing()
  c.repair('turA')
  c.study('irrigation')
  c.advance(24)
  assert.ok(!c.S.hw.broken.turA)
  assert.ok(c.S.study.done>0)
  assert.equal(c.S.res.parts,3)
  assert.ok(c.S.res.water>18)
  c.advance(36)
  assert.ok(c.S.tech.irrigation)
  assert.ok(c.S.res.parts>3)
})
test('Save at a shift change reproduces the next day, including real people',()=>{
  const a=new Crossing()
  a.repair('turA');a.build('farm',10);a.advance(9.75)
  const b=new Crossing(JSON.parse(a.serialize()))
  for(const sim of [a,b])sim.advance(24)
  assert.deepEqual(a.S.res,b.S.res)
  assert.deepEqual(a.S.people,b.S.people)
})
test('Early diversification and a staffed council sustain a campaign well past victory',()=>{
  const c=play(),s=c.S
  assert.equal(s.ending,true)
  assert.equal(s.summers,2)
  const n=s.people.length,aq=s.hw.aq
  s.ending=false
  c.advance(48*24*2)
  assert.ok(s.hw.aq<aq*.25)
  assert(s.res.water>140)
  assert.equal(s.people.length,n)
  assert.equal(s.sick,0)
})
