import { textureTools } from './surface'

const common = textureTools + /* glsl */ `
  uniform float opacity,night,heat,wave,outward;
  uniform int phase;
  uniform vec3 tint;
  uniform float detail;
  uniform highp sampler3D volume;

  float dust(vec3 p) {
    return texture(volume,p).r;
  }
  float billow(vec3 p) {
    if (detail<.5) return dust(p);
    float low = dust(p);
    return .53*low + .28*dust(2.12*p+low*.023) + .13*dust(p*4.31)+.06*dust(p*9.77);
  }

`

export const photosphere = common + /* glsl */ `
  void main() {
    vec3 p = normalize(local);
    float field = billow(p*.127+vec3(time*.0061,0.,0.));
    float flow = billow(p*.43+field*.037-time*.011);
    vec3 q = normalize(p+.069*vec3(flow-.5,field-.5,field-flow));
    vec3 base = surface(q);
    float granular = dust(q*3.7+time*.021);
    float fibrils = dust(p*1.17+flow*.058);
    float intensity = (field-.5)*.36+ (granular-.5)*.16+(fibrils-.5)*.23+(flow-.5)*.34;
    float edge = pow(1.-clamp(normalize(viewNormal).z,0.,1.),2.);
    float temp = brightnessOf(base)+intensity;
    float flare = smoothstep(.51,.98,temp);
    vec3 col = base*(1.+intensity)+tint*.075;
    col += (.25+field*.39)*flare*flare + edge*tint*.64;
    if (phase==2) col *= vec3(1.14,.96,.81);
    if (phase==4) col *= vec3(1.12,.92,.86);
    if (phase==6) col = mix(base,vec3(.87,.97,1.),.14)+.18*intensity+edge*.65;
    // A turbulent front changes the surface locally, from the core to the limb.
    float radial=length(normalize(viewNormal).xy);
    float front=radial*.6+.26*field+.14*flow;
    float reveal=smoothstep(front-.19,front+.18,opacity*1.4-.2);
    float ignition=wave*exp(-abs(front-opacity*1.4+.2)*14.);
    col+=vec3(1.,.73,.42)*(.24*ignition+.43*heat*(.45+flow));
    col+=vec3(1.,.85,.64)*edge*heat*.37;
    gl_FragColor = vec4(col,mix(opacity,reveal,outward));

  }
`

export const corona = common + /* glsl */ `
  void main() {
    vec2 p = local.xy;
    float r = length(p);
    if (r<.995 || r>1.89) discard;
    vec2 dir = p/r;
    float h = max(0.,r-1.);
    float plasma = billow(vec3(dir*.166,h*.14-time*.019));
    float streams = billow(vec3(dir*.53+plasma*.014,h*.13-time*.028));
    float filament = dust(vec3(dir*1.62+streams*.067,h*.41-time*.072));
    vec2 uv = .5+dir*(r-h*(plasma-.5)*.48)*radius;
    vec3 plateColor = plate(clamp(uv,.001,.999));
    float mask = 1.-smoothstep(.465,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
    float glow = exp(-h*(phase==4 ? 3.4 : 5.1))*(.28+.46*plasma);
    float flame = exp(-h*10.)*(.31+.83*filament)*smoothstep(.19,.71,plasma);
    vec3 col = mix(vec3(1.),plateColor,mask);
    col *= mix(vec3(1.),tint,glow);
    col = mix(col,tint,flame);
    float wind = pow(streams,2.)*exp(-h*4.5);
    col *= mix(vec3(1.),tint,wind);
    // Separate the white background from the luminous gas over the actor.
    col += exp(-h*91.)*.18;
    float alpha = clamp(1.-min(col.r,min(col.g,col.b))+.08*exp(-h*6.),.001,1.);
    float falloff=opacity*(1.-smoothstep(1.48,1.89,r));
    vec3 hot=mix(tint,vec3(1.,.86,.54),.42*filament+heat*.47);
    float luminous=clamp(flame+glow*.58+wind*.74+exp(-h*51.)*.55,0.,1.);
    gl_FragColor = vec4(mix(1.-(1.-col)/alpha,hot,night),mix(alpha,luminous,night)*falloff);
  }
`

// A suspended sheet of ionised gas, displaced in depth by its density.
// The finer particles drift independently across the front of this surface.
export const gasVertex = /* glsl */ `
  uniform sampler2D reference;
  uniform highp sampler3D volume;
  uniform float time;
  uniform float turn;
  uniform int phase;
  varying vec2 sampleUv;
  varying float heat;
  void main() {
    sampleUv = uv;
    vec3 p = position;
    float r = length(p.xy);
    float density = 1.-textureLod(reference,uv,2.).g;
    float flow = texture(volume,vec3(p.xy*.064,time*.012)).r-.5;
    float wave = sin(time*1.55-r*17.+flow*2.);
    heat = flow+.25*wave;
    p.z = .22*density+.1*flow;
    if (phase==0) {
      p.xy += vec2(-p.y,p.x)*(.12*sin(time*.54+r*3.)+.058*flow);
      p.z += .14*sin(5.*p.x+time*.6);
    } else if (phase==1) {
      p.y += .038*wave*p.y;
      p.x += .072*flow*abs(p.y);
    } else {
      p.xy *= 1.+.052*sin(time*1.2-r*5.)+.045*flow;
    }
    float yaw = turn+.24*sin(time*.32);
    p.xz = mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`
export const gasFragment = /* glsl */ `
  uniform float opacity,night;
  uniform sampler2D reference;
  uniform highp sampler3D volume;
  uniform float time;
  varying vec2 sampleUv;
  varying float heat;
  void main() {
    vec2 p = sampleUv-.5;
    float edge = 1.-smoothstep(.395,.5,max(abs(p.x),abs(p.y)));
    float detail = texture(volume,vec3(p*.58,time*.023)).r-.5;
    vec4 gas = texture2D(reference,sampleUv+vec2(heat,detail)*.006);
    vec3 pigment = max(vec3(0.),gas.rgb*1.47-.47);
    float density = 1.-min(gas.r,min(gas.g,gas.b));
    pigment += (.16*heat+.07*detail)*vec3(1.,.78,.49)*density;
    float alpha=mix(smoothstep(.001,.045,density),smoothstep(.048,.83,density),night);
    gl_FragColor = vec4(pigment,opacity*edge*gas.a*alpha);
  }
`
