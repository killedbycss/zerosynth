import {volume} from '../space/effects'
export const gas=`
 varying vec3 local;
 uniform highp sampler3D volume;
 uniform float age,cloud,proto,shell,fall,night,pull,flash;
 uniform int origin;
 float field(vec3 p){return texture(volume,p).r;}
 void main(){
   vec2 xy=local.xy;
   float r=length(xy);
   if(r>2.55)discard;
   float a=age;
   float amp=0.;
   vec3 total=vec3(0.);
   // March the line of sight front to back. Advect each density octave
   // in object space, leaving the luminous stellar disc free of rotation.
   for(int i=0;i<20;i++){
     float z=1.89-float(i)*.197;
     vec3 q=vec3(xy,z);
     if(origin==0){
       q.y-=q.x*.19*pull;
       q/=vec3(1.-.52*pull,1.-.87*pull,1.-.57*pull);
     }
     if(origin==1){
       q.y-=q.x*.26;
       q/=vec3(1.-.24*pull,1.-.89*pull,1.-.66*pull);
       q.y+=q.x*.26;
     }
     float d=length(q);
     vec3 p=q/(.92+.71*cloud+.42*shell);
     vec3 wind=vec3(field(.057*p+a*.003),field(.088*p-a*.005+.26),field(.082*p+.71))-.5;
     p+=.48*wind;
     float low=field(.066*p+vec3(.32,.47,-a*.008));
     float mid=field(.165*p+low*.059+a*.002);
     float hi=field(.367*p+mid*.047-a*.009);
     float n=.44*low+.34*mid+.22*hi;
     float filaments=smoothstep(.28,.84,n);
     float cooling=clamp((a-1.)/4.,0.,1.);
     float shellRadius=.92+.69*cooling;
     if(origin==5)shellRadius=1.61*(1.-.85*pull);
     float belt=d*(1.+.19*wind.y+.081*wind.x)-(shellRadius+.29*(low-.5));
     float ejected=exp(-abs(belt)*14.)+.37*exp(-abs(belt+.24+.15*mid)*18.);
     float nebula=exp(-1.86*dot(p,p))*(.14+1.35*filaments);
     float disk=exp(-abs(q.y-.26*q.x-.11*wind.y)*4.9-.83*d*d);
     float deposit=0.;
     float torn=d+.29*wind.x+.11*(mid-.5);
     if(origin==0)deposit=nebula*filaments*3.1+disk*1.35;
     if(origin==1)deposit=2.2*disk+1.9*exp(-d*3.);
     if(origin==2){
       float arc=length(q.xy+vec2(.09,-.13))+.12*wind.x;
       deposit=exp(-abs(torn-.97+.46*pull)*7.)*(.44+1.2*mid)
         +exp(-abs(arc-1.11+.53*pull)*34.-abs(z)*3.)*2.;
     }
     if(origin==3){
       float front=abs(torn-(.78+.54*pull));
       deposit=exp(-front*18.)*(.72+hi)+.72*exp(-abs(torn-.54)*8.);
     }
     if(origin==4){
       float outer=1.04+pull*.86;
       deposit=(exp(-abs(torn-outer)*8.)+exp(-abs(torn-.84*outer)*17.)*.79)*(1.12+.54*mid);
     }
     if(origin==5)deposit=1.45*ejected+disk*pull;
     if(origin==6)deposit=flash*exp(-abs(torn-.55)*13.);
     float column=cloud*nebula+proto*(disk+exp(-d*4.7)*2.6)+shell*ejected+fall*deposit;
     float amount=(1.-exp(-column*(.035+.61*filaments*filaments)))*(1.-amp);
     vec3 cold=mix(vec3(.039,.34,.52),vec3(.54,.82,.89),n);
     vec3 hot=mix(vec3(.78,.16,.017),vec3(1.,.71,.27),n);
     vec3 color=mix(cold,hot,clamp(proto+fall+shell*smoothstep(-.21,.25,belt+.28-.46*cooling),0.,1.));
     if(origin==0)color=mix(color,cold,.6*pull);
     if(origin==4)color=mix(color,vec3(.84,.24,.065),fall*.43);
     if(origin==5)color=mix(cold,hot,pull*filaments);
     if(origin==6)color=cold;
     color+=.29*night+.36*smoothstep(.63,.89,n);
     total+=amount*color; amp+=amount;
   }
   if(origin==6){
     float light=flash*exp(-abs(xy.y-.102*xy.x)*52.-abs(xy.x)*1.84);
     float detail=field(vec3(xy*.24,a*.031));
     float radius=.36+.43*smoothstep(2.62,3.54,a)+.076*(detail-.5);
     float ring=.46*flash*exp(-abs(r-radius)*24.)*(.44+detail);
     float power=min(1.,light+ring)*(1.-amp);
     total+=vec3(.34,.62,.92)*power; amp+=power;
   }
   gl_FragColor=vec4(total/max(.00001,amp),amp*(1.-smoothstep(1.85,2.53,r)));
 }`
export function shellUniforms(night:{value:number}){
 return {origin:{value:-1},pull:{value:0},flash:{value:0},volume:{value:volume},age:{value:0},cloud:{value:0},proto:{value:0},shell:{value:0},fall:{value:0},night}
}
