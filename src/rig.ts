import {Object3D,Vector3 as V,Quaternion as Q,Matrix4} from 'three'
import {duration,fingerGrip,ramp} from './motion'

// Time, wrist position, elevation, depth, palm roll, curl, spread.
// Mirroring only the horizontal axis lets the wrists lead at different times.
const resting=[2.16,.79,1.43,1.11,.46,.26,.12,.65]
const opening=[
 [0,1.01,2.83,1.02,1.68,.19,.69,.28,.31],
 [.45,1.14,3.12,1.19,1.89,.26,.52,.13,.49],
 [1.03,2.06,3.23,1.33,1.18,.2,.18,.04,.91],
 [1.77,2.91,2.05,1.08,.36,.16,-.16,.025,1],
 [2.46,2.77,.71,1.18,-.26,.4,-.4,.07,.8],
 [2.93,2.19,.15,1.35,-.08,.77,-.25,.28,.29],
 [3.64,...resting]
]
const applause=[
 [0,...resting],
 [1.6,1.65,.12,1.65,1.38,.4,.32,.055,.44],
 [2.77,1.18,-.28,1.86,1.64,.35,.42,.035,.3],
 [3.16,1.32,-.31,1.94,1.62,.3,.41,.04,.3],
 [3.59,.155,-.38,2.12,1.57,.15,.35,.025,.09],
 [3.89,.16,-.38,2.12,1.57,.15,.35,.025,.09],
 [4.52,.48,-.36,2.02,1.53,.21,.38,.05,.19],
 [5.92,1.54,.09,1.77,1.42,.39,.35,.07,.46],
 [7.2,...resting]
]
const synthesis=[
 [0,...resting],
 [.68,2.20,.99,1.32,1.42,.42,.54,.24,.53],
 [1.43,1.86,.77,1.63,2.02,.42,.73,.19,.65],
 [2.22,1.58,.14,1.84,2.61,.33,.62,.15,.74],
 [2.91,1.52,.02,1.91,2.72,.29,.55,.18,.68],
 [3.54,1.24,.06,1.94,2.82,.26,.52,.32,.48],
 [3.86,1.71,.13,1.81,2.54,.35,.62,.18,.81],
 [4.55,2.37,.42,1.52,1.86,.34,.49,.09,.77],
 [5.56,2.56,.59,1.22,1.23,.31,.29,.13,.59],
 [6.5,...resting]
]
// Hermite segments with slopes limited at changes of direction.
function pose(keys:number[][],t:number,out:Float32Array){
 let i=0
 while(i<keys.length-2&&keys[i+1][0]<t)i++
 const a=keys[i],b=keys[i+1],dt=b[0]-a[0]
 const u=Math.min(1,Math.max(0,(t-a[0])/dt))
 for(let k=1;k<a.length;k++){
   const velocity=(j:number)=>(keys[j+1][k]-keys[j][k])/(keys[j+1][0]-keys[j][0])
   const tangent=(j:number)=>{
     if(j===0||j===keys.length-1)return 0
     const l=velocity(j-1),r=velocity(j)
     return l*r>0?2*l*r/(l+r):0
   }
   out[k-1]=a[k]+(b[k]-a[k])*u*u*(3-2*u)+dt*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1))
 }
}

const matrix=new Matrix4(),sideAxis=new V(),palmAxis=new V()
const world=(n:Object3D)=>new V().setFromMatrixPosition(n.matrixWorld)
const basis=(v:V,across:V,out:Q)=>{
  v.normalize()
  palmAxis.crossVectors(v,across).normalize()
  sideAxis.crossVectors(palmAxis,v)
  return out.setFromRotationMatrix(matrix.makeBasis(v,sideAxis,palmAxis))
}
function rotation(n:Object3D,q:Q){
  return q.setFromRotationMatrix(matrix.extractRotation(n.matrixWorld))
}
const q=new Q(),inv=new Q(),axis=new V(),delta=new V(),pole=new V(),dir=new V()
function applyWorld(n:Object3D,change:Q){
  rotation(n.parent!,inv)
  n.quaternion.premultiply(change.multiply(inv).premultiply(inv.invert()))
  n.updateWorldMatrix(false,true)
}
function aim(n:Object3D,child:Object3D,target:V){
  dir.setFromMatrixPosition(child.matrixWorld).sub(delta.setFromMatrixPosition(n.matrixWorld))
  applyWorld(n,q.setFromUnitVectors(dir.normalize(),target.normalize()))
}

