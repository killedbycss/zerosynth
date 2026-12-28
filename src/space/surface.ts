// The reference discs are orthographic views. Project the six directions
// separately, blending caps before the source reaches the white background.
export const vertex = /* glsl */ `
  varying vec2 mapUv; varying vec3 world;
  varying vec3 local;
  varying vec3 viewNormal;
  varying vec3 eyePosition;
  void main() {
    local = position;
    mapUv=uv;
    world=(modelMatrix*vec4(position,1.)).xyz;
    viewNormal = normalMatrix * normal;
    vec4 eye = modelViewMatrix * vec4(position,1.);
    eyePosition = mat3(modelViewMatrix) * position;
    gl_Position = projectionMatrix * eye;
  }
`

export const textureTools = /* glsl */ `
  uniform sampler2D reference;
  uniform float radius;
  uniform vec2 discCenter;
  uniform float time;
  varying vec3 local;
  varying vec3 viewNormal;
  varying vec3 eyePosition;

  float brightnessOf(vec3 c) { return dot(c,vec3(.25,.65,.1)); }
  vec3 plate(vec2 uv) {
    vec4 pixel = texture2D(reference,uv,-.32);
    return mix(vec3(1.),pixel.rgb,pixel.a);
  }
  vec3 surface(vec3 p) {
    vec3 n = normalize(p);
    float frontWeight = smoothstep(.16,.62,abs(n.z));
    float sideWeight = smoothstep(-.28,.28,abs(n.x)-abs(n.y));
    vec2 side = vec2(-sign(n.x)*n.z,n.y);
    vec2 pole = vec2(n.x,-sign(n.y)*n.z);
    vec2 front = n.z > 0. ? n.xy : vec2(-n.y,-n.x);
    vec3 base = plate(discCenter + radius*front);
    vec3 east = plate(discCenter + radius*mat2(.8,.6,-.6,.8)*side);
    vec3 north = plate(discCenter + radius*vec2(pole.y,-pole.x));
    return mix(mix(north,east,sideWeight),base,frontWeight);
  }

`

