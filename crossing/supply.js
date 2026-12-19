// The Heartwell supplies a common steam main. Local shutoffs do not stop
// unrelated consumers, including the Heartwell's own emergency filters.
export const powered=S=>S.machine.fuel!==0&&(!S.hw.broken.turA||!S.hw.broken.turB)
export const steamUser=type=>['warehouse','workshop','fabrication','reclaim','shade','watertower'].includes(type)
export const hotWork=type=>type==='workshop'||type==='fabrication'
export const running=(S,b)=>powered(S)&&!b.isolated
export function stopReason(c,b){
  if(b.isolated)return 'Valve closed'
  if(!powered(c.S))return 'No steam'
  if((b.type==='fabrication'||b.type==='workshop'&&b.lv>1)&&c.S.temp>=43&&!c.shaded(b))return 'Too hot · needs mist'
  return ''
}
export function valve(c,id){
  const b=c.byId(id)
  if(!b||!steamUser(b.type)||b.progress!=null)return 'Select a completed steam connection'
  b.isolated=!b.isolated
  c.dirty=true
  return ''
}
