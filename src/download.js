export function downloadFile(file,filename){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file)
 a.download=filename
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
