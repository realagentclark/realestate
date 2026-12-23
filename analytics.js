/* Optional, privacy-conscious GA4 measurement for public pages only. */
(() => {
  'use strict';
  if (!['www.realagentclark.com','realagentclark.com'].includes(location.hostname)) return;
  const id = 'G-4CP7VH1306', key = 'clark.analytics.v1', route = document.currentScript.dataset.route;
  const disable = 'ga-disable-' + id;
  let choice = '', started = false;
  try { choice = localStorage.getItem(key) || ''; } catch {}
  window[disable] = choice !== 'yes';
  const korean = () => document.documentElement.lang === 'ko';
  const page = () => 'https://www.realagentclark.com' + route + (korean() ? '?lang=ko' : '');
  const ref = () => { try { return new URL(document.referrer).origin; } catch { return ''; } };
  function begin() {
    if (started || choice !== 'yes') return;
    started = true;
    window[disable] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function() { window.dataLayer.push(arguments); };
    gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js',new Date());
    gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:page(),page_referrer:ref()});
    gtag('event','page_view',{page_location:page(),page_referrer:ref(),page_title:document.title});
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }
  window.clarkAnalytics = {lead(type) {
    if (choice === 'yes' && started && ['buyer','seller','notary','contact'].includes(type)) {
      gtag('event','generate_lead',{lead_type:type,page_location:page(),page_referrer:ref(),page_title:document.title});
    }
  }};
  function init() {
    const style = document.createElement('style');
    style.textContent = `#clark-analytics-settings{display:block;text-align:center;padding:12px 16px;background:#f7f6f1;color:#25443d;font:13px/1.6 system-ui,sans-serif}
#clark-analytics-settings button{background:none;border:0;color:inherit;text-decoration:underline;cursor:pointer;padding:4px 8px;font:inherit}
#clark-analytics-panel{box-sizing:border-box;position:fixed;z-index:10000;bottom:14px;right:14px;max-width:calc(100% - 28px);width:400px;padding:18px 20px;background:#fffdf8;border:1px solid #d3d7cf;border-radius:12px;box-shadow:0 6px 30px #18342c26;color:#18342c;font:13px/1.65 system-ui,sans-serif;text-align:left}
#clark-analytics-panel[hidden]{display:none!important}#clark-analytics-panel p{margin:5px 0 12px;color:#30463e;font:inherit}#clark-analytics-panel a{color:#25443d;text-decoration:underline}#clark-analytics-panel strong{font-size:15px}#clark-analytics-panel .clark-choices{display:flex;flex-wrap:wrap;gap:8px}
#clark-analytics-panel button{border:1px solid #34534a;background:#fffdf8;color:#25443d;border-radius:5px;padding:8px 13px;font:600 13px/1.5 system-ui,sans-serif;cursor:pointer;min-height:40px}#clark-analytics-panel button:focus-visible,#clark-analytics-settings button:focus-visible{outline:2px solid #9c763a;outline-offset:3px}`;
    document.head.append(style);
    const footer = document.createElement('div');
    footer.id='clark-analytics-settings';
    const settings = document.createElement('button');
    settings.type='button'; settings.setAttribute('aria-controls','clark-analytics-panel');
    footer.append(settings); document.body.append(footer);
    if (navigator.globalPrivacyControl === true) { choice='no'; window[disable]=true; }
    const panel = document.createElement('section');
    panel.id='clark-analytics-panel';panel.setAttribute('aria-labelledby','clark-analytics-title');
    panel.innerHTML='<strong id="clark-analytics-title"></strong><p id="clark-analytics-copy"></p><p><a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer" id="clark-analytics-google"></a></p><div class="clark-choices"><button type="button" id="clark-analytics-no"></button><button type="button" id="clark-analytics-yes"></button></div>';
    document.body.append(panel);
    const title=panel.querySelector('strong'), copy=panel.querySelector('#clark-analytics-copy'), google=panel.querySelector('a'), no=panel.querySelector('#clark-analytics-no'), yes=panel.querySelector('#clark-analytics-yes');
    function translate() {
      const ko=korean();
      settings.textContent=ko?'개인정보 · 분석 설정':'Privacy & analytics settings';
      title.textContent=ko?'방문 분석 설정':'Website analytics';
      copy.textContent=ko?'사이트 개선을 위해 선택적으로 Google Analytics 쿠키를 사용하여 방문 페이지, 유입 경로, 이용 기기 및 문의 완료 여부를 측정합니다. 신청서의 이름, 연락처, 주소와 문의 내용은 전송하지 않습니다. 언제든 하단 설정에서 변경할 수 있습니다.':'With your permission, we use Google Analytics cookies to understand page visits, traffic sources, device usage and successful inquiries. Names, contact details, addresses and inquiry contents are not sent. You can change your choice at the bottom of any page.';
      google.textContent=ko?'Google의 데이터 처리 방식':'How Google uses data';
      no.textContent=ko?'거부':'Decline'; yes.textContent=ko?'허용':'Allow';
      if(navigator.globalPrivacyControl===true) yes.disabled=true;
    }
    function setChoice(value) {
      if (value==='yes' && navigator.globalPrivacyControl===true) return;
      choice=value;
      try {localStorage.setItem(key,value);} catch {}
      window[disable]=value!=='yes';
      if(value==='yes') {
        if(started) gtag('consent','update',{analytics_storage:'granted'});
        else begin();
      } else {
        if(started) gtag('consent','update',{analytics_storage:'denied'});
        document.cookie.split(';').map(x=>x.trim().split('=')[0]).filter(x=>/^_ga(?:_|$)/.test(x)).forEach(name=>{
          document.cookie=name+'=; Max-Age=0; Path=/';
          document.cookie=name+'=; Max-Age=0; Path=/; Domain=realagentclark.com';
        });
      }
      panel.hidden=true; settings.setAttribute('aria-expanded','false');
    }
    settings.addEventListener('click',()=>{panel.hidden=!panel.hidden;settings.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)no.focus();});
    no.addEventListener('click',()=>setChoice('no'));yes.addEventListener('click',()=>setChoice('yes'));
    translate(); panel.hidden=['yes','no'].includes(choice);settings.setAttribute('aria-expanded',String(!panel.hidden));
    new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    begin();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
