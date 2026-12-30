// Knop terug naar de carrousel, voor spellen die er zelf geen hebben. Alleen te zien op hun beginscherm.
// 'mg-in' onthoudt het spel: na de toestemming voor de microfoon laadt claude.ai de pagina opnieuw, en index.html stuurt je dan terug hierheen.
{
const map=location.pathname.split('/').slice(-2)[0];
const zet=v=>{try{v?sessionStorage.setItem('mg-in',JSON.stringify({p:map+'/index.html',t:Date.now()})):sessionStorage.removeItem('mg-in')}catch(e){}};
zet(1);
const st=document.createElement('style');
st.textContent=`#mgTerug{position:fixed;left:18px;top:18px;z-index:30;display:none;align-items:center;min-height:48px;padding:0 20px;border-radius:12px;border:2px solid #c9a24f;background:#2a1a0fe6;color:#f3e3b5;font:800 19px "Alegreya Sans",system-ui,sans-serif;text-decoration:none}#mgTerug:focus-visible{outline:3px solid #e8c46a;outline-offset:2px}body:has(#ui>.kop) #mgTerug,body:has(#ov.begin:not([hidden])) #mgTerug{display:flex}`;
document.head.append(st);
const a=document.createElement('a');a.id='mgTerug';a.href='../index.html';a.textContent='Alle spellen';a.onclick=()=>zet(0);document.body.append(a);
}
