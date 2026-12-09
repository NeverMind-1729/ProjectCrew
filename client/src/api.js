export let accessToken=null;
let onTokenRefreshed=null;
let onSessionInvalid=null;
let refreshPromise=null;

export function setToken(value){
 accessToken=value;
}

export function configureAuthHandlers({onRefresh,onExpired}={}){
 onTokenRefreshed=typeof onRefresh==='function'?onRefresh:null;
 onSessionInvalid=typeof onExpired==='function'?onExpired:null;
}

async function performCookieRefresh(){
 if(!refreshPromise){
  refreshPromise=(async()=>{
   try{
    const res=await fetch('/api/auth/refresh',{
     method:'POST',
     credentials:'include',
     headers:{
      'Content-Type':'application/json',
      'X-Requested-With':'ProjectCrew'
     },
     body:JSON.stringify({})
    });
    if(!res.ok){
     if(onSessionInvalid)onSessionInvalid();
     return null;
    }
    const data=await res.json().catch(()=>null);
    if(data?.token){
     accessToken=data.token;
     if(onTokenRefreshed)onTokenRefreshed(data);
     return data.token;
    }
    if(onSessionInvalid)onSessionInvalid();
    return null;
   }catch{
    return null;
   }finally{
    refreshPromise=null;
   }
  })();
 }
 return refreshPromise;
}

export async function api(path,{method='GET',body,token=accessToken,skipAuthRetry=false}={}){
 const execute=async activeToken=>{
  const isFormData=typeof FormData!=='undefined'&&body instanceof FormData;
  const headers={
   ...(isFormData?{}:{'Content-Type':'application/json'}),
   'X-Requested-With':'ProjectCrew',
   ...(activeToken?{Authorization:'Bearer '+activeToken}:{})
  };
  return fetch('/api'+path,{
   method,
   credentials:'include',
   headers,
   ...(body?{body:isFormData?body:JSON.stringify(body)}:{})
  });
 };

 let response=await execute(token);
 const isAuthPath=path.startsWith('/auth/');
 if(response.status===401&&!skipAuthRetry&&!isAuthPath&&token){
  const freshToken=await performCookieRefresh();
  if(freshToken){
   response=await execute(freshToken);
  }
 }
 const data=await response.json().catch(()=>({}));
 if(!response.ok){
  const error=new Error(data.error||'Request failed');
  error.status=response.status;
  error.data=data;
  throw error;
 }
 return data;
}

