import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {api,setToken} from './api.js';
import {ROLE_CATEGORIES,ROLE_ENTRIES} from './roles.js';

const SKILL_LEVELS={
 1:'Beginner',
 2:'Basic',
 3:'Intermediate',
 4:'Advanced',
 5:'Expert'
};

const clampStars=(value,fallback)=>{
 const n=Math.round(Number(value));
 return Number.isFinite(n)&&n>=1&&n<=5?n:fallback;
};

const normalizeSkills=list=>Array.isArray(list)
 ? list.filter(x=>x&&x.role).map(x=>({role:x.role,selfRating:clampStars(x.selfRating,3)}))
 : [];

const normalizeRequirements=list=>Array.isArray(list)
 ? list.filter(x=>x&&x.role).map(x=>({role:x.role,minRating:clampStars(x.minRating,1)}))
 : [];

const normalizeProhibited=list=>Array.isArray(list)
 ? [...new Set(list.map(x=>typeof x==='string'?x.trim():String(x?.role||'').trim()).filter(Boolean))]
 : [];

const normalizePerson=p=>p
 ? {
    ...p,
    skills:normalizeSkills(p.skills),
    requirements:normalizeRequirements(p.requirements),
    optionalRequirements:normalizeRequirements(p.optionalRequirements),
    prohibitedRoles:normalizeProhibited(p.prohibitedRoles)
   }
 : null;

const SEED=[
 {id:'m1',username:'RileyK',about:'I make character and environment models for small games.',rating:4.6,completedProjects:2,skills:[{role:'3D Model Artist',selfRating:4}],requirements:[{role:'Programmer',minRating:3}],optionalRequirements:[{role:'Sound Designer',minRating:2}],prohibitedRoles:[]},
 {id:'m2',username:'AvaM',about:'Indie developer who enjoys cozy, story-rich games.',rating:4.8,completedProjects:5,skills:[{role:'Programmer',selfRating:5}],requirements:[{role:'2D Artist',minRating:3}],optionalRequirements:[{role:'Story Writer',minRating:2}],prohibitedRoles:['Producer']},
 {id:'m3',username:'NoahP',about:'Sound and music for interactive projects.',rating:4.2,completedProjects:0,skills:[{role:'Sound Designer',selfRating:3}],requirements:[{role:'Programmer',minRating:2}],optionalRequirements:[],prohibitedRoles:[]},
 {id:'m4',username:'MinaS',about:'I build 2D worlds and simple animations.',rating:4.9,completedProjects:8,skills:[{role:'2D Artist',selfRating:5},{role:'Animator',selfRating:4}],requirements:[{role:'Programmer',minRating:3}],optionalRequirements:[{role:'UI/UX Designer',minRating:2}],prohibitedRoles:[]},
 {id:'m5',username:'TheoB',about:'Game programmer, learning with every project.',rating:4.2,completedProjects:1,skills:[{role:'Programmer',selfRating:3}],requirements:[{role:'3D Model Artist',minRating:2}],optionalRequirements:[{role:'Animator',minRating:1}],prohibitedRoles:['Human Resources']},
 {id:'m6',username:'SanaV',about:'I create props and 3D environments.',rating:4.7,completedProjects:4,skills:[{role:'3D Model Artist',selfRating:4}],requirements:[{role:'Sound Designer',minRating:3}],optionalRequirements:[],prohibitedRoles:[]},
 {id:'m7',username:'LeeJ',about:'Happy to collaborate on community projects.',rating:4.4,completedProjects:3,skills:[{role:'UI/UX Designer',selfRating:4}],requirements:[{role:'Programmer',minRating:3}],optionalRequirements:[{role:'2D Artist',minRating:2}],prohibitedRoles:[]}
];

const seedInvites=[{id:'sample-invite',senderId:'m2',sender:'AvaM',idea:'A short cozy puzzle game about a little forest library.',source:'suggestion',status:'pending'}];

const roleFits=(need,skills)=>{
 const found=(skills||[]).find(s=>s.role.toLowerCase()===need.role.toLowerCase());
 return Boolean(found&&clampStars(found.selfRating,3)>=clampStars(need.minRating,1));
};
const hasProhibited=(prohibitedRoles,skills)=>{
 if(!prohibitedRoles?.length||!skills?.length)return false;
 const blocked=new Set(prohibitedRoles.map(r=>String(r||'').trim().toLowerCase()).filter(Boolean));
 return skills.some(s=>blocked.has(String(s.role||'').trim().toLowerCase()));
};
const exact=(requirements,skills)=>requirements.length>0&&requirements.every(r=>roleFits(r,skills));
const matches=(requirements,skills)=>requirements.filter(r=>roleFits(r,skills)).length;
const shownRating=p=>p.completedProjects<3?'4.2':Number(p.rating||4.2).toFixed(1);
const activeProject=(u,projects)=>projects.find(p=>p.status==='active'&&p.members.some(m=>m.id===u.id)&&!(p.leftMemberIds||[]).includes(u.id));
const byRating=(a,b)=>Number(shownRating(b))-Number(shownRating(a));
const persist=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const demoUser=()=>({id:'demo-user',username:'JordanD',about:'',rating:4.2,completedProjects:0,skills:[],requirements:[],optionalRequirements:[],prohibitedRoles:[],profileComplete:false});

function StarIcon({filled,size=18}){
 return (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={filled?'star-svg filled':'star-svg'}>
   <path d="M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z"/>
  </svg>
 );
}

function StarRating({value,onChange,roleName,mode='skill'}){
 const [hover,setHover]=useState(0);
 const shown=hover||value;
 const caption=mode==='skill'
  ? `${value} / 5 · ${SKILL_LEVELS[value]}`
  : (value===1?'1★+ · Any level':value===5?'5★ · Expert only':`${value}★+ minimum`);
 return (
  <div className="star-row">
   <span className="star-caption-label">{mode==='skill'?'Self-assessed rating':'Minimum rating'}</span>
   <div className="star-picker" role="radiogroup" aria-label={`${mode==='skill'?'Self-assessed':'Minimum'} rating for ${roleName}`} onMouseLeave={()=>setHover(0)}>
    {[1,2,3,4,5].map(n=>(
     <button
      key={n}
      type="button"
      role="radio"
      aria-checked={value===n}
      aria-label={`${n} ${n===1?'star':'stars'}`}
      className={n<=shown?'star-btn active':'star-btn'}
      onMouseEnter={()=>setHover(n)}
      onClick={()=>onChange(n)}
     >
      <StarIcon filled={n<=shown} size={20}/>
     </button>
    ))}
   </div>
   <span className="star-value">{caption}</span>
  </div>
 );
}

function StarBadge({value,suffix=''}){
 return (
  <span className="star-inline" aria-label={`${value} out of 5 stars`}>
   {[1,2,3,4,5].map(n=><StarIcon key={n} filled={n<=value} size={12}/>)}
   <em>{value}/5{suffix}</em>
  </span>
 );
}

function HighlightText({text,query}){
 const clean=query.trim();
 if(!clean)return text;
 const lower=text.toLowerCase();
 const needle=clean.toLowerCase();
 const idx=lower.indexOf(needle);
 if(idx===-1)return text;
 return (
  <>
   {text.slice(0,idx)}
   <mark className="role-option-mark">{text.slice(idx,idx+needle.length)}</mark>
   {text.slice(idx+needle.length)}
  </>
 );
}

