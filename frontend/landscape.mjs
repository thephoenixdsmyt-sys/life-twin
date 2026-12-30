// Rebuild the dashboard illustration with node landscape.mjs
import {writeFileSync} from 'node:fs'
let seed=337
const rand=()=> (seed=seed*16807%2147483647)/2147483647
let art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 320" width="1400" height="320"><defs>'
const gradient=(id,colors,kind='linearGradient',args='x2="0%" y2="100%"')=>{
 art+='<'+kind+' id="'+id+'" '+args+'>'+colors.map(([s,c,a=1])=>'<stop offset="'+s+'%" stop-color="'+c+'" stop-opacity="'+a+'"/>').join('')+'</'+kind+'>'
}
gradient('sky',[[0,'#4142a7'],[28,'#8360c6'],[46,'#e28fbd'],[64,'#ffc79b'],[73,'#ffd4ab'],[74,'#ffafb0'],[100,'#6159af']])
gradient('glow',[[0,'#fff9c4'],[24,'#ffb572',.8],[62,'#ff8a9c',.4],[100,'#ff9683',0]],'radialGradient','')
gradient('shade',[[0,'#171e49',1],[24,'#202556',.94],[45,'#25245c',.65],[72,'#413277',0]],'linearGradient','x2="100%" y2="0%"')
gradient('lake',[[0,'#ffe4ac',.9],[50,'#ff9eba',.45],[100,'#ff73a4',0]],'linearGradient','x2="100%" y2="0%"')
art+='</defs><rect width="1400" height="320" fill="url(#sky)"/><ellipse cx="1030" cy="166" rx="440" ry="275" fill="url(#glow)"/>'
const path=(d,c,opacity=1)=>art+='<path d="'+d+'" fill="'+c+'" opacity="'+opacity+'"/>'
for(let i=0;i<180;i++)art+='<circle cx="'+Math.floor(rand()*1400)+'" cy="'+Math.floor(rand()*107)+'" r="'+(rand()*.95).toFixed(1)+'" fill="white" opacity="'+(rand()*.85).toFixed(2)+'"/>'
for(let i=0;i<44;i++){
 let x=Math.floor(rand()*1300),y=40+Math.floor(rand()*105),w=Math.floor(rand()*245)
 path('M'+x+' '+y+'q'+Math.floor(w*.7)+' -6 '+w+' -3z','#ffd4be',.16)
}
art+='<circle cx="1030" cy="154" r="44" fill="#fff4cf"/>'
function pine(x,y,h,c){
 let d='M'+x+' '+(y-h)
 for(let j=1;j<=10;j++)d+='l'+Math.round(h*j*.016)+' '+Math.round(h*.11)+'h-'+Math.round(h*j*.014)
 d+='L'+x+' '+(y+2)+'L'+(x-Math.round(h*.18))+' '+y
 for(let j=9;j>0;j--)d+='L'+(x-Math.round(h*j*.009))+' '+Math.round(y-h+h*j*.1)+'h-'+Math.round(h*j*.009)
 path(d+'Z',c)
}
function ridge(coords,c,base,trees=0,noise=4){
 const points=[]
 for(let i=1;i<coords.length;i++){
  const [a,b]=coords[i-1],[x,y]=coords[i]
  for(let k=a;k<x;k+=3){
   const h=Math.round(b+(y-b)*(k-a)/(x-a)+noise*(rand()-.5+.5*Math.sin(k/9)+.5*Math.sin(k/19)))
   points.push([k,h])
   if(trees&&rand()>.2)pine(k,h+3,Math.round(6+trees*rand()),c)
  }
 }
 path('M'+coords[0][0]+' '+base+'L'+points.map(p=>p.join(' ')).join(' ')+ 'L'+coords.at(-1)[0]+' '+base+'Z',c)
}
ridge([[0,100],[520,110],[690,145],[780,126],[830,138],[850,126],[960,184],[995,169],[1030,187],[1130,132],[1170,153],[1210,115],[1400,87]],'#ad6ca2',233,0,6)
ridge([[0,102],[590,105],[698,136],[765,114],[830,169],[913,188],[962,180],[1040,209],[1160,159],[1220,176],[1300,125],[1400,92]],'#79589b',234)
ridge([[0,125],[455,87],[685,151],[750,186],[800,174],[890,205],[960,209],[1040,229],[1165,195],[1210,155],[1260,132],[1400,109]],'#51498a',235)
for(let i=0;i<400;i++){
 let x=Math.floor(600+rand()*800),y=Math.floor(235+rand()*85)
 path('M'+x+' '+y+'h'+Math.floor(5+rand()*60)+'v1h-35Z',Math.abs(x-1010)<50?'#fff2c0':'#5b499a',.25)
}
for(let i=0;i<38;i++)path('M'+Math.floor(1010+rand()*35)+' '+(235+i*2)+'h'+Math.floor(rand()*34)+'v1h-44Z','#fff6c9',.55)
ridge([[0,118],[555,109],[700,181],[815,218],[903,243],[930,247]],'#383775',249,9)
ridge([[1110,244],[1190,222],[1290,167],[1400,128]],'#33386f',249,14)
ridge([[0,95],[475,140],[594,192],[756,247],[820,265]],'#242959',270,23)
ridge([[1170,272],[1235,260],[1310,205],[1400,180]],'#202856',278,25)
ridge([[0,130],[375,138],[515,209],[694,288],[815,318],[880,330]],'#141d41',333,40)
ridge([[1070,330],[1220,300],[1312,257],[1400,213]],'#121c40',334,31)
for(let x of [505,565,603,655,1280,1322,1357,1386])pine(x,x<900?260:280,Math.round(70+rand()*115),'#121c40')
for(let [x,y,w] of [[909,85,16],[945,70,10],[933,101,9],[1143,96,12],[1162,87,8]])path('M'+x+' '+y+'q'+w/2+' 0 '+w+' 5q'+w/2+' -6 '+w+' -7q-'+w+' 5 -'+w+' 10Z','#40315f')
art+='<rect width="1400" height="320" fill="url(#shade)"/></svg>'
writeFileSync('public/dusk.svg',art)
