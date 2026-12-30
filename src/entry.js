if(/^admin(\/|$)/.test(location.pathname.slice(import.meta.env.BASE_URL.length))){
 document.body.replaceChildren()
 import('./office.js')
}else import('./main.js')