function RoleSearchPicker({
 onSelect,
 selectedRoles=[],
 blockedRoles=[],
 placeholder='Search roles to add...',
 variant='default',
 ariaLabel='Search roles'
}){
 const [query,setQuery]=useState('');
 const [open,setOpen]=useState(false);
 const [activeIndex,setActiveIndex]=useState(0);
 const wrapRef=useRef(null);
 const inputRef=useRef(null);
 const listRef=useRef(null);
 const listId=useId();

 const selectedSet=useMemo(
  ()=>new Set(selectedRoles.map(r=>String(r||'').toLowerCase())),
  [selectedRoles]
 );
 const blockedSet=useMemo(
  ()=>new Set(blockedRoles.map(r=>String(r||'').toLowerCase())),
  [blockedRoles]
 );

 const availableEntries=useMemo(
  ()=>ROLE_ENTRIES.filter(e=>{
   const key=e.role.toLowerCase();
   return !selectedSet.has(key)&&!blockedSet.has(key);
  }),
  [selectedSet,blockedSet]
 );

 const filteredEntries=useMemo(()=>{
  const raw=query.trim().toLowerCase();
  if(!raw)return availableEntries;
  const tokens=raw.split(/\s+/).filter(Boolean);
  const scored=[];
  for(const entry of availableEntries){
   const roleLower=entry.role.toLowerCase();
   const catLower=entry.category.toLowerCase();
   const combined=`${roleLower} ${catLower}`;
   if(!tokens.every(t=>combined.includes(t)))continue;
   let rank=4;
   if(roleLower===raw)rank=0;
   else if(roleLower.startsWith(raw))rank=1;
   else if(roleLower.includes(raw))rank=2;
   else if(catLower.includes(raw))rank=3;
   scored.push({entry,rank});
  }
  scored.sort((a,b)=>a.rank-b.rank||a.entry.role.localeCompare(b.entry.role));
  return scored.map(s=>s.entry);
 },[availableEntries,query]);

 const groupedAvailable=useMemo(()=>{
  if(query.trim())return null;
  const out=[];
  let cursor=0;
  for(const group of ROLE_CATEGORIES){
   const items=group.roles.filter(r=>{
    const key=r.toLowerCase();
    return !selectedSet.has(key)&&!blockedSet.has(key);
   });
   if(items.length){
    out.push({
     category:group.category,
     items:items.map(role=>({role,category:group.category,index:cursor++}))
    });
   }
  }
  return out;
 },[query,selectedSet,blockedSet]);

 const duplicateReason=useMemo(()=>{
  const raw=query.trim().toLowerCase();
  if(!raw||filteredEntries.length>0)return '';
  const exactEntry=ROLE_ENTRIES.find(e=>e.role.toLowerCase()===raw);
  if(!exactEntry)return '';
  if(selectedSet.has(raw))return `"${exactEntry.role}" is already added in this section.`;
  if(blockedSet.has(raw))return `"${exactEntry.role}" is already used in another Looking for section.`;
  return '';
 },[query,filteredEntries.length,selectedSet,blockedSet]);

 useEffect(()=>{
  setActiveIndex(0);
 },[query,open]);

 useEffect(()=>{
  if(!open)return;
  const onOutside=e=>{
   if(wrapRef.current&&!wrapRef.current.contains(e.target)){
    setOpen(false);
   }
  };
  document.addEventListener('mousedown',onOutside);
  return ()=>document.removeEventListener('mousedown',onOutside);
 },[open]);

 useEffect(()=>{
  if(!open||!listRef.current)return;
  const activeEl=listRef.current.querySelector(`[data-role-idx="${activeIndex}"]`);
  if(activeEl&&typeof activeEl.scrollIntoView==='function'){
   activeEl.scrollIntoView({block:'nearest'});
  }
 },[activeIndex,open]);

 const choose=role=>{
  onSelect(role);
  setQuery('');
  setActiveIndex(0);
  setOpen(false);
 };

 const onKeyDown=e=>{
  if(e.key==='ArrowDown'){
   e.preventDefault();
   if(!open){setOpen(true);return;}
   if(filteredEntries.length){
    setActiveIndex(i=>(i+1)%filteredEntries.length);
   }
  }else if(e.key==='ArrowUp'){
   e.preventDefault();
   if(!open){setOpen(true);return;}
   if(filteredEntries.length){
    setActiveIndex(i=>(i-1+filteredEntries.length)%filteredEntries.length);
   }
  }else if(e.key==='Enter'){
   if(open&&filteredEntries.length){
    e.preventDefault();
    const target=filteredEntries[activeIndex]||filteredEntries[0];
    if(target)choose(target.role);
   }
  }else if(e.key==='Escape'){
   if(open){
    e.preventDefault();
    setOpen(false);
   }
  }
 };

 const hasQuery=Boolean(query.trim());
 const activeOptionId=open&&filteredEntries[activeIndex]?`${listId}-opt-${activeIndex}`:undefined;

 return (
  <div className={variant==='prohibited'?'role-picker role-picker-prohibited':'role-picker'} ref={wrapRef}>
   <div className="role-search-wrap">
    <svg className="role-search-icon" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
     <circle cx="11" cy="11" r="7.5" fill="none" stroke="currentColor" strokeWidth="2"/>
     <path d="M20 20l-3.8-3.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    </svg>
    <input
     ref={inputRef}
     type="text"
     role="combobox"
     aria-label={ariaLabel}
     aria-expanded={open}
     aria-controls={listId}
     aria-activedescendant={activeOptionId}
     aria-autocomplete="list"
     autoComplete="off"
     className="role-search-input"
     value={query}
     placeholder={availableEntries.length?placeholder:'All roles have been assigned'}
     disabled={availableEntries.length===0&&!hasQuery}
     onFocus={()=>setOpen(true)}
     onChange={e=>{
      setQuery(e.target.value);
      if(!open)setOpen(true);
     }}
     onKeyDown={onKeyDown}
    />
    {hasQuery?(
     <button
      type="button"
      className="role-search-clear"
      aria-label="Clear role search"
      onMouseDown={e=>e.preventDefault()}
      onClick={()=>{
       setQuery('');
       setOpen(true);
       inputRef.current?.focus();
      }}
     >
      ×
     </button>
    ):(
     <span className="role-search-count" aria-hidden="true">{availableEntries.length}</span>
    )}
   </div>
   {open&&(
    <div className="role-dropdown" id={listId} role="listbox" aria-label={ariaLabel} ref={listRef}>
     <div className="role-dropdown-meta">
      {hasQuery
       ? `${filteredEntries.length} matching ${filteredEntries.length===1?'role':'roles'}`
       : `${availableEntries.length} roles · type to filter by role or category`}
     </div>
     {filteredEntries.length===0?(
      <div className="role-option-empty">
       {duplicateReason||`No available roles match "${query.trim()}".`}
      </div>
     ):groupedAvailable?(
      groupedAvailable.map(group=>(
       <div key={group.category} className="role-group">
        <div className="role-group-label">{group.category}</div>
        {group.items.map(item=>(
         <button
          key={item.role}
          id={`${listId}-opt-${item.index}`}
          data-role-idx={item.index}
          type="button"
          role="option"
          aria-selected={item.index===activeIndex}
          className={item.index===activeIndex?'role-option active':'role-option'}
          onMouseEnter={()=>setActiveIndex(item.index)}
          onMouseDown={e=>{e.preventDefault();choose(item.role);}}
         >
          <span className="role-option-name">{item.role}</span>
          <span className="role-option-add">{variant==='prohibited'?'Prohibit':'+ Add'}</span>
         </button>
        ))}
       </div>
      ))
     ):(
      filteredEntries.map((entry,idx)=>(
       <button
        key={entry.role}
        id={`${listId}-opt-${idx}`}
        data-role-idx={idx}
        type="button"
        role="option"
        aria-selected={idx===activeIndex}
        className={idx===activeIndex?'role-option active':'role-option'}
        onMouseEnter={()=>setActiveIndex(idx)}
        onMouseDown={e=>{e.preventDefault();choose(entry.role);}}
       >
        <span className="role-option-name">
         <HighlightText text={entry.role} query={query}/>
        </span>
        <span className="role-option-right">
         <span className="role-option-cat">{entry.category}</span>
         <span className="role-option-add">{variant==='prohibited'?'Prohibit':'+ Add'}</span>
        </span>
       </button>
      ))
     )}
    </div>
   )}
  </div>
 );
}

function RoleRows({value,onChange,label,hint,mode='skill',blockedRoles=[],compact=false}){
 const ratingKey=mode==='skill'?'selfRating':'minRating';
 const defaultStars=mode==='skill'?3:1;
 const selectedNames=value.map(v=>v.role);
 const update=(i,stars)=>onChange(value.map((x,n)=>n===i?{...x,[ratingKey]:stars}:x));
 const placeholder=mode==='skill'
  ? 'Search roles you do (e.g. Animator, Backend, Audio)...'
  : `Search ${label.toLowerCase()} (e.g. Programmer, 3D, Design)...`;
 return (
  <div className={compact?'role-subeditor':'role-editor'}>
   {compact?<h4>{label}</h4>:<h3>{label}</h3>}
   <p className="muted">{hint}</p>
   {value.map((item,i)=>(
    <div className="role-row" key={item.role}>
     <div className="role-row-head">
      <b>{item.role}</b>
      <button type="button" className="textbtn" onClick={()=>onChange(value.filter((_,n)=>n!==i))}>Remove</button>
     </div>
     <StarRating
      value={clampStars(item[ratingKey],defaultStars)}
      onChange={stars=>update(i,stars)}
      roleName={item.role}
      mode={mode}
     />
    </div>
   ))}
   <RoleSearchPicker
    selectedRoles={selectedNames}
    blockedRoles={blockedRoles}
    placeholder={placeholder}
    ariaLabel={`Search ${label}`}
    onSelect={role=>onChange([...value,{role,[ratingKey]:defaultStars}])}
   />
  </div>
 );
}

