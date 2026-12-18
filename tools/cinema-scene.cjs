// Camera-only variant of the V9 Beta staging. Actors, gestures, set, audio and cuts stay intact.
function direct(ep){
 const [entry,greeting,pass,thanks,smile,meal]=ep.shots
 entry.camera={director:{mode:'track',subject:'bear',orbit:-48,dist:7.45,rise:.24,aperture:.36},follow:{track:'arrive',lead:-.035,smooth:.15,offset:[.39,0]}}
 greeting.camera={director:{mode:'pair',subject:'mochi',partner:'bear',push:.06,dist:8.55}}
 pass.camera.director={mode:'frame',subject:'bag',focus:'bag',band:.13}
 for(const [,k] of pass.camera.keys){delete k.focusZ;k.aperture=.8}
 thanks.camera={director:{mode:'shoulder',subject:'mochi',partner:'bear',dist:5.34,orbit:-32,push:.15,
  rack:{from:'bag',to:'mochi',start:.13,end:.92},aperture:3.4,band:.055}}
 smile.camera={director:{mode:'reaction',subject:'bear',partner:'mochi',orbit:15,dist:6.56,push:.095,aperture:1.4}}
 meal.camera={director:{mode:'push',subject:'mochi',orbit:-11,dist:5.42,push:.16,aperture:1.3,
  rack:{from:'meal',to:'mochi',start:.48,end:1.36}}}
}
function audit(logs){
 const rows=logs.map((l,f)=>({f,...l?.camera})).filter(x=>x.samples)
 const issues=rows.flatMap(x=>x.samples.filter(s=>!s.inside||s.blocked).map(s=>({f:x.f,who:s.id,reason:s.inside?'occluded':'outside'})))
 return {measuredFrames:rows.length,issues,rows}
}
module.exports={direct,audit}
