const HAR_ORIGIN='https://har-academic-replay-woosh-261201.woosh0901.chatgpt.site';
let memoryPending=null;
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(sender.id!==chrome.runtime.id)return;
 if(message?.type==='HAR_QUEUE'){
  if(sender.tab||!sender.url?.startsWith(chrome.runtime.getURL('popup.html')))return;
  (async()=>{try{const packet=message.packet;if(!packet||packet.schema!=='har.school.capture'||JSON.stringify(packet).length>2e6)throw Error('자료 형식을 확인해 주세요.');memoryPending={packet,expires:Date.now()+300000};const queued=memoryPending;setTimeout(()=>{if(memoryPending===queued)memoryPending=null;},300000);await chrome.tabs.create({url:HAR_ORIGIN+'/#connect'});respond({ok:true});}catch(e){respond({ok:false,error:e.message});}})();return true;
 }
 if(message?.type==='HAR_CLAIM'){
  let allowed=false;try{allowed=new URL(sender.tab?.url||'').origin===HAR_ORIGIN;}catch{}if(!allowed)return;
  const pending=memoryPending;memoryPending=null;respond(pending&&pending.expires>Date.now()?{ok:true,packet:pending.packet}:{ok:true,packet:null});return;
 }
});