function ProhibitedRoleRows({value,onChange,blockedRoles=[]}){
 return (
  <div className="role-subeditor prohibited-subeditor">
   <h4>Prohibited roles</h4>
   <p className="muted">Exclude anyone who has these roles, regardless of their skill level.</p>
   {value.length>0&&(
    <div className="prohibited-list">
     {value.map(role=>(
      <div className="prohibited-chip" key={role}>
       <span>{role}</span>
       <button type="button" className="chip-remove" aria-label={`Remove prohibited role ${role}`} onClick={()=>onChange(value.filter(r=>r!==role))}>Remove</button>
      </div>
     ))}
    </div>
   )}
   <RoleSearchPicker
    selectedRoles={value}
    blockedRoles={blockedRoles}
    variant="prohibited"
    placeholder="Search roles to prohibit (e.g. Producer, HR, Web3)..."
    ariaLabel="Search prohibited roles"
    onSelect={role=>onChange([...value,role])}
   />
  </div>
 );
}

function LookingForEditor({
 required,
 optional,
 prohibited,
 onRequiredChange,
 onOptionalChange,
 onProhibitedChange,
 title='Looking for',
 subtitle='Set required teammate roles, optional nice-to-have roles, and roles you want to exclude.'
}){
 const reqNames=required.map(r=>r.role);
 const optNames=optional.map(r=>r.role);
 return (
  <div className="looking-for-group">
   <div className="looking-for-head">
    <h3>{title}</h3>
    <p className="muted">{subtitle}</p>
   </div>
   <RoleRows
    compact
    value={required}
    onChange={onRequiredChange}
    blockedRoles={[...optNames,...prohibited]}
    label="Required roles"
    hint="Must-have roles and the minimum 1 to 5 star rating required."
    mode="requirement"
   />
   <RoleRows
    compact
    value={optional}
    onChange={onOptionalChange}
    blockedRoles={[...reqNames,...prohibited]}
    label="Optional roles"
    hint="Nice-to-have roles with the same 1 to 5 star minimum rating. Matching these ranks higher."
    mode="requirement"
   />
   <ProhibitedRoleRows
    value={prohibited}
    onChange={onProhibitedChange}
    blockedRoles={[...reqNames,...optNames]}
   />
  </div>
 );
}

function PersonCard({person,onOpen,onInvite,matched,total,optionalMatched,optionalTotal}){
 return (
  <article className="person-card">
   <button className="person-main" onClick={()=>onOpen(person)}>
    <span className="person-avatar">{person.username.slice(0,2).toUpperCase()}</span>
    <span className="person-copy">
     <strong>{person.username}</strong>
     <small>{person.skills.map(s=>s.role).join('  |  ')}</small>
     <span className="tags">
      {person.skills.map(s=>(
       <i className="tag role-star-tag" key={s.role}>
        {s.role} <StarIcon filled size={11}/> {clampStars(s.selfRating,3)}/5
       </i>
      ))}
     </span>
    </span>
    <span className="ratingbox">
     <b>Rating: {shownRating(person)}</b>
     <small>{person.completedProjects} projects</small>
    </span>
   </button>
   {matched!==undefined&&(
    <div className="coverage">
     Required matched <b>{matched}/{total}</b>
     <span className="coveragebar"><i style={{width:(total?matched/total*100:0)+'%'}}/></span>
     {optionalTotal>0&&<span className="optional-hit">+{optionalMatched||0}/{optionalTotal} optional</span>}
    </div>
   )}
   {matched===undefined&&optionalTotal>0&&(
    <div className="coverage">
     Optional matched <b>{optionalMatched||0}/{optionalTotal}</b>
     <span className="coveragebar"><i style={{width:(optionalTotal?(optionalMatched||0)/optionalTotal*100:0)+'%'}}/></span>
    </div>
   )}
   <div className="person-foot">
    <span>Available for a project</span>
    <button className="button small" onClick={()=>onInvite(person)}>Invite to project</button>
   </div>
  </article>
 );
}

function Modal({children,onClose}){
 return <div className="modalback" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="modal">{children}</div></div>;
}

