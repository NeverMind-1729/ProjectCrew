export let accessToken=null;
export function setToken(value){accessToken=value}
export async function api(path,{method='GET',body,token=accessToken}={}) {
 const isFormData=typeof FormData!=='undefined'&&body instanceof FormData;
 const headers={...(isFormData?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})};
 const response=await fetch('/api'+path,{method,headers,...(body?{body:isFormData?body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const error=new Error(data.error||'Request failed');error.status=response.status;error.data=data;throw error}
 return data;
}
