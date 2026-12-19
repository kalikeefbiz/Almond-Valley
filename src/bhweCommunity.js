// Optional Black House World Engine layer. All links live on the participant,
// addressed by stable IDs. Persisting the roster also persists the community.
export function households(residents) {
  // Form kin groups within the same arrival. A lone arrival stays independent.
  let partner
  for(const p of residents){
    if(p.kin!==undefined)continue
    p.kin=null
    p.friend=null
    p.familiar={}
    if(partner&&p.joined===partner.joined){
      p.kin=partner.id;partner.kin=p.id;partner=null
    }else partner=p
  }
}

export function meetingPairs(residents,dt,remember) {
  const groups=new Map()
  for(const p of residents){
    if(p.sick||p.path.length||!['working','building','gathering','welcoming_train','visiting'].includes(p.activity))continue
    if(!groups.has(p.targetId))groups.set(p.targetId,[])
    const peers=groups.get(p.targetId)
    for(const q of peers){
      if(p.kin===q.id||p.friend||q.friend||Math.hypot(p.x-q.x,p.z-q.z)>4.8)continue
      const weight=p.activity==='gathering'?2.35:1
      const hours=(p.familiar[q.id]||0)+dt*weight*(.68+.32*(p.traits.sociability+q.traits.sociability))
      p.familiar[q.id]=q.familiar[p.id]=hours
      if(hours<20)continue
      p.friend=q.id;q.friend=p.id
      p.familiar={};q.familiar={}
      const where=p.activity==='working'?'on shift':p.activity==='building'?'on the building crew':'after work'
      remember(p,'Became friends with '+q.name+' '+where+'.')
      remember(q,'Became friends with '+p.name+' '+where+'.')
    }
    peers.push(p)
  }
}

export function parting(residents,person,now,remember) {
  let mourners=[]
  for(const p of residents){
    delete p.familiar?.[person.id]
    if(p.kin!==person.id&&p.friend!==person.id)continue
    const relative=p.kin===person.id
    remember(p,'Lost my '+(relative?'sibling ':'friend ')+person.name+'.')
    p.mourning={name:person.name,until:now+(relative?96:48)}
    p.trust=Math.max(0,p.trust-(relative?9:4))
    if(!relative)p.friend=null
    mourners.push(p.name)
  }
  return mourners
}
