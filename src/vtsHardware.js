// Compatibility matrix BP-VTS-002–004 and MNT-001, MNT-003–005.
import {mm} from './model.js'

export const vtsHardware={
 latch:{
  '30009S':'Front-hole latch hooks, 28–30 mm bar',
  '30009L':'Front-hole latch hooks, 50 mm bar',
  '30010CS':'Curved hitch-pin latch hooks, 28–30 mm bar',
  '30010CL':'Curved hitch-pin latch hooks, 50 mm bar',
  '30010S':'Straight hitch-pin latch hooks, 28–30 mm bar',
  '30010L':'Straight hitch-pin latch hooks, 50 mm bar'
 },
 horns:{
  '3000WH9':'9-inch weight horns',
  '3000WH12':'12-inch weight horns'
 },
 handles:{'30007':'ISO Handles Attachment'},
 perch:{
  '3000VTSD':'Trolley Perches',
  '3000VTSSA':'Trolley Perches with Shock Absorbers'
 }
}
// MNT-001 lists these exclusions for the standard 3×3 VTS on the PR-5000.
export const excludedVtsBars=['Rogue MG4CN','Rogue CB4','Transformer Bar','Kabuki Kadillac',
 'EliteFTS Multi-Grip','REP SSB','Prime Super Squat']
