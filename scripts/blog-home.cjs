const fs=require('node:fs');
function renderSpotlight(html,lang){
  const ko=lang==="ko";
  const categories=ko?{buying:"주택 구매",selling:"주택 판매","home-care":"집 관리 팁",neighborhoods:"지역 정보","market-news":"부동산 시장 소식"}:{buying:"Buying",selling:"Selling","home-care":"Home Care",neighborhoods:"Neighborhoods","market-news":"Market News"};
  const list=[...html.matchAll(/<a class="feature"[^>]*data-category="([^"]+)"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m)=>{
    const img=m[3].match(/<img\b[^>]*>/)?.[0]||"";
    const src=img.match(/\bsrc="([^"]+)"/)?.[1]||"";
    const alt=img.match(/\balt="([^"]*)"/)?.[1]||"";
    const title=(m[3].match(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/)?.[1]||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    const desc=(m[3].match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1]||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    return {category:m[1],href:m[2],src,alt,title,desc};
  }).filter(x=>x.src&&x.title);
  if(!list.length)return "";
  const lead=list[0],recent=list.slice(1,5);
  const label=(x)=>categories[x.category]||x.category;
  const link=(x,i)=>`<a class="recent-story" href="${x.href}"><img src="${x.src}" alt="" width="144" height="96" ${i===0?'loading="eager"':'loading="lazy"'}><div><span class="story-category">${label(x)}</span><h3>${x.title}</h3></div></a>`;
  return `<div class="blog-spotlight" id="blog-spotlight"><div class="featured-column"><h2 class="editorial-heading">${ko?"메인 게시물":"Featured Story"}</h2><a class="lead-story" href="${lead.href}"><div class="lead-media"><img src="${lead.src}" alt="${lead.alt}" width="1200" height="800" fetchpriority="high"></div><div class="lead-copy"><span class="story-category">${label(lead)}</span><h3>${lead.title}</h3><p>${lead.desc}</p><span class="read-link">${ko?"글 읽기":"Read story"} <span aria-hidden="true">→</span></span></div></a></div><div class="recent-column"><div class="recent-heading"><h2 class="editorial-heading">${ko?"최근 게시물":"Recent Stories"}</h2><a class="all-stories-link" href="#all-posts">${ko?"전체 글":"View all"} <span aria-hidden="true">→</span></a></div><div class="recent-list">${recent.map(link).join("")}</div></div></div>`;
}
function rebuildBlogHome(){
  for(const [filename,lang] of [['insights-index.html','en'],['insights-index.ko.html','ko']]){
    if(!fs.existsSync(filename))continue;
    const html=fs.readFileSync(filename,'utf8');
    if(!html.includes('<!-- BLOG_SPOTLIGHT_START -->'))continue;
    const spotlight=renderSpotlight(html,lang);
    fs.writeFileSync(filename,html.replace(/<!-- BLOG_SPOTLIGHT_START -->[\s\S]*?<!-- BLOG_SPOTLIGHT_END -->/, '<!-- BLOG_SPOTLIGHT_START -->'+spotlight+'<!-- BLOG_SPOTLIGHT_END -->'));
  }
}
module.exports={renderSpotlight,rebuildBlogHome};
