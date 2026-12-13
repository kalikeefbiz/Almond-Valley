import {forecast} from './weather.js'
import {Crossing} from './game.js'
import {fmt,icon,h,stats,time,line,small,toggle,actions,action,option} from './widgets.js'

// Forecast by simulating a disposable copy. Personal decisions are omitted.
// No calculation mutates the live schedules, roster, inventory or random state.
export function project(sim){
  const copy=new Crossing(JSON.parse(sim.serialize())),s=copy.S
  copy.predicting=true
  const warnings=[],seen=new Set()
  const samples=[{...s.res}]
  function flag(kind,act,title,detail) {
    if(!seen.has(kind))warnings.push({kind,act,title,detail,at:s.time-sim.S.time})
    seen.add(kind)
  }
  while(s.time-sim.S.time<48&&!copy.stopped()){
    copy.step()
    const elapsed=s.time-sim.S.time
    if(!s.res.wood&&!s.res.coal)flag('wood','resources:wood','Boiler runs short','Post miners to coal or send cutters to the grove.')
    if(s.hw.clog>72)flag('clog','well','Filter choking','Backwash the screens or shelter the pumps.')
    if(s.res.water<.01){
      const cause=!s.res.wood&&!s.res.coal?'The boiler needs coal or timber.':s.hw.broken.turA||s.hw.broken.turB?'A stalled turbine cuts the lift.':s.hw.aq<s.hw.size*.25?'The aquifer is losing pressure.':!copy.byId(0).fit?'The well needs a shift.':'Heat and irrigation outpace supply.'
      flag('water','well','Taps run dry',cause)
    }
    if(s.res.food<.01)flag('food','resources:food','Last meal served',s.stocks.herd<10?'The hunt is spent. Move workers to farms.':'Check farm shifts and irrigation.')
    if(elapsed%4===0)samples.push({...s.res})
  }
  return {samples,warnings,hours:s.time-sim.S.time,at:sim.S.time}
}
function lines(data){
  const cap=Math.max(...data.map(a=>Math.max(a.food,a.water)),1)
  const points=k=>data.map((a,i)=>[i*25,57-54*a[k]/cap])
  return '<div class="projection"><svg viewBox="0 0 300 60" role="img" aria-label="Water and meals over two days">'+
    '<path d="M0 1H300M0 29H300M0 57H300M150 0V60" stroke="#dfbb783a" stroke-dasharray="3 3"/>'+
    ['water','food'].map(k=>'<polyline fill="none" stroke="'+(k==='water'?'#60d9fc':'#ecaf50')+'" stroke-linejoin="round" stroke-width="2.6" points="'+points(k).map(p=>p.join(',')).join(' ')+'"/>').join('')+
    '</svg><div><span>Now</span><span>24 h</span><span>48 h</span></div></div>'
}
export function outlookSheet(app){
  const {c,page}=app,S=c.S
  if(!page.projection||S.time-page.projection.at>3)page.projection=project(c)
  const {samples,warnings,hours}=page.projection
  const target=samples[samples.length-1]
  let str=h('If orders hold')+
    '<div class="legend">'+['water','food'].map(k=>icon(k)+fmt(samples[0][k])+' → '+fmt(target[k])).join('')+'</div>'+lines(samples)+
    small('Estimated stores over '+Math.floor(hours)+' hours. New decisions may change the outcome.')
  for(const w of warnings.slice(0,2))str+=option(w.act,w.title+' · '+Math.max(1,Math.ceil(w.at))+' h',w.detail,'alert')
  if(!warnings.length&&hours===48)str+=small('Households have supplies for the next two days.')
  str+=toggle('policy:storm','Storm shutters','Save the filters in dust. Lose 18% torque during storms.',S.policy.storm)+
    actions(action('people:Orders','Heat orders'),action('well','Heartwell',true,'well'))
  str+=h('Seven days over the rim')
  for(let i=0;i<7;i++){
    const day=S.day-1+i,{high,low,season,wind}=forecast(day)
    const from=wind?Math.max(0,Math.floor((wind.from-day)*24)):0
    const until=wind?Math.min(24,Math.ceil((wind.from+wind.duration-day)*24)):0
    const note=wind?'Dust '+(until===24&&from===0?'all day':time(from)+' – '+time(until)):season
    str+='<div class="row weatherDay">'+icon(wind?'dust':'sun')+'<span class="grow"><b>'+(i?'Day '+(day+1):'Today')+'</b><small>'+note+'</small></span>'+
      '<span>'+low+'°</span><i><u style="left:'+Math.max(0,low*1.6)+'%;width:'+((high-low)*1.6)+'%"></u></i><b class="'+(high>=40?'bad':'')+'">'+high+'°C</b></div>'
  }
  return str
}
