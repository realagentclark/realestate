const source=process.env.NOTION_DATA_SOURCE_ID||'43bd3bc1-d9df-81e5-afb1-000b542f0942'
const rich=value=>({rich_text:value?[{type:'text',text:{content:String(value)}}]:[]})
function mapLead({id,created,data:d}){
 const buyer=d.type==='buyer'
 const fields={
 '고객명':{title:[{type:'text',text:{content:d.fullName}}]},
 '신청 유형':{select:{name:d.type==='notary'?'공증 문의':buyer?'매물 찾기':'시세 분석'}},
 '접수일':{date:{start:new Date(created).toISOString()}},
 '진행 상태':{select:{name:'신규'}},
 '이메일':{email:d.email},'전화번호':{phone_number:d.phone||null},
 '상담 언어':{select:{name:d.preferredLanguage==='ko'?'한국어':'English'}},
 '주택 유형':rich(({Any:'무관',Detached:'단독주택',Townhome:'타운하우스',Condo:'콘도',Other:'기타',Unknown:'미정'})[d.kind]),
 '거래 시기':rich(({exploring:'알아보는 중',soon:'한 달 이내',quarter:'1~3개월',later:'3개월 이후'})[d.timing]),
 '연락 동의':{checkbox:d.consent===true},'매물 알림 신청':{checkbox:buyer&&d.alerts===true},
 '요청 사항':rich(d.notes),'유입 경로':rich(d.source||'Website'),'접수 ID':rich(id)}
 if(d.type==='notary'){
   delete fields['주택 유형']
   delete fields['거래 시기']
   return fields
 }
 if(buyer)Object.assign(fields,{
 '희망 지역':rich(d.areas),'최소 예산':{number:d.low?Number(d.low):null},'최대 예산':{number:d.high?Number(d.high):null},
 '침실':rich(d.beds==='Any'?'무관':d.beds),'욕실':rich(d.baths==='Any'?'무관':d.baths)})
 else fields['주택 주소']=rich([d.address,d.city,d.zip].join(', '))
 return fields
}
async function post(path,data){
 const r=await fetch('https://api.notion.com/v1/'+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
 headers:{Authorization:'Bearer '+process.env.NOTION_TOKEN,'Notion-Version':'2025-09-03','Content-Type':'application/json'},
 body:JSON.stringify(data)})
 if(!r.ok)throw Error('Notion '+r.status)
 return r.json()
}
async function sync(q,id){
 const [lead]=await q("UPDATE private_crm.cl_leads SET notion_attempt=now() WHERE id=$1 AND notion_id IS NULL AND (notion_attempt IS NULL OR notion_attempt < now()-interval '60 seconds') RETURNING id,data,created",[id])
 if(!lead||!process.env.NOTION_TOKEN)return
 const result=await post('data_sources/'+source+'/query',{filter:{property:'접수 ID',rich_text:{equals:id}},page_size:1})
 if(!Array.isArray(result.results))throw Error('Query failed')
 const page=result.results[0]||await post('pages',{parent:{type:'data_source_id',data_source_id:source},properties:mapLead(lead)})
 if(!/^[0-9a-f-]{36}$/i.test(page.id))throw Error('Missing page ID')
 await q('UPDATE private_crm.cl_leads SET notion_id=$1 WHERE id=$2',[page.id,id])
}
module.exports={sync,mapLead}