export default function App(){
 const [user,setUser]=useState(()=>normalizePerson(load('pc-user',null)));
 const [people,setPeople]=useState(()=>{
  const stored=load('pc-people',null);
  return Array.isArray(stored)&&stored.length?stored.map(normalizePerson):SEED;
 });
 const [projects,setProjects]=useState(()=>load('pc-projects',[]));
 const [inbox,setInbox]=useState(()=>load('pc-inbox',seedInvites));
 const [threads,setThreads]=useState(()=>load('pc-threads',[]));
 const [token,setAuthToken]=useState(null);
 const [refreshToken,setRefreshToken]=useState(null);
 const [expiresAt,setExpiresAt]=useState(null);
 const [view,setView]=useState(()=>{const p=load('pc-user',null);return p?(p.profileComplete?'suggestions':'profileSetup'):'auth'});
 const [authMode,setAuthMode]=useState('signup');
 const [username,setUsername]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [authBusy,setAuthBusy]=useState(false);
 const [authFeedback,setAuthFeedback]=useState(null);
 const [draft,setDraft]=useState({about:'',skills:[],requirements:[],optionalRequirements:[],prohibitedRoles:[]});
 const [searchNeeds,setSearchNeeds]=useState([]);
 const [searchOptional,setSearchOptional]=useState([]);
 const [searchProhibited,setSearchProhibited]=useState([]);
 const [filterPeople,setFilterPeople]=useState(null);
 const [browseAll,setBrowseAll]=useState(false);
 const [modal,setModal]=useState('');
 const [selected,setSelected]=useState(null);
 const [idea,setIdea]=useState('');
 const [notice,setNotice]=useState('');
 const [selectedThread,setSelectedThread]=useState(null);
 const [message,setMessage]=useState('');
 const [ratingDraft,setRatingDraft]=useState({});
 const [ratingProject,setRatingProject]=useState(null);
 const [reportText,setReportText]=useState('');
 const [serverSuggestions,setServerSuggestions]=useState(null);

 const notify=text=>{setNotice(text);setTimeout(()=>setNotice(''),3500)};

 const openProfileEditor=source=>{
  setDraft({
   about:source?.about||'',
   skills:normalizeSkills(source?.skills),
   requirements:normalizeRequirements(source?.requirements),
   optionalRequirements:normalizeRequirements(source?.optionalRequirements),
   prohibitedRoles:normalizeProhibited(source?.prohibitedRoles)
  });
  setView('profileSetup');
 };

 const applySession=(result,messageText)=>{
  const normalized=normalizePerson(result.profile);
  localStorage.removeItem('pc-user');
  setAuthToken(result.token);
  setToken(result.token);
  setRefreshToken(result.refreshToken||null);
  setExpiresAt(result.expiresAt||null);
  setUser(normalized);
  setInbox([]);
  setProjects([]);
  setThreads([]);
  setDraft({
   about:normalized.about||'',
   skills:normalized.skills||[],
   requirements:normalized.requirements||[],
   optionalRequirements:normalized.optionalRequirements||[],
   prohibitedRoles:normalized.prohibitedRoles||[]
  });
  setPassword('');
  setAuthFeedback(null);
  setView(normalized.profileComplete?'suggestions':'profileSetup');
  if(messageText)notify(messageText);
 };

 useEffect(()=>{if(user&&!token)persist('pc-user',user);else localStorage.removeItem('pc-user')},[user,token]);
 useEffect(()=>{if(!token)persist('pc-people',people)},[people,token]);
 useEffect(()=>{if(!token)persist('pc-projects',projects)},[projects,token]);
 useEffect(()=>{if(!token)persist('pc-inbox',inbox)},[inbox,token]);
 useEffect(()=>{if(!token)persist('pc-threads',threads)},[threads,token]);

 useEffect(()=>{
  if(!token||!refreshToken||!expiresAt)return;
  const msUntilRefresh=Math.max(15000,(expiresAt*1000)-Date.now()-60000);
  const timer=setTimeout(async()=>{
   try{
    const refreshed=await api('/auth/refresh',{method:'POST',body:{refreshToken}});
    setAuthToken(refreshed.token);
    setToken(refreshed.token);
    setRefreshToken(refreshed.refreshToken||refreshToken);
    setExpiresAt(refreshed.expiresAt||null);
   }catch{}
  },msUntilRefresh);
  return()=>clearTimeout(timer);
 },[token,refreshToken,expiresAt]);

 useEffect(()=>{
  if(!token||!user)return;
  let live=true;
  Promise.all([api('/invites',{token}),api('/invites/sent',{token})]).then(([ins,outs])=>{
   if(!live)return;
   const a=(ins||[]).map(i=>({id:i.id,senderId:i.sender_id,sender:i.sender?.username||'Member',recipientId:user.id,recipient:user.username,idea:i.idea,source:i.source,projectId:i.project_id,status:i.status}));
   const b=(outs||[]).map(i=>({id:i.id,senderId:user.id,sender:user.username,recipientId:i.recipient_id,recipient:i.recipient?.username||'Member',idea:i.idea,source:i.source,projectId:i.project_id,status:i.status}));
   setInbox([...a,...b]);
  }).catch(()=>{});
  api('/projects/current',{token}).then(raw=>{
   if(!live||!raw)return;
   const members=(raw.members||[]).map(m=>{
    const profile=m.profiles||{};
    return {...(people.find(x=>x.id===m.profile_id)||{}),id:m.profile_id,username:profile.username||'Member',rating:Number(profile.rating||4.2),completedProjects:profile.completed_projects||0};
   });
   const active={...raw,name:raw.name,idea:raw.idea,status:raw.status,members};
   setProjects(prev=>[active,...prev.filter(x=>x.id!==active.id)]);
   api('/projects/'+active.id+'/join-requests',{token}).then(rows=>{
    if(!live)return;
    setProjects(prev=>prev.map(x=>x.id===active.id?{
     ...x,
     joinRequests:(rows||[]).map(r=>({id:r.id,person:{id:r.candidate_id,username:r.candidate?.username||'Member',rating:Number(r.candidate?.rating||4.2),completedProjects:r.candidate?.completed_projects||0,skills:[],requirements:[]}})),
     votes:Object.fromEntries((rows||[]).map(r=>[r.id,Object.fromEntries((r.votes||[]).map(v=>[v.voter_id,v.approve]))]))
    }:x));
   }).catch(()=>{});
  }).catch(()=>{});
  return()=>{live=false};
 },[token,user?.id]);

 const project=user?activeProject(user,projects):null;
 const available=people.filter(p=>p.id!==user?.id&&!activeProject(p,projects));
 const suggestions=useMemo(()=>available
  .filter(p=>
   !hasProhibited(user?.prohibitedRoles,p.skills)&&
   !hasProhibited(p.prohibitedRoles,user?.skills)&&
   exact(user?.requirements||[],p.skills)&&
   exact(p.requirements||[],user?.skills||[])
  )
  .map(p=>({
   ...p,
   coverage:matches(user?.requirements||[],p.skills),
   optionalMatched:matches(user?.optionalRequirements||[],p.skills),
   mutualOptionalCount:matches(user?.optionalRequirements||[],p.skills)+matches(p.optionalRequirements||[],user?.skills||[])
  }))
  .sort((a,b)=>b.mutualOptionalCount-a.mutualOptionalCount||byRating(a,b)),[available,user]);

 const hasSearchFilters=searchNeeds.length>0||searchOptional.length>0||searchProhibited.length>0;
 const searched=useMemo(()=>(token?(filterPeople||[]):available)
  .filter(p=>!hasProhibited(searchProhibited,p.skills))
  .map(p=>({
   ...p,
   coverage:matches(searchNeeds,p.skills),
   optionalMatched:matches(searchOptional,p.skills)
  }))
  .filter(p=>{
   if(searchNeeds.length)return p.coverage>0;
   if(searchOptional.length)return browseAll||p.optionalMatched>0;
   return browseAll||searchProhibited.length>0;
  })
  .sort((a,b)=>
   (b.coverage-a.coverage)||
   (b.optionalMatched-a.optionalMatched)||
   byRating(a,b)
  ),[token,available,searchNeeds,searchOptional,searchProhibited,filterPeople,browseAll]);

 const personById=id=>id===user?.id?user:people.find(p=>p.id===id);

 const startDemo=()=>{
  setAuthToken(null);
  setToken(null);
  setRefreshToken(null);
  setExpiresAt(null);
  const storedPeople=load('pc-people',null);
  setPeople(Array.isArray(storedPeople)&&storedPeople.length?storedPeople.map(normalizePerson):SEED);
  setProjects(load('pc-projects',[]));
  setInbox(load('pc-inbox',seedInvites));
  setThreads(load('pc-threads',[]));
  const p=demoUser();
  setUser(p);
  setDraft({about:'',skills:[],requirements:[],optionalRequirements:[],prohibitedRoles:[]});
  setView('profileSetup');
  notify('Demo profile ready. Add your roles and self-assessed ratings to continue.');
 };

 const switchAuthMode=next=>{setAuthMode(next);setAuthFeedback(null);};

 const authenticate=async e=>{
  e.preventDefault();
  setAuthFeedback(null);
  const cleanEmail=email.trim().toLowerCase();
  if(!cleanEmail||!cleanEmail.includes('@')){setAuthFeedback({kind:'error',text:'Enter a valid email address.'});return;}
  if(authMode==='signup'){
   const cleanName=username.trim();
   if(!/^[\p{L}\p{N}_.-]{3,24}$/u.test(cleanName)){setAuthFeedback({kind:'error',text:'Choose a 3–24 character username (letters, numbers, _ . -).'});return;}
   if(password.length<10){setAuthFeedback({kind:'error',text:'Use a password with at least 10 characters.'});return;}
  }else if(!password){
   setAuthFeedback({kind:'error',text:'Enter your password.'});return;
  }
  setAuthBusy(true);
  try{
   const endpoint=authMode==='signup'?'/auth/register':'/auth/login';
   const payload=authMode==='signup'?{username:username.trim(),email:cleanEmail,password}:{email:cleanEmail,password};
   const result=await api(endpoint,{method:'POST',body:payload});
   if(result.token&&result.profile){
    applySession(result,authMode==='signup'?'Account created. Set up your roles and ratings.':'Signed in.');
   }else{
    setAuthMode('login');
    setPassword('');
    setAuthFeedback({kind:'success',text:result.message||'Account created! Sign in to continue.'});
   }
  }catch(err){
   setAuthFeedback({kind:'error',text:err.message||'Could not complete sign-in.'});
  }finally{
   setAuthBusy(false);
  }
 };

 const signOut=async()=>{
  if(token){try{await api('/auth/logout',{method:'POST',token});}catch{}}
  setUser(null);
  setToken(null);
  setAuthToken(null);
  setRefreshToken(null);
  setExpiresAt(null);
  setServerSuggestions(null);
  setFilterPeople(null);
  setPassword('');
  setAuthFeedback(null);
  setAuthMode('login');
  setView('auth');
 };

 const saveProfile=async()=>{
  const skills=normalizeSkills(draft.skills);
  const prohibitedRoles=normalizeProhibited(draft.prohibitedRoles);
  const blockedSet=new Set(prohibitedRoles.map(r=>r.toLowerCase()));
  const requirements=normalizeRequirements(draft.requirements).filter(r=>!blockedSet.has(r.role.toLowerCase()));
  const reqSet=new Set(requirements.map(r=>r.role.toLowerCase()));
  const optionalRequirements=normalizeRequirements(draft.optionalRequirements).filter(r=>!blockedSet.has(r.role.toLowerCase())&&!reqSet.has(r.role.toLowerCase()));
  if(!skills.length)return notify('Add at least one role to your profile.');
  const payload={about:draft.about||'',skills,requirements,optionalRequirements,prohibitedRoles};
  let updated={...user,...payload,profileComplete:true,rating:user.completedProjects<3?4.2:user.rating};
  if(token){
   try{
    updated=normalizePerson(await api('/me/profile',{method:'PUT',token,body:payload}));
   }catch(err){
    return notify(err.message||'Could not save profile.');
   }
  }
  setUser(updated);
  setPeople(prev=>[...prev.filter(p=>p.id!==updated.id),updated]);
  setView('suggestions');
  notify('Profile saved. New profiles start at Rating: 4.2.');
 };

 useEffect(()=>{
  if(view==='suggestions'&&token&&!project){
   api('/people/suggestions',{token})
    .then(rows=>setServerSuggestions((rows||[]).map(normalizePerson)))
    .catch(()=>setServerSuggestions(null));
  }
 },[view,token,project]);

 useEffect(()=>{
  if(!token||view!=='search'||project||(!hasSearchFilters&&!browseAll)){setFilterPeople(null);return;}
  let live=true;
  const excludeParam=searchProhibited.length?'&exclude='+encodeURIComponent(searchProhibited.join(',')):'';
  const excludeOnly=searchProhibited.length?'?exclude='+encodeURIComponent(searchProhibited.join(',')):'';
  const queryRoles=searchNeeds.length?searchNeeds:(browseAll?[]:searchOptional);
  const tasks=queryRoles.length
   ? queryRoles.map(r=>api('/people/search?role='+encodeURIComponent(r.role)+'&minRating='+encodeURIComponent(clampStars(r.minRating,1))+excludeParam,{token}))
   : [api('/people/search'+excludeOnly,{token})];
  Promise.all(tasks).then(groups=>{
   if(!live)return;
   const unique=new Map();
   groups.flat().map(normalizePerson).forEach(p=>unique.set(p.id,p));
   setFilterPeople([...unique.values()]);
  }).catch(()=>setFilterPeople(null));
  return()=>{live=false};
 },[token,view,searchNeeds,searchOptional,searchProhibited,hasSearchFilters,project,browseAll]);

 const peopleToSuggest=token?(serverSuggestions||[]):suggestions;
 const openProfile=p=>{setSelected(normalizePerson(p));setModal('person');};
 const invitePerson=p=>{setSelected(normalizePerson(p));setIdea('');setModal('invite');};

 const sendInvite=async()=>{
  if(idea.trim().length<10)return notify('Write a short project idea first.');
  let serverInvite=null;
  if(token&&selected?.id){
   try{
    serverInvite=project
     ? await api('/projects/'+project.id+'/invites',{method:'POST',token,body:{recipientId:selected.id,idea:idea.trim()}})
     : await api('/invites',{method:'POST',token,body:{recipientId:selected.id,idea:idea.trim(),source:view==='suggestions'?'suggestion':'search'}});
   }catch(err){return notify(err.message||'Could not send invite.');}
  }
  const item={id:serverInvite?.id||crypto.randomUUID(),senderId:user.id,sender:user.username,recipientId:selected.id,recipient:selected.username,idea:idea.trim(),source:project?'team':(view==='suggestions'?'suggestion':'search'),projectId:project?.id,status:'pending'};
  setInbox(prev=>[...prev,item]);
  setModal('');
  notify(project?'Team invite sent for a member vote.':'Invite sent. They can accept, pass, or chat first.');
 };

 const respond=async(inv,choice)=>{
  let serverResult=null;
  if(token){
   try{
    serverResult=await api('/invites/'+inv.id+'/respond',{method:'POST',token,body:{choice:choice==='accept'?'accept':choice==='chat'?'chat_only':'pass'}});
   }catch(err){if(err.status)return notify(err.message);}
  }
  setInbox(prev=>prev.map(x=>x.id===inv.id?{...x,status:choice==='pass'?'passed':choice==='chat'?'chat_only':'accepted'}:x));
  if(choice==='pass'){notify('Invite passed.');return;}
  const partner=personById(inv.senderId);
  if(choice==='chat'){
   const thread={id:crypto.randomUUID(),kind:'chat-only',members:[user,partner].filter(Boolean),idea:inv.idea,messages:[]};
   setThreads(prev=>[thread,...prev]);
   setSelectedThread(thread.id);
   setView('messages');
   notify('Chat opened; no project has started.');
   return;
  }
  if(inv.projectId){
   const join={id:serverResult?.project?.joinRequest?.id||crypto.randomUUID(),person:user};
   setProjects(prev=>prev.map(p=>p.id===inv.projectId?{...p,joinRequests:[...(p.joinRequests||[]),join]}:p));
   notify('You asked to join. Current members will vote.');
   return;
  }
  const partnerProfile=partner||{id:inv.senderId,username:inv.sender||'Member',rating:4.2,completedProjects:0,skills:[],requirements:[]};
  const p={id:serverResult?.project?.id||crypto.randomUUID(),name:inv.idea.slice(0,42),idea:inv.idea,status:'active',members:[user,partnerProfile],createdAt:Date.now()};
  setProjects(prev=>[p,...prev]);
  ensureProjectThread(p);
  setView('project');
  notify('Invite accepted. Your project workspace is ready.');
 };

 const takeOutgoingInvite=async id=>{
  const inv=inbox.find(x=>x.id===id);
  if(!inv)return;
  let active=activeProject(user,projects);
  if(token){
   try{
    const raw=await api('/projects/current',{token});
    if(raw){
     const members=(raw.members||[]).map(m=>{
      const profile=m.profiles||{};
      return {...(personById(m.profile_id)||{}),id:m.profile_id,username:profile.username||'Member',rating:Number(profile.rating||4.2),completedProjects:profile.completed_projects||0};
     });
     active={...raw,members};
     setProjects(prev=>[active,...prev.filter(x=>x.id!==active.id)]);
    }
   }catch{}
  }
  if(active){ensureProjectThread(active);setView('project');return;}
  if(inv.projectId)return notify('Your teammate request is waiting for a group vote.');
  const recipient=personById(inv.recipientId);
  if(!recipient)return notify('This sample member is not available.');
  const nextProject={id:crypto.randomUUID(),name:inv.idea.slice(0,42),idea:inv.idea,status:'active',members:[user,recipient],createdAt:Date.now()};
  setProjects(prev=>[nextProject,...prev]);
  ensureProjectThread(nextProject);
  setView('project');
  notify(recipient.username+' accepted. Project chat is ready.');
 };

 const ensureProjectThread=p=>{
  const found=threads.find(t=>t.projectId===p.id);
  const t=found||{id:'chat-'+p.id,projectId:p.id,kind:'project',members:p.members,idea:p.idea,messages:[{from:'ProjectCrew',text:'Your project chat is ready. Keep personal contact details private.'}]};
  if(!found)setThreads(prev=>[t,...prev]);
  setSelectedThread(t.id);
 };

 const activeThread=threads.find(t=>t.id===selectedThread);
 const sendMessage=()=>{
  if(!message.trim()||!activeThread)return;
  setThreads(prev=>prev.map(t=>t.id===selectedThread?{...t,messages:[...t.messages,{from:user.username,text:message.trim()}]}:t));
  setMessage('');
 };

 const leaveProject=async()=>{
  if(!project)return;
  let result=null;
  if(token){try{result=await api('/projects/'+project.id+'/leave',{method:'POST',token,body:{}});}catch(err){return notify(err.message||'Could not leave this project.');}}
  const updated={...project,leftMemberIds:[...(project.leftMemberIds||[]),user.id],status:result?.status||project.status};
  setProjects(prev=>prev.map(p=>p.id===project.id?updated:p));
  setRatingProject(updated);
  setRatingDraft({});
  setModal('ratings');
 };

 const finishProject=async(status='completed')=>{
  if(!project)return;
  if(token){try{await api('/projects/'+project.id+'/finish',{method:'POST',token,body:{status}});}catch(err){return notify(err.message||'Could not finish project.');}}
  const done={...project,status,finishedAt:Date.now()};
  setProjects(prev=>prev.map(p=>p.id===project.id?done:p));
  setRatingProject(done);
  setRatingDraft({});
  setModal('ratings');
 };

 const submitRatings=async()=>{
  if(!ratingProject)return;
  const targets=ratingProject.members.filter(m=>m.id!==user.id);
  if(targets.some(m=>!ratingDraft[m.id]))return notify('Rate each teammate to finish.');
  const scores=targets.map(m=>Number(ratingDraft[m.id]));
  const projectAverage=scores.reduce((a,b)=>a+b,0)/scores.length;
  const all=[...(user.projectScores||[]),projectAverage];
  const count=user.completedProjects+1;
  const updated={...user,completedProjects:count,projectScores:all,rating:count<3?4.2:Number((all.reduce((a,b)=>a+b,0)/all.length).toFixed(2))};
  if(token){
   for(let i=0;i<targets.length;i++){
    try{await api('/projects/'+ratingProject.id+'/ratings',{method:'POST',token,body:{ratedId:targets[i].id,score:scores[i]}});}catch{}
   }
  }
  setUser(updated);
  setPeople(prev=>prev.map(p=>p.id===user.id?updated:p));
  setProjects(prev=>prev.map(p=>p.id===ratingProject.id?{...p,ratingsComplete:true,members:p.members.map(m=>m.id===user.id?updated:m)}:p));
  setModal('');
  setView('projects');
  notify(count<3?'Rating remains 4.2 until three projects are completed.':'Rating updated using feedback from all completed projects.');
 };

 const continueGroup=async old=>{
  let next={...old,id:crypto.randomUUID(),name:'Next project',idea:'',status:'active',createdAt:Date.now(),ratingsComplete:false};
  if(token){
   try{
    const result=await api('/projects/'+old.id+'/continue',{method:'POST',token,body:{name:'Next project',idea:''}});
    next={...next,id:result.id};
   }catch(err){return notify(err.message||'Could not continue this group.');}
  }
  setProjects(prev=>[next,...prev]);
  ensureProjectThread(next);
  setView('project');
 };

 const voteFor=async(candidateId,approve)=>{
  if(!project)return;
  let selectedByServer=null;
  if(token){
   try{
    await api('/projects/'+project.id+'/join-requests/'+candidateId+'/vote',{method:'POST',token,body:{approve}});
    const result=await api('/projects/'+project.id+'/resolve-join-vote',{method:'POST',token,body:{}});
    selectedByServer=result.selected||null;
   }catch(err){if(err.status!==409)return notify(err.message||'Vote was not saved.');}
  }
  setProjects(prev=>prev.map(p=>{
   if(p.id!==project.id)return p;
   const votes={...(p.votes||{})};
   votes[candidateId]={...(votes[candidateId]||{}),[user.id]:approve};
   const jr=p.joinRequests?.find(x=>x.id===candidateId);
   if(!jr)return {...p,votes};
   const total=p.members.length,allVotes=Object.keys(votes[candidateId]).length,yes=Object.values(votes[candidateId]).filter(Boolean).length;
   const chosen=p.joinRequests?.find(x=>x.person.id===selectedByServer?.id);
   const selectedLocal=Boolean(chosen)||(!token&&yes>total/2);
   if(selectedLocal){
    const winner=chosen||jr;
    return {...p,members:[...p.members,winner.person],joinRequests:p.joinRequests.filter(x=>x.id!==winner.id),votes};
   }
   const rejected=!token&&allVotes===total&&yes<=total/2;
   return {...p,votes,joinRequests:rejected?p.joinRequests.filter(x=>x.id!==candidateId):p.joinRequests};
  }));
  notify(selectedByServer?'The team selected '+selectedByServer.username+'.':'Your vote was recorded. The team is waiting for the remaining votes.');
 };

 const addDemoJoinRequest=()=>{
  const candidate=available.find(p=>!project.members.some(m=>m.id===p.id));
  if(!candidate)return notify('No available sample members remain.');
  const request={id:crypto.randomUUID(),person:candidate};
  setProjects(prev=>prev.map(p=>p.id===project.id?{...p,joinRequests:[...(p.joinRequests||[]),request]}:p));
 };

 const showReport=()=>{setReportText('');setModal('report');};
 const submitReport=async()=>{
  if(reportText.trim().length<10)return notify('Add a little more detail.');
  if(token&&selected?.id){try{await api('/reports',{method:'POST',token,body:{reportedId:selected.id,reason:reportText.trim()}});}catch{}}
  setModal('');
  notify('Report submitted. Thanks for helping keep the community respectful.');
 };

 const nav=[['suggestions','Suggestions'],['search','Search people'],['project','My project'],['messages','Messages'],['projects','Projects'],['profile','My profile']];

 if(view==='auth'){
  return (
   <div className="auth-shell">
    <section className="auth-card">
     <div className="brand"><span className="mark"></span><span>ProjectCrew</span></div>
     <div className="eyebrow">Find people who fit your project</div>
     <h1>{authMode==='signup'?'Make things together.':'Welcome back.'}</h1>
     <p className="muted">{authMode==='signup'?'Create your account and jump straight into setting up your roles and ratings. Only your username is shown publicly.':'Sign in with your email and password.'}</p>
     <div className="auth-tabs" role="tablist">
      <button type="button" className={authMode==='signup'?'active':''} onClick={()=>switchAuthMode('signup')}>Create account</button>
      <button type="button" className={authMode==='login'?'active':''} onClick={()=>switchAuthMode('login')}>Sign in</button>
     </div>
     {authFeedback&&<div className={`auth-alert ${authFeedback.kind}`} role="status">{authFeedback.text}</div>}
     <form onSubmit={authenticate}>
      {authMode==='signup'&&<label>Username<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Public display name (3–24 chars)" autoComplete="username" required/></label>}
      <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label>
      <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={authMode==='signup'?'At least 10 characters':'Your password'} autoComplete={authMode==='signup'?'new-password':'current-password'} required/></label>
      <button className="button full" disabled={authBusy}>{authBusy?(authMode==='signup'?'Creating account...':'Signing in...'):(authMode==='signup'?'Create account':'Sign in')}</button>
     </form>
     <div className="divider">or</div>
     <button type="button" className="button light full" onClick={startDemo}>Try the interactive demo</button>
     <small className="safe-note">Never include your address, phone number, password, or other private details in a public profile. Sessions stay in browser memory.</small>
    </section>
    {notice&&<div className="toast">{notice}</div>}
   </div>
  );
 }

 return (
  <div className="app">
   <aside className="sidebar">
    <div className="brand"><span className="mark"></span><span>ProjectCrew</span></div>
    <div className="navlabel">Workspace</div>
    <nav className="nav">
     {nav.map(([key,title])=>(
      <button
       key={key}
       className={view===key?'active':''}
       onClick={()=>{
        if(!user.profileComplete)return notify('Finish your profile before exploring ProjectCrew.');
        if(key==='project'&&!project)return notify('No active project yet.');
        setView(key);
       }}
      >
       <span>{title}</span>
      </button>
     ))}
    </nav>
    <div className="sidebar-user">
     <button className="avatar" onClick={()=>user.profileComplete&&setView('profile')}>{user.username.slice(0,2).toUpperCase()}</button>
     <div>
      <strong>{user.username}</strong>
      <small>Rating: {shownRating(user)}  |  {user.completedProjects} projects</small>
     </div>
     <button className="logout" title="Sign out" onClick={signOut}>Sign out</button>
    </div>
   </aside>

   <main className="main">
    <header className="topbar">
     <div className="crumb">Workspace&nbsp; / &nbsp;<b>{nav.find(x=>x[0]===view)?.[1]||'Profile setup'}</b></div>
     <div className="top-pills">
      <span>Rating: {shownRating(user)}</span>
      {project&&<span className="busy-pill">On a project</span>}
     </div>
    </header>

    {view==='profileSetup'&&(
     <>
      <div className="welcome">
       <div>
        <div className="eyebrow">Profile setup</div>
        <h1>Set up your profile.</h1>
        <p>Choose your roles with a 1 to 5 star self-assessed rating, then configure the roles you are looking for.</p>
       </div>
      </div>
      <section className="panel setup">
       <RoleRows
        value={draft.skills}
        onChange={v=>setDraft(d=>({...d,skills:v}))}
        label="What roles can you contribute?"
        hint="Add each role you can take on and rate your own skill level from 1 to 5 stars."
        mode="skill"
       />
       <LookingForEditor
        required={draft.requirements}
        optional={draft.optionalRequirements}
        prohibited={draft.prohibitedRoles}
        onRequiredChange={v=>setDraft(d=>({...d,requirements:v}))}
        onOptionalChange={v=>setDraft(d=>({...d,optionalRequirements:v}))}
        onProhibitedChange={v=>setDraft(d=>({...d,prohibitedRoles:v}))}
       />
       <label className="about-label">
        About you <span>Optional</span>
        <textarea maxLength={500} value={draft.about} onChange={e=>setDraft(d=>({...d,about:e.target.value}))} placeholder="A few lines about what you enjoy making."/>
       </label>
       <div className="baseline-note">New profiles start at Rating: 4.2. After three completed projects, your profile rating becomes the average teammate feedback across all your completed projects.</div>
       <button className="button" onClick={saveProfile}>Save profile</button>
      </section>
     </>
    )}

    {view==='suggestions'&&(
     <>
      <div className="welcome">
       <div>
        <div className="eyebrow">Complementary suggestions</div>
        <h1>People who need what you do.</h1>
        <p>Suggestions require all listed required roles in both directions, exclude prohibited roles at any skill level, and boost matches with optional roles.</p>
       </div>
       <button className="button ghost" onClick={()=>openProfileEditor(user)}>Edit profile</button>
      </div>
      <div className="noticebar looking-notice">
       <div className="notice-group">
        <b>Required</b>
        {user.requirements.length
         ? user.requirements.map(r=><span className="tag need role-star-tag" key={r.role}>{r.role} <StarIcon filled size={11}/> {clampStars(r.minRating,1)}+</span>)
         : <span className="muted">Add required roles to get reciprocal suggestions.</span>}
       </div>
       {(user.optionalRequirements||[]).length>0&&(
        <div className="notice-group">
         <b>Optional</b>
         {user.optionalRequirements.map(r=><span className="tag optional role-star-tag" key={r.role}>{r.role} <StarIcon filled size={11}/> {clampStars(r.minRating,1)}+</span>)}
        </div>
       )}
       {(user.prohibitedRoles||[]).length>0&&(
        <div className="notice-group">
         <b>Prohibited</b>
         {user.prohibitedRoles.map(role=><span className="tag prohibited" key={role}>{role}</span>)}
        </div>
       )}
      </div>
      {project
       ? <div className="empty"><b>You're already working on a project.</b>You'll appear in suggestions after it ends.</div>
       : peopleToSuggest.length
        ? <div className="people-grid">{peopleToSuggest.map(p=>(
           <PersonCard
            key={p.id}
            person={p}
            matched={p.coverage??matches(user.requirements,p.skills)}
            total={user.requirements.length}
            optionalMatched={p.optionalMatched??matches(user.optionalRequirements||[],p.skills)}
            optionalTotal={(user.optionalRequirements||[]).length}
            onOpen={openProfile}
            onInvite={invitePerson}
           />
          ))}</div>
        : <div className="empty"><b>No reciprocal matches yet.</b>Open Search to invite an available person even when roles do not match both ways.</div>}
      <div className="incoming">
       <div className="sectionhead"><h2>Invites for you</h2><span>{inbox.filter(i=>i.recipientId===user.id&&i.status==='pending').length} waiting</span></div>
       {inbox.filter(i=>i.recipientId===user.id&&i.status==='pending').map(i=>(
        <article className="invite-card" key={i.id}>
         <div><b>{i.sender}</b> sent a project invite<p>{i.idea}</p></div>
         <div className="actions">
          <button className="button ghost small" onClick={()=>respond(i,'pass')}>Pass</button>
          <button className="button light small" onClick={()=>respond(i,'chat')}>Chat first</button>
          <button className="button small" onClick={()=>respond(i,'accept')}>Accept &amp; start</button>
         </div>
        </article>
       ))}
      </div>
      <div className="outgoing">
       <div className="sectionhead"><h2>Invites you sent</h2><span>Accepted invites start a project chat</span></div>
       {inbox.filter(i=>i.senderId===user.id).map(i=>(
        <article className="invite-card" key={i.id}>
         <div><b>{i.recipient}</b><p>{i.idea}</p></div>
         <span className="tag">{i.status||'Waiting'}</span>
         {i.status==='accepted'&&<button className="button small" onClick={()=>takeOutgoingInvite(i.id)}>Open project</button>}
        </article>
       ))}
      </div>
     </>
    )}

    {view==='search'&&(
     <>
      <div className="welcome">
       <div>
        <div className="eyebrow">Open search</div>
        <h1>Search available people.</h1>
        <p>Filter available members by required roles, optional roles, and prohibited roles (excluded at any skill level).</p>
       </div>
      </div>
      <section className="panel search-panel">
       <LookingForEditor
        title="Looking for"
        subtitle="Prohibited roles are always excluded regardless of the member's star rating."
        required={searchNeeds}
        optional={searchOptional}
        prohibited={searchProhibited}
        onRequiredChange={setSearchNeeds}
        onOptionalChange={setSearchOptional}
        onProhibitedChange={setSearchProhibited}
       />
       <div className="actions">
        <button className="button light small" onClick={()=>setBrowseAll(v=>!v)}>{browseAll?'Hide all available people':'Browse all available people'}</button>
        {hasSearchFilters&&<button className="button ghost small" onClick={()=>{setSearchNeeds([]);setSearchOptional([]);setSearchProhibited([]);}}>Clear filters</button>}
       </div>
      </section>
      {project
       ? <div className="empty"><b>Search is paused while you're on a project.</b>Finish or dissolve it to search for another project.</div>
       : searched.length&&(hasSearchFilters||browseAll)
        ? <>
           <div className="sectionhead"><h2>Available people</h2><span>{searched.length} results  |  sorted by required, optional, then rating</span></div>
           <div className="people-grid">{searched.map(p=>(
            <PersonCard
             key={p.id}
             person={p}
             matched={searchNeeds.length?p.coverage:undefined}
             total={searchNeeds.length}
             optionalMatched={p.optionalMatched}
             optionalTotal={searchOptional.length}
             onOpen={openProfile}
             onInvite={invitePerson}
            />
           ))}</div>
          </>
        : <div className="empty"><b>{hasSearchFilters?'No available matches.':'Choose a role filter or browse all available people.'}</b>Members matching more required and optional roles appear first. Anyone with a prohibited role is excluded regardless of skill level.</div>}
     </>
    )}

    {view==='project'&&(project?(
     <>
      <div className="welcome">
       <div>
        <div className="eyebrow">Active project  |  {project.members.length} members</div>
        <h1>{project.name}</h1>
        <p>{project.idea}</p>
       </div>
       <div className="actions">
        <button className="button" onClick={()=>setView('messages')}>Project chat</button>
        <button className="button" onClick={()=>finishProject('completed')}>Finish project</button>
        <button className="button ghost" onClick={()=>finishProject('dissolved')}>Dissolve group</button>
        <button className="button ghost" onClick={leaveProject}>Leave project</button>
       </div>
      </div>
      <div className="project-layout">
       <section className="panel">
        <div className="sectionhead"><h2>Team members</h2><span>Ratings  |  project counts</span></div>
        {project.members.map(m=>(
         <button className="member-row" key={m.id} onClick={()=>openProfile(m)}>
          <span className="person-avatar">{m.username.slice(0,2).toUpperCase()}</span>
          <b>{m.username}{m.id===user.id?' (you)':''}</b>
          <span className="ratingbox">Rating: {shownRating(m)}  |  {m.completedProjects} projects</span>
         </button>
        ))}
        <div className="idea-box"><b>Project idea</b><p>{project.idea}</p></div>
        <button className="button light" onClick={()=>setView('search')}>Find another person</button>
       </section>
       <section className="panel">
        <div className="sectionhead"><h2>People asking to join</h2><span>Majority vote</span></div>
        {(project.joinRequests||[]).length
         ? project.joinRequests.map(j=>{
            const votes=project.votes?.[j.id]||{};
            return (
             <div className="join-candidate" key={j.id}>
              <button className="join-person" onClick={()=>openProfile(j.person)}>
               <b>{j.person.username}</b>
               <span>Rating: {shownRating(j.person)}  |  {j.person.completedProjects} projects</span>
              </button>
              <p>{Object.values(votes).filter(Boolean).length} yes votes  |  {project.members.length} members</p>
              <div className="actions">
               <button className="button light small" onClick={()=>voteFor(j.id,true)}>Vote yes</button>
               <button className="button ghost small" onClick={()=>voteFor(j.id,false)}>Vote no</button>
              </div>
             </div>
            );
           })
         : <div className="empty compact-empty">No one is waiting to join.</div>}
        {!token&&<button className="button ghost small" onClick={addDemoJoinRequest}>Add a sample join request</button>}
        <p className="muted tiny">Each member votes. A majority wins; tied votes use newcomer status, rating, completed-project count, then a random choice.</p>
       </section>
      </div>
     </>
    ):<div className="empty"><b>No active project.</b>Use Suggestions or Search to start one.</div>)}

    {view==='messages'&&(
     <>
      <div className="welcome"><div><div className="eyebrow">Messages</div><h1>Conversations.</h1><p>"Chat first" starts a conversation without joining a project.</p></div></div>
      {threads.length?(
       <div className="chat-layout">
        <aside className="panel thread-list">
         {threads.map(t=>(
          <button className={selectedThread===t.id?'thread active-thread':'thread'} key={t.id} onClick={()=>setSelectedThread(t.id)}>
           {t.members.find(m=>m.id!==user.id)?.username||'Project crew'}
           <small>{t.kind==='chat-only'?'Chat first':'Project chat'}</small>
          </button>
         ))}
        </aside>
        <section className="panel chat-panel">
         <div className="chat-head">
          <div>
           <b>{activeThread?.members.filter(m=>m.id!==user.id).map(m=>m.username).join(', ')}</b>
           <small>{activeThread?.kind==='chat-only'?'Chat first  |  no active project':'Project conversation'}</small>
          </div>
         </div>
         <div className="chat-log">
          {(activeThread?.messages||[]).map((m,i)=>(
           <div className={m.from===user.username?'bubble mine':'bubble'} key={i}><b>{m.from}</b><p>{m.text}</p></div>
          ))}
         </div>
         <div className="chat-send">
          <input value={message} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>e.key==='Enter'&&sendMessage()} placeholder="Write a message..."/>
          <button className="button" onClick={sendMessage}>Send</button>
         </div>
         <div className="chat-safety">Demo messages stay in this browser and are not end-to-end encrypted. Don't share private contact details.</div>
        </section>
       </div>
      ):<div className="empty"><b>No conversations yet.</b>Accept an invite or choose "Chat first".</div>}
     </>
    )}

    {view==='projects'&&(
     <>
      <div className="welcome"><div><div className="eyebrow">History</div><h1>Your projects.</h1><p>Completed project counts appear on member profiles.</p></div></div>
      {projects.length?(
       <div className="people-grid">
        {projects.map(p=>(
         <article className="panel history-card" key={p.id}>
          <div className="eyebrow">{p.status==='active'?'Active':p.status==='completed'?'Completed':'Dissolved'}</div>
          <h3>{p.name}</h3>
          <p>{p.idea}</p>
          <div className="tags">{p.members.map(m=><i className="tag" key={m.id}>{m.username}</i>)}</div>
          {p.status!=='active'&&(
           <div className="actions">
            <button className="button light small" onClick={()=>continueGroup(p)}>Continue with this group</button>
            <button className="button ghost small" onClick={()=>{setRatingProject(p);setRatingDraft({});setModal('ratings')}}>Update ratings</button>
           </div>
          )}
         </article>
        ))}
       </div>
      ):<div className="empty"><b>No project history yet.</b>Your new member rating is 4.2.</div>}
     </>
    )}

    {view==='profile'&&(
     <>
      <div className="welcome">
       <div>
        <div className="eyebrow">Your profile</div>
        <h1>{user.username}</h1>
        <p>Rating: {shownRating(user)} rating  |  {user.completedProjects} completed projects</p>
        {token&&user.email&&<p className="private-email">Private email: <b>{user.email}</b></p>}
       </div>
       <button className="button" onClick={()=>openProfileEditor(user)}>Edit profile</button>
      </div>
      <section className="panel profile-view"><ProfileDetails person={user}/></section>
     </>
    )}
   </main>

   {modal==='person'&&selected&&(
    <Modal onClose={()=>setModal('')}>
     <div className="profileModalHead">
      <span className="avatar">{selected.username.slice(0,2).toUpperCase()}</span>
      <div>
       <h2>{selected.username}</h2>
       <p>Rating: {shownRating(selected)} rating  |  {selected.completedProjects} completed projects</p>
      </div>
     </div>
     <ProfileDetails person={selected}/>
     <div className="profileFacts">
      <div><strong>Rating: {shownRating(selected)}</strong><span>Rating</span></div>
      <div><strong>{selected.completedProjects}</strong><span>Projects completed</span></div>
     </div>
     <div className="modalfoot">
      <button className="button ghost" onClick={()=>setModal('')}>Close</button>
      <button className="button" onClick={()=>invitePerson(selected)}>Invite to project</button>
     </div>
     <button className="textbtn report" onClick={showReport}>Report profile</button>
    </Modal>
   )}

   {modal==='invite'&&selected&&(
    <Modal onClose={()=>setModal('')}>
     <h2>Invite {selected.username}</h2>
     <p>Describe the project. They can accept, pass, or choose to chat first.</p>
     <label className="about-label">
      Project idea
      <textarea maxLength={500} value={idea} onChange={e=>setIdea(e.target.value)} placeholder="What would you like to make together?"/>
     </label>
     <div className="modalfoot">
      <button className="button ghost" onClick={()=>setModal('')}>Cancel</button>
      <button className="button" onClick={sendInvite}>Send invite</button>
     </div>
    </Modal>
   )}

   {modal==='ratings'&&ratingProject&&(
    <Modal onClose={()=>setModal('')}>
     <h2>Rate your teammates</h2>
     <p>Ratings open after the project is completed or the group is dissolved.</p>
     {ratingProject.members.filter(m=>m.id!==user.id).map(m=>(
      <label className="field" key={m.id}>
       {m.username}
       <select value={ratingDraft[m.id]||''} onChange={e=>setRatingDraft(v=>({...v,[m.id]:e.target.value}))}>
        <option value="">Choose a rating</option>
        {[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}
       </select>
      </label>
     ))}
     <div className="modalfoot">
      <button className="button ghost" onClick={()=>setModal('')}>Later</button>
      <button className="button" onClick={submitRatings}>Submit ratings</button>
     </div>
    </Modal>
   )}

   {modal==='report'&&(
    <Modal onClose={()=>setModal('person')}>
     <h2>Report profile</h2>
     <p>Reports help keep the community respectful.</p>
     <textarea className="report-input" value={reportText} onChange={e=>setReportText(e.target.value)} placeholder="What happened?"/>
     <div className="modalfoot">
      <button className="button ghost" onClick={()=>setModal('person')}>Cancel</button>
      <button className="button" onClick={submitReport}>Send report</button>
     </div>
    </Modal>
   )}

   {notice&&<div className="toast">{notice}</div>}
  </div>
 );
}

function ProfileDetails({person}){
 const skills=normalizeSkills(person.skills);
 const requirements=normalizeRequirements(person.requirements);
 const optionalRequirements=normalizeRequirements(person.optionalRequirements);
 const prohibitedRoles=normalizeProhibited(person.prohibitedRoles);
 const hasAnyLookingFor=requirements.length||optionalRequirements.length||prohibitedRoles.length;
 return (
  <div className="profile-modal-block">
   <h3>Roles &amp; self-assessed ratings</h3>
   {skills.length?(
    <div className="role-rating-list">
     {skills.map(s=>(
      <div className="role-rating-item" key={s.role}>
       <span>{s.role}</span>
       <StarBadge value={s.selfRating} suffix={` · ${SKILL_LEVELS[s.selfRating]}`}/>
      </div>
     ))}
    </div>
   ):<p>No roles added yet.</p>}
   <h3>Looking for</h3>
   {hasAnyLookingFor?(
    <div className="looking-for-summary">
     <div className="looking-subsection">
      <h4>Required roles</h4>
      {requirements.length?(
       <div className="role-rating-list">
        {requirements.map(r=>(
         <div className="role-rating-item need" key={r.role}>
          <span>{r.role}</span>
          <StarBadge value={r.minRating} suffix={r.minRating===5?' only':' min'}/>
         </div>
        ))}
       </div>
      ):<p className="tiny-muted">None listed.</p>}
     </div>
     <div className="looking-subsection">
      <h4>Optional roles</h4>
      {optionalRequirements.length?(
       <div className="role-rating-list">
        {optionalRequirements.map(r=>(
         <div className="role-rating-item optional" key={r.role}>
          <span>{r.role}</span>
          <StarBadge value={r.minRating} suffix={r.minRating===5?' only':' min'}/>
         </div>
        ))}
       </div>
      ):<p className="tiny-muted">None listed.</p>}
     </div>
     <div className="looking-subsection">
      <h4>Prohibited roles</h4>
      {prohibitedRoles.length?(
       <div className="tags">
        {prohibitedRoles.map(role=><span className="tag prohibited" key={role}>{role}</span>)}
       </div>
      ):<p className="tiny-muted">None listed.</p>}
     </div>
    </div>
   ):<p>No teammate preferences listed.</p>}
   <h3>About</h3>
   <p>{person.about||'No description added.'}</p>
  </div>
 );
}
