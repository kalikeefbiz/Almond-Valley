// Reproducible, headless simulation benchmark. This excludes rendering and
// storage I/O. Elapsed times are machine dependent and never gate deployment.
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {Crossing} from '../crossing/game.js'
import {arrive,schedule} from '../crossing/people.js'
import {play} from '../test/crossing-run.mjs'

const c=play(43,false,true)
while(c.S.hour<21.5){
  assert(!c.stopped())
  c.step()
}
assert.equal(c.S.day,44)
assert.equal(c.S.society.meeting?.kind,'vigil')
const original=c.serialize()
const percentile=(values,p)=>+values.sort((a,b)=>a-b)[Math.floor((values.length-1)*p)].toFixed(3)

for(const count of [c.S.people.length,88]){
  const game=new Crossing(JSON.parse(original))
  if(count>game.S.people.length){
    arrive(game,count-game.S.people.length)
    schedule(game)
  }
  const save=game.serialize(),ticks=[],days=[],writes=[]
  for(let pass=0;pass<7;pass++){
    const sample=new Crossing(JSON.parse(save))
    sample.predicting=true // Do not pause the clock for a decision.
    const start=performance.now()
    for(let i=0;i<96;i++){
      const before=performance.now()
      sample.step()
      if(pass>=2)ticks.push(performance.now()-before)
    }
    assert.equal(sample.S.time,game.S.time+24)
    if(pass>=2){
      days.push(performance.now()-start)
      const before=performance.now()
      sample.serialize()
      writes.push(performance.now()-before)
    }
  }
  console.log({residents:count,ticks:ticks.length,medianTickMs:percentile(ticks,.5),
    p95TickMs:percentile(ticks,.95),medianDayMs:percentile(days,.5),
    medianSerializeMs:percentile(writes,.5),saveBytes:Buffer.byteLength(save)})
}