// MNT-002 and CLR-002 specify relative placement, without verifying clearance.
export const vtsAresOptions={
 unverified:'Ares installed · placement unverified',
 correct:'VTS above Ares trolley · latch faces into rack',
 conflict:'VTS not above Ares trolley or latch faces out'
}
// CLR-009 identifies a risk configuration. Exact swept volumes are unverified.
export const vtsRearAttachmentOptions={
 inward:'Rear Isolator with pads or lever arms facing inward',
 parked:'Rear Isolator parked high',
 other:'Rear or middle VBS / Direct Flight'
}
export function vtsRearAttachmentNotice(build){
 const placement=build.vtsRearAttachment
 if(build.name!=='REP PR-5000'||build.picks?.[0]!=='vts'||build.mounts?.[0]==null||
  !Object.hasOwn(vtsRearAttachmentOptions,placement))return ''
 const unverified='VTS and rear attachment clearance throughout movement remains unverified.'
 if(placement!=='inward'||build.posts!==4)return unverified
 const shallow=[mm(16),mm(24)].includes(build.front)
 return 'A VTS barbell or Launch Pad can interfere with inward-facing Isolator pads or lever arms on this four-post rack.'+
  (shallow?' The workbook highlights the 16- and 24-inch front bays.':'')+' '+unverified
}
export function vtsAresCheck(build){
 const placement=build.picks?.[0]==='vts'&&build.name==='REP PR-5000'?build.vtsAresPlacement:undefined
 if(!placement)return {issue:'',note:''}
 const rule='The VTS must sit above the Ares trolley with the latch facing into the rack.'
 // CLR-001 calls out shallow four-post configurations with loaded horns.
 const shallowFourPost=build.posts===4&&[mm(16),mm(24)].includes(build.front)
 const hasHorns=['3000WH9','3000WH12'].includes(build.vtsHardware?.horns)
 const clearance='Full travel and loaded-plate clearance are unverified.'+
  (shallowFourPost&&hasHorns?
   ' Workbook clearance advisory: on 16- or 24-inch four-post PR-5000 racks with Ares, loaded VTS horns may interfere with the Ares stack shrouds or rear uprights.':'')
 const travelIssue=build.vtsAresTravelCrosses===true?
  'The planned VTS travel crosses the parked Ares trolley. The trolleys cannot pass each other on the same upright.':''
 const travelNote=build.vtsAresTravelCrosses==null?
  'Confirm the planned VTS travel stays above the parked Ares trolley.':''
 const placementNote=placement==='unverified'?'Ares placement unverified. '+rule:
  placement==='correct'?'Ares placement matches the workbook rule.':''
 return {
  issue:[placement==='conflict'?rule:'',travelIssue].filter(Boolean).join(' '),
  note:[placementNote,travelNote,clearance].filter(Boolean).join(' ')
 }
}
export function vtsBarIssue(build){
 if(build.picks?.[0]!=='vts'||!excludedVtsBars.includes(build.vtsBar))return ''
 return build.vtsBar+' is listed as incompatible with the standard VTS 3×3 pair in the workbook.'
}
export function vtsPostSize(build){
 return {vts:3,vts22:2,vts23:2}[build.picks?.[0]]
}
// MNT-003 and MNT-009 exclude standard VTS horns and ISO Handles from VTS Lite.
// MNT-006 and BP-VTS-005. Launch scope and operating clearance remain open.
// MNT-014. This rule is for a planning reference while launch scope is pending.
// MNT-016 and BP-VTS-022 cover the standard 3×3 setup. Launch scope is pending.
// MNT-017 and CLR-008 cover the PR-5000 with standard 3×3 VTS.
// MNT-008 and CLR-006 document two Direct Hang configurations for the PR-5000.
export const liftAssistOptions={'30100':'9–15 kg','30101':'15–22 kg'}
export function vtsLiftAssistCheck(build){
 const sku=build.vtsLiftAssist
 if(build.name!=='REP PR-5000'||build.picks?.[0]!=='vts'||build.mounts?.[0]==null||!Object.hasOwn(liftAssistOptions,sku))
  return {issue:'',note:''}
 const hardware=build.vtsHardware??{}
 const hasHornsOrHandles=!!(hardware.horns||hardware.handles)
 const recommended=hasHornsOrHandles?'30101':'30100'
 const issues=[]
 if(sku!==recommended)issues.push('The workbook lists '+liftAssistOptions[recommended]+' ('+recommended+
  ') for '+(hasHornsOrHandles?'VTS with horns or handles.':'bare VTS.'))
 if(build.vtsLiftAssistNeedsTop===true)
  issues.push('The planned movement requires full upright height, which Lift Assist Direct Hang prevents.')
 const note='Lift Assist Direct Hang ('+sku+') is a planning reference. Confirm top crossmember pin fit. Direct Hang prevents the trolley from reaching the top of the upright. Exact travel loss is unverified.'
 return {issue:issues.join(' '),note}
}
export const highLowUprightOptions={
 unverified:'Ares column on selected upright unverified',
 clear:'No Ares column on selected upright',
 occupied:'Ares column occupies selected upright'
}
export function vtsHighLowCheck(build){
 if(build.name!=='REP PR-5000'||build.picks?.[0]!=='vts'||build.mounts?.[0]==null||!build.vtsHighLowUpright)
  return {issue:'',note:''}
 const issues=[],notes=[]
 if(build.vtsHighLowUpright==='occupied')issues.push('The High/Low Pulley cannot share an upright occupied by an Ares weight stack or functional trainer column.')
 else if(build.vtsHighLowUpright==='unverified')notes.push('Confirm that the selected upright is free of an Ares weight stack or functional trainer column.')
 if(!build.hole)notes.push('Confirm the rack has nominal 1-inch holes.')
 else if(Math.abs(build.hole-mm(1))>=.05)issues.push('The High/Low Pulley requires nominal 1-inch holes on the PR-5000.')
 // CLR-008 documents the front projection without a validated swivel or cable envelope.
 if(build.vtsHighLowFrontBlocked===true)
  issues.push('An obstruction was reported in the planned High/Low Pulley front path.')
 if(build.vtsHighLowFrontBlocked!==false)
  notes.push('The workbook lists a 25.16 in front projection. Check for spotter arms, benches, and adjacent attachments.')
 else notes.push('The front path is marked clear for the documented 25.16 in projection.')
 notes.push('High/Low Pulley (30008R or 30008L) is a planning reference. It links to VTS through the Middle Pulley Hex Adapter. Pulley swivel and cable clearance remain unverified.')
 return {issue:issues.join(' '),note:notes.join(' ')}
}
export const launchPadHooks={'30010LPS':'Short Launch Pad hooks','30010LPL':'Long Launch Pad hooks'}
export function vtsLaunchPadCheck(build){
 if(build.picks?.[0]!=='vts'||build.mounts?.[0]==null||build.vtsLaunchPadPlanned!==true)return {issue:'',note:''}
 const issues=[]
 const widthSupported=build.width>=mm(39)-.05&&build.width<=mm(43)+.05
 if(!widthSupported)
  issues.push('The Launch Pad with standard VTS requires 39–43 in of inside rack width.')
 if(!build.vtsHardware?.horns)issues.push('Select 9-inch or 12-inch VTS weight horns for Launch Pad plate loading.')
 const hooks=launchPadHooks[build.vtsLaunchHooks]
 if(!hooks)issues.push('Select dedicated Short or Long Launch Pad hooks.')
 if(build.vtsLaunchSafetyPins!==true)issues.push(build.vtsLaunchSafetyPins===false?
  'Launch Pad safety pins are missing.':'Confirm Launch Pad safety pins are available.')
 // CLR-004 calls out the moving footplate and nearby rack hardware.
 if(build.vtsLaunchSwingBlocked===true)
  issues.push('An obstruction was reported in the planned Launch Pad swing path.')
 const swingNote=build.vtsLaunchSwingBlocked===false?
  ' No swing-path obstruction was reported.':
  ' Check the footplate swing path for crossmembers, stabilizer bars, and rear attachments.'
 const note='Launch Pad (3000LP) is a planning reference.'+
  (hooks?' Selected: '+hooks+' ('+build.vtsLaunchHooks+').':'')+
  (widthSupported?
   ' The 31.5 in platform has '+((build.width-mm(31.5))/(2*mm(1))).toFixed(2)+
   ' in of nominal side clearance per side when centered at rest.':'')+
  swingNote+' Operating clearance and the appropriate hook offset remain unverified.'
 return {issue:issues.join(' '),note}
}
export const vtsAllBarOptions={
 BPAB35:{label:'35-inch ALL BAR',width:[39,40]},
 BPAB36:{label:'36-inch ALL BAR',width:[41,43]},
 BPAB40:{label:'40-inch ALL BAR',width:null}
}
// MNT-015 and CLR-005. The workbook gives fit bands, with travel clearance unverified.
export function vtsAllBarCheck(build){
 const sku=build.vtsAllBar
 if(build.picks?.[0]!=='vts'||build.mounts?.[0]==null||!Object.hasOwn(vtsAllBarOptions,sku))return {issue:'',note:''}
 const {label,width}=vtsAllBarOptions[sku]
 // CLR-005 identifies the upper-horn and top-counterweight arrangement on the PR-5000.
 const topClearance=sku==='BPAB36'&&build.name==='REP PR-5000'&&build.vtsAllBarUpperSetup===true
 const note=label+' ('+sku+') is a planning reference. Operating clearance remains unverified.'+
  (topClearance?' Upper-mounted horns and top counterweights increase the top envelope. Verify clearance to the top crossmember and pull-up bar at maximum VTS height.':'')
 if(!width)return {issue:'The 40-inch ALL BAR is for J-hooks only and is incompatible with VTS.',note}
 const [min,max]=width
 const issues=[]
 if(build.width<mm(min)-.05||build.width>mm(max)+.05)
  issues.push(label+' requires '+min+'–'+max+' in of inside rack width.')
 const latch=build.vtsHardware?.latch
 if(!latch||latch.endsWith('L'))issues.push(label+' requires a 28–30 mm VTS latch pair.')
 return {issue:issues.join(' '),note}
}
export function vtsFeatherBarCheck(build){
 const product=build.picks?.[0]
 if(build.vtsFeatherBarPlanned!==true||!['vts','lite'].includes(product)||build.mounts?.[0]==null)
  return {issue:'',note:''}
 const note='Feather Barbell (3000FB) is a planning reference. Plates load onto the separately selected VTS horns.'
 if(product==='lite')return {issue:'The workbook excludes the VTS Feather Barbell from VTS Lite.',note}
 const {horns,latch}=build.vtsHardware??{}
 const requirements=[]
 if(build.width>mm(43)+.05)requirements.push('an inside rack width of 43 in or less')
 if(!latch||latch.endsWith('L'))requirements.push('a 28–30 mm VTS latch pair')
 if(!horns)requirements.push('9-inch or 12-inch VTS weight horns')
 return {issue:requirements.length?'Feather Barbell requires '+requirements.join(', ')+'.':'',note}
}
export function universalLadderHookReference(build){
 if(!['vts','lite'].includes(build.picks?.[0])||build.mounts?.[0]==null)return ''
 return 'Universal Ladder Hook (SKU 30011U) is a reference option for standard VTS 3×3 and VTS Lite latch systems. It adjusts for 28–50 mm bars and uses pre-installed hook tips without a separate horizontal hitch pin. Operating clearance and launch availability are unverified. This reference does not change the selected latch or checkout.'
}
export function vtsLiteAccessoryNotice(build){
 if(build.picks?.[0]!=='lite')return ''
 return 'The standard VTS screw-in weight horns and ISO Handles are incompatible with VTS Lite and are excluded from this build.'
}
export function vtsHardwareLines(build){
 if(!vtsPostSize(build))return []
 return Object.entries(vtsHardware).flatMap(([group,options])=>{
  if(vtsPostSize(build)===2&&group!=='latch')return []
  const sku=build.vtsHardware?.[group]
  if(group==='perch'&&Object.hasOwn(options,sku)){
   const perches=Array(2).fill('Trolley Perch (single) · 3000VTSD')
   if(sku==='3000VTSSA')perches.push(...Array(2).fill('Shock Absorber (single) · 3000VTSSA'))
   return perches
  }
  return Object.hasOwn(options,sku)?[options[sku]+' (pair) · '+sku]:[]
 })
}
// MNT-009 specifies one ISO Handle in each standard VTS trolley clamp.
// MNT-011 covers the standard 3×3 VTS and Telescopic Tube interface.
// MNT-012 documents the standard 3×3 VTS front-latch interface.
export const vtsDualPortHandleOptions={BP3DH1:'3D Handles',BPAH1:'Adjustable Handle'}
// MNT-013 distinguishes the dual small hex ports from the Isolator single large port.
export function vtsDualPortHandleCheck(build){
 const sku=build.vtsDualPortHandle
 if(build.picks?.[0]!=='vts'||build.mounts?.[0]==null||!Object.hasOwn(vtsDualPortHandleOptions,sku))
  return {issue:'',note:''}
 const issues=[],notes=[
  vtsDualPortHandleOptions[sku]+' ('+sku+') is a planning reference. Operating clearance remains unverified.'
 ]
 if(build.vtsDualSmallPorts===false)issues.push('This handle requires dual small hex ports. The Isolator single large hex port is incompatible.')
 else if(build.vtsDualSmallPorts!==true)notes.push('Confirm the dual small VTS hex ports are available. The Isolator single large hex port is incompatible.')
 if(!build.vtsHardware?.horns)issues.push('Select VTS weight horns for plate loading.')
 notes.push(sku==='BPAH1'?
  'The Adjustable Handle has fixed hex orientation on VTS and provides offset grips. Neutral-grip rotation is unavailable.' :
  'The workbook lists the 3D Handles Smith-mode locking hook as still in testing.')
 return {issue:issues.join(' '),note:notes.join(' ')}
}
export function vtsSwivelHandleCheck(build){
 const product=build.picks?.[0]
 if(build.vtsSwivelPlanned!==true||!['vts','lite'].includes(product)||build.mounts?.[0]==null)
  return {issue:'',note:''}
 const reference='VTS Swivel Handles (BPSHV) are a planning reference. Operating clearance remains unverified.'
 if(product==='lite')return {issue:'VTS Swivel Handles are incompatible with VTS Lite.',note:reference}
 const {latch,horns}=build.vtsHardware??{}
 const issues=[]
 if(!latch)issues.push('Select a VTS latch for the Swivel Handles.')
 if(!horns)issues.push('Select VTS weight horns for Swivel Handle plate loading.')
 const guidance=latch?.startsWith('30010')?
  'The workbook recommends hitch-pin hooks with separate rack-matched horizontal hitch pins.':
  'Front-hole hooks are supported. The workbook recommends hitch-pin hooks with separate rack-matched horizontal hitch pins.'
 return {issue:issues.join(' '),note:reference+' '+guidance}
}
export function vtsBearingHandlesCheck(build){
 const product=build.picks?.[0]
 if(build.vtsBearingHandlesPlanned!==true||!['vts','lite'].includes(product)||build.mounts?.[0]==null)
  return {issue:'',note:''}
 const reference='360 Bearing Handles (BP360BH) are a planning reference. Operating clearance remains unverified.'
 if(product==='lite')return {issue:'360 Bearing Handles and VTS Telescopic Tubes are incompatible with VTS Lite.',note:reference}
 const issues=[],notes=[reference]
 if(build.hole==null||build.hole===0)notes.push('Confirm nominal 1-inch rack holes.')
 else if(Math.abs(build.hole-mm(1))>=.05)issues.push('The workbook specifies nominal 1-inch holes for the Telescopic Tube setup.')
 if(build.vtsBearingTube===false)issues.push('360 Bearing Handles require VTS Telescopic Tubes (3001TT).')
 else if(build.vtsBearingTube!==true)notes.push('Confirm VTS Telescopic Tubes (3001TT) are available.')
 if(build.vtsBearingThreeSetting===false)
  issues.push('Legacy 2-setting plates require the 3-setting front-plate upgrade (300111).')
 else if(build.vtsBearingThreeSetting!==true)notes.push('Confirm 3-setting VTS front plates.')
 if(!build.vtsHardware?.horns)issues.push('Select VTS weight horns for plate loading.')
 return {issue:issues.join(' '),note:notes.join(' ')}
}
export const hexportMountOptions={
 unverified:'Rear hex-port mounting unverified',
 rear:'Mount in rear trolley hex ports',
 front:'Mount in front barbell latch clamp'
}
// MNT-010 distinguishes the Hexport pair from the front-clamp ISO Handles.
export function vtsHexportCheck(build){
 const product=build.picks?.[0]
 const mounting=build.vtsHexportMount
 if(!['vts','lite'].includes(product)||build.mounts?.[0]==null||!Object.hasOwn(hexportMountOptions,mounting))
  return {issue:'',note:''}
 const note='Hexport ISO Handles (300071H) are a planning reference. Operating clearance remains unverified.'
 if(product==='lite')return {issue:'Hexport ISO Handles are incompatible with VTS Lite.',note}
 const issues=[]
 if(mounting==='front')issues.push('Hexport ISO Handles require rear trolley hex ports. They do not fit the front barbell latch clamp.')
 if(!build.vtsHardware?.horns)issues.push('Select VTS weight horns for Hexport ISO Handles plate loading.')
 return {issue:issues.join(' '),note:note+(mounting==='unverified'?' Confirm the rear trolley hex ports are available.':'')}
}
export function vtsHandlesPlacementCheck(build){
 if(build.picks?.[0]!=='vts'||build.vtsHardware?.handles!=='30007')return {issue:'',note:''}
 if(build.vtsHandlesOnePerTrolley===false)
  return {issue:'ISO Handles require one handle in each VTS trolley clamp.',note:''}
 if(build.vtsHandlesOnePerTrolley!==true)
  return {issue:'',note:'Confirm one ISO Handle per VTS trolley clamp.'}
 return {issue:'',note:''}
}
// MNT-009 specifies that the ISO Handles latch via the VTS hooks.
export function vtsHandlesLatchCheck(build){
 if(build.picks?.[0]!=='vts'||build.vtsHardware?.handles!=='30007')return {issue:'',note:''}
 if(build.vtsHandlesLatched===false)
  return {issue:'One or both ISO Handles do not engage the VTS latch hooks.',note:''}
 if(build.vtsHandlesLatched!==true)
  return {issue:'',note:'Confirm both ISO Handles engage their VTS latch hooks.'}
 return {issue:'',note:''}
}
export function vtsHandlesNotice(build){
 if(build.picks?.[0]!=='vts'||build.vtsHardware?.handles!=='30007')return ''
 const {latch,horns}=build.vtsHardware
 const requirements=[]
 if(!latch||latch.endsWith('L'))requirements.push('choose a 28–30 mm latch pair')
 if(!horns)requirements.push('choose 9-inch or 12-inch VTS weight horns for plate loading')
 const compatibility=requirements.length?'ISO Handles: '+requirements.join(' and ')+'.':
  'ISO Handles use a 28.5 mm shaft. Motion clearance is unverified.'
 const placement=vtsHandlesPlacementCheck(build)
 const engagement=vtsHandlesLatchCheck(build)
 return [compatibility,placement.issue||placement.note,engagement.issue||engagement.note].filter(Boolean).join(' ')
}

