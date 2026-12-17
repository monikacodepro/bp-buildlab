export function routes(build){
 const mode=build.route??'front'
 const paths=[],notes=[]
 if(mode==='off')return {paths,notes}
 if(build.posts!==6)return {paths,notes:['Preview requires six posts.']}
 const shared=mode!=='front'&&build.name==='Rogue FM-6 Twin'
 for(const [k,side] of ['Left','Right'].entries()){
 const stack=k?3:6,trolley=k?2:5
 if(!(stack in build.mounts)){
 notes.push(side+' stack missing.')
 continue
 }
 if(mode==='front'&&!(trolley in build.mounts)){
 notes.push(side+' pulley missing.')
 continue
 }
 if(build.mounts[stack]+12*25.4>=build.h-7*25.4 ||
 (mode==='front'&&build.mounts[trolley]>=build.h-9*25.4)){
 notes.push(side+' too high for preview.')
 continue
 }
 paths.push({k,stack,trolley,mode,shared})
 }
 if(shared&&paths.length!==2)return {paths:[],notes:[...notes,'Center outlet needs both stacks.']}
 return {paths,notes}
}