export function makeArm(body:Object3D,sign:number){
 const joint=(name:string)=>body.getObjectByName(name+(sign>0?'L':'R'))!
 const shoulder=joint('clavicle'),arm=joint('upperarm01'),elbow=joint('lowerarm01'),wrist=joint('wrist')
 const forearm=joint('lowerarm02')
 const rest=[shoulder,arm,elbow,forearm,wrist].map(node=>({node,rotation:node.quaternion.clone()}))
 const wristPos=world(wrist)
 const a=world(arm).distanceTo(world(elbow)),b=world(elbow).distanceTo(wristPos)
 const finger=(i:number,j:number)=>joint('finger'+i+'-'+j)
 const index=world(finger(2,1)),little=world(finger(5,1))
 const across=index.clone().sub(little).normalize()
 const forward=world(finger(3,3)).sub(world(finger(3,1))).normalize()
 const normal=forward.clone().cross(across).normalize()
 const palm=basis(index.lerp(little,.5).sub(wristPos),across,new Q()).invert()
 const orientation=basis(new V(0,1,0),new V(-1,0,0),new Q()).multiply(palm)
 const wristBasis=palm.multiply(rotation(wrist,new Q()))
 const shaft=new V(),bend=new V(),neutral=new Q(),desired=new Q()
 const radial=across.clone().applyQuaternion(rotation(forearm,new Q()).invert())
 const thumbSide=new V(),wanted=new V()
 const palmForward=new V(1,0,0).applyQuaternion(wristBasis.clone().invert())
 // Cache the local hinge axes once. Each digit then needs one forward pass.
 const digits=Array.from({length:5},(_,i)=>[1,2,3].map(j=>{
   const node=finger(i+1,j),local=rotation(node,new Q()).invert()
   const hinge=i?across:j===1?forward:normal
   return {node,rest:node.quaternion.clone(),hinge:hinge.clone().applyQuaternion(local),fan:normal.clone().applyQuaternion(local)}
 }))
 const sample=new Float32Array(8),delayed=new Float32Array(8)
 const tips=digits.slice(1).map(()=>new V())
 const goal=new V(),upper=new V(),start=new V()
 function reset(){
   for(const bone of rest)bone.node.quaternion.copy(bone.rotation)
 }
 function act(t:number,now:number,forming:boolean,closing:boolean,clap=false){
   const beat=Math.max(0,t-(!clap&&sign===1?.075:0))
   pose(clap?applause:forming?synthesis:opening,beat,sample)
   const [x,y,z,elevation,depth,roll,curl,fan]=sample
   const idleBeat=duration.setup-(sign===1?.075:0)
   const restTime=forming?beat+idleBeat*(1-ramp(t,0,1.5)):clap?beat+(idleBeat-beat)*ramp(t,5.5,7.4):beat
   const breath=Math.sin(1.62*now+sign*.38)
   if(!closing){
     applyWorld(shoulder,q.setFromAxisAngle(axis.set(0,0,1),sign*(.038*(y-.75)+.013*breath)))
     goal.set(sign*(x+.024*breath),y+.042*breath,z+.04*Math.cos(restTime*3+sign))
     start.setFromMatrixPosition(arm.matrixWorld)
     axis.subVectors(goal,start)
     const d=Math.max(Math.abs(a-b)+.025,Math.min(axis.length(),a+b-.04))
     axis.normalize()
     goal.copy(start).addScaledVector(axis,d)
     const run=(a*a-b*b+d*d)/(2*d)
     pole.set(sign*(1.05+.22*Math.sin(restTime)), -1,-.42)
     pole.addScaledVector(axis,-pole.dot(axis)).normalize()
     upper.copy(axis).multiplyScalar(run).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-run*run)))
     aim(arm,elbow,upper)
     upper.copy(goal).sub(delta.setFromMatrixPosition(elbow.matrixWorld))
     aim(elbow,wrist,upper)
     const angle=elevation+.032*breath
     dir.set(sign*Math.cos(angle),Math.sin(angle),depth).normalize()
     // Pronation belongs to the forearm. Transport the thumb side
     // with the elbow, then share the twist between both forearm bones.
     shaft.subVectors(world(wrist),world(elbow)).normalize()
     thumbSide.copy(radial).applyQuaternion(rotation(forearm,neutral)).projectOnPlane(shaft).normalize()
     wanted.set(-sign*.16,1,.32+.2*roll).projectOnPlane(shaft).normalize()
     const twist=Math.atan2(shaft.dot(bend.crossVectors(thumbSide,wanted)),thumbSide.dot(wanted))
     const rollLimit=1.25*Math.tanh(twist/1.25)*(1-ramp(Math.abs(twist),2.4,Math.PI))
     applyWorld(elbow,q.setFromAxisAngle(shaft,rollLimit*.56))
     applyWorld(forearm,q.setFromAxisAngle(shaft,rollLimit*.44))
     // Wrist flexion and deviation are bounded relative to the new forearm.
     dir.applyQuaternion(rotation(wrist,inv).invert())
     desired.setFromUnitVectors(palmForward,dir)
     const swing=2*Math.acos(Math.min(1,desired.w))
     wrist.quaternion.multiply(q.identity().rotateTowards(desired,.49*Math.tanh(swing/.49)))
   }
   for(let i=0;i<5;i++){
     if(forming)pose(synthesis,Math.max(0,beat-.029*(4-i)),delayed)
     const grip=closing?fingerGrip(t,i):(forming?delayed[6]:curl)*(.76+.098*i)+.012*Math.sin(2.16*now-.63*i+sign)
     const spread=closing?.32+.18*ramp(t,5.4,6.1):fan
     for(let j=0;j<3;j++){
       const bone=digits[i][j]
       const rotation=bone.node.quaternion.copy(bone.rest)
       if(j===0&&i)rotation.multiply(q.setFromAxisAngle(bone.fan,(2.5-i)*(.129*spread*(1-grip)-.062*grip)))
       const flex=i?-sign*((j===0?1.04:j===1?1.34:.81)*grip+(.033+.009*i)*(1-grip)):
         (j===0?sign*.68:j===1?-.63:-.38)*grip
       rotation.multiply(q.setFromAxisAngle(bone.hinge,flex))
     }
   }
   wrist.updateWorldMatrix(false,true)
   if(forming)updateTips()
 }
 function updateTips(){
   for(let i=0;i<4;i++){
     const chain=digits[i+1]
     tips[i].setFromMatrixPosition(chain[2].node.matrixWorld).lerp(delta.setFromMatrixPosition(chain[1].node.matrixWorld),-.72)
   }
 }
 // Capture local joint rotations, independent of the camera and body turn.
 const joints=[...rest,...digits.flat()].map(({node})=>({node,home:new Q(),opening:new Q()}))
 function rememberOpening(){
   for(const j of joints)j.opening.copy(j.node.quaternion)
 }
 function blendOpening(progress:number){
   for(const j of joints)j.node.quaternion.slerp(j.opening,1-progress)
   wrist.updateWorldMatrix(true,true)
   updateTips()
 }
 function rememberHome(now:number){
   reset()
   body.updateMatrixWorld(true)
   act(duration.setup,now,false,false)
   for(const j of joints)j.home.copy(j.node.quaternion)
 }
 function returnHome(progress:number){
   for(const j of joints)j.node.quaternion.slerp(j.home,progress)
 }
 return {act,reset,tips,orientation,wristPos,rememberHome,returnHome,rememberOpening,blendOpening}
}