export const planetFragment = textureTools + /* glsl */ `
  uniform int body;
  uniform highp sampler3D grain;
  uniform vec3 light, atmosphere, axis;
  uniform float relief, saturation, detail, night;
  varying vec2 mapUv;
  varying vec3 world;
  uniform vec3 beamStart,beamEnd;
  uniform float power;

  vec3 reflectedLight(vec3 n){
    if(power<.001)return vec3(0.);
    vec3 ray=beamEnd-beamStart;
    float u=clamp(dot(world-beamStart,ray)/max(dot(ray,ray),1.),0.,1.);
    vec3 delta=beamStart+u*ray-world;
    float scale=max(cameraPosition.z*.197,1.);
    float falloff=1./(1.+dot(delta,delta)/(scale*scale));
    float incidence=max(0.,dot(n,normalize(delta)));
    return vec3(1.,.438,.118)*power*falloff*(.065+incidence*.82);
  }

  vec3 terrainAt(){
    // SphereGeometry UVs remain continuous through the longitude seam.
    vec2 st=mapUv+vec2(body==1?.097:.25,0.);
    vec3 base=texture2D(reference,st,-.27).rgb;
    float edge=fract(st.x);
    float seam=1.-smoothstep(0.,.019,min(edge,1.-edge));
    vec2 acrossUv=vec2(1.-st.x,st.y);
    vec2 dx=dFdx(acrossUv),dy=dFdy(acrossUv);
    if(seam<=0.)return base;
    vec3 across=textureGrad(reference,acrossUv,dx*.83,dy*.83).rgb;
    return mix(base,across,.5*seam);
  }
  void main() {
    vec3 n = normalize(viewNormal);
    vec3 p = normalize(local);
    vec3 tex = terrainAt();
    if (detail<.5) {
      if (body==0) tex *= vec3(1.29,1.13,.95);
      if (body==3) tex *= vec3(1.12,1.06,1.);
      float lightness = .31+.86*sqrt(max(0.,dot(n,light)));
      vec3 color = tex*lightness+atmosphere*.21*pow(1.-max(0.,n.z),3.);
      float mu=dot(n,light);
      float edge=pow(1.-clamp(n.z,0.,1.),2.);
      vec3 lit=tex*(.092+1.29*pow(max(mu,0.),.57));
      lit+=atmosphere*edge*(.16+.77*smoothstep(-.18,.62,mu));
      vec3 base=mix(vec3(brightnessOf(color)),color,saturation);
      lit=mix(vec3(brightnessOf(lit)),lit,.34+.66*saturation);
      gl_FragColor = vec4(mix(base,lit*vec3(1.1,.95,.82),night)+reflectedLight(n),1.);
      return;
    }
    float h = brightnessOf(tex);
    vec3 albedo = tex;
    if (body == 0) albedo *= vec3(1.29,1.13,.95);
    if (body == 1) albedo *= vec3(.98,.96,.93);
    if (body == 3) albedo *= vec3(1.32,1.12,1.03);
    if (body == 5) albedo = mix(albedo,albedo*vec3(1.2,1.06,.87),.6);
    vec3 normal = n;
    vec2 slope = vec2(dFdx(h),dFdy(h));
    normal.xy -= slope*relief*.5;
    normal = normalize(normal);
    float footprint=length(fwidth(p))*435.;
    albedo *= 1.+(texture(grain,p*(435./64.)).r-.5)*.046*(1.-smoothstep(.8,2.4,footprint));
    float mu = max(0.,dot(normal,light));
    float sun = smoothstep(-.19,.22,dot(n,light));
    float diffuse = .23+.84*pow(mu,.55)+.05*sun;
    if (body == 5) {
      float t = -dot(n,axis)/dot(light,axis);
      float r = length(n+light*t);
      if (t>0. && r>1.24 && r<2.17) diffuse *= r>1.82 && r<1.91 ? .94 : .62;
    }
    vec3 col = albedo*diffuse;
    vec3 highlight = max(col-.84,0.);
    col = min(col,vec3(.84))+.16*(1.-exp(-highlight*6.25));
    float glint = pow(max(dot(normal,normalize(light+vec3(0,0,1))),0.),44.);
    col += glint*vec3(.98,.96,.91)*(body==2 ? .18 : .041);
    if (body == 3) {
      float lava = smoothstep(.073,.37,tex.r-tex.g);
      col += vec3(1.,.26,.037)*lava*(.57+.12*sin(time*1.6+p.x*14.+p.y*9.));
    }
    float limb = pow(1.-clamp(n.z,0.,1.),2.9);
    col += atmosphere*limb*(.19+.57*sun);
    col = mix(vec3(brightnessOf(col)),col,saturation);
    col*=mix(vec3(1.),vec3(1.07,.945,.86)*(.48+.62*sun),night);
    gl_FragColor = vec4(col+reflectedLight(n),1.);
  }
`

export const ringFragment = /* glsl */ `
  varying vec3 local;
  varying vec3 eyePosition;
  uniform vec3 light;
  uniform float saturation;
  void main() {
    float r = length(local.xy);
    vec4 freq=vec4(76.,197.,561.,1100.);
    vec4 mask=1.-smoothstep(vec4(1.),vec4(3.14),freq*fwidth(r));
    float bands=.5+dot(mask*sin(freq*r),vec4(.21,.14,.11,.08));
    float density = .62+.34*bands;
    if (r<1.49) density *= .36;
    if (r>1.82 && r<1.91) density *= .084;
    if (r>2.065 && r<2.08) density *= .17;
    vec3 pos = normalize(eyePosition)*r;
    float along = dot(pos,light);
    float shade = along<0. ? smoothstep(.94,1.05,length(pos-light*along)) : 1.;
    vec3 sand = mix(vec3(.53,.44,.34),vec3(.95,.90,.80),bands);
    sand = mix(vec3(dot(sand,vec3(.25,.65,.1))),sand,saturation);
    gl_FragColor = vec4(sand*(.41+.59*shade),density);
  }
`
