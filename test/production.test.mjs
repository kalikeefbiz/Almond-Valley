import test from 'node:test'
import assert from 'node:assert/strict'
import {Crossing} from '../crossing/game.js'

test('Game goes to the lodge, survives a reload during cooking and only feeds town after delivery',()=>{
  const c=new Crossing()
  c.repair('turA')
  c.slots(14,1)
  const p=c.S.people.find(p=>p.post===14)
  for(let i=0;i<70&&!p.pack?.cooking;i++)c.step()
  assert(p.pack.game&&p.pack.cooking)
  assert.equal(p.drop,14)
  assert.equal(p.path.length,0)
  const f=c.byId(p.pack.site),d=new Crossing(JSON.parse(c.serialize()))
  assert.equal(f.delivered,0)
  for(const sim of [c,d]){
    const cook=sim.person(p.id)
    for(let i=0;i<8&&cook.pack?.game;i++)sim.step()
    assert(cook.pack&&!cook.pack.game)
    assert(sim.byId(14).cooked>0)
    assert.equal(sim.byId(f.id).delivered,0)
    sim.advance(4)
    assert(sim.byId(f.id).delivered>0)
  }
  assert.deepEqual(c.S.res,d.S.res)
})
