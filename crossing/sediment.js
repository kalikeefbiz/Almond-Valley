import * as T from 'three'
import {randomStream} from './heartwell/asset/finishes.js'

// One small tile for sun-baked clay, weathered canyon faces & sandstone debris.
// Fractures follow the nearest two warped cells. Pack relief gradients and
// weathering together so the fragment programs need no neighbour lookups.
export function sediment(){
  const size=512,mask=size-1,N=size*size,rng=randomStream(983)
  const grain=Float32Array.from({length:N},rng)
  const idx=(x,y)=>(x&mask)+((y&mask)<<9)
  function noise(x,y,k) {
    x*=k/size;y*=k/size
    const i=Math.floor(x),j=Math.floor(y)
    let a=x-i,b=y-j
    a*=a*(3-2*a);b*=b*(3-2*b)
    const i0=i&(k-1),i1=i+1&(k-1),j0=(j&(k-1))<<9,j1=(j+1&(k-1))<<9
    return (1-b)*(grain[i0+j0]*(1-a)+grain[i1+j0]*a)+b*(grain[i0+j1]*(1-a)+grain[i1+j1]*a)
  }
  const depth=new Float32Array(N),data=new Uint8ClampedArray(N*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=idx(x,y),n=noise(x,y,64),coarse=noise(x,y,8),mid=noise(x,y,16)
    const wx=x/32+coarse*.74+n*.069,wy=y/32+mid*.55+n*.089
    const dx=Math.floor(wx),dy=Math.floor(wy)
    let edge=3,second=4,v=0
    for(let b=dy-1;b<=dy+1;b++)for(let a=dx-1;a<=dx+1;a++){
      const q=(a&15)+((b&15)<<9),u=a+.12+.76*grain[q+83]-wx,w=b+.12+.76*grain[q+317]-wy
      const d=u*u+w*w
      if(d<edge){second=edge;edge=d;v=grain[q+161]}
      else second=Math.min(second,d)
    }
    const gap=Math.sqrt(second)-Math.sqrt(edge)
    const line=Math.max(0,1-gap*16)*Math.min(1,.14+1.1*mid)
    const gravel=Math.max(0,noise(x,y,128)+grain[i]*.26-.79)
    const dust=.3*coarse+.22*mid+.33*n+.15*grain[i]
    const strata=Math.abs(Math.sin(11*mid+6*coarse+2*n))*Math.pow(coarse,.52)
    depth[i]=.22*v+.18*dust+gravel*.44-line*.31
    data[i*4]=109+87*(v-.48)+93*(dust-.5)+gravel*171-line*116+grain[i]*26
    data[i*4+3]=42+strata*175+grain[i]*28
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=idx(x,y)
    data[4*i+1]=128+(depth[idx(x+1,y)]-depth[idx(x-1,y)])*317
    data[4*i+2]=128+(depth[idx(x,y+1)]-depth[idx(x,y-1)])*317
  }
  const tile=new T.DataTexture(new Uint8Array(data.buffer),size,size,T.RGBAFormat)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.generateMipmaps=true
  tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter
  tile.anisotropy=4;tile.needsUpdate=true
  return tile
}
