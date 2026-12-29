import {excludedVtsBars,hitchPinSizes,validVtsHardware,vtsAresOptions,vtsAllBarOptions,launchPadHooks,highLowUprightOptions,liftAssistOptions,hexportMountOptions} from './vtsHardware.js'
import {validPicks} from './listings.js'
import {presets} from './model.js'
export function valid(b){
 const num=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
 return b && (Object.hasOwn(presets,b.name)||b.name==='Custom rack')&&typeof b.name==='string'
 &&num(b.h,1500,3100)&&num(b.width,750,2050)&&num(b.front,300,2300)&&num(b.rear,250,1250)
 &&num(b.s,50,102)&&(b.postDepth==null||num(b.postDepth,50,102))&&num(b.pitch,25,102)&&[2,4,6].includes(b.posts)
 &&[undefined,'off','lat','front','row'].includes(b.route)
 &&b.mounts&&typeof b.mounts==='object'&&!Array.isArray(b.mounts)&&Object.entries(b.mounts).every(([i,y])=>/^[0-6]$/.test(i)&&num(y,0,b.h))
 &&validPicks(b)&&validVtsHardware(b.vtsHardware)
 &&[b.vtsBearingHandlesPlanned,b.vtsBearingTube,b.vtsBearingThreeSetting,b.vtsSwivelPlanned].every(value=>value==null||typeof value==='boolean')&&(b.vtsHexportMount==null||Object.hasOwn(hexportMountOptions,b.vtsHexportMount))&&(b.vtsLiftAssist==null||Object.hasOwn(liftAssistOptions,b.vtsLiftAssist))&&(b.vtsHighLowUpright==null||Object.hasOwn(highLowUprightOptions,b.vtsHighLowUpright))&&(b.vtsLaunchPadPlanned==null||typeof b.vtsLaunchPadPlanned==='boolean')&&(b.vtsLaunchSafetyPins==null||typeof b.vtsLaunchSafetyPins==='boolean')&&(b.vtsLaunchHooks==null||Object.hasOwn(launchPadHooks,b.vtsLaunchHooks))&&(b.vtsAllBar==null||Object.hasOwn(vtsAllBarOptions,b.vtsAllBar))&&(b.vtsFeatherBarPlanned==null||typeof b.vtsFeatherBarPlanned==='boolean')&&(b.vtsPerchPinClearance==null||typeof b.vtsPerchPinClearance==='boolean')&&(b.vtsHandlesLatched==null||typeof b.vtsHandlesLatched==='boolean')&&(b.vtsHornPortsAvailable==null||typeof b.vtsHornPortsAvailable==='boolean')&&(b.vtsPerchRearAccess==null||typeof b.vtsPerchRearAccess==='boolean')&&(b.vtsLowerAccess==null||typeof b.vtsLowerAccess==='boolean')&&(b.vtsAbsorberSpringUp==null||typeof b.vtsAbsorberSpringUp==='boolean')&&(b.vtsAresTravelCrosses==null||typeof b.vtsAresTravelCrosses==='boolean')&&(b.vtsHandlesOnePerTrolley==null||typeof b.vtsHandlesOnePerTrolley==='boolean')&&(b.vtsAbsorbersSeated==null||typeof b.vtsAbsorbersSeated==='boolean')&&(b.vtsPerchLocked==null||typeof b.vtsPerchLocked==='boolean')&&(b.vtsPerchBelow==null||typeof b.vtsPerchBelow==='boolean')&&(b.vtsAresPlacement==null||Object.hasOwn(vtsAresOptions,b.vtsAresPlacement))&&(b.vtsHornLoadBalanced==null||typeof b.vtsHornLoadBalanced==='boolean')&&(b.vtsHitchPinSize==null||hitchPinSizes.includes(b.vtsHitchPinSize))&&(b.vtsThroughHole==null||typeof b.vtsThroughHole==='boolean')&&(b.vtsFrontHole==null||typeof b.vtsFrontHole==='boolean')&&(b.vtsTopAccess==null||typeof b.vtsTopAccess==='boolean')&&(b.vtsHookTips==null||typeof b.vtsHookTips==='boolean')&&(b.vtsAsymmetricTilt==null||typeof b.vtsAsymmetricTilt==='boolean')&&(b.vtsBar==null||excludedVtsBars.includes(b.vtsBar))
 &&(b.cableDiameter==null||num(b.cableDiameter,1,25.4))
 &&(b.swing==null||num(b.swing,0,90))
 &&Array.isArray(b.stacks)&&b.stacks.length===2&&b.stacks.every(s=>s&&num(s.x,-2100,2100)&&num(s.z,0,3600)&&[0,90].includes(s.angle)&&num(s.load,1,600))
 &&['hole','pin','required','gap','travel','plate','thickness','pinPitch'].every(k=>b[k]==null||num(b[k],0,3100))
}
