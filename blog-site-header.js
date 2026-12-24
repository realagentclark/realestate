(() => {
  const header=document.querySelector('#clark-site-header');if(!header)return;
  const current=document.documentElement.lang==='ko'?'ko':'en';
  const here=new URL(location.href);
  for(const link of header.querySelectorAll('.clark-site-lang-choice')){
    const lang=link.dataset.language, dest=new URL(here);
    dest.searchParams.set('lang',lang);link.href=dest.href;
    link.addEventListener('click',()=>{try{localStorage.setItem('lang',lang)}catch{}});
  }
  const scroll=()=>header.classList.toggle('clark-site-scrolled',window.scrollY>30);
  window.addEventListener('scroll',scroll,{passive:true});scroll();
})();
