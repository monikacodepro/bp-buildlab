import('./hosted.js').then(({start})=>start()).catch(error=>{
 console.error('BuildLab startup failed:',error.message)
 process.exitCode=1
})
