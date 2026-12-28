const fs=require('node:fs')
const read=f=>fs.readFileSync('src/'+f,'utf8')
const html=read('page.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*APP*/',()=>['engine','packet','visual','inspect','experiments','app'].map(f=>read(f+'.js')).join('\n;\n'))
fs.writeFileSync('TCP实验室.html',html)
