export let accessToken=null;
export function setToken(value){accessToken=value}
export async function api(path,{method='GET',body,token=accessToken}={}) {
 const response=await fetch('/api'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const error=new Error(data.error||'Request failed');error.status=response.status;error.data=data;throw error}
 return data;
}
