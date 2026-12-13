import {studies} from './book.js'
import {pc,btn,row,action,actions,option,small,h,icon,meter} from './widgets.js'

// The drawing and the study rules read the same dependencies. A solid line
// is a completed route. Secondary prerequisites are links across branches.
const payoff={
  insulation:['home','7 beds per retrofit · half the heat'],
  commons:['people','Commons · trust & shared meals'],
  irrigation:['water','Half the irrigation water'],
  forestry:['wood','Renew 18 timber per day'],
  terraces:['food','+22% harvest · same water'],
  service:['wrench','Service yard & stronger works'],
  rigs:['fleet','Foundry & specialist Clickers'],
  governor:['parts','Half the wear · save ⅓ fuel'],
  winch:['case','+40% carry · bigger stores'],
  mill:['wood','Automate a grove · 18 timber/day'],
  borer:['coal','Automate coal & iron mines'],
  haulways:['rail','Faster routes · double wagon loads'],
  rail:['rail','Trade surplus every six days'],
  survey:['frontier','Explore all four crossings'],
  pipes:['water','Pipe spring water to the well'],
  reclaim:['water','Recover household water'],
  pumps:['parts','Automatic pumps · no tenders'],
  charter:['book','Council & self-government']
}
export const prerequisites=k=>[studies[k].needs,...(studies[k].also||[])].filter(Boolean)
const children=k=>Object.keys(studies).filter(key=>studies[key].needs===k)
function branch(sim,key){
  const s=sim.S,t=studies[key],complete=s.tech[key],active=s.study?.key===key
  const missing=prerequisites(key).filter(id=>!s.tech[id])
  const extra=missing.filter(id=>id!==t.needs)
  const [glyph,gain]=payoff[key]
  const state=complete?'learned':active?'learning':missing.length?'locked':''
  const detail=complete?'Done':active?pc(s.study.done/t.hours):Math.ceil(t.hours/36*10)/10+' d'
  const info='<span class="techSeal">'+icon(complete?'check':glyph)+'</span><span class="grow"><b>'+t.name+'</b><small>'+gain+'</small>'+
    (extra.length?'<small class="extra">+ '+extra.map(id=>studies[id].name).join(' · ')+'</small>':'')+
    (active?meter(s.study.done/t.hours):'')+'</span><span class="duration">'+detail+'</span>'
  const next=children(key).filter(k=>studies[k].branch===t.branch)
  return '<div class="limb '+state+'">'+btn('study:'+key,info,'techCard')+
    (next.length?'<div class="fork">'+next.map(k=>branch(sim,k)).join('')+'</div>':'')+'</div>'
}
export function tree(c,tab){
  const s=c.S,progress=s.study
  const roots=Object.keys(studies).filter(k=>studies[k].branch===tab&&studies[studies[k].needs]?.branch!==tab)
  let body=''
  if(progress){
    const title=studies[progress.key]
    body=row('study:'+progress.key,'<b>'+title.name+'</b>'+meter(progress.done/title.hours),icon('clock'),pc(progress.done/title.hours))
  }
  body+=small(!c.online('workshop')?'Staff a workshop to start a study.':progress?'Forge paused while engineers study.':'Study time replaces forging. Estimates assume three engineers.')
  if(tab==='Council')body+=h('Required branches')+prerequisites('charter').map(k=>row('study:'+k,studies[k].branch+' · '+studies[k].name,icon(s.tech[k]?'check':payoff[k][0]))).join('')
  body+='<div class="researchTree">'+roots.map(k=>branch(c,k)).join('')+'</div>'
  if(tab==='Council')body+=actions(action('council','Victory conditions'))
  return body
}
export function unlocks(c,key){
  const opens=Object.keys(studies).filter(k=>prerequisites(k).includes(key))
  let body=''
  if(opens.length){
    body+=h('Leads to')
    for(const next of opens){
      const extras=prerequisites(next).filter(k=>k!==key&&!c.S.tech[k])
      const [glyph,gain]=payoff[next]
      body+=option('study:'+next,studies[next].name,gain+(extras.length?' · Also needs '+extras.map(k=>studies[k].name).join(' + '):''),glyph)
    }
  }
  if(!c.S.tech[key])return body
  const links={
    insulation:['build:Shelter','Housing'],commons:['plan:market','Commons'],service:['plan:utility','Service yard'],
    winch:['frontier:Stores','Stores'],mill:['frontier','Choose a grove'],borer:['frontier','Choose a seam'],
    rigs:['fleet','Fleet'],rail:['trade','Rail contract'],haulways:['frontier:Trails','Freight roads'],survey:['frontier:Water','Survey a district'],
    pipes:['frontier:Water','Connect a spring'],reclaim:['plan:reclaim','Reclaimer'],pumps:['frontier:Water','Choose a spring'],charter:['council','Council hall']
  }
  return (links[key]?actions(action(...links[key],true)):'')+body
}
