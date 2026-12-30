export async function api(action,data={}){
 const response=await fetch(import.meta.env.BASE_URL+'api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:sessionStorage.bpToken||''},body:JSON.stringify({action,...data})})
 const result=await response.json()
 if(result.error)throw Error(result.error)
 return result
}
