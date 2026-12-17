import * as T from 'three'
import {inch} from './model.js'

const sphere=new T.SphereGeometry(1,20,14)
const tube=new T.CylinderGeometry(1,1,1,20)
const ring=new T.TorusGeometry(1,.13,8,28)
const colors={skin:0xe4e8e8,shirt:0x087986,pants:0x273451,shin:0x435571,shoe:0x12202a,glove:0x172935,miss:0xff9800,alert:0xf13635}
const mats=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new T.MeshStandardMaterial({color,roughness:.67})]))
const up=new T.Vector3(0,1,0)
const point=v=>v.clone().divideScalar(inch)
function connect(obj,a,b,r,w=1){
 const delta=b.clone().sub(a)
 obj.position.lerpVectors(a,b,.5)
 obj.scale.set(r*w,delta.length(),r)
 obj.visible=delta.lengthSq()>1e-10
 if(obj.visible)obj.quaternion.setFromUnitVectors(up,delta.normalize())
}

// Reuse a fixed set of meshes while the playback clock advances.
export function figure(parent,front){
 const root=new T.Group()
 root.position.z=front
 parent.add(root)
 function mesh(geometry,material){
  const m=new T.Mesh(geometry,material)
  m.raycast=()=>{}
  m.castShadow=true
  root.add(m)
  return m
 }
 const segments=[],targets=[]
 const visor=mesh(sphere,mats.glove)
 return pose=>{
  root.visible=!!pose
  if(!pose)return
  pose.links.forEach(({a,b,r,width,color,alert},index)=>{
   const material=mats[alert?'alert':color]
   const [body,start,end]=segments[index]??=[mesh(tube,material),mesh(sphere,material),mesh(sphere,material)]
   const p=point(a),q=point(b),radius=r/inch
   connect(body,p,q,radius,width)
   body.material=start.material=end.material=material
   start.position.copy(p)
   end.position.copy(q)
   start.scale.set(radius*width,radius,radius)
   end.scale.copy(start.scale)
   start.quaternion.copy(body.quaternion)
   end.quaternion.copy(body.quaternion)
   end.visible=body.visible
  })
  const scale=pose.H/inch
  visor.position.copy(point(pose.head))
  visor.position.z+=pose.facing*scale*.048
  visor.position.y+=scale*.005
  visor.scale.set(.037*scale,.015*scale,.012*scale)
  pose.hands.forEach(({end,target,miss},i)=>{
   const [gap,goal]=targets[i]??=[mesh(tube,mats.miss),mesh(ring,mats.miss)]
   goal.visible=gap.visible=miss>1
   if(miss<=1)return
   const p=point(target)
   connect(gap,point(end),p,.22)
   goal.position.copy(p)
   goal.scale.setScalar(1.75)
  })
 }
}

