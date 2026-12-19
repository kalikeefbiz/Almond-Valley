import {customs} from './society.js'
import {demands} from './compact.js'
import {nameOf} from './people.js'
import {action,actions,btn,h,icon,kicker,line,option,portrait,row,small,stats,time,toggle} from './widgets.js'

const when=t=>'day '+(Math.floor(t/24)+1)+' at '+time(t%24)
const vital=(s,c)=>c.meeting||c.issue||c.promise||c.table||s.summers
const text={
  vigil:'Keepers mend running wheels with spare parts. The Open Cup carries drinking water to the sick.',
  dance:'The dancers teach each other the steps. They go home rested and closer to their neighbours.',
  sewing:'Four timber become a striped awning. The household takes 20% less heat stress.',
  welcome:'Families ring the bell for the first freight to reach a town store from a new basin.',
  memorial:'Friends and family who attend spend one less day in mourning.',
  supper:'Neighbours contribute one meal per two guests from the public surplus.',
  assembly:'Workers have left their posts. Address the concern or sign an agreement to call them back.',
  relief:'Each volunteer can bring one sealed meal back to public storage.'
}
const symbols={vigil:'water',supper:'food',sewing:'home',welcome:'bell',memorial:'heart',assembly:'flag',relief:'food',dance:'sun'}
const face=(p,note)=>row('person:'+p.id,'<b>'+p.name+'</b><small>'+note+'</small>',portrait(p.modelIndex))
const entry=a=>'<div class="row"><span class="grow">'+kicker('Day '+a.day+' · '+time(a.hour))+
  '<span class="'+a.tone+'">'+a.text+'</span></span></div>'

export function streetReport(sim){
  const c=sim.S.society,m=c.meeting
  if(!m)return
  const lead=sim.person(m.lead)
  if(!lead)return
  return {act:'society',face:lead.modelIndex,title:m.name,note:lead.name+' · Watch or inspect',
    label:'In the valley · until '+time(m.end%24)}
}

export function communityLink(S){
  const c=S.society,m=c.meeting
  const page=!m&&(c.issue||c.promise||c.table)?'society:Agreements':'society'
  const note=m?m.reason:c.promise?'A promise is due on '+when(c.promise.due)+'.':
    c.issue?demands[c.issue].request(S):c.table?'The Common Table holds '+c.table.food.toFixed(1)+' meals in reserve.':
    'Gatherings, customs and agreements'
  return option(page,m?.name||demands[c.issue]?.title||'Valley life',note,m?symbols[m.kind]:'bell',!!m)
}

function gathering(sim,m){
  const lead=sim.person(m.lead)
  if(!lead)return ''
  const people=m.seats.map(a=>sim.person(a.id)).filter(p=>p?.ceremony===m.kind)
  const here=people.filter(p=>p.ceremony===m.kind&&!p.path.length)
  const place=sim.byId(m.place)
  if(!place)return ''
  return '<section class="gathering">'+kicker(nameOf(place)+' · until '+time(m.end%24))+
    '<h3>'+m.name+'</h3><p>'+m.reason+'</p>'+
    actions(action('watchStreet','Watch in town',true,'focus'),m.kind==='assembly'?action('tab:Agreements','Negotiate'):'')+
    '</section>'+face(lead,'Organizer · '+lead.observedNote)+
    small(m.paid?'The cooks set the tables at 18:00. The supplies are already paid for.':text[m.kind])+
    h(here.length+' here · '+(people.length-here.length)+' on the way')+
    '<div class="guestlist">'+people.map(p=>btn('person:'+p.id,portrait(p.modelIndex)+
      '<span>'+p.name.split(' ')[0]+'</span>',here.includes(p)?'arrived':'',p.name+' · '+p.observedNote)).join('')+'</div>'
}

function life(sim){
  const S=sim.S,c=S.society,t=c.table
  let body=c.meeting?gathering(sim,c.meeting):''
  if(c.promise||c.issue||t)body+=option('tab:Agreements',c.promise?'Promise in force':c.issue?demands[c.issue].title:'The Common Table',
    c.promise?c.promise.terms:c.issue?demands[c.issue].request(S):t.members.length+' members · '+t.food.toFixed(1)+' meals set aside','book')
  if(!c.meeting){
    if(c.losses.length)body+=small('At the next calm dusk, neighbours will carry lamps for '+c.losses[0]+'.')
    else if(c.arrivals.length)body+=small('The first wagon arrived from '+c.arrivals[0]+'. Listen for the evening bell.')
    else if(S.policy.long)body+=small('The late whistle keeps neighbours at their posts. Most evening gatherings are on hold.')
    else if(S.supper>S.time)body+=small('The Commons is preparing a meal for '+when(S.supper)+'.')
    else body+=small('Watch the ring streets at dusk. A roof for everyone, two days of meals and water in reserve give neighbours time to celebrate.')
  }
  const vows=S.people.filter(p=>p.belief),keepers=vows.filter(p=>p.belief==='Keepers').length
  if(vows.length){
    const leader=vows.sort((a,b)=>b.rites-a.rites||b.reputation-a.reputation)[0]
    body+=h('At the Heartwell')+line('Open Cup · share water',vows.length-keepers)+line('Keepers · tend the wheels',keepers)
    if(leader.rites)body+=face(leader,leader.belief+' · '+leader.rites+' watches kept')
    body+=small(c.quiet?'Public rites are closed. Some keep the watch at home.':'Survivors bring lamps to the well. Worn turbines in overdrive can cost you the Keepers’ help.')
  }
  const traditions=Object.entries(c.customs).sort((a,b)=>b[1].last-a[1].last)
  if(traditions.length){
    body+=h('Customs of this valley')
    for(const [kind,a] of traditions)body+='<div class="row">'+icon(symbols[kind])+'<span class="grow"><b>'+customs[kind]+
      '</b><small>'+a.founder+' started it on day '+a.first+'. Last held on day '+a.last+'.</small></span><b>×'+a.count+'</b></div>'
  }
  if(!vital(S,c)&&!traditions.length)body+=small('Shared hardship can also bring people together. Look for a familiar face at the well after the heat passes.')
  return body+actions(action('tab:Agreements','Laws and promises'),action('tab:History','History'))
}

