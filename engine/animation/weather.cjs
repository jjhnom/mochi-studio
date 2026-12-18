const places=require('../workplace.json')
const {gust}=require('./fabric.cjs')
function config(ep,shot){
 const defaults=places[shot.set]?.weather
 if(!defaults)return
 const opts=shot.environment??ep.environment??{}
 if(typeof opts!=='boolean'&&(typeof opts!=='object'||Array.isArray(opts)))throw Error('Invalid environment')
 const {weather=defaults,traffic=true,staff=true,puffer=false,clouds=true,intensity=1}=opts
 if(!['clear','rain','snow'].includes(weather)||![traffic,staff,puffer,clouds].every(x=>typeof x==='boolean')||
    !Number.isFinite(intensity)||intensity<0||intensity>1)throw Error('Invalid environment controls')
 const keys=shot.windKeys
 if(keys!=null&&(!Array.isArray(keys)||!keys.every((q,i)=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)&&q[0]>=0&&q[0]<=shot.dur&&(!i||q[0]>keys[i-1][0])&&Math.abs(q[1])<=1)))throw Error('Invalid windKeys')
 const wind=shot.wind??ep.wind??.24
 if(!Number.isFinite(wind)||Math.abs(wind)>1)throw Error('Invalid environment wind')
 return {weather,traffic,staff,puffer,clouds,intensity,wind,keys,freeze:opts===false}
}
function sample(c,frame,at){
 if(!c)return
 const {freeze,keys,wind,...rest}=c
 return {...rest,time:freeze?0:frame/30,wind:freeze?0:gust(keys,(frame-at)/30,wind)}
}
const loop=(v,d)=>v-d*Math.floor(v/d)
const travel=(time,x,speed,width=32)=>loop(x+speed*time+width/2,width)-width/2
module.exports={config,sample,loop,travel}