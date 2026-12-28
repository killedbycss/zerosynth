import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  Data3DTexture, Points, LinearFilter, RedFormat, RepeatWrapping, Texture,
} from 'three'

function randomSequence(seed:number) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return seed/4294967296
  }
}

// A small, periodic density field. Hardware trilinear interpolation keeps
// the cost of each additional sample in the gas volume predictable.
function densityField() {
  const side = 64
  const random = randomSequence(591)
  const data = new Uint8Array(side**3)
  for (let i=0;i<data.length;i++) data[i] = random()*256
  const texture = new Data3DTexture(data,side,side,side)
  texture.format = RedFormat
  texture.magFilter = texture.minFilter = LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping
  texture.needsUpdate = true
  return texture
}
export const volume = densityField()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// Draw the cloud as independent gas parcels in three dimensions. Each
// parcel takes its pigment from the original plate once per vertex.
export function Cloud({phase,texture,detail,angle,opacity}:{opacity:{value:number};phase:number;texture:Texture;detail:boolean;angle:number}) {
  const cloud = useRef<Points>(null)
  const dpr = useThree(state => state.viewport.dpr)
  const positions = useMemo(() => {
    const random = randomSequence(3721+phase)
    const points = new Float32Array((detail ? 26000 : 3300)*3)
    for (let i=0;i<points.length;i+=3) {
      points[i] = random()*2-1
      points[i+1] = random()*2-1
      points[i+2] = random()*2-1
    }
    return points
  },[phase,detail])
  const uniforms = useMemo(() => ({
    opacity,plate:{value:texture}, time:{value:0}, turn:{value:0}, phase:{value:phase},
    pixel:{value:1}, volume:{value:volume},
  }),[texture,phase])
  useFrame((_,dt) => {
    const layer = cloud.current?.parent
    const radius = (layer?.scale.x ?? 1)*(layer?.parent?.scale.x ?? 1)
    uniforms.pixel.value = Math.max(1.8,radius*dpr*(detail ? .043 : .125))
    uniforms.turn.value = angle
    if (!reduced.matches) uniforms.time.value += Math.min(dt,.1)
  })
  return <points ref={cloud}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[positions,3]}/>
    </bufferGeometry>
    <shaderMaterial transparent depthWrite={false} onUpdate={material => { material.uniforms = uniforms }}
      vertexShader={`
        uniform sampler2D plate;
        uniform highp sampler3D volume;
        uniform float time, turn, pixel;
        uniform int phase;
        varying vec4 pigment;
        mat2 spin(float a) {return mat2(cos(a),sin(a),-sin(a),cos(a));}
        void main() {
          vec3 p = position;
          vec4 source = textureLod(plate,p.xy*.5+.5,1.);
          float density = source.a*(1.-min(source.r,min(source.g,source.b)));
          density *= 1.-smoothstep(.80,1.,max(abs(p.x),abs(p.y)));
          float t = time;
          float id = fract(p.z*913.);
          float age = fract(id+t*.115);
          float fade = sin(age*3.14159);
          float r = length(p.xy);
          float curl = texture(volume,vec3(p.xy*.062,t*.009)).r-.5;
          p.z *= .32;
          if (phase==0) {
            p.xy = spin((age-.5)*(.43-r*.28)+curl*.15)*p.xy;
            p.xy *= 1.18-age*.34;
            p.z += .13*sin(p.x*6.+t*.39);
          } else if (phase==1) {
            p.xy = spin(-.29)*p.xy;
            float disk = exp(-100.*p.y*p.y);
            p.y *= .67+.68*age;
            p.xz = spin(disk*(age-.5)*2.)*p.xz;
            p.x += p.y*curl*.18;
            p.xy = spin(.29)*p.xy;
          } else {
            p.z += sign(p.z)*sqrt(max(0.,.42-r*r))*.5;
            p *= .74+age*.54;
            p.xy = spin(curl*.16)*p.xy;
          }
          p.xz = spin(turn+.24*sin(t*.32))*p.xz;
          p.xy += .014*vec2(sin(t+p.y*13.),cos(t*.82+p.x*11.));
          vec3 color = max(vec3(0.),source.rgb*1.52-.52);
          pigment = vec4(color,fade*sqrt(density)*.25);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
          gl_PointSize = pixel*(.46+1.1*fract(id*53.));
        }
      `}
      fragmentShader={`
        uniform float opacity;
        varying vec4 pigment;
        void main() {
          vec2 d = gl_PointCoord-.5;
          gl_FragColor = vec4(pigment.rgb,opacity*pigment.a*exp(-dot(d,d)*16.));
        }
      `}/>
  </points>
}

