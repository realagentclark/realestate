const fs = require('node:fs')
const origin = 'https://www.realagentclark.com'
const pages = [
  ['notary','/notary','Notary Public in Northern Virginia | Clark Lee','북버지니아 공증 서비스 | Clark Lee · Virginia Notary Public','Request an in-person notary appointment with Clark Lee in Northern Virginia. Check identification, signing requirements and fees in English or Korean.','북버지니아에서 Clark Lee에게 대면 공증을 문의하세요. 신분증, 서류 준비, 서명 시점과 공증 비용을 한국어와 영어로 안내합니다.'],
  ['clark-lee-homepage','/','Northern Virginia Real Estate | Clark Lee · Pacific Realty','북버지니아 한인 부동산 | Clark Lee · Pacific Realty','Buy or sell a home, commercial property or business in Northern Virginia with Clark Lee. Explore the mortgage calculator and get help in English or Korean.','페어팩스, 센터빌 등 북버지니아 주택과 상업용 부동산, 비즈니스 매매를 한국어와 영어로 상담하세요. 주택 시세 분석과 월 주거비 계산기도 이용할 수 있습니다.'],
  ['home-value','/home-value','Free Northern Virginia Home Value Analysis | Clark Lee','북버지니아 무료 주택 시세 분석 | Clark Lee','Request a free home value analysis from Clark Lee based on nearby sales and the features of your Northern Virginia home.','북버지니아 우리 집의 예상 매매 가격을 알아보세요. Clark Lee가 인근 주택의 거래 사례와 집의 특징을 검토해 무료로 시세를 안내합니다.'],
  ['find-my-home','/find-my-home','Northern Virginia Home Search & Listing Alerts | Clark Lee','북버지니아 맞춤 매물 찾기와 신규 매물 알림 | Clark Lee','Tell Clark Lee your preferred Northern Virginia neighborhoods, budget and home features. Request a personalized search and optional listing alerts.','페어팩스, 센터빌 등 북버지니아에서 원하는 지역과 예산, 침실 수에 맞는 집을 찾으세요. 맞춤 매물 검색과 신규 매물 알림을 신청할 수 있습니다.']
]
// Publish only canonical blog routes, including each language actually deployed.
const urls=[]
for(const {source,destination,has} of JSON.parse(fs.readFileSync('vercel.json','utf8')).rewrites){
  if(!/^\/insights(?:\/[a-z0-9_-]+)*$/i.test(source)||!/^\/[\w./-]+\.html$/.test(destination))continue
  const lang=has?.find(x=>x.type==='query'&&x.key==='lang')?.value
  if(has && !['ko','en'].includes(lang))continue
  const html=fs.readFileSync(destination.slice(1),'utf8')
  if(/noindex|data-draft|<meta[^>]+content=["']none["']/i.test(html))continue
  const url=origin+source+(lang==='ko'?'?lang=ko':'')
  if(!urls.includes(url))urls.push(url)
}
function translate(html){
  return html.replace(/<([a-z][\w-]*)\b([^>]*\bdata-ko="([^"]*)"[^>]*)>[\s\S]*?<\/\1>/gi,(all,tag,attrs,ko)=>
    '<'+tag+attrs+'>'+ko.replace(/&lt;br\s*\/?&gt;/gi,'<br>')+'</'+tag+'>')
}
for(const [name,path,en,ko,desc,descKo] of pages){
  let original=fs.readFileSync(name+'.html','utf8')
  // Plain-text bilingual labels keep the English source readable and work without JS.
  if(name==='notary'){
    original=original.replace(/<([a-z][\w-]*)\b([^>]*\bdata-ko="[^"]*"[^>]*)>([^<]*)<\/\1>/gi,
      (all,tag,attrs,en)=>attrs.includes('data-en=')?all:
        '<'+tag+attrs+' data-en="'+en.replaceAll('"','&quot;')+'">'+en+'</'+tag+'>')
  }else{
    original=original
    .replace(/(<a href="\/?#about"[^>]*>[^<]*<\/a>)/, '$1<a href="/notary" class="notary-link" data-en="Notary" data-ko="공증">Notary</a>')
    .replace(/<a href="(\/?)#calculator"><span data-en="Calculator" data-ko="계산기">Calculator<\/span><\/a>/, '')
    .replace(/<a href="(\/?)#faq"/, '<a class="blog-link" href="https://www.realagentclark.com/insights" data-en="Blog" data-ko="블로그">Blog</a><a href="$1#faq"')
     .replace(/(<a href="(?:\/)?#faq"[^>]*>[^<]*<\/a>)/, (all,faq)=>faq+'<a href="'+(name==='clark-lee-homepage'?'':'/')+'#calculator"><span data-en="Calculator" data-ko="계산기">Calculator</span></a>')
    .replace('</head>', '<style>@media(min-width:1001px){html[lang] .header .nav{max-width:1450px}html[lang] .header .links{gap:clamp(13px,calc(6vw - 52px),32px)}}@media(min-width:1001px) and (max-width:1150px){html[lang] .header .links{font-size:12px}html[lang] .header .nav{padding-inline:14px;column-gap:10px}}@media(max-width:1000px){html[lang] .header .links.open .nav-contact{grid-column:1/-1;justify-self:center;margin:auto}}</style></head>')
  }
  const base=origin+path
  for(const korean of [false,true]){
    const lang=korean?'ko':'en', url=base+(korean?'?lang=ko':'')
    urls.push(url)
    const title=korean?ko:en, description=korean?descKo:desc
    const tags='<title>'+title+'</title><meta name="description" content="'+description+'"><link rel="canonical" href="'+url+'">'+
      ['en','ko','x-default'].map(x=>'<link rel="alternate" hreflang="'+x+'" href="'+base+(x==='ko'?'?lang=ko':'')+'">').join('')+
      Object.entries({title,description,url,locale:korean?'ko_KR':'en_US',type:'website',image:origin+(name==='notary'?'/images/notary-desk.webp':'/images/hero-1280.jpg')}).map(([k,v])=>'<meta property="og:'+k+'" content="'+v+'">').join('')
    let html=original.replace(/<meta (?:name="description"|property="og:(?:url|type|image|description|title|locale|locale:alternate)")[^>]*>|<link rel="(?:canonical|alternate)"[^>]*>/gi,'').replace(/<title>.*?<\/title>/,tags)
    if(korean) html=translate(html).replace('/insights" data-en="Blog"','/insights?lang=ko" data-en="Blog"').replace('<html lang="en"','<html lang="ko"').replace(/href="(\/(?:home-value|find-my-home|notary)?)(#.*?)?"/g,(_,p,h)=>'href="'+p+'?lang=ko'+(h||'')+'"')
    const config=JSON.stringify({en:[en,desc],ko:[ko,descKo],base})
    html=html.replace('</head>','<script>function pageLanguage(lang,save){document.querySelectorAll(".blog-link,.notary-link").forEach(a=>{a.search="?lang="+lang});const c='+config+';document.title=c[lang][0];document.querySelector("meta[name=description]").content=c[lang][1];if(save){let u=new URL(location.href);u.searchParams.set("lang",lang);history.replaceState(history.state,"",u)}const k=new URLSearchParams(location.search).get("lang")==="ko";document.querySelector("link[rel=canonical]").href=c.base+(k?"?lang=ko":"")}</script></head>')
      .replace(/document.title=language===.*?;/,'pageLanguage(language,save);')
      .replace(/document.title=document.querySelector\('h1'\).*?;/,'pageLanguage(l,false);')
      .replace('set(x.dataset.language);try','set(x.dataset.language);pageLanguage(lang,true);try')
      .replace('let p=new URLSearchParams({lang:document.documentElement.lang});','let p=new URLSearchParams();if(document.documentElement.lang==="ko")p.set("lang","ko");')
      .replace("url.searchParams.set('lang',l);","if(l==='ko')url.searchParams.set('lang',l);else url.searchParams.delete('lang');")
    if(korean)html=html.replace('data-language="en" aria-pressed="true"','data-language="en" aria-pressed="false"').replace('data-language="ko" aria-pressed="false"','data-language="ko" aria-pressed="true"')
    fs.writeFileSync(name+(korean?'.ko':'')+'.html',html)
  }
}
// Published articles are standalone HTML files in posts/ or real-insights/.
for(const folder of ['posts','real-insights']){
  if(!fs.existsSync(folder)) continue
  for(const f of fs.readdirSync(folder).sort()){
    if(!/^[\p{L}\p{N}][\p{L}\p{N}_-]*\.html$/u.test(f))continue
    const s=fs.readFileSync(folder+'/'+f,'utf8')
    if(/noindex|data-draft|<meta[^>]+content=["']none["']/i.test(s))continue
    urls.push(origin+'/'+folder+'/'+encodeURIComponent(f))
  }
}
fs.writeFileSync('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'  <url><loc>'+u+'</loc></url>').join('\n')+'\n</urlset>\n')

/* Rebuild full-text search from every published bilingual article on each deploy. */
const blogIndex=Object.create(null);
function searchText(html){
  // Only the article body, not header, footer or site navigation.
  let body=html.match(/<article\b[^>]*>[\s\S]*?<\/article>/i)?.[0]||html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0]||'';
  return body.replace(/<(script|style|nav|aside)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<!--[\s\S]*?-->/g,' ').replace(/<[^>]+>/g,' ')
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt|rsquo|lsquo|ndash|mdash);/gi,' ')
    .replace(/&#(?:x[0-9a-f]+|\d+);/gi,' ')
    .replace(/\s+/g,' ').trim();
}
for(const {source,destination} of JSON.parse(fs.readFileSync('vercel.json','utf8')).rewrites){
  if(!/^\/insights\/[a-z0-9_-]+\/[a-z0-9_-]+$/i.test(source)||!/^\/[\w./-]+\.html$/.test(destination))continue;
  const html=fs.readFileSync(destination.slice(1),'utf8');
  if(/noindex|data-draft|<meta[^>]+content=["']none["']/i.test(html))continue;
  const text=searchText(html);
  (blogIndex[source]??=[]).push(text);
}
fs.writeFileSync('blog-search-index.json',JSON.stringify(blogIndex)+'\n');

// Rebuild the featured / recent stories from the ordered published blog cards.
require('./blog-home.cjs').rebuildBlogHome();

/* Install the same consent-gated analytics on all published canonical pages. */
const trackedFiles=new Set();
for(const {source,destination} of JSON.parse(fs.readFileSync('vercel.json','utf8')).rewrites){
  if(!/^\/(?:home-value|find-my-home|notary|insights(?:\/[a-z0-9_-]+)*)?$/.test(source)||!/^\/[\w./-]+\.html$/.test(destination))continue;
  const file=destination.slice(1);
  if(trackedFiles.has(file))continue;
  const html=fs.readFileSync(file,'utf8');
  if(/noindex|data-draft|<meta[^>]+content=["']none["']/i.test(html))continue;
  if(!html.includes('src="/analytics.js"')){
    if(!/<\/head>/i.test(html))throw Error('Missing head: '+file);
    fs.writeFileSync(file,html.replace(/<\/head>/i,'<script defer src="/analytics.js" data-route="'+source+'"></script></head>'));
  }
  trackedFiles.add(file);
}

// Generate the same site-wide header on every public blog route.
require('./blog-header.cjs').buildBlogHeader();
