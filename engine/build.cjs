const fs=require('fs'),es=require('esbuild')
const js=es.buildSync({entryPoints:['app.js'],bundle:true,minify:true,write:false,loader:{'.wav':'dataurl','.png':'dataurl'},legalComments:'inline'}).outputFiles[0].text
fs.writeFileSync('MochiStudio.html',fs.readFileSync('template.html','utf8').replace('/*SCRIPT*/',()=>js.replace(/<\/script/gi,'<\\/script')))
