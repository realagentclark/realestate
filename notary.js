(() => {
  const form = document.querySelector('#request')
  const fields = form.elements
  const send = form.querySelector('[type=submit]')
  const status = document.getElementById('status')
  const received = document.getElementById('received')
  const choices = document.querySelectorAll('[data-language]')
  let requestId, language, message = '', manualChoice = false
  const messages = {
    sending: ['Sending…', '문의 내용을 보내고 있습니다.'],
    invalid: ['Please check your information and the preferred date.', '입력하신 정보와 희망 날짜를 확인해 주세요.'],
    failed: ['We couldn’t confirm receipt. Please call 571-363-0411.', '접수를 확인할 수 없습니다. 571-363-0411로 연락해 주세요.'],
    limited: ['Please try again later or call 571-363-0411.', '잠시 후 다시 시도하거나 571-363-0411로 연락해 주세요.']
  }
  function show(key) {
    message = key
    status.textContent = key ? messages[key][language === 'ko' ? 1 : 0] : ''
  }
  function initialLanguage() {
    let value = new URLSearchParams(location.search).get('lang')
    if (['en','ko'].includes(value)) return value
    try { value = localStorage.getItem('lang') } catch {}
    if (['en','ko'].includes(value)) return value
    return /^ko\b/i.test(navigator.language) ? 'ko' : 'en'
  }
  function setLanguage(lang, save) {
    language = lang
    document.documentElement.lang = lang
    for (const el of document.querySelectorAll('[data-ko][data-en]')) el.textContent = el.dataset[lang]
    for (const el of choices) el.setAttribute('aria-pressed', el.dataset.language === lang)
    for (const link of document.querySelectorAll('[data-home]')) link.search = '?lang=' + lang
    if (!manualChoice) fields.preferredLanguage.value = lang
    if (save) {
      try { localStorage.setItem('lang', lang) } catch {}
    }
    pageLanguage(lang, save)
    for (const el of form.querySelectorAll('input')) el.setCustomValidity('')
    show(message)
  }
  choices.forEach(el => el.addEventListener('click', () => setLanguage(el.dataset.language, true)))
  fields.preferredLanguage.addEventListener('change', () => { manualChoice = true })
  const today = () => new Date().toLocaleDateString('sv-SE', {timeZone:'America/New_York'})
  fields.preferredDate.min = today()
  setLanguage(initialLanguage(), false)
  form.addEventListener('input', e => {
    e.target.setCustomValidity('')
    if (!send.disabled) show('')
  })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    if (send.disabled || form.hidden) return
    const tr = (en, ko) => language === 'ko' ? ko : en
    const d = Object.fromEntries(new FormData(form))
    fields.preferredDate.min = today()
    if (!d.fullName.trim()) fields.fullName.setCustomValidity(tr('Please enter your name.', '성함을 입력해 주세요.'))
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) fields.email.setCustomValidity(tr('Check your email address.', '이메일을 확인해 주세요.'))
    const phone = d.phone.trim()
    if (phone && (!/^[+()\d. -]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g,'')))) {
      fields.phone.setCustomValidity(tr('Please check the phone number.', '전화번호를 확인해 주세요.'))
    }
    if (!form.reportValidity()) return
    send.disabled = true
    show('sending')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 25000)
    try {
      requestId ||= crypto.randomUUID()
      const response = await fetch('/api/leads', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'create', id:requestId, data:{...d,type:'notary'}}),
        signal:controller.signal
      })
      if (!response.ok) {
        show(response.status === 400 ? 'invalid' : response.status === 429 ? 'limited' : 'failed')
        return
      }
      if (!(await response.json()).ok) throw Error('Unconfirmed')
      window.clarkAnalytics?.lead('notary')
      form.reset()
      form.hidden = true
      received.hidden = false
      received.focus({preventScroll:true})
      received.scrollIntoView({block:'center'})
    } catch { show('failed') }
    finally { clearTimeout(timer); send.disabled = false }
  })
  form.hidden = false
})()