// MNT-007 specifies that the perch sits below the trolley.
export function vtsPerchPlacementIssue(build){
 return vtsPostSize(build)===3&&build.vtsHardware?.perch&&build.vtsPerchBelow===false?
  'Trolley Perches must sit below the VTS trolleys.':''
}
export function vtsPerchIssue(build){
 if(build.picks?.[0]!=='vts'||!build.vtsHardware?.perch)return ''
 if(!build.hole)return 'Enter the rack hole diameter to check the selected Trolley Perches.'
 if(![1,.625].some(size=>Math.abs(build.hole-mm(size))<.05))
  return 'The selected Trolley Perches require 1 in or ⅝ in rack holes.'
 return ''
}
// MNT-007 excludes 2×2 and 2×3 uprights from the trolley perch system.
export function vtsPerchExclusion(build){
 if(vtsPostSize(build)!==2)return ''
 return 'Trolley Perches and their optional Shock Absorbers require 3×3 uprights. They are excluded from this build.'
}
// MNT-007 specifies the rear thumb nut as the perch lock.
export function vtsPerchLockCheck(build){
 if(vtsPostSize(build)!==3||!build.vtsHardware?.perch)return {issue:'',note:''}
 if(build.vtsPerchLocked===false)
  return {issue:'The rear thumb nuts are not secured. The workbook requires each Trolley Perch to be locked in place.',note:''}
 if(build.vtsPerchLocked!==true)return {issue:'',note:'Confirm the rear thumb nuts secure both Trolley Perches.'}
 return {issue:'',note:''}
}
// MNT-007 says the optional absorber nests on top of the perch.
export function vtsShockAbsorberSeatCheck(build){
 if(vtsPostSize(build)!==3||build.vtsHardware?.perch!=='3000VTSSA')return {issue:'',note:''}
 if(build.vtsAbsorbersSeated===false)
  return {issue:'The Shock Absorbers are not seated on top of the Trolley Perches.',note:''}
 if(build.vtsAbsorbersSeated!==true)
  return {issue:'',note:'Confirm that each Shock Absorber is seated on top of its Trolley Perch.'}
 return {issue:'',note:''}
}
// MNT-007 lists a reversible absorber with firm and four-spring faces.
export function vtsShockAbsorberFaceNotice(build){
 if(vtsPostSize(build)!==3||build.vtsHardware?.perch!=='3000VTSSA')return ''
 if(build.vtsAbsorberSpringUp==null)return 'Shock Absorber orientation unverified. Choose firm side or four-spring side up.'
 return 'Shock Absorber orientation: '+(build.vtsAbsorberSpringUp?'four-spring':'firm')+' side up.'
}
// CLR-007 flags lower crossmembers and gussets for the PR-5000 perch and absorber setup.
export function needsVtsLowerAccess(build){
 return build.name==='REP PR-5000'&&vtsPostSize(build)===3&&build.vtsHardware?.perch==='3000VTSSA'
}
export function vtsLowerAccessCheck(build){
 if(!needsVtsLowerAccess(build))return {issue:'',note:''}
 const issues=[],notes=[]
 if(build.vtsLowerAccess===false)
  issues.push('A lower crossmember or gusset blocks access for the Trolley Perch and Shock Absorber.')
 else notes.push(build.vtsLowerAccess===true?'Lower upright access marked clear.':
  'Check whether a lower crossmember or gusset blocks the perch.')
 if(build.vtsPerchRearAccess===false)
  issues.push('Rear thumb-nut access is blocked. The Trolley Perches require clearance behind the uprights.')
 else if(build.vtsPerchRearAccess!==true)notes.push('Confirm rear thumb-nut access behind both uprights.')
 const clearanceRule='The workbook requires at least 4¼ in of clearance above the mounting pin hole for the perch and Shock Absorber.'
 if(build.vtsPerchPinClearance===false)issues.push('Available clearance is below the workbook minimum. '+clearanceRule)
 else if(build.vtsPerchPinClearance!==true)notes.push('Mounting pin clearance is unverified. '+clearanceRule)
 return {issue:issues.join(' '),note:notes.join(' ')}
}
export function vtsPerchNotice(build){
 if(build.picks?.[0]!=='vts'||!build.vtsHardware?.perch)return ''
 const absorber=build.vtsHardware.perch==='3000VTSSA'
 const lock=vtsPerchLockCheck(build)
 const lockNote=lock.issue||lock.note
 const seat=vtsShockAbsorberSeatCheck(build)
 const seatNote=seat.issue||seat.note
 const lowerAccess=vtsLowerAccessCheck(build)
 const accessNote=lowerAccess.issue||lowerAccess.note
 return (absorber?'Two perches and two shock absorbers raise':'Two perches raise')+
  ' the lowest resting height by '+(absorber?'4¼':'2⅞')+
  ' in. Requires 3×3 uprights. '+(vtsPerchPlacementIssue(build)||
   (build.vtsPerchBelow===true?'Perches marked below the trolleys.':'Confirm the perches will sit below the VTS trolleys.'))+
  (lockNote?' '+lockNote:'')+(seatNote?' '+seatNote:'')+(accessNote?' '+accessNote:'')+(absorber?' '+vtsShockAbsorberFaceNotice(build)+' Spring compression under load is unverified.':'')
}
// MNT-005. The matrix identifies separate rack-matched pins, without a sellable SKU.
// MNT-004 covers the standard front-hole latch on a 3×3 upright.
export function vtsTopAccessIssue(build){
 return build.picks?.[0]==='vts'&&build.vtsTopAccess===false?
  'The standard VTS 3×3 pair requires access to the tops of the uprights for installation.':''
}
export function needsVtsFrontHole(build){
 return build.picks?.[0]==='vts'&&!!build.vtsHardware?.latch?.startsWith('30009')
}
export function vtsBarTiltNotice(build){
 return needsVtsFrontHole(build)&&build.vtsAsymmetricTilt===true?
  'Front-hole hooks are not recommended for pronounced uneven bar tilt. The workbook recommends a hitch-pin latch for this use.':''
}
export function vtsHookTipsIssue(build){
 return needsVtsFrontHole(build)&&build.vtsHookTips===false?
  'The selected VTS front-hole latch requires compatible hook tips.':''
}
export function vtsFrontHoleIssue(build){
 return needsVtsFrontHole(build)&&build.vtsFrontHole===false?
  'The selected VTS front-hole latch requires front-facing holes in the uprights.':''
}
export function needsVtsThroughHole(build){
 return build.picks?.[0]==='vts'&&!!build.vtsHardware?.latch?.startsWith('30010')
}
// MNT-005 identifies separate 1 in and ⅝ in nominal hitch pins.
export const hitchPinSizes=[1,.625]
export const hitchPinSizeLabel=size=>size===1?'1 in':'⅝ in'
export function vtsHitchPinSizeCheck(build){
 if(!needsVtsThroughHole(build))return {issue:'',note:''}
 const size=build.vtsHitchPinSize
 const holeSize=hitchPinSizes.find(value=>Math.abs(build.hole-mm(value))<.05)
 if(!holeSize)return {issue:'',note:'Nominal hitch-pin match is unverified. The workbook lists 1 in and ⅝ in rack hole options.'}
 if(size==null)return {issue:'',note:'Select the nominal hitch-pin size in Parts to compare it with the rack hole.'}
 if(size!==holeSize)return {issue:'The selected '+hitchPinSizeLabel(size)+' nominal hitch pin does not match the '+hitchPinSizeLabel(holeSize)+' rack hole.',note:''}
 return {issue:'',note:'Nominal hitch-pin size matches the rack hole. FitCheck still uses the actual measured pin diameter.'}
}
export function vtsThroughHoleIssue(build){
 return needsVtsThroughHole(build)&&build.vtsThroughHole===false?
  'The selected VTS hitch-pin latch requires lateral through-holes in the uprights.':''
}
export function vtsRequiredPins(build){
 return vtsPostSize(build)&&build.vtsHardware?.latch?.startsWith('30010')?
  'Rack-matched horizontal hitch pins (required separately)':''
}
// MNT-003 calls for even plate loading on the VTS weight horns.
// CLR-003 flags wall and side-obstruction clearances for 12 in horns.
export function vtsHornSideClearanceNotice(build){
 if(vtsPostSize(build)!==3||build.vtsHardware?.horns!=='3000WH12')return ''
 return 'Side clearance for the 12-inch VTS horns is unverified. Check both sides of the rack for walls or other obstructions during plate loading and throughout travel.'
}
// MNT-003 requires threaded outer side hex ports on the standard VTS trolleys.
export function vtsHornPortCheck(build){
 if(vtsPostSize(build)!==3||!build.vtsHardware?.horns)return {issue:'',note:''}
 if(build.vtsHornPortsAvailable===false)return {
  issue:'VTS screw-in weight horns require threaded outer side hex ports on both trolleys.',note:''
 }
 return {issue:'',note:build.vtsHornPortsAvailable===true?'':'Confirm both threaded outer side hex ports are available for the VTS weight horns.'}
}
export function vtsHornLoadingNotice(build){
 if(vtsPostSize(build)!==3||!build.vtsHardware?.horns||build.vtsHornLoadBalanced===true)return ''
 return build.vtsHornLoadBalanced===false?
  'Planned plate loading is uneven. The workbook calls for loading both VTS weight horns evenly.':
  'Confirm that plate loading will be even on both VTS weight horns.'
}
export function vtsHardwareNotice(build){
 if(!vtsPostSize(build))return ''
 const latch=build.vtsHardware?.latch
 if(!latch)return 'Required hardware missing. Choose a VTS latch pair in Parts.'
 if(latch.startsWith('30010')){
  const notes=['Required separately. Add horizontal hitch pins that match the rack hole size.']
  if(needsVtsThroughHole(build)){
   notes.push(vtsThroughHoleIssue(build)||(build.vtsThroughHole===true?
    'Lateral through-holes marked present.':'Lateral through-holes required. Presence unverified.'))
   const sizeCheck=vtsHitchPinSizeCheck(build)
   notes.push(sizeCheck.issue||sizeCheck.note)
   if(latch==='30010L')notes.push('The workbook flags the long straight hook for possible mid-rep catching near the upright.')
  }
  return notes.join(' ')
 }
 const note='Front-hole hooks require front-facing holes and compatible hook tips.'
 if(!needsVtsFrontHole(build))return note
 const holeStatus=vtsFrontHoleIssue(build)||(build.vtsFrontHole===true?
  'Front-facing holes marked present.':'Front-facing holes unverified.')
 const tipStatus=vtsHookTipsIssue(build)||(build.vtsHookTips===true?
  'Compatible hook tips marked fitted.':'Compatible hook tips unverified.')
 const legacy=build.hole!=null&&Math.abs(build.hole-mm(.625))<.05?
  ' The workbook calls for HTVTS retrofit tips on legacy silver hooks used with ⅝ in holes.':''
 return [note,holeStatus,tipStatus,vtsBarTiltNotice(build)].filter(Boolean).join(' ')+legacy
}

export function validVtsHardware(value){
 return value===undefined||!!value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.entries(value).every(([group,sku])=>Object.hasOwn(vtsHardware,group)&&Object.hasOwn(vtsHardware[group],sku))
}
