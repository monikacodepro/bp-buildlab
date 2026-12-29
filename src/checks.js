import {vtsHardwareLines,vtsPostSize,vtsRequiredPins,vtsPerchIssue,vtsBarIssue,needsVtsThroughHole,vtsThroughHoleIssue,needsVtsFrontHole,vtsFrontHoleIssue,vtsTopAccessIssue,vtsHookTipsIssue,vtsBarTiltNotice,vtsHitchPinSizeCheck,vtsHornLoadingNotice,vtsHornSideClearanceNotice,vtsHornPortCheck,vtsAresCheck,vtsPerchPlacementIssue,vtsPerchLockCheck,vtsShockAbsorberSeatCheck,vtsHandlesPlacementCheck,vtsHandlesLatchCheck,vtsShockAbsorberFaceNotice,vtsLowerAccessCheck,vtsFeatherBarCheck,vtsAllBarCheck,vtsLaunchPadCheck,vtsHighLowCheck,vtsLiftAssistCheck,vtsHexportCheck,vtsBearingHandlesCheck,vtsSwivelHandleCheck,vtsDualPortHandleCheck,vtsRearAttachmentNotice} from './vtsHardware.js'
import {fitProduct,listings} from './listings.js'
import {mm,parts} from './model.js'
import {collisions,pinIssue} from './collision.js'
export function targetPost(b){
 return b.required??(vtsPostSize(b)&&Object.keys(b.mounts).length===1?mm(vtsPostSize(b)):undefined)
}
export function needsSeparatePinCheck(b){
 const onlyStandardVts=!!vtsPostSize(b)&&Object.keys(b.mounts).length===1
 return !onlyStandardVts||!b.vtsHardware?.latch?.startsWith('30009')
}
export function assess(b,rules={},hits=collisions(b,rules),unit=1){
 const issues=[],missing=[],m=b.mounts
 const format=n=>Number((n/unit).toFixed(2))+(unit===1?' mm':' in')
 if(!Object.keys(m).length)return ['Insufficient information','Select an attachment.']
 const unsupported=b.posts!==6&&(3 in m||6 in m)
 const target=targetPost(b)
 const standardVts=!!vtsPostSize(b)
 const latch=standardVts?b.vtsHardware?.latch:undefined
 const frontHole=latch?.startsWith('30009')
 const onlyVts=standardVts&&Object.keys(m).length===1
 const checkPin=needsSeparatePinCheck(b)
 const scopeNotes=standardVts?[
  'Operating clearance: physical clearance and full travel are unverified.',
  'Structural suitability: load capacity and rack stability are unverified.'
 ]:[]
 if(standardVts){
  const product=listings.find(item=>item.id===b.picks[0])
  const mountingIssue=fitProduct(product,b)
  if(b.width>mm(43)+.05)issues.push('Standard VTS exceeds its 43 in maximum inside rack width.')
  else if(mountingIssue)issues.push(mountingIssue)
 }
 if(standardVts&&!latch)missing.push('Choose the VTS latch pair in Parts.')
 if(vtsPostSize(b)===3&&b.vtsHardware?.handles==='30007'){
  if(latch?.endsWith('L'))issues.push('ISO Handles require a 28–30 mm VTS latch pair.')
  if(!b.vtsHardware.horns)missing.push('Select VTS weight horns to complete the ISO Handles plate-loading setup.')
 }
 const dualPortHandle=vtsDualPortHandleCheck(b)
 if(dualPortHandle.issue)issues.push(dualPortHandle.issue)
 if(dualPortHandle.note)scopeNotes.push(dualPortHandle.note)
 const swivel=vtsSwivelHandleCheck(b)
 if(swivel.issue)issues.push(swivel.issue)
 if(swivel.note)scopeNotes.push(swivel.note)
 const bearingHandles=vtsBearingHandlesCheck(b)
 if(bearingHandles.issue)issues.push(bearingHandles.issue)
 if(bearingHandles.note)scopeNotes.push(bearingHandles.note)
 const hexport=vtsHexportCheck(b)
 if(hexport.issue)issues.push(hexport.issue)
 if(hexport.note)scopeNotes.push(hexport.note)
 const liftAssist=vtsLiftAssistCheck(b)
 if(liftAssist.issue)issues.push(liftAssist.issue)
 if(liftAssist.note)scopeNotes.push(liftAssist.note)
 const highLow=vtsHighLowCheck(b)
 if(highLow.issue)issues.push(highLow.issue)
 if(highLow.note)scopeNotes.push(highLow.note)
 const launchPad=vtsLaunchPadCheck(b)
 if(launchPad.issue)issues.push(launchPad.issue)
 if(launchPad.note)scopeNotes.push(launchPad.note)
 const allBar=vtsAllBarCheck(b)
 if(allBar.issue)issues.push(allBar.issue)
 if(allBar.note)scopeNotes.push(allBar.note)
 const featherBar=vtsFeatherBarCheck(b)
 if(featherBar.issue)issues.push(featherBar.issue)
 if(featherBar.note)scopeNotes.push(featherBar.note)
 const rearAttachment=vtsRearAttachmentNotice(b)
 if(rearAttachment)scopeNotes.push(rearAttachment)
 const aresCheck=vtsAresCheck(b)
 if(aresCheck.issue)issues.push(aresCheck.issue)
 if(aresCheck.note)scopeNotes.push(aresCheck.note)
 const topAccessIssue=vtsTopAccessIssue(b)
 if(topAccessIssue)issues.push(topAccessIssue)
 else if(vtsPostSize(b)===3&&b.vtsTopAccess!==true)
  scopeNotes.push('Installation access: confirm access to the top of both uprights in Parts.')
 const hornPorts=vtsHornPortCheck(b)
 if(hornPorts.issue)issues.push(hornPorts.issue)
 if(hornPorts.note)scopeNotes.push(hornPorts.note)
 const hornSideNotice=vtsHornSideClearanceNotice(b)
 if(hornSideNotice)scopeNotes.push(hornSideNotice)
 const hornLoadingNotice=vtsHornLoadingNotice(b)
 if(hornLoadingNotice)scopeNotes.push(hornLoadingNotice)
 const barTiltNotice=vtsBarTiltNotice(b)
 if(barTiltNotice)scopeNotes.push(barTiltNotice)
 const hookTipsIssue=vtsHookTipsIssue(b)
 if(hookTipsIssue)issues.push(hookTipsIssue)
 else if(needsVtsFrontHole(b)&&b.vtsHookTips!==true)
  scopeNotes.push('Hook tips: confirm that compatible tips are fitted in Parts.')
 const frontHoleIssue=vtsFrontHoleIssue(b)
 if(frontHoleIssue)issues.push(frontHoleIssue)
 else if(needsVtsFrontHole(b)&&b.vtsFrontHole!==true)
  missing.push('Confirm whether the uprights have front-facing holes in Parts.')
 const hitchPinSize=vtsHitchPinSizeCheck(b)
 if(hitchPinSize.issue)issues.push(hitchPinSize.issue)
 if(hitchPinSize.note)scopeNotes.push(hitchPinSize.note)
 const throughHoleIssue=vtsThroughHoleIssue(b)
 if(throughHoleIssue)issues.push(throughHoleIssue)
 else if(needsVtsThroughHole(b)&&b.vtsThroughHole!==true)
  missing.push('Confirm whether the uprights have lateral through-holes in Parts.')
 const barIssue=vtsBarIssue(b)
 if(barIssue)issues.push(barIssue)
 const handlesLatch=vtsHandlesLatchCheck(b)
 if(handlesLatch.issue)issues.push(handlesLatch.issue)
 if(handlesLatch.note)scopeNotes.push(handlesLatch.note)
 const handlesPlacement=vtsHandlesPlacementCheck(b)
 if(handlesPlacement.issue)issues.push(handlesPlacement.issue)
 if(handlesPlacement.note)scopeNotes.push(handlesPlacement.note)
 const lowerAccess=vtsLowerAccessCheck(b)
 if(lowerAccess.issue)issues.push(lowerAccess.issue)
 if(lowerAccess.note)scopeNotes.push(lowerAccess.note)
 const absorberFace=vtsShockAbsorberFaceNotice(b)
 if(absorberFace)scopeNotes.push(absorberFace)
 const absorberSeat=vtsShockAbsorberSeatCheck(b)
 if(absorberSeat.issue)issues.push(absorberSeat.issue)
 if(absorberSeat.note)scopeNotes.push(absorberSeat.note)
 const perchLock=vtsPerchLockCheck(b)
 if(perchLock.issue)issues.push(perchLock.issue)
 if(perchLock.note)scopeNotes.push(perchLock.note)
 const perchPlacementIssue=vtsPerchPlacementIssue(b)
 if(perchPlacementIssue)issues.push(perchPlacementIssue)
 const perchIssue=vtsPerchIssue(b)
 if(!b.hole)missing.push(perchIssue||'Enter the rack hole diameter.')
 else if(perchIssue)issues.push(perchIssue)
 if(checkPin&&!b.pin&&(!onlyVts||latch))missing.push(latch?.startsWith('30010')?
  'Enter the measured diameter of the separate horizontal hitch pin.':'Enter the measured pin diameter.')
 if(frontHole&&b.hole&&![1,.75,.625].some(size=>Math.abs(b.hole-mm(size))<.05))
  issues.push('Front-hole VTS hooks require 1, ¾ or ⅝ in front-facing holes.')
 if(!target)missing.push('Enter the required post size.')
 if(checkPin&&b.pin&&b.hole&&b.pin>b.hole)issues.push('Pin exceeds hole diameter.')
 else if(checkPin&&b.pin&&b.hole&&b.hole-b.pin+.0001<(rules.clearance??0))issues.push('Hole minus pin diameter below configured minimum.')
 if(target&&Math.abs(target-b.s)>.001)issues.push('Post size differs from target.')
 for(const [id,y] of Object.entries(m)){
  const issue=pinIssue(b,Number(id),y)
  if(issue)issues.push(parts[id]+' · '+issue)
 }
 if(0 in m&&!!b.plate!==!!b.thickness)missing.push('Enter both plate diameter and loaded width.')
 const selectedHorn=vtsPostSize(b)===3?b.vtsHardware?.horns:undefined
 const hornLength=selectedHorn==='3000WH9'?9:selectedHorn==='3000WH12'?12:9.5
 if(0 in m&&b.thickness>mm(hornLength)){
  issues.push(selectedHorn?
   'Loaded width per horn exceeds the selected '+hornLength+' in horn length.':
   'Loaded width exceeds the modeled horn length.')
 }
 for(const hit of hits){
  const detail=hit.distance<-.001?'overlap '+format(-hit.distance):'gap '+format(Math.max(0,hit.distance))+' below '+format(Math.max(b.gap||0,rules.gap||0))
  issues.push(hit.state+' · '+hit.pair+' · '+detail)
 }
 if(unsupported)return ['Unsupported configuration','Stacks require the six-post layout.',...issues,...missing,...scopeNotes]
 if(issues.length)return ['Interference',...issues,...missing,...scopeNotes]
 if(missing.length)return ['Insufficient information',...missing,...scopeNotes]
 return ['Dimensional fit within modeled scope','No conflicts in the evaluated envelopes.',...scopeNotes]
}
export function lines(b){
 const counts=new Map()
 function add(label){counts.set(label,(counts.get(label)||0)+1)}
 add(b.name+' · '+b.posts+' posts · '+b.h+' mm')
 for(const i of Object.keys(b.mounts)){
 const id=Number(i)
 const selected=listings.find(p=>p.id===b.picks?.[id])
 if(selected){add(selected.name);continue}
 add([3,6].includes(id)?'Stack '+b.stacks[id===3?1:0].load+' lb':parts[i].replace(/^(Left|Right) /,''))
 }
 for(const name of vtsHardwareLines(b))add(name)
 const pins=vtsRequiredPins(b)
 if(pins)add(pins)
 return [...counts].map(([name,quantity])=>({name,quantity}))
}

