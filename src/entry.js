if(/^\/admin(\/|$)/.test(location.pathname)){
 document.body.replaceChildren()
 import('./office.js')
}else import('./main.js')
