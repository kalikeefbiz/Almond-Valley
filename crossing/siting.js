import {running} from './supply.js'
import {types} from './book.js'
import {plots,range} from './land.js'
import {operations,reach,spent,worksAt} from './fields.js'

export const supply=26, cooling=17
export function towers(S){
  return S.buildings.filter(b=>b.type==='watertower'&&b.progress==null)
}
export const gap=(a,b)=>range(plots[a],plots[b])
export function towerFor(S,id,ignore=null){
  return towers(S).filter(t=>t.id!==ignore&&gap(t.id,id)<=supply)
    .sort((a,b)=>gap(a.id,id)-gap(b.id,id))[0]
}
export function connectArbors(S){
  for(const b of S.buildings)if(b.type==='shade'){
    const tower=towerFor(S,b.id)
    if(tower)delete b.legacyFeed
    b.tower=tower?.id??(b.legacyFeed?0:null)
  }
}
export const wet=S=>S.res.water>S.people.length
export const misting=(S,b)=>wet(S)&&running(S,b)&&b.tower!=null&&S.buildings.some(t=>t.id===b.tower&&!t.isolated&&t.bins?.water>0)
export function served(S,id){
  return [...S.buildings,...S.fields].filter(b=>b.id!==id&&b.progress==null&&(types[b.type].crew||b.type==='frontier')&&gap(id,b.id)<=cooling)
}
export function servedCount(S,id){
  const sites=served(S,id),homes=sites.filter(b=>b.type==='frontier').length
  return {homes,work:sites.length-homes,sites}
}
export const siteNames={mine:'coal or iron',hunter:'game',lumber:'timber'}
export const linked=type=>type==='shade'||worksAt(type)
export function sourceOptions(S,type,chosen){
  if(type==='shade')return towers(S)
  return S.fields.filter(f=>operations[f.kind].works===type&&(chosen==null||chosen===f.id))
}
// Use exactly the same range and pairing for the green pins, the drawn
// service line, the confirmation card and the final order.
export function pairing(S,type,id,chosen){
  if(!linked(type))return {}
  const mist=type==='shade',limit=mist?supply:reach
  const candidates=sourceOptions(S,type,chosen).sort((a,b)=>gap(id,a.id)-gap(id,b.id))
  let issue=''
  const open=f=>mist||!spent(S,f)&&!S.buildings.some(b=>b.fieldId===f.id)
  const source=candidates.find(f=>open(f)&&gap(id,f.id)<=limit)||candidates[0]
  const meters=source?gap(id,source.id):Infinity
  const label=mist?'Water tower':source?.name
  if(!source)issue=mist?'Build a water tower first.':'No '+siteNames[type]+' deposit within reach.'
  else if(meters>limit)issue=label+' is '+Math.ceil(meters)+' m away. Move within '+limit+' m.'
  else if(!open(source))issue=label+(spent(S,source)?' is exhausted.':' already has equipment.')
  return {issue,source,meters,limit,label}
}
export function advice(S,type,chosen){
  if(type==='shade')return towers(S).length?'Within 26 m of a tower. The inner ring cools 17 m.':'Build a water tower first to supply the mist.'
  if(type==='watertower')return 'Stores 180 water on its own. Supplies arbors within 26 m.'
  if(worksAt(type))return 'Within '+reach+' m of '+(S.fields.find(f=>f.id===chosen)?.name||siteNames[type])+'. Adds 25% to extraction.'
  return ''
}
