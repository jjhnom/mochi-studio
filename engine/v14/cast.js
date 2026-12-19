// Local metre-like rig units. Explicit profiles share animation channels, not dimensions.
export const ids=['mochi','bear','fox','turtle','otter','kongi']
export const profiles={
 mochi:{name:'모찌',size:1,hips:1,body:1,headY:2.302,h:.843,w:.928,flare:.143,depth:.831,fur:'#fff7f1',palm:'#fbefe8',shirt:'#acdfce',pants:'#252944',brow:'#95544b',eye:[.362,-.014,.247,.279,1],nose:[-.169,.068,.049,'#ef727c'],mouth:[-.317,1],role:'첫인사',emotion:'기쁨'},
 bear:{name:'곰 부장',size:1.31,hips:1.25,body:1.26,headY:2.386,h:.903,w:.973,flare:.089,depth:.872,fur:'#dd8f50',palm:'#bb7341',shirt:'#fff9f2',pants:'#23243b',brow:'#512e24',eye:[.364,.039,.195,.213,.93],nose:[-.114,.12,.079,'#30202a'],mouth:[-.299,1.13],role:'촬영 제지',emotion:'분노'},
 fox:{name:'박 과장',size:1.047,hips:.94,body:.96,headY:2.365,h:.817,w:.902,flare:.187,depth:.809,fur:'#f18a31',palm:'#553038',shirt:'#432f69',pants:'#362854',brow:'#582934',eye:[.362,.042,.212,.21,.76],nose:[-.157,.094,.065,'#352039'],mouth:[-.311,1.62],role:'웃다가 눈치 보기',emotion:'기대'},
 turtle:{name:'라떼 상무',size:1.181,hips:1.16,body:1.16,headY:2.351,h:.896,w:1.012,flare:.044,depth:.817,fur:'#bfde72',palm:'#a9cc5b',shirt:'#fff9e6',pants:'#23343c',brow:'#fff8dc',eye:[.379,.025,.242,.191,.86],nose:[-.146,.079,.041,'#548135'],mouth:[-.298,1.11],role:'안경 너머 응시',emotion:'의심'},
 otter:{name:'단비',size:.928,hips:1.01,body:1.008,headY:2.306,h:.818,w:.92,flare:.161,depth:.793,fur:'#b98060',palm:'#825039',shirt:'#c6b1df',pants:'#415078',brow:'#5a3528',eye:[.365,.015,.197,.173,.86],nose:[-.163,.1,.068,'#322129'],mouth:[-.298,.92],role:'시선 회피와 인사',emotion:'체념'},
 kongi:{name:'콩이',size:.824,hips:1.03,body:1.05,headY:2.343,h:.886,w:.931,flare:.233,depth:.829,fur:'#ffc559',palm:'#fff1d4',shirt:'#85c5ec',pants:'#273450',brow:'#99552e',eye:[.36,.062,.208,.246,.838],nose:[-.116,.067,.048,'#e26f74'],mouth:[-.282,1.08],role:'두 손 모으기',emotion:'당황'}
}
for(const id of ids)profiles[id].id=id
