// Wind through the trestle, boiler thumps and bowed open fifths. Generated
// locally so iOS can start audio on the first user gesture with no fetch.
export class Score {
  constructor(enabled) {this.enabled=enabled;this.beat=0}
  unlock(){
    if(!this.enabled||!window.AudioContext)return
    if(this.ctx){
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
      return
    }
    const c=this.ctx=new AudioContext()
    this.out=c.createGain();this.out.gain.value=.34
    this.out.connect(c.destination)
    const buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
    const channel=buffer.getChannelData(0)
    for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1
    const source=c.createBufferSource()
    source.buffer=buffer;source.loop=true
    this.wind=c.createBiquadFilter();this.wind.type='bandpass'
    this.wind.frequency.value=213;this.wind.Q.value=1.55
    source.connect(this.wind)
    this.windGain=c.createGain();this.windGain.gain.value=.19
    this.wind.connect(this.windGain).connect(this.out)
    source.start()
    this.echo=c.createDelay(1);this.echo.delayTime.value=.39
    const wet=c.createGain();wet.gain.value=.23
    this.echo.connect(wet).connect(this.out)
    wet.connect(this.echo)
  }
  note(frequency,duration,level=.16,type='sine',rise=.005,delay=0,drop=1){
    if(!this.ctx||!this.enabled)return
    const c=this.ctx,start=c.currentTime+delay
    const env=c.createGain(),tone=c.createOscillator()
    tone.type=type;tone.frequency.value=frequency
    tone.frequency.exponentialRampToValueAtTime(frequency*drop,start+duration)
    env.gain.setValueAtTime(.0001,start)
    env.gain.exponentialRampToValueAtTime(level,start+rise)
    env.gain.exponentialRampToValueAtTime(.0001,start+duration)
    tone.connect(env);env.connect(this.out);env.connect(this.echo)
    tone.start(start);tone.stop(start+duration+.03)
  }
  fx(key) {
    if(key==='order'){this.note(153,.28,.27,'triangle',.007,0,.42);this.note(596,.42,.19,'sine',.01,.067)}
    else if(key==='freedom'){
      for(const [i,f] of [146.83,220,293.66,369.99,440,587.33,880,739.99,587.33].entries()){
        this.note(f,4.1,.14,'sine',.12,i*.36)
        this.note(f*.5,3.8,.08,'triangle',.41,i*.36)
      }
    }
    else if(key==='good') [293.66,440,587.33].forEach((f,i)=>this.note(f,1.35,.136,'sine',.04,.15*i))
    else if(key==='bad'){this.note(148,2,.26,'triangle',.12);this.note(138,2,.23,'triangle',.19,.06,.86)}
    else {this.note(558,.075,.1,'triangle',.006,0,.56);this.note(102,.092,.18)}
  }
  update(S){
    if(!this.ctx||!this.enabled)return
    const t=this.ctx.currentTime
    if(this.next>t)return
    this.next=t+1.26
    this.wind.frequency.setTargetAtTime(212+S.dust*620+63*Math.sin(t*.29),t,.47)
    this.windGain.gain.setTargetAtTime(.13+S.dust*.42,t,.58)
    const scale=S.heat>.52?[146.83,155.56,220,174.61,293.66,261.63]:[146.83,220,293.66,329.63,349.23,440]
    const seq=[0,1,2,1,4,3,2,1,0,1,5,4,3,1,3,2]
    if(this.beat%4===0){
      const root=scale[seq[this.beat%16]]*.5
      this.note(root,8,.194,'sine',1.66)
      this.note(root*1.499,9,.085,'triangle',2.4)
    }
    const gathering=S.society.meeting
    if(gathering&&gathering.seats.some(a=>a.hours>=.25)){
      const k=gathering.kind,i=this.beat%8
      if(k==='dance'||k==='welcome'){
        const tune=[293.66,440,493.88,587.33,440,369.99,329.63,440]
        for(let j=0;j<3;j++)this.note(tune[(i*3+j)%8],.7,.106,'triangle',.025,j*.42)
      }else if(k==='assembly'){
        for(let j=0;j<3;j++)this.note(128,.21,.2,'triangle',.01,j*.31,.42)
      }else if(!(i%2)){
        const root=k==='vigil'?440:k==='memorial'?196:329.63
        this.note(root,3.9,.14,'sine',.037)
        this.note(root*1.501,3.42,.087,'sine',.068,.32)
      }
    }else if(this.beat%32<14)this.note(scale[seq[this.beat%16]],3.4,.083,'sine',.22)
    if(S.hw.steam>.16){
      this.note(71,.43,.16,'sine',.015,0,.56)
      this.note(92,.26,.073,'triangle',.009,.46,.52)
    }
    this.beat++
  }
  toggle(){
    this.enabled=!this.enabled
    this.unlock()
    if(this.ctx)this.out.gain.setTargetAtTime(this.enabled?.34:0,this.ctx.currentTime,.04)
  }
}
