import {basins,terrain,regions,plots} from './land.js'
import {census,wagonLimit} from './transport.js'
import {storeName,loadSize} from './stores.js'
import {roadPlans} from './frontier.js'
import {fieldLink} from './fieldSheets.js'
import {nameOf,shelterBeds} from './people.js'
import {pc,icon,portrait,fmt,btn,h,small,line,meter,stats,cost,row,action,actions,option,symbol} from './widgets.js'

const roadJob=(S,i)=>S.jobs.find(j=>j.zone===i&&j.kind==='road')
export function routeName(r){
  if(r.stage<2)return r.stage?'Unsecured':'Unknown'
  if(!r.integrity)return 'Washed out'
  if(r.satellite)return 'Settled'
  return r.pass===2?r.paved?'Freight road':'Trail open':r.pass===1?'Choose road':'Cut pass'
}
export function allTrails(app){
  const {S}=app
  return actions(action('country','Ridge map',true,'map'),action('tab:Water','Crossings',false,'water'))+
    h('Beyond the ridge')+terrain.map((d,i)=>{
      const r=S.regions[i],work=roadJob(S,i)
      return row((r.stage>=2?'basin:':'region:')+i,
        '<b>'+regions[i].name+'</b><small>'+(r.stage?d.pass+' · '+d.name:'Survey the crossing')+'</small>'+
        (work?meter(work.done/work.work):''),icon(r.pass===2?'home':'frontier'),work?pc(work.done/work.work):routeName(r))
    }).join('')+small('A secured spring opens the approach. Cut through the ridge and build a road to settle the far side.')
}
function roadButton(c,i,k,primary=false){
  const t=roadPlans[k],issue=c.shortage(t.cost)
  return btn('road:'+i+':'+k,'<span class="grow"><strong>'+t.title+'</strong>'+cost(t.cost,c.S)+
    '<small>'+t.note+'</small>'+(issue?'<small class="bad">'+issue+'</small>':'')+'</span>'+icon('next'),'option '+(primary&&!issue?'primary':'linebtn'))
}
export function basinSheet(app){
  const {page:p,S,c}=app,i=p.id,d=basins[i],r=S.regions[i],area=terrain[i],job=roadJob(S,i)
  const {houses,residents,workers,neighbors,stores}=census(c,i)
  const count=houses.reduce((n,b)=>n+shelterBeds(b),0)
  const bridge=option('region:'+i,regions[i].name+' · '+Math.floor(r.integrity)+'%',r.integrity<40?'Repair the crossing':'Spring and crossing','water')
  if(r.stage<2)return actions(action('region:'+i,'Secure '+regions[i].name,true))
  if(p.tab==='Route'||r.pass!==2){
    let out=small(area.note)+stats(['Coal',fmt(r.cache?.coal??area.coal)],['Iron',fmt(r.cache?.metal??regions[i].metal)],['Timber',fmt(r.cache?.wood??regions[i].wood)])
    if(r.pass===2){
      out+=stats(['Local steam',r.steamUsed+' / '+r.steamCap],['⚡ Tow Rails',r.grid?'Online':r.paved?'Offline':'Unbuilt'])
      out+=option('basinPlan:'+i+':generator','Mini Coal Generator','50 local torque. Keep water and processed fuel here for washouts.','coal')
    }
    out+=h(area.pass+' · '+routeName(r))
    if(!r.integrity)out+=small('Traffic stopped. Repair the bridge to release the waiting loads.')+bridge
    if(job)out+=row('jobs','<b>'+roadPlans[job.road].title+'</b>'+meter(job.done/job.work),icon('build'),pc(job.done/job.work))+
      actions(action('locate:job:'+job.uid,'Watch crew',true,'focus'))
    if(!job&&r.integrity){
      if(!r.pass)out+=roadButton(c,i,'cut',true)
      else{
        if(r.pass===1)out+=roadButton(c,i,'trail',true)
        else out+=line('Wagon capacity',wagonLimit(r)+' per trip')
        if(!r.paved)out+=S.tech.haulways?roadButton(c,i,r.pass===2?'widen':'pave'):
          option('study:haulways','Research Tow rails','Faster travel and twice the wagon capacity.','research')
      }
    }
    out+=actions(action('country','Ridge map',false,'map'),action('lookPass:'+i,'View pass',false,'focus'))
    return out+(r.integrity?bridge:'')
  }
  if(p.tab==='Residents'){
    let out=stats(['Beds',residents.length+' / '+count],['Workers',workers.length],['Local shifts',neighbors.length])
    if(r.satellite)out+=h('Founded on day '+r.founded)+small('Local crews keep the route in repair. Storm wear falls by 40%.')
    else out+=h('Found a satellite')+small('A local worker needs a home near their shift and a storehouse to ship goods.')
    if(!houses.length)out+=option('basinPlan:'+i+':frontier','Build a bunkhouse','Four beds near the new shifts.','home')
    if(!stores.length)out+=option('basinPlan:'+i+':warehouse','Build a storehouse','Shorter hauls and a freight wagon.','case')
    if(!workers.length)out+=option('tab:Sites','Open a shift','Assign settlers at a local site.','people')
    if(houses.length&&workers.length>neighbors.length)out+=option('settle:'+i,'Move workers here','Give local shifts first choice of beds. Kin can join if space allows.','home',true)
    if(residents.length||workers.length)out+=h('Households and commuters')+
      Array.from(new Set([...workers,...residents])).map(person=>row('person:'+person.id,'<b>'+person.name+'</b><small>'+person.observedNote+'</small>',portrait(person.modelIndex),residents.includes(person)?'Local':'Commutes')).join('')
    return out
  }
  let out=actions(action('visit:'+i,'Go to basin',true,'focus'),action('basinBuild:'+i,'Build here',false,'build'))
  if(!r.integrity)out+=bridge
  out+=h('Deposits · remaining')+d.fields.map(id=>fieldLink(c,c.byId(id))).join('')
  out+=h('Freight · '+fmt(r.shipped||0)+' delivered')
  if(!stores.length)out+=option('basinPlan:'+i+':warehouse','Stage goods here','A storehouse sends a wagon to town. Without one, workers walk all the way.','case')
  for(const b of stores)out+=row('bins:'+b.id,'<b>'+storeName(b)+'</b><small>'+b.wagon.note+'</small>',icon('case'),fmt(loadSize(b))+' held')
  out+=row('tab:Residents','<b>'+residents.length+' residents</b><small>'+neighbors.length+' live and work here</small>',icon('people'))
  const spaces=d.lots.map(id=>c.byId(id)).filter(Boolean)
  out+=h('Settlement · '+spaces.length+' / 10 plots')
  for(const b of spaces)out+=row('building:'+b.id,nameOf(b)+' '+b.id,icon(symbol[b.type]),b.progress!=null?pc(b.progress):'')
  return out
}
