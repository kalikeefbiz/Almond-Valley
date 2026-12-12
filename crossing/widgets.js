import {icon,portrait,symbol} from './icons.js'
import {clamp} from './land.js'
export {icon,portrait,symbol}
export const fmt=n=>Math.floor(n+.00001)
export const pc=n=>Math.round(n*100)+'%'
export const time=h=>String(Math.floor(h)).padStart(2,'0')+':'+String(Math.round(h%1*60)).padStart(2,'0')
export const signed=n=>(Math.round(n)>0?'+':'')+Math.round(n)
export const btn=(act,body,cls='linebtn',label='')=>'<button data-act="'+act+'" class="'+cls+'" '+(label?'aria-label="'+label+'" title="'+label+'"':'')+'>'+body+'</button>'
export const tile=(act,key,label,cls='')=>btn(act,icon(key),'tile '+cls,label)
export const row=(act,body,pic='',right='')=>btn(act,pic+'<span class="grow">'+body+'</span>'+right+icon('next'),'row')
export const line=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>'
export const action=(act,text,primary=false,ico=null)=>btn(act,(ico?icon(ico):'')+text,primary?'primary':'linebtn')
export const actions=(...all)=>'<div class="actions">'+all.join('')+'</div>'
export const option=(act,title,detail,key,main=false)=>btn(act,(key?icon(key):'')+'<span class="grow"><strong>'+title+'</strong><small>'+detail+'</small></span>'+icon('next'),'option '+(main?'primary':'linebtn'))
export const toggle=(act,label,note,on)=>btn(act,'<span class="grow"><b>'+label+'</b><small>'+note+'</small></span><i class="switch '+(on?'on':'')+'"></i>','row')
export const meter=(f,cls='')=>'<div class="meter"><i class="'+cls+'" style="width:'+pc(clamp(f))+'"></i></div>'
export const stats=(...rows)=>'<div class="stats">'+rows.map(([label,n,cls=''])=>'<div><b class="'+cls+'">'+n+'</b><small>'+label+'</small></div>').join('')+'</div>'
export const kicker=text=>'<span class="kicker">'+text+'</span>'
export const h=text=>'<h4>'+text+'</h4>'
export const small=text=>'<p class="small">'+text+'</p>'
export const cost=(items,S)=>'<span class="cost">'+Object.entries(items).map(([k,n])=>'<span class="'+(S?.res[k]<n?'bad':'')+'">'+icon(k)+n+'</span>').join('')+'</span>'
export const tabs=(options,value)=>'<div class="tabs">'+options.map(k=>btn('tab:'+k,k,'tab '+(k===value?'active':''))).join('')+'</div>'
export const header=(sub,title,pic,back=false,canClose=true)=>'<header class="heading">'+(back?btn('back',icon('back'),'bare','Back'):pic)+'<div class="strap">'+kicker(sub)+'<h2>'+title+'</h2></div>'+(canClose?btn('close',icon('close'),'bare','Close'):'')+'</header>'
