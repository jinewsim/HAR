(()=>{const origin='https://har-academic-replay-woosh-261201.woosh0901.chatgpt.site';if(location.origin!==origin)return;let claiming=false,claimed=false;
 async function claim(){if(claiming||claimed)return;claiming=true;try{const response=await chrome.runtime.sendMessage({type:'HAR_CLAIM'});claimed=true;if(response?.packet)window.postMessage({channel:'HAR_SCHOOL_IMPORT_V1',packet:response.packet},origin);window.postMessage({channel:'HAR_SCHOOL_HELPER_STATUS',installed:true},origin);}finally{claiming=false;}}
 window.addEventListener('message',event=>{if(event.source===window&&event.origin===origin&&event.data?.channel==='HAR_SCHOOL_APP_READY')claim();});
 window.postMessage({channel:'HAR_SCHOOL_HELPER_READY'},origin);
})();
