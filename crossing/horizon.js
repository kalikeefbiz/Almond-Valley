// Sky and mesas derived from BHLab's Heartwell/canyon inspection environment.
// Moving twin discs and high cloud layers share a transform across the whole sky.
import * as T from 'three'
import {TAU} from './land.js'
import {randomStream,weatherMap} from './heartwell/asset/finishes.js'

const skyShader = `
  varying vec3 dir;
  uniform sampler2D field;
  uniform float day, noon, heat, dust, time;
  uniform vec3 sun;
  float cloud(vec2 a) {
    vec4 r=texture2D(field,a);
    return r.r*.62+texture2D(field,a*2.63+r.a*.032).a*.27+texture2D(field,a*7.315).r*.11;
  }
  vec3 solar(vec3 d, vec3 v, float r, vec3 col){
    float q=length(d-normalize(v))/r;
    float edge=1.-smoothstep(.974,1.03,q);
    vec2 uv=(d.xy-normalize(v).xy)/r;
    float fire=cloud(uv*.355);
    float flare=1.54/(1.+q*q*2.8)+.179/(.75+q*q*.1);
    return col*(flare+(1.6+fire*fire*10.)*edge)+vec3(2.7,1.6,1.05)*exp(-abs(q-.98)*27.);
  }
  void main(){
    vec3 d=normalize(dir);
    float h=max(.0,d.y);
    float dawn=exp(-1.92*length(d-normalize(sun)));
    vec3 horizon=mix(vec3(.74,.216,.092),vec3(.97,.67,.44),noon);
    vec3 zenith=mix(vec3(.065,.046,.14),vec3(.036,.21,.42),noon);
    vec3 sky=mix(horizon,zenith,1.-exp(-h*4.6));
    vec3 night=mix(vec3(.114,.077,.156),vec3(.004,.011,.044),1.-exp(-h*7.));
    sky+=dawn*vec3(.814,.264,.058);
    sky=mix(night,sky,day);
    vec2 uv=d.xz/(.16+h)*.36+vec2(time*.00068,0.);
    float c=cloud(uv);
    float ridge=cloud(uv+vec2(0.,.018));
    float overcast=smoothstep(.423,.62,c)*smoothstep(.00,.15,h);
    vec3 shade=mix(mix(vec3(.016,.016,.056),vec3(.115,.064,.151),day),vec3(.46,.59,.77),noon);
    float fire=pow(clamp(.345+4.2*(ridge-c),.0,1.),1.83);
    vec3 rim=mix(vec3(2.71,.79,.167),vec3(1.49,1.27,.97),noon)*fire*day*(.23+dawn*1.56);
    sky=mix(sky,shade+rim,overcast*.88);
    float stars=texture2D(field,d.xy*.611+d.zz*.157).b;
    sky+=pow(stars,63.)*(1.-day)*smoothstep(.07,.48,h)*1.53;
    vec3 cold=sun+vec3(-.135*(1.-heat*.4),.041,.001);
    sky+=solar(d,cold,.033,vec3(.085,.29,1.1))*(1.-overcast*.38);
    sky+=solar(d,sun,.043,vec3(1.57,.29,.009))*(1.-overcast*.4);
    sky=mix(sky,vec3(.69,.254,.077)*(.11+day*.92),dust*(.89-.21*h));
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function horizon(scene) {
  const u={field:{value:weatherMap()}, time:{value:0}, day:{value:1}, noon:{value:0},
    heat:{value:0},dust:{value:0},sun:{value:new T.Vector3()}}
  const sky=new T.Mesh(new T.SphereGeometry(280,36,24), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, uniforms:u,
    vertexShader:`varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`, fragmentShader:skyShader
  }))
  sky.frustumCulled=false
  sky.renderOrder=10
  const ridges=mesas(u,randomStream(733))
  scene.add(sky,ridges)
  return u
}
function mesas(u, random) {
  const xyz = [],
    rgb = [],
    indices = [];
  function rock(x, z, w, h, depth, count) {
    let spokes = Array.from({ length: count }, () => 0.81 + 0.32 * random());
    let color = 0.81 + 0.46 * random(),
      b = xyz.length / 3;
    let taper = 0.67 + random() * 0.22;
    const layers = [
      [0, 1.82],
      [0.29, 1.156],
      [0.47, 1.053],
      [0.51, 0.921],
      [0.711, 0.87],
      [0.74, 0.92],
      [0.78, 0.872],
      [0.883, 0.89],
      [0.922, taper],
      [0.985, taper * 0.962],
      [1, taper * 0.874],
    ];
    let peak = spokes.map(() => random() * 0.158);
    layers.forEach(([t, R], j) => {
      let band = color * (0.84 + 0.31 * random());
      for (let i = 0; i < count; i++) {
        const phi = (TAU * i) / count,
          k = b + j * count + i,
          l = b + j * count + ((i + 1) % count);
        let r = R * spokes[i] * (0.915 + random() * 0.139);
        xyz.push(x + w * r * Math.sin(phi), -15 + (t + peak[i] * 0.53) * h, z + depth * r * Math.cos(phi));
        rgb.push(0.331 * band, 0.116 * band, 0.055 * band);
        if (j) indices.push(k - count, l - count, k, l - count, l, k);
      }
    });
    const top = b + (layers.length - 1) * count;
    for (let j = 1; j < count - 1; j++) indices.push(top, top + j, top + j + 1);
  }
  for (let i = 0; i < 35; i++) {
    const a = ((i + 0.29 * random()) * TAU) / 35,
      dist = 117 + random() * 37;
    const x = Math.sin(a) * dist,
      z = Math.cos(a) * dist;
    const pass = z < 0 && x > -19 && x < 70;
    let width = 11 + random() * 15,
      height = pass ? 17 + random() * 8 : 35 + random() * 32;
    rock(x, z, width, height, width * 0.77, 14);
    if (i % 2 === 0 && !pass) rock(x * 0.831, z * 0.854, 4.46, height * 1.026, 6.51, 11);
  }
  for (let i = 0; i < 37; i++) {
    let a = ((i + 0.18) * TAU) / 37,
      x = Math.sin(a) * 100,
      z = Math.cos(a) * 100;
    let pass = z < 0 && x > -19 && x < 44;
    let height = pass ? 15 + random() * 7 : 23 + 29 * random();
    rock(x, z, 8.5 + random() * 9, height, 10 + random() * 8, 15);
    if (!pass)
      for (let j = 0; j < 4; j++)
        rock(
          x * 0.82 + j * 2.39 - 4,
          z * 0.817,
          2.33 + random() * 3,
          height * (0.37 + 0.59 * random()),
          4.7,
          9,
        );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(indices);
  const mat = new T.ShaderMaterial({
    vertexColors: true,
    uniforms: u,
    vertexShader: `
      varying vec3 p,tint;
      void main(){p=position;tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec3 p,tint;
      uniform sampler2D field; uniform float day, noon, dust;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec2 uv=vec2(p.x-p.z*.806,p.y);
        vec4 layers=texture2D(field,uv*vec2(.037,.269));
        vec4 plates=texture2D(field,uv*vec2(.004,.061));
        vec4 pockets=texture2D(field,uv*vec2(.353,.153));
        float seam=smoothstep(.21,.4,fract(p.y*.85+.048*p.x+.187*plates.r));
        vec4 cuts=texture2D(field,uv*vec2(.087,.007)+plates.r*.013);
        vec4 grain=texture2D(field,uv*.097);
        float faults=smoothstep(.241,.58,cuts.a)*(.064+layers.r*1.61);
        float ledge=smoothstep(.361,.56,plates.r)*(.6+.45*seam);
        n=normalize(n+vec3(cuts.a-.53,1.45*layers.a-.66,grain.a-.51)*1.48);
        float light=max(0.,dot(n,normalize(vec3(.61,.24,-.48)))+grain.a*.34-.17);
        vec3 c=tint*(.019+.78*faults+grain.r*.21)*(.194+light*1.58)*(.42+.71*ledge);
        c*=smoothstep(.135,.61,pockets.r)*.48+.52;
        c+=vec3(.026,.014,.029);
        float haze=clamp(.246-.012*p.y+.007*(distance(p,cameraPosition)-129.),.017,.81);
        c=mix(c,vec3(.411,.124,.054)*(.524+.51*max(0.,-normalize(p).z)),haze);
        c*=mix(vec3(.094,.139,.37),vec3(1.329,1.14,1.03)+vec3(.2,.37,.51)*noon,day);
        gl_FragColor=vec4(mix(c,vec3(.69,.254,.077)*(.11+day*.92),dust*.92),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  return new T.Mesh(geo, mat);
}

