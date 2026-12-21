// Deterministic save points for browser checks. Only player commands, incident
// answers and clock ticks enter the simulation. No events or guests are seeded.
import assert from 'node:assert/strict'
import {Crossing} from '../crossing/game.js'
import {play} from '../test/crossing-run.mjs'

const snapshots={}
function stopAt(c,day,hour,name,kind){
  while(c.S.time<(day-1)*24+hour){
    if(c.S.incident)assert.equal(c.resolve(c.S.incident==='exhausted'?2:0),'')
    assert(!c.stopped())
    c.step()
  }
  assert.equal(c.S.society.meeting?.kind,kind)
  snapshots[name]=JSON.parse(c.serialize())
}
stopAt(play(4,false,false,{housingFirst:true}),5,21.5,'dance','dance')
stopAt(play(5),6,21.5,'watch','vigil')
const c=new Crossing()
c.repair('turA')
c.build('farm',6)
c.build('frontier',11)
c.policy('long',true)
stopAt(c,6,9.5,'table')
stopAt(c,7,10.5,'walkout','assembly')
const freight=new Crossing()
freight.postFrame(0,53)
freight.advance(3.5)
snapshots.freight=freight.S
console.log(JSON.stringify(snapshots))
