/* Reuse the built homepage's actual bilingual navigation and its header-only CSS. */
const fs=require('node:fs');
const classes=new Set(['header','wrap','nav','identity','logo-image','identity-divider','name-stack','brand','broker','language-switch','lang-choice','mobile-menu','links','nav-contact','notary-link','blog-link','active','scrolled','open']);
const prefix='clark-site-';
function scope(s){return s.replace(/\.([a-z][\w-]*)\b/gi,(m,c)=>classes.has(c)?'.'+prefix+c:m)}
function headerCSS(css){
  css=css.replace(/\/\*[\s\S]*?\*\//g,'');
  let result='',i=0;
  while(i<css.length){
    const a=css.indexOf('{',i);if(a<0)break;
    const selector=css.slice(i,a).trim();
    let depth=1,b=a+1;
    while(b<css.length&&depth){if(css[b]==='{')depth++;else if(css[b]==='}')depth--;b++}
    if(depth)break;
    const body=css.slice(a+1,b-1);
    if(/^@(media|supports)\b/i.test(selector)){const nested=headerCSS(body);if(nested)result+=selector+'{'+nested+'}\n'}
    else if(!selector.startsWith('@')){
      // Keep only selectors that exclusively target navigation-class elements.
      // Split on commas outside pseudo-function argument lists.
      const pieces=selector.split(/,(?![^()]*\))/).map(x=>x.trim()).filter(Boolean);
      const selected=pieces.filter(p=>{
        const names=[...p.matchAll(/\.([a-z][\w-]*)\b/gi)].map(m=>m[1]);
        return names.length&&names.every(c=>classes.has(c))&&names.some(c=>!['active','scrolled','open'].includes(c));
      });
      if(selected.length)result+=scope(selected.join(','))+'{'+body+'}\n';
    }
    i=b;
  }
  return result;
}
function buildBlogHeader(){
  const en=fs.readFileSync('clark-lee-homepage.html','utf8');
  const ko=fs.readFileSync('clark-lee-homepage.ko.html','utf8');
  const css=[...en.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>headerCSS(m[1])).join('\n');
  const base='.'+prefix+'header{--navy:#162e3d;--ink:#223744;--muted:#53635f;--paper:#fff;--line:#d7ddd7;--font-reading:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","Segoe UI",sans-serif;--font-editorial:Georgia,"Times New Roman",serif;width:100%;margin:0;padding:0;color:var(--ink);font:15.5px/1.8 var(--font-reading);letter-spacing:0;box-sizing:border-box}.clark-site-header *{box-sizing:border-box}.clark-site-header a{text-decoration:none;color:inherit}.clark-site-header a:hover{text-decoration:none}.clark-site-header img{display:block;box-shadow:none;height:auto;max-width:100%}.clark-site-header button{font:inherit;cursor:pointer}.clark-site-header a:focus-visible,.clark-site-header button:focus-visible{outline:2px solid #a2885a;outline-offset:3px}.clark-site-header .clark-site-language-switch a{display:block;text-decoration:none}.clark-site-header .clark-site-nav-contact{color:white}.clark-site-header .clark-site-nav-contact:hover{color:var(--navy)}';
  const tail='\n.clark-site-header .clark-site-nav-contact{color:#fff}.clark-site-header .clark-site-nav-contact:hover{color:var(--navy)}.clark-site-header .clark-site-lang-choice[aria-pressed=true]{color:white}.clark-site-header .clark-site-lang-choice[aria-pressed=false]{color:var(--muted)}html{scroll-padding-top:122px}@media(max-width:1000px){html{scroll-padding-top:120px}.clark-site-header .clark-site-links .clark-site-nav-contact,.clark-site-header .clark-site-links .clark-site-nav-contact:hover{color:#173c35}}';
  fs.writeFileSync('blog-site-header.css',base+'\n'+css+tail+'\n');
  const rewrites=JSON.parse(fs.readFileSync('vercel.json','utf8')).rewrites, seen=new Set();
  for(const {source,destination} of rewrites){
    if(!/^\/insights(?:\/[a-z0-9_-]+)*$/.test(source)||!/^\/[\w./-]+\.html$/.test(destination))continue;
    const file=destination.slice(1);if(seen.has(file))continue;seen.add(file);
    let html=fs.readFileSync(file,'utf8');if(/noindex|data-draft|<meta[^>]+content=["']none["']/i.test(html))continue;
    const lang=/<html\b[^>]*\blang=["']ko["']/i.test(html)?'ko':'en';
    const home=lang==='ko'?ko:en;
    let header=home.match(/<header class="header">[\s\S]*?<\/header>/i)?.[0];if(!header)throw Error('Missing homepage header');
    header=header.replace('<header class="header">','<div class="header" role="banner" id="clark-site-header">').replace('</header>','</div>')
      .replace(/<nav\b([^>]*)>/i,'<div role="navigation"$1>').replace('</nav>','</div>')
      .replace(/class="([^"]+)"/g,(_,c)=>'class="'+c.split(/\s+/).map(x=>classes.has(x)?prefix+x:x).join(' ')+'"')
      .replace(/\s+id="navigation"/,' id="clark-site-navigation"').replace('aria-controls="navigation"','aria-controls="clark-site-navigation"')
      .replace(/src="images\//g,'src="/images/')
      .replace(/href="([^"]+)"/g,(all,href)=>{
        if(href.startsWith('#'))return 'href="/?lang='+lang+href+'"';
        if(/^(?:https:\/\/www\.realagentclark\.com)?\/insights(?:\?.*)?$/.test(href))return 'href="/insights?lang='+lang+'"';
        if(/^\/notary(?:\?.*)?$/.test(href))return 'href="/notary?lang='+lang+'"';
        return all;
      })
      .replace(/<button\b([^>]*class="clark-site-lang-choice"[^>]*)>([\s\S]*?)<\/button>/g,(all,attr,label)=>{
        const target=attr.match(/data-language="(en|ko)"/)?.[1];if(!target)throw Error('Missing language');
        return '<a class="clark-site-lang-choice" data-language="'+target+'" lang="'+target+'" aria-pressed="'+(target===lang)+'"'+(target===lang?' aria-current="page"':'')+' href="'+source+'?lang='+target+'">'+label+'</a>';
      }).replace(/<button\b[^>]*class="clark-site-mobile-menu"[^>]*>[\s\S]*?<\/button>/,'');
    // Deduplicate navigation destinations if the build was run on an already-built homepage.
    const navStart=header.indexOf('<div role="navigation"');
    if(navStart>=0){
      const seenHref=new Set();
      header=header.slice(0,navStart)+header.slice(navStart).replace(/<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/g,(a,href)=>{if(seenHref.has(href))return '';seenHref.add(href);return a;});
    }
    // Preserve the blog's own article, menu, search and footer.
    if(!/<header\b[\s\S]*?<\/header>/i.test(html)&&!html.includes('id="clark-site-header"'))throw Error('Missing blog header: '+file);
    if(!html.includes('id="clark-site-header"'))html=html.replace(/<header\b[\s\S]*?<\/header>/i,header);
    if(!html.includes('/blog-site-header.css'))html=html.replace('</head>','<link rel="stylesheet" href="/blog-site-header.css"><script defer src="/blog-site-header.js"></script></head>');
    fs.writeFileSync(file,html);
  }
}
module.exports={buildBlogHeader};
