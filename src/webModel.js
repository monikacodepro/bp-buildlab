import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export async function fileBytes(id,action='modelFile'){
 const response=await fetch(import.meta.env.BASE_URL+'api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:sessionStorage.bpToken||''},body:JSON.stringify({action,id})})
 if(!response.ok)throw Error('File unavailable. Refresh the library.')
 return response.arrayBuffer()
}
export async function loadModel(id,action){
 const manager=new T.LoadingManager()
 manager.setURLModifier(url=>{
  if(!url.startsWith('blob:'))throw Error('External resources are unsupported.')
  return url
 })
 const {scene}=await new GLTFLoader(manager).parseAsync(await fileBytes(id,action),'')
 const bounds=new T.Box3().setFromObject(scene)
 if(bounds.isEmpty()||!Number.isFinite(bounds.max.length())||!bounds.getSize(new T.Vector3()).length())throw Error('No visible geometry.')
 scene.traverse(child=>{if(child.isMesh)child.castShadow=true})
 return scene
}
export function place(scene,pose,angle=0){
 const frame=new T.Group(),pivot=new T.Group()
 frame.add(pivot)
 pivot.add(scene)
 frame.rotation.y=angle
 pivot.rotation.y=pose.yaw*Math.PI/180
 pivot.position.set(pose.x/25.4,pose.y/25.4,pose.z/25.4)
 pivot.scale.setScalar(pose.scale*1000/25.4)
 return frame
}
export function release(model){
 model?.traverse(o=>{
  o.geometry?.dispose()
  for(const mat of [o.material].flat().filter(Boolean)){
   for(const v of Object.values(mat))if(v?.isTexture)v.dispose()
   mat.dispose()
  }
 })
}
