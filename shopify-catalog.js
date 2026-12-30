// This module runs on the server. The access token stays out of the browser.
export const variantQuery=`
 query BuildLabVariants($query: String, $after: String) {
  shop { primaryDomain { host } }
  productVariants(first: 20, query: $query, after: $after) {
   nodes {
    id
    sku
    price
    selectedOptions { name value }
    product { title status }
   }
   pageInfo { hasNextPage endCursor }
  }
 }
`

export async function findShopifyVariants({query='',after=null},env=process.env,fetcher=fetch){
 const shop=env.BUILDLAB_SHOPIFY_SHOP?.trim().toLowerCase()
 const token=env.BUILDLAB_SHOPIFY_ADMIN_TOKEN
 if(!shop||!token)return {connected:false}
 if(!/^[a-z0-9][a-z0-9-]*[.]myshopify[.]com$/.test(shop))
  throw Error('Configure a valid Shopify store domain.')
 if(typeof query!=='string'||query.length>150||(after!==null&&(typeof after!=='string'||after.length>2048)))
  throw Error('Invalid catalog search.')
 let payload
 try{
  const response=await fetcher('https://'+shop+'/admin/api/2026-10/graphql.json',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},
   body:JSON.stringify({query:variantQuery,variables:{query:query.trim()||null,after}})
  })
  if(!response.ok)throw Error()
  payload=await response.json()
 }catch{throw Error('Shopify catalog request failed. Check the connection and product access.')}
 if(payload.errors?.length||!payload.data?.productVariants)
  throw Error('Shopify could not return variants. Check that the connection has read_products access.')
 const host=payload.data.shop?.primaryDomain?.host?.toLowerCase()
 if(!['bulletprooffitnessequipment.com','www.bulletprooffitnessequipment.com'].includes(host))
  throw Error('Connect the Bulletproof store that serves the BuildLab checkout links.')
 const {nodes,pageInfo}=payload.data.productVariants
 return {connected:true,variants:nodes.flatMap(variant=>{
  const id=variant.id?.match(new RegExp('^gid://shopify/ProductVariant/([0-9]+)$'))?.[1]
  if(!id)return []
  return [{id,sku:variant.sku,price:variant.price,options:variant.selectedOptions,
   title:variant.product.title,active:variant.product.status==='ACTIVE'}]
 }),next:pageInfo.hasNextPage?pageInfo.endCursor:null}
}

export async function checkShopifyConnection(env=process.env,fetcher=fetch){
 const {connected}=await findShopifyVariants({},env,fetcher)
 return {connected}
}