function agreements(app){
  const {c:sim,page}=app,S=sim.S,c=S.society,t=c.table,p=c.promise
  let body=''
  if(p){
    body+=h('Due on '+when(p.due))+small(p.terms)+line('Continuous hours',Math.min(6,p.held)+' / 6')+
      small((p.shift!=null?'Include the full 12:00–14:00 break. ':'')+p.witnesses.length+' witnesses will remember the outcome.')
  }
  if(c.issue&&p?.issue!==c.issue){
    const issue=demands[c.issue]
    body+=h(issue.title)+small(issue.request(S))+
      small(S.people.filter(r=>r.concern===c.issue).length+' residents · '+(c.streak>1?'Unresolved for '+c.streak+' mornings.':'Neighbours are collecting names.'))
    if(sim.society.compact.canPromise()){
      body+=option('community:promise','Give your word · 48 hours','Hold these terms for six consecutive hours'+
        (issue.shift!=null?', including 12:00–14:00':'')+'. Witnesses will call off this walkout.','clock',true)
    }else if(c.refused[c.issue]>S.time)body+=small('A broken promise. No more delays until '+when(c.refused[c.issue])+'.')
  }
  if(!p&&!c.issue)body+=small('No open demands. Residents may ask for a change when supplies run short or shifts become unsafe.')
  body+=h('Standing laws')+toggle('community:rest','Noon Charter','Field crews and builders rest from 12:00 to 14:00, even on double shifts. Deliveries finish first.',c.rest)+
    toggle('community:rites','Public rites','Allow worship and volunteer care at the Heartwell.',!c.quiet)+
    actions(action('people:Orders','Shift orders'),action('well','Heartwell'))
  if(t){
    body+=h('The Common Table')+face(sim.person(t.lead),t.recognized?'Recognized speaker':'Independent speaker')+
      small(t.founder+' founded the Table on day '+t.founded+' over '+demands[t.origin].title.toLowerCase()+'.')+
      stats(['Members',t.members.length],['Set aside',t.food.toFixed(1)],['Served',t.served.toFixed(1)])+
      small(t.seized?'The jars are sealed until you make restitution.':t.recognized?'A standing voice. Its pantry can be shared on request.':
        'Members save meals above a two-day surplus. Five quiet mornings can end the Table.')+
      small('Only missed meals draw on sealed jars. These meals are separate from the public ledger.')+
      (t.fed>0?small('Members have covered '+t.fed.toFixed(1)+' missed meals. A majority may turn to their speaker if trust collapses.'):'')
    if(!t.recognized)body+=option('community:recognize',t.seized?'Recognize and return 8 meals':'Recognize the Table','Give members a permanent voice and negotiate joint relief.','book')
    if(!t.seized&&t.food>0){
      if(t.recognized)body+=option('community:share','Share the reserve','Return as much as public stores can hold. Members restock after two days.','food',true)
      body+=page.seizing?small('Members will lose trust and demand restitution.')+
        actions(action('cancelSeizure','Leave the jars'),action('community:seize','Seize now',false,'alert')):
        option('askSeizure','Confiscate meals','Recover food by force. Risk a walkout and lose recognition.','alert')
    }
  }else if(c.unclaimed>0)body+=small(c.unclaimed.toFixed(1)+' meals await room in public stores.')
  return body+line('Promises kept',c.kept)+line('Promises broken',c.broken)
}
export function communitySheet(app){
  const {c,page}=app
  if(page.tab==='Agreements')return agreements(app)
  if(page.tab==='History')return c.S.society.history.map(entry).join('')||small('The first gathering will appear here.')
  return life(c)
}
export function residentLife(sim,p){
  const c=sim.S.society,t=c.table
  const tags=[p.belief,p.id===t?.lead?'Table speaker':t?.members.includes(p.id)?'Table member':'',
    p.led?'Led '+p.led+' gatherings':'',p.concern?demands[p.concern].title:''].filter(Boolean)
  let body=tags.length?row(p.concern?'society:Agreements':'society','<b>'+tags.join(' · ')+'</b>',icon('bell')):''
  const milestones=[p.lastPledge,p.milestones?.founder,p.milestones?.vow,p.milestones?.summer,p.lastGathering].filter(a=>a&&!p.history.some(b=>b.text===a.text))
  if(milestones.length)body+=h('What stayed with me')+milestones.map(a=>small('Day '+a.day+' · '+a.text)).join('')
  const friends=Object.keys(p.bonds).filter(id=>p.bonds[id]>=2&&id!==p.friend&&id!==p.kin&&sim.person(id))
    .sort((a,b)=>p.bonds[b]-p.bonds[a]).slice(0,2)
  if(friends.length)body+=friends.map(id=>face(sim.person(id),p.bonds[id]+' shared gatherings and visits')).join('')
  return body
}
