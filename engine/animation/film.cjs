// Creative controls are opt-in. Bake color and focus targets once, independent of playback order.
const presets={
 daylight:[.16,.63,.38,.26], sunset:[.67,.91,.59,.41],
 rain:[-.59,.68,0,.34],moon:[-.45,.91,0,.5],neutral:[0,.5,0,.22]
}
const warmth={행복:.51,기쁨:.43,설렘:.29,감동:.61,안도:.36,슬픔:-.55,실망:-.45,불안:-.41,당황:-.28,분노:.26,체념:-.43,억울함:-.2}
const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*x*(10-15*x+6*x*x)}
function prepare(ep,shots){
 for(const [i,s] of shots.entries()){
  const src=ep.shots[i],opt=src.film??ep.film
  if(opt==null||opt===false)continue
  const c=opt===true?{}:opt
  if(!c||typeof c!=='object'||Array.isArray(c))throw Error('Invalid film')
  const preset=c.preset??({atrium_day:'daylight',office_day:'daylight',office_dusk:'sunset',office_night:'moon',rain_arcade:'rain',meeting_rain:'rain',snow_square:'moon',rooftop_night:'moon'}[s.set]??'neutral')
  if(!Object.hasOwn(presets,preset))throw Error('Invalid film preset')
  const [tint,rim,windowLight,bloom]=presets[preset]
  const base={preset,tint:c.tint??tint,rim:c.rim??rim,windowLight:c.windowLight??windowLight,bloom:c.bloom??bloom,side:c.side??-1}
  for(const key of ['tint','rim','windowLight','bloom'])if(!Number.isFinite(base[key])||base[key]<(key==='tint'?-1:0)||base[key]>1)throw Error('Invalid film '+key)
  if(![-1,1].includes(base.side))throw Error('Invalid film side')
  const {autoFocus=true,mood=true,pullTime=.56}=c
  if(typeof autoFocus!=='boolean'||typeof mood!=='boolean'||!Number.isFinite(pullTime)||pullTime<.15||pullTime>2)throw Error('Invalid film controls')
  const cast=s.players.map(a=>a.who)
  const lines=(ep.voices??[]).filter(v=>v.lip!==false&&!v.inner&&cast.includes(v.who)&&v.start>=s.at/30&&v.start<s.end/30).sort((a,b)=>a.start-b.start)
  const d=s.director
  const auto=autoFocus&&cast.length>0&&!s.camera.focusZ&&!d?.rack&&!d?.focus&&(!d||cast.includes(d.subject))
  const first=lines[0]?.who??(cast.includes(d?.subject)?d.subject:cast[0])
  if(auto&&!d)s.director={mode:'frame',subject:first,manual:Object.keys(s.camera),check:[first],dur:s.dur}
  if(auto&&!s.camera.aperture&&d?.aperture==null)s.director.aperture=cast.length>1?1.65:1.18
  s.film=[];s.cinema=true
  let index=0,who=first,temp=0,weights={[first]:1},start=-10,source=weights
  for(let f=s.at;f<s.end;f++){
   const t=f/30
   while(index<lines.length&&lines[index].start<=t+.000001){
    const line=lines[index++]
    if(who!==line.who){source=weights;start=t;who=line.who}
   }
   const q=ease((t-start)/pullTime)
   weights=Object.fromEntries(cast.map(id=>[id,(source[id]??0)*(1-q)+(id===who?q:0)]).filter(([,v])=>v>0))
   const j=cast.indexOf(who),e=s.players[j]?.expression?.[f-s.at]
   const emotion=e?.feeling??src.actors?.[j]?.emotion??src.emotion
   const goal=mood?(warmth[emotion]??0)*(e?.weight??1):0
   temp+=(goal-temp)*.103
   s.film.push({...base,tint:Math.max(-1,Math.min(1,base.tint+temp)),weights:auto?weights:null})
  }
 }
}
function distance(from,to,u){return u<=0?from:u>=1?to:1/((1-u)/from+u/to)}
module.exports={prepare,distance,ease,presets}