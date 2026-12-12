import {View} from './view.js'
import {starting,radial} from './land.js'

async function start(){
  const scene=new View(document.querySelector('canvas'),p=>console.log(p))
  const S={hour:6.23,heat:.4,dust:0,machine:{broken:{turA:true},reserve:.29},
    buildings:starting.map(([type,id])=>({type,id})),
    people:Array.from({length:22},(_,i)=>({id:i,modelIndex:i%10,...radial(i*.31,14.82+(i%5)*.33),face:i*1.52})),
    clickers:[{x:4,z:15.4,face:-1.08,stride:0,acting:true}]}
  window.valley={scene,S}
  await scene.load(S)
  let prev=performance.now()
  function frame(t){
    const dt=Math.min(.12,(t-prev)*.001)
    prev=t
    scene.render(S,dt)
    requestAnimationFrame(frame)
  }
  frame(prev)
  const boot=document.getElementById('boot')
  boot.style.opacity='0'
  setTimeout(()=>boot.remove(),710)
}
start().catch(e=>{console.error(e);document.querySelector('#boot div').textContent='Could not start. Check WebGL 2 and reload.'})
