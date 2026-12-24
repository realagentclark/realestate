/* Bilingual article search + category filters. Build generates the full-text index. */
(()=>{
  const form=document.querySelector('.blog-search');
  const input=form?.querySelector('input[name=q]');
  const clear=form?.querySelector('.search-clear');
  const count=document.querySelector('.blog-search-status');
  const message=document.querySelector('.blog-empty');
  if(!form||!input||!count||!message)return;
  const ko=document.documentElement.lang==='ko';
  const allowed=['all','neighborhoods','buying','selling','home-care','market-news'];
  const cards=[...document.querySelectorAll('.feature[data-category]')];
  const categories=[...document.querySelectorAll('.blog-categories a')];
  const languages=[...document.querySelectorAll('.langs a')];
  const spotlight=document.getElementById('blog-spotlight');
  const catalogueHeading=document.getElementById('blog-catalogue-title');
  const normalize=(s)=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  let index=Object.create(null);
  let selected='all';
  function readUrl(){const u=new URL(location.href),key=u.searchParams.get('category')||'all';selected=allowed.includes(key)?key:'all';input.value=(u.searchParams.get('q')||'').slice(0,200);}
  function withSearch(url,category,query){if(category&&category!=='all')url.searchParams.set('category',category);else url.searchParams.delete('category');if(query)url.searchParams.set('q',query);else url.searchParams.delete('q');return url;}
  function updateLinks(query){
    categories.forEach(a=>{
      const key=a.dataset.category;
      if(key===selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
      a.href=withSearch(new URL(a.href),key,query).href;
    });
    languages.forEach(a=>{a.href=withSearch(new URL(a.href),selected,query).href;});
    const allLink=message.querySelector('.search-all');
    if(allLink){allLink.hidden=selected==='all'||!query;allLink.href=withSearch(new URL('/insights',location.origin),'all',query).href;const url=new URL(allLink.href);url.searchParams.set('lang',ko?'ko':'en');allLink.href=url.href;}
  }
  function render(syncUrl){
    const query=input.value.trim().slice(0,200);
    const terms=normalize(query).split(/\s+/).filter(Boolean);
    let shown=0;
    for(const card of cards){
      const page=new URL(card.href,location.origin).pathname;
      const haystack=normalize([card.textContent,...(index[page]||[])].join(' '));
      const compact=haystack.replace(/\s/g,'');
      const categoryMatches=selected==='all'||card.dataset.category===selected||card.dataset.secondaryCategory===selected;
      const queryMatches=!terms.length||terms.every(t=>haystack.includes(t)||compact.includes(t));
      card.hidden=!(categoryMatches&&queryMatches);
      if(!card.hidden)shown++;
    }
    if(spotlight)spotlight.hidden=selected!=='all'||!!query;
    if(catalogueHeading){
      const category=categories.find(a=>a.dataset.category===selected)?.textContent.trim();
      catalogueHeading.textContent=query?(ko?'검색 결과':'Search Results'):selected==='all'?(ko?'전체 게시물':'All Stories'):(category||'');
    }
    clear.hidden=!input.value;
    count.hidden=!query&&selected==='all';
    count.textContent=ko?'총 '+shown+'개 게시물':shown+' '+(shown===1?'article':'articles');
    message.hidden=shown>0;
    message.querySelector('.search-empty-message').textContent=query
      ?(ko?'검색어와 일치하는 글이 없습니다. 다른 단어로 검색해 보세요.':'No articles match your search. Try a different keyword.')
      :(ko?'아직 이 카테고리에 등록된 글이 없습니다. 새로운 글을 준비하고 있습니다.':'There are no posts in this category yet. New stories are on the way.');
    updateLinks(query);
    if(syncUrl){try{history.replaceState(history.state,'',withSearch(new URL(location.href),selected,query).href)}catch{}}
  }
  input.addEventListener('input',e=>{if(!e.isComposing)render(true)});
  input.addEventListener('compositionend',()=>render(true));
  form.addEventListener('submit',e=>{e.preventDefault();render(true)});
  clear.addEventListener('click',()=>{input.value='';input.focus();render(true)});
  window.addEventListener('popstate',()=>{readUrl();render(false)});
  readUrl();render(false);
  fetch('/blog-search-index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Search index unavailable');return r.json()}).then(data=>{if(data&&typeof data==='object'){index=data;render(false)}}).catch(()=>{/* Title and summary search still works if the index is temporarily unavailable. */});
})();
