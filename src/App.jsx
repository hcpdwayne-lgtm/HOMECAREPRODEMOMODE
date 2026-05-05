import { useState, useMemo, useRef, useEffect } from "react";

// ─── Theme ────────────────────────────────────────────────────────────────────
// Inject Nunito font
if(typeof document!=="undefined"){
  const existing=document.getElementById("nunito-font");
  if(!existing){
    const link=document.createElement("link");
    link.id="nunito-font";
    link.rel="stylesheet";
    link.href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap";
    document.head.appendChild(link);
  }
}

const T = {
  p1:"#00B4A6", p2:"#0891B2", p3:"#67E8F9",
  g1:"#22C55E", g2:"#86EFAC",
  r1:"#EF4444", r2:"#FCA5A5",
  a1:"#F59E0B", a2:"#FCD34D",
  b1:"#6366F1", b2:"#A5B4FC",
  white:"#FFFFFF", off:"#F9FAFB",
  card:"#FFFFFF",
  text:"#111827", textSub:"#4B5563", textLight:"#9CA3AF",
  border:"#D1D5DB", borderLight:"#F3F4F6",
  navy:"#134E4A",
  // Colorful accent palette
  c1:"#F59E0B", c2:"#EC4899", c3:"#8B5CF6", c4:"#06B6D4", c5:"#22C55E",
  gradStart:"#00B4A6", gradEnd:"#0891B2",
};

const grad = `linear-gradient(135deg, ${T.gradStart}, ${T.gradEnd})`;
const gradG = `linear-gradient(135deg, #10B981, #059669)`;
const gradA = `linear-gradient(135deg, #F59E0B, #D97706)`;
const gradR = `linear-gradient(135deg, #EF4444, #DC2626)`;

const inp = {
  width:"100%", padding:"12px 14px", fontSize:14, borderRadius:12,
  border:`2px solid ${T.text}`, background:T.white, color:T.text,
  boxSizing:"border-box", outline:"none", fontFamily:"inherit",
  transition:"border-color 0.2s",
};


// Colorful theme - rotating accent colors for cards
const CARD_ACCENTS = ["#F59E0B","#EC4899","#8B5CF6","#06B6D4","#22C55E","#EF4444","#F97316"];
const cardAccent = (id) => CARD_ACCENTS[Math.abs(id.charCodeAt(0)+id.charCodeAt(id.length-1)) % CARD_ACCENTS.length];
const AGENCY_NAME = "HomeCare Pro";
const CANCEL_REASONS = ["Emergency","Unable to reach patient","Patient declined visit","Personal conflict","Weather/safety","Other"];
const AGE_RANGES = ["0-17 (Pediatric)","18-39 (Adult)","40-64 (Middle Age)","65-74 (Senior)","75+ (Elderly)"];
const NEIGHBORHOODS = {
  "Boca Raton":["North Boca","South Boca","West Boca","East Boca","Boca del Mar"],
  "Delray Beach":["North Delray","Downtown Delray","West Delray","Lake Ida"],
  "Boynton Beach":["North Boynton","West Boynton","Downtown Boynton"],
  "Deerfield Beach":["North Deerfield","South Deerfield","West Deerfield"],
  "Pompano Beach":["North Pompano","East Pompano","West Pompano"],
};
const CITIES = Object.keys(NEIGHBORHOODS);

// Haversine distance in miles
const hav = (a,b,c,d) => {
  const R=3958.8,dL=(c-a)*Math.PI/180,dO=(d-b)*Math.PI/180;
  const x=Math.sin(dL/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(dO/2)**2;
  return R*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));
};

// Simulated geocoding - in production this would be a server call
const cityCoords = {
  "Boca Raton":[26.3683,-80.1289],
  "Delray Beach":[26.4615,-80.0728],
  "Boynton Beach":[26.5317,-80.0905],
  "Deerfield Beach":[26.3184,-80.0998],
  "Pompano Beach":[26.2379,-80.1248],
};
const neighborhoodOffset = {
  "North":0.02, "South":-0.02, "West":-0.02, "East":0.02,
  "Downtown":0.005, "Lake":0.01, "del":0.008,
};
function getCoords(city, neighborhood) {
  const base = cityCoords[city] || [26.3683,-80.1289];
  let latOff=0, lonOff=0;
  Object.entries(neighborhoodOffset).forEach(([k,v])=>{
    if(neighborhood?.includes(k)){latOff+=v*0.5; lonOff+=v*0.5;}
  });
  // Add small random offset to simulate different locations
  return [base[0]+latOff+(Math.random()-0.5)*0.01, base[1]+lonOff+(Math.random()-0.5)*0.01];
}

const fmtDate = d => new Date(d+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});
const fmtTime = iso => new Date(iso).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
const fmtDT = iso => new Date(iso).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
const genCaseId = () => `CR-${new Date().getFullYear()}-${String(Math.floor(Math.random()*9000)+1000)}`;

const DC_POOL = [
  {bg:"#EDE9FE",fg:"#6C63FF"},{bg:"#DBEAFE",fg:"#2563EB"},
  {bg:"#D1FAE5",fg:"#059669"},{bg:"#FEF3C7",fg:"#D97706"},
  {bg:"#FCE7F3",fg:"#9D174D"},{bg:"#E0F2FE",fg:"#0369A1"},
];
const dc = (d,all) => DC_POOL[Math.max(0,all.indexOf(d))%DC_POOL.length];

// ─── Shift Time Options ───────────────────────────────────────────────────────
const SHIFT_TIMES = [
  "8:00 AM","9:00 AM","10:00 AM","11:00 AM","12:00 PM",
  "1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM",
  "6:00 PM","7:00 PM","8:00 PM"
];
const buildShift = (start,end) => start&&end ? `${start} – ${end}` : "";
const shiftHrsFromTimes = (start,end) => {
  if(!start||!end) return 1;
  const toH = t => { const [h,m]=t.split(":"); const [min,ap]=m.split(" "); return (+h%12)+(ap==="PM"?12:0)+(+min/60); };
  return Math.max(1, Math.round(toH(end)-toH(start)));
};

// ─── LPN Eligibility Helper ───────────────────────────────────────────────────
const lpnEligible = (specIds, allSpecs) => {
  return specIds.every(id => {
    const sp = allSpecs.find(s=>s.id===id);
    return sp && sp.allowedDisciplines.includes("LPN");
  });
};

// ─── Draft Case Generator ─────────────────────────────────────────────────────
const FREQ_UNITS = ["day","week","month"];
const DUR_UNITS  = ["days","weeks","months"];

function generateDrafts(parentJob, recs, startDate, allSpecs) {
  // recs = [{disc, specIds, freqNum, freqUnit, durNum, durUnit}]
  const drafts = [];
  recs.forEach(rec => {
    const { disc, specIds, freqNum, freqUnit, durNum, durUnit } = rec;
    // Calculate total visits
    const freqN = +freqNum || 1;
    const durN  = +durNum  || 1;
    let totalVisits = freqN * durN;
    // freqUnit = visits per X, durUnit = for Y
    // e.g. 2 per week for 4 weeks = 8 visits
    // if mismatch units, normalize to days
    if(freqUnit === "week" && durUnit === "months") totalVisits = freqN * 4 * durN;
    if(freqUnit === "day"  && durUnit === "weeks")  totalVisits = freqN * 7 * durN;
    if(freqUnit === "day"  && durUnit === "months") totalVisits = freqN * 30 * durN;
    if(freqUnit === "month"&& durUnit === "weeks")  totalVisits = Math.round(freqN / 4 * durN);
    totalVisits = Math.min(totalVisits, 60); // safety cap

    // Spread dates evenly
    const start = new Date(startDate+"T12:00:00");
    // Gap between visits in days
    let gapDays = 1;
    if(freqUnit === "week")  gapDays = Math.round(7/freqN);
    if(freqUnit === "month") gapDays = Math.round(30/freqN);

    for(let i=0; i<totalVisits; i++){
      const d = new Date(start);
      d.setDate(start.getDate() + i * gapDays);
      const dateStr = d.toISOString().slice(0,10);
      const suffix = `${disc}-${i+1}`;
      const coords = getCoords(parentJob.city, parentJob.neighborhood);
      drafts.push({
        id:`${parentJob.caseRefId}-${suffix}`,
        caseRefId:`${parentJob.caseRefId}-${suffix}`,
        parentId: parentJob.id,
        city: parentJob.city,
        neighborhood: parentJob.neighborhood,
        lat: coords[0], lon: coords[1],
        date: dateStr,
        shift: "",
        shiftStart: "", shiftEnd: "",
        shiftHrs: 1,
        disciplines: [disc],
        specialties: specIds,
        ageRange: parentJob.ageRange,
        urgent: false,
        notes: `Follow-on from eval ${parentJob.caseRefId}. Visit ${i+1} of ${totalVisits}.`,
        status: "Draft",
        claimedBy: null, visitTime: null,
        priorityNurse: null, priorityUntil: null, priorityHours: 2,
        completed: false, checkedIn: null, checkedOut: null,
        tasks: [], cancelReason: null,
        isEval: false,
        isDraft: true,
        freqSummary: `${freqN}x/${freqUnit} for ${durN} ${durUnit}`,
      });
    }
  });
  return drafts;
}

// ─── Seed Data ────────────────────────────────────────────────────────────────
const INIT_DISC = ["RN","LPN"];
const INIT_SPECS = [
  {id:"s1",name:"Wound Care",allowedDisciplines:["RN","LPN"]},
  {id:"s2",name:"IV Infusion",allowedDisciplines:["RN"]},
  {id:"s3",name:"Medication Mgmt",allowedDisciplines:["RN","LPN"]},
  {id:"s4",name:"Post-Op Care",allowedDisciplines:["RN"]},
  {id:"s5",name:"Mobility Assist",allowedDisciplines:["RN","LPN"]},
];
const INIT_USERS = [
  {id:1,name:"Alex Rivera",email:"alex@agency.com",role:"Admin",phone:"5615550001",lat:26.3683,lon:-80.1289,disciplines:[],tokens:0,maxTokensPerDay:8,cancelCount:0,completedCount:0,rating:5.0,avatar:null,passcode:"1234"},
  {id:2,name:"Jordan Lee",email:"jordan@agency.com",role:"RN",phone:"5615550002",lat:26.3512,lon:-80.0845,disciplines:["RN"],tokens:2,maxTokensPerDay:8,cancelCount:0,completedCount:3,rating:4.5,avatar:null,passcode:"1234"},
  {id:3,name:"Morgan Kim",email:"morgan@agency.com",role:"LPN",phone:"5615550003",lat:26.3445,lon:-80.1234,disciplines:["LPN"],tokens:0,maxTokensPerDay:8,cancelCount:1,completedCount:2,rating:3.8,avatar:null,passcode:"1234"},
  {id:4,name:"Casey Patel",email:"casey@agency.com",role:"RN",phone:"5615550004",lat:26.3934,lon:-80.1756,disciplines:["RN"],tokens:0,maxTokensPerDay:8,cancelCount:0,completedCount:1,rating:4.2,avatar:null,passcode:"1234"},
];

// Generate simulated coords for each job
const j1c = getCoords("Boca Raton","North Boca");
const j2c = getCoords("Boca Raton","South Boca");
const j3c = getCoords("Delray Beach","Downtown Delray");
const j4c = getCoords("Boynton Beach","West Boynton");
const j5c = getCoords("Boca Raton","West Boca");

const INIT_JOBS = [
  {id:"CR-2024-0042",caseRefId:"CR-2024-0042",city:"Boca Raton",neighborhood:"North Boca",lat:j1c[0],lon:j1c[1],date:"2026-04-28",shift:"10:30 AM – 1:30 PM",shiftHrs:3,disciplines:["RN"],specialties:["s1","s3"],ageRange:"65-74 (Senior)",status:"Claimed",claimedBy:"jordan@agency.com",visitTime:null,priorityNurse:null,priorityUntil:null,priorityHours:2,completed:false,urgent:true,checkedIn:null,checkedOut:null,tasks:[],cancelReason:null,notes:""},
  {id:"CR-2024-0043",caseRefId:"CR-2024-0043",city:"Boca Raton",neighborhood:"South Boca",lat:j2c[0],lon:j2c[1],date:"2026-04-28",shift:"2:00 PM – 5:00 PM",shiftHrs:3,disciplines:["LPN"],specialties:["s5"],ageRange:"40-64 (Middle Age)",status:"Available",claimedBy:null,visitTime:null,priorityNurse:null,priorityUntil:null,priorityHours:2,completed:false,urgent:false,checkedIn:null,checkedOut:null,tasks:[],cancelReason:null,notes:""},
  {id:"CR-2024-0044",caseRefId:"CR-2024-0044",city:"Delray Beach",neighborhood:"Downtown Delray",lat:j3c[0],lon:j3c[1],date:"2026-04-29",shift:"8:00 AM – 12:00 PM",shiftHrs:4,disciplines:["RN"],specialties:["s2"],ageRange:"75+ (Elderly)",status:"Available",claimedBy:null,visitTime:null,priorityNurse:"jordan@agency.com",priorityUntil:Date.now()+90*60*1000,priorityHours:2,completed:false,urgent:true,checkedIn:null,checkedOut:null,tasks:[],cancelReason:null,notes:"Patient has limited mobility."},
  {id:"CR-2024-0045",caseRefId:"CR-2024-0045",city:"Boynton Beach",neighborhood:"West Boynton",lat:j4c[0],lon:j4c[1],date:"2026-04-29",shift:"11:00 PM – 7:00 AM",shiftHrs:8,disciplines:["RN","LPN"],specialties:["s3"],ageRange:"65-74 (Senior)",status:"Available",claimedBy:null,visitTime:null,priorityNurse:null,priorityUntil:null,priorityHours:2,completed:false,urgent:false,checkedIn:null,checkedOut:null,tasks:[],cancelReason:null,notes:""},
  {id:"CR-2024-0046",caseRefId:"CR-2024-0046",city:"Boca Raton",neighborhood:"West Boca",lat:j5c[0],lon:j5c[1],date:"2026-04-30",shift:"7:00 AM – 10:00 AM",shiftHrs:3,disciplines:["RN","LPN"],specialties:["s1","s5"],ageRange:"18-39 (Adult)",status:"Available",claimedBy:null,visitTime:null,priorityNurse:null,priorityUntil:null,priorityHours:2,completed:false,urgent:false,checkedIn:null,checkedOut:null,tasks:[],cancelReason:null,notes:""},
];

const INIT_MSGS = [
  {id:"m1",from:"alex@agency.com",to:"jordan@agency.com",text:"Hi Jordan, we have a new urgent case available in your area.",timestamp:new Date(Date.now()-30*60000).toISOString(),read:true,caseId:null},
  {id:"m2",from:"jordan@agency.com",to:"alex@agency.com",text:"Thanks! I'll check it out.",timestamp:new Date(Date.now()-28*60000).toISOString(),read:true,caseId:null},
  {id:"m3",from:"alex@agency.com",to:"jordan@agency.com",text:"Great! Let us know if you can take it.",timestamp:new Date(Date.now()-25*60000).toISOString(),read:true,caseId:null},
  {id:"m4",from:"jordan@agency.com",to:"alex@agency.com",text:"On my way! 👍",timestamp:new Date(Date.now()-20*60000).toISOString(),read:false,caseId:null},
];

const INIT_NOTIFS = [
  {id:"n1",text:"New urgent case available near you",sub:"CR-2024-0044 · Delray Beach",time:new Date(Date.now()-15*60000).toISOString(),read:false,type:"urgent"},
  {id:"n2",text:"Admin sent you a message",sub:"Check your messages",time:new Date(Date.now()-45*60000).toISOString(),read:false,type:"message"},
  {id:"n3",text:"Your visit for CR-2024-0042 has been confirmed",sub:"10:30 AM today",time:new Date(Date.now()-2*3600000).toISOString(),read:true,type:"confirm"},
  {id:"n4",text:"Schedule updated",sub:"May 19, 5:00 PM",time:new Date(Date.now()-24*3600000).toISOString(),read:true,type:"info"},
];

// ─── Shared Atoms ─────────────────────────────────────────────────────────────
function Pill({label,bg,fg,sm=false}){
  return <span style={{fontSize:sm?10:11,fontWeight:700,padding:sm?"1px 6px":"2px 9px",borderRadius:99,background:bg,color:fg,whiteSpace:"nowrap",letterSpacing:0.2}}>{label}</span>;
}
function Stars({score,sz=13}){
  return <span>{[1,2,3,4,5].map(i=><span key={i} style={{fontSize:sz,color:i<=Math.round(score)?"#F59E0B":"#E5E7EB"}}>★</span>)}<span style={{fontSize:sz-1,color:T.textSub,marginLeft:3}}>{score.toFixed(1)}</span></span>;
}
function Ava({name,size=40,photo=null}){
  if(photo) return <img src={photo} alt={name} style={{width:size,height:size,borderRadius:"50%",objectFit:"cover",flexShrink:0}}/>;
  const i=name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
  return <div style={{width:size,height:size,borderRadius:"50%",background:grad,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:size*0.35,fontWeight:700,flexShrink:0}}>{i}</div>;
}
function LI({label,field,type="text",placeholder,value,onChange,hint}){
  return <div style={{marginBottom:14}}>
    <div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>{label}</div>
    <input type={type} value={value} placeholder={placeholder} onChange={e=>onChange(field,e.target.value)} style={inp}/>
    {hint&&<div style={{fontSize:11,color:T.textLight,marginTop:4}}>{hint}</div>}
  </div>;
}
function PrimaryBtn({label,onClick,disabled=false,full=true,color=grad,sm=false,icon}){
  return <button onClick={onClick} disabled={disabled} style={{width:full?"100%":"auto",padding:sm?"9px 18px":"14px 20px",background:disabled?"#E5E7EB":color,color:disabled?T.textLight:"#fff",border:`2px solid ${disabled?"#E5E7EB":T.text}`,borderRadius:14,fontSize:sm?13:15,fontWeight:700,cursor:disabled?"not-allowed":"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",justifyContent:"center",gap:8,boxShadow:disabled?"none":"3px 3px 0px rgba(0,0,0,0.12)"}}>
    {icon&&<span style={{fontSize:18}}>{icon}</span>}{label}
  </button>;
}
function GhostBtn({label,onClick,full=false,sm=false,color=T.p1}){
  return <button onClick={onClick} style={{width:full?"100%":"auto",padding:sm?"9px 16px":"12px 20px",background:"transparent",color,border:`2px solid ${color}`,borderRadius:14,fontSize:sm?13:14,fontWeight:600,cursor:"pointer",fontFamily:"inherit",boxShadow:"3px 3px 0px rgba(0,0,0,0.1)"}}>
    {label}
  </button>;
}
function Card({children,style={},onClick}){
  return <div onClick={onClick} style={{background:T.white,borderRadius:16,border:`2px solid ${T.text}`,padding:16,marginBottom:12,boxShadow:"3px 3px 0px rgba(0,0,0,0.12)",...style}}>{children}</div>;
}

// ─── Overlay Wrappers ─────────────────────────────────────────────────────────
function Sheet({title,sub,onClose,children,noPad=false}){
  return <div style={{position:"fixed",inset:0,background:"rgba(30,27,75,0.5)",zIndex:500,display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
    <div style={{background:T.white,borderRadius:"24px 24px 0 0",width:"100%",maxWidth:520,maxHeight:"92vh",overflowY:"auto"}}>
      <div style={{width:36,height:4,background:T.border,borderRadius:99,margin:"12px auto 0"}}/>
      <div style={{padding:"16px 20px 4px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <div style={{fontWeight:700,fontSize:18,color:T.text}}>{title}</div>
          {sub&&<div style={{fontSize:13,color:T.textSub,marginTop:2}}>{sub}</div>}
        </div>
        <button onClick={onClose} style={{background:T.borderLight,border:"none",width:32,height:32,borderRadius:"50%",cursor:"pointer",fontSize:16,color:T.textSub,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
      </div>
      <div style={{padding:noPad?"0":"20px"}}>{children}</div>
    </div>
  </div>;
}
function Dialog({title,onClose,children}){
  return <div style={{position:"fixed",inset:0,background:"rgba(30,27,75,0.5)",zIndex:500,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
    <div style={{background:T.white,borderRadius:20,padding:"24px 20px",width:"100%",maxWidth:380,border:`2px solid ${T.text}`,boxShadow:"5px 5px 0px rgba(0,0,0,0.12)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <span style={{fontWeight:700,fontSize:18,color:T.text}}>{title}</span>
        <button onClick={onClose} style={{background:T.borderLight,border:"none",width:32,height:32,borderRadius:"50%",cursor:"pointer",fontSize:16,color:T.textSub}}>✕</button>
      </div>
      {children}
    </div>
  </div>;
}

// ─── Lock Screen ──────────────────────────────────────────────────────────────
function LockScreen({users,onUnlock}){
  const [selectedUser,setSelectedUser] = useState(users[1]);
  const [passcode,setPasscode] = useState("");
  const [error,setError] = useState("");
  const [step,setStep] = useState("select"); // select | pin

  const handlePin = (digit) => {
    if(digit==="del"){ setPasscode(p=>p.slice(0,-1)); return; }
    const next = passcode+digit;
    setPasscode(next);
    if(next.length===4){
      if(next===selectedUser.passcode){
        onUnlock(selectedUser);
      } else {
        setError("Incorrect passcode");
        setTimeout(()=>{setPasscode("");setError("");},800);
      }
    }
  };

  if(step==="select") return (
    <div style={{minHeight:"100vh",background:"#F0FDFA",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <div style={{fontWeight:900,fontSize:28,color:T.text,marginBottom:4,letterSpacing:0.5}}>HomeCare Pro</div>
      <div style={{fontSize:15,color:T.textSub,marginBottom:36}}>Select your account to continue</div>
      <div style={{width:"100%",maxWidth:360}}>
        {users.map(u=>(
          <div key={u.id} onClick={()=>{setSelectedUser(u);setStep("pin");}} style={{display:"flex",alignItems:"center",gap:14,background:T.white,borderRadius:16,padding:"14px 18px",marginBottom:10,cursor:"pointer",border:`2px solid ${T.text}`,boxShadow:"3px 3px 0px rgba(0,0,0,0.1)"}}>
            <Ava name={u.name} size={44} photo={u.avatar}/>
            <div>
              <div style={{fontWeight:700,fontSize:15,color:T.text}}>{u.name}</div>
              <div style={{fontSize:12,color:T.textSub}}>{u.role}</div>
            </div>
            <div style={{marginLeft:"auto",color:T.textSub,fontSize:18}}>›</div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{minHeight:"100vh",background:"#F0FDFA",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <button onClick={()=>{setStep("select");setPasscode("");setError("");}} style={{position:"absolute",top:24,left:24,background:T.white,border:`2px solid ${T.text}`,borderRadius:99,padding:"8px 16px",color:T.text,fontSize:13,fontWeight:600,cursor:"pointer",boxShadow:"2px 2px 0 rgba(0,0,0,0.1)"}}>← Back</button>
      <Ava name={selectedUser.name} size={64} photo={selectedUser.avatar}/>
      <div style={{fontWeight:700,fontSize:20,color:T.text,marginTop:12,marginBottom:4}}>{selectedUser.name}</div>
      <div style={{fontSize:13,color:T.textSub,marginBottom:36}}>{selectedUser.role}</div>
      <div style={{display:"flex",gap:14,marginBottom:8}}>
        {[0,1,2,3].map(i=>(
          <div key={i} style={{width:16,height:16,borderRadius:"50%",background:i<passcode.length?T.p1:"#E5E7EB",border:`2px solid ${i<passcode.length?T.p1:T.border}`,transition:"background 0.15s"}}/>
        ))}
      </div>
      {error&&<div style={{fontSize:13,color:T.r1,marginBottom:8,fontWeight:600}}>{error}</div>}
      <div style={{fontSize:13,color:T.textSub,marginBottom:28}}>Enter passcode (demo: 1234)</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,width:"100%",maxWidth:260}}>
        {["1","2","3","4","5","6","7","8","9","","0","del"].map((d,i)=>(
          d===""?<div key={i}/>:
          <button key={i} onClick={()=>handlePin(d)} style={{aspectRatio:"1",borderRadius:"50%",background:T.white,border:`2px solid ${T.text}`,color:T.text,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)",fontSize:d==="del"?18:22,fontWeight:600,cursor:"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",justifyContent:"center"}}>
            {d==="del"?"⌫":d}
          </button>
        ))}
      </div>
      <div style={{marginTop:24,fontSize:13,color:T.textSub}}>🔒 Biometric login coming soon</div>
    </div>
  );
}

// ─── Bottom Dock ──────────────────────────────────────────────────────────────
function Dock({active,onChange,notifCount,msgCount}){
  const tabs=[
    {id:"home",label:"Home",icon:"🏠"},
    {id:"cases",label:"Cases",icon:"📋"},
    {id:"schedule",label:"Schedule",icon:"📅"},
    {id:"messages",label:"Messages",icon:"💬",badge:msgCount},
    {id:"profile",label:"Profile",icon:"👤"},
  ];
  return (
    <div style={{position:"fixed",bottom:16,left:"50%",transform:"translateX(-50%)",zIndex:100,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{display:"flex",alignItems:"center",gap:4,background:"#00B4A6",borderRadius:99,padding:"8px 10px",boxShadow:"0 8px 32px rgba(0,180,166,0.35)",border:"2px solid rgba(255,255,255,0.2)"}}>
        {tabs.map(t=>{
          const isActive=active===t.id;
          return(
            <button key={t.id} onClick={()=>onChange(t.id)} style={{position:"relative",display:"flex",alignItems:"center",gap:isActive?7:0,padding:isActive?"9px 16px":"10px 14px",borderRadius:99,border:"none",background:isActive?"rgba(255,255,255,0.15)":"transparent",cursor:"pointer",fontFamily:"inherit",transition:"all 0.2s"}}>
              {/* Badge */}
              {t.badge>0&&<div style={{position:"absolute",top:4,right:isActive?10:6,background:T.r1,color:"#fff",borderRadius:99,fontSize:9,fontWeight:700,padding:"1px 4px",minWidth:14,textAlign:"center",zIndex:1}}>{t.badge}</div>}
              <span style={{fontSize:20,lineHeight:1,filter:isActive?"none":"grayscale(0.3)",opacity:isActive?1:0.55}}>{t.icon}</span>
              {isActive&&<span style={{fontSize:12,fontWeight:800,color:"#fff",whiteSpace:"nowrap",letterSpacing:0.2}}>{t.label}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Home Screen (Colorful Theme) ─────────────────────────────────────────────
function HomeScreen({cu,jobs,users,allDisc,specs,onNav,notifs,onCasePress}){
  const me = users.find(u=>u.id===cu.id)||cu;
  const myJobs = jobs.filter(j=>j.claimedBy===cu.email&&!j.completed);
  const todayStr = new Date().toISOString().slice(0,10);
  const todayCases = jobs.filter(j=>j.claimedBy===cu.email&&j.date===todayStr);
  const nextCase = myJobs.sort((a,b)=>a.date.localeCompare(b.date))[0];
  const weeklyGoal = me.maxTokensPerDay*5;
  const weeklyDone = me.completedCount;
  const pct = Math.min(100,Math.round((weeklyDone/weeklyGoal)*100));
  const urgentOpen = jobs.filter(j=>j.urgent&&j.status==="Available"&&(j.disciplines||[]).includes(cu.role));
  const unreadNotifs = notifs.filter(n=>!n.read).length;
  const hour = new Date().getHours();
  const greeting = hour<12?"Good morning":hour<17?"Good afternoon":"Good evening";

  return <div style={{paddingBottom:80}}>
    {/* Header */}
    <div style={{background:"#00B4A6",padding:"16px 16px 20px",borderRadius:24,marginBottom:20,marginTop:12,marginLeft:12,marginRight:12}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:20}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <Ava name={me.name} size={48} photo={me.avatar}/>
          <div>
            <div style={{fontSize:13,color:"rgba(255,255,255,0.9)",fontWeight:600}}>{greeting} 👋</div>
            <div style={{fontSize:20,fontWeight:900,color:"#fff"}}>{me.name.split(" ")[0]}!</div>
            <div style={{display:"flex",alignItems:"center",gap:6,marginTop:2}}>
              <div style={{width:8,height:8,borderRadius:"50%",background:"#fff"}}/>
              <span style={{fontSize:12,color:"#fff",fontWeight:600}}>{cu.role} · Available</span>
            </div>
          </div>
        </div>
        <div style={{display:"flex",gap:10}}>
          <button onClick={()=>onNav("notifications")} style={{background:"rgba(255,255,255,0.2)",border:"1px solid rgba(255,255,255,0.3)",width:40,height:40,borderRadius:"50%",cursor:"pointer",fontSize:18,position:"relative",display:"flex",alignItems:"center",justifyContent:"center"}}>
            🔔
            {unreadNotifs>0&&<div style={{position:"absolute",top:2,right:2,background:T.r1,color:"#fff",borderRadius:99,fontSize:9,fontWeight:700,width:16,height:16,display:"flex",alignItems:"center",justifyContent:"center"}}>{unreadNotifs}</div>}
          </button>
        </div>
      </div>

      {/* Next visit card */}
      {nextCase?(
        <div onClick={()=>onCasePress(nextCase)} style={{background:"#F0FDFA",borderRadius:16,padding:"14px 16px",cursor:"pointer",border:`2px solid ${T.p1}`,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)"}}>
          <div style={{fontSize:11,color:T.p1,fontWeight:600,textTransform:"uppercase",letterSpacing:0.5,marginBottom:6}}>
            {nextCase.date===todayStr?"Next visit today":"Upcoming visit"}
          </div>
          <div style={{fontWeight:800,fontSize:22,color:T.text,marginBottom:2}}>{nextCase.shift.split(" – ")[0]}</div>
          <div style={{fontSize:13,color:T.textSub,marginBottom:10}}>{nextCase.caseRefId} · {nextCase.city}</div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              {(nextCase.specialties||[]).slice(0,2).map(sid=>{const sp=specs.find(s=>s.id===sid);return sp?<span key={sid} style={{fontSize:11,background:"rgba(255,255,255,0.2)",color:"#fff",padding:"2px 8px",borderRadius:99,fontWeight:600}}>{sp.name}</span>:null;})}
            </div>
            <span style={{fontSize:13,color:T.p1,fontWeight:600}}>View →</span>
          </div>
        </div>
      ):(
        <div style={{background:T.off,borderRadius:16,padding:"14px 16px",textAlign:"center",border:`2px solid ${T.border}`}}>
          <div style={{fontSize:14,color:T.textSub}}>No upcoming visits</div>
          <div style={{fontSize:12,color:T.textLight,marginTop:4}}>Browse available cases below</div>
        </div>
      )}
    </div>

    <div style={{padding:"0 16px"}}>
      {/* Progress */}
      <Card style={{marginBottom:16}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div>
            <div style={{fontWeight:700,fontSize:15,color:T.text}}>Your Progress</div>
            <div style={{fontSize:12,color:T.textSub}}>{weeklyDone} of {weeklyGoal} weekly goal</div>
          </div>
          <div style={{position:"relative",width:64,height:64}}>
            <svg width="64" height="64" style={{transform:"rotate(-90deg)"}}>
              <circle cx="32" cy="32" r="26" fill="none" stroke={T.borderLight} strokeWidth="6"/>
              <circle cx="32" cy="32" r="26" fill="none" stroke={T.p1} strokeWidth="6" strokeDasharray={`${2*Math.PI*26*pct/100} ${2*Math.PI*26}`} strokeLinecap="round"/>
            </svg>
            <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:800,fontSize:13,color:T.p1}}>{pct}%</div>
          </div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
          {[["🪙",`${me.tokens}/${me.maxTokensPerDay}`,"Tokens Today"],["✅",me.completedCount,"Completed"],["⭐",me.rating.toFixed(1),"Rating"]].map(([icon,val,lbl])=>(
            <div key={lbl} style={{background:T.off,borderRadius:10,padding:"10px 8px",textAlign:"center"}}>
              <div style={{fontSize:16}}>{icon}</div>
              <div style={{fontWeight:800,fontSize:15,color:T.text,marginTop:2}}>{val}</div>
              <div style={{fontSize:10,color:T.textSub,marginTop:1}}>{lbl}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* Urgent banner */}
      {urgentOpen.length>0&&(
        <div onClick={()=>onNav("cases")} style={{background:"#FEF2F2",borderRadius:16,padding:"14px 16px",marginBottom:16,cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",border:`2px solid ${T.r1}`,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)"}}>
          <div>
            <div style={{fontWeight:700,fontSize:14,color:T.r1}}>🚨 {urgentOpen.length} Urgent Case{urgentOpen.length>1?"s":""} Available</div>
            <div style={{fontSize:12,color:T.r1,marginTop:2}}>Tap to view and claim</div>
          </div>
          <div style={{fontSize:20,color:"#fff"}}>›</div>
        </div>
      )}

      {/* Quick actions */}
      <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>Quick Actions</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:20}}>
        {[["📋","Find Cases","cases"],["📅","My Schedule","schedule"],["💬","Messages","messages"],["📜","History","history"]].map(([icon,label,nav])=>(
          <div key={nav} onClick={()=>onNav(nav)} style={{background:T.card,borderRadius:14,padding:"14px 8px",textAlign:"center",cursor:"pointer",border:`1px solid ${T.border}`,boxShadow:"0 2px 8px rgba(0,0,0,0.04)"}}>
            <div style={{fontSize:24,marginBottom:6}}>{icon}</div>
            <div style={{fontSize:11,fontWeight:600,color:T.textSub}}>{label}</div>
          </div>
        ))}
      </div>

      {/* Upcoming visits */}
      <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>Upcoming Visits</div>
      {myJobs.length===0?(
        <Card><div style={{textAlign:"center",color:T.textSub,fontSize:14,padding:"10px 0"}}>No upcoming visits</div></Card>
      ):myJobs.slice(0,3).map(j=>(
        <div key={j.id} onClick={()=>onCasePress(j)} style={{display:"flex",alignItems:"center",gap:12,background:T.card,borderRadius:14,padding:"12px 14px",marginBottom:8,cursor:"pointer",border:`1px solid ${T.border}`,boxShadow:"0 2px 8px rgba(0,0,0,0.04)"}}>
          <div style={{width:42,height:42,borderRadius:12,background:grad,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>🏥</div>
          <div style={{flex:1}}>
            <div style={{fontWeight:600,fontSize:14,color:T.text}}>{j.caseRefId}</div>
            <div style={{fontSize:12,color:T.textSub,marginTop:2}}>{j.shift} · {j.city}</div>
          </div>
          <div style={{textAlign:"right"}}>
            <Pill label="Confirmed" bg="#D1FAE5" fg="#059669" sm/>
            <div style={{fontSize:11,color:T.textSub,marginTop:4}}>{fmtDate(j.date)}</div>
          </div>
        </div>
      ))}
    </div>
  </div>;
}

// ─── Cases Screen ─────────────────────────────────────────────────────────────
function CasesScreen({jobs,cu,users,allDisc,specs,followUpPrefs,onCasePress,onClaim}){
  const [filter,setFilter] = useState("All");
  const me = users.find(u=>u.id===cu.id)||cu;

  const visible = useMemo(()=>{
    return jobs.filter(j=>{
      if(j.status!=="Available"||j.completed) return false;
      if(!(j.disciplines||[]).some(d=>me.disciplines.includes(d)||d===cu.role)) return false;
      if(filter==="Urgent") return j.urgent;
      if(filter==="Today") return j.date===new Date().toISOString().slice(0,10);
      if(filter==="Long Shift") return j.shiftHrs>=6;
      return true;
    });
  },[jobs,cu,filter,me]);

  const getDist = (j) => {
    if(!me.lat||!j.lat) return null;
    return hav(me.lat,me.lon,j.lat,j.lon).toFixed(1);
  };

  const filters = ["All","Urgent","Today","Long Shift"];

  return <div style={{paddingBottom:80}}>
    <div style={{background:T.white,padding:"12px 16px 16px",borderRadius:0,marginBottom:12,marginTop:0,marginLeft:0,marginRight:0,borderBottom:`2px solid ${T.border}`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{fontWeight:800,fontSize:22,color:T.text}}>Find Cases</div>
        <div style={{display:"flex",gap:8}}>
          <button style={{background:T.off,border:`1px solid ${T.border}`,width:36,height:36,borderRadius:"50%",cursor:"pointer",fontSize:16,color:T.text}}>🔍</button>
        </div>
      </div>
      <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:4}}>
        {filters.map(f=>(
          <button key={f} onClick={()=>setFilter(f)} style={{padding:"7px 16px",borderRadius:99,border:"none",fontSize:13,fontWeight:600,cursor:"pointer",background:filter===f?T.p1:T.white,color:filter===f?"#fff":T.textSub,border:`2px solid ${filter===f?T.p1:T.border}`,whiteSpace:"nowrap",fontFamily:"inherit",flexShrink:0}}>
            {f}
          </button>
        ))}
      </div>
    </div>

    <div style={{padding:"0 16px"}}>
      {visible.length===0?(
        <Card><div style={{textAlign:"center",color:T.textSub,padding:"30px 0"}}>No cases match this filter</div></Card>
      ):visible.map(job=>{
        const dist = getDist(job);
        const pActive = job.priorityNurse&&job.priorityUntil&&Date.now()<job.priorityUntil;
        const isMyPri = pActive&&job.priorityNurse===cu.email;
        const isBlocked = pActive&&job.priorityNurse!==cu.email;
        return (
          <div key={job.id} onClick={()=>onCasePress(job)} style={{background:T.card,borderRadius:16,border:`1px solid ${T.border}`,padding:"14px 16px",marginBottom:10,cursor:"pointer",boxShadow:"0 2px 8px rgba(0,0,0,0.04)",borderLeft:`4px solid ${job.urgent?T.r1:T.p1}`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
              <div style={{flex:1}}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
                  {job.urgent&&<Pill label="Urgent" bg={T.r2} fg={T.r1} sm/>}
                  {isMyPri&&<Pill label="⭐ Priority" bg="#EDE9FE" fg={T.p1} sm/>}
                  <span style={{fontSize:12,color:T.textSub,fontWeight:500}}>{job.date===new Date().toISOString().slice(0,10)?"Today":fmtDate(job.date)}</span>
                </div>
                <div style={{fontWeight:700,fontSize:15,color:T.text}}>{job.caseRefId}</div>
                <div style={{fontSize:13,color:T.textSub,marginTop:2}}>{job.shift} · {job.shiftHrs} hrs</div>
              </div>
              <div style={{textAlign:"right",flexShrink:0,marginLeft:10}}>
                {dist&&<div style={{fontWeight:700,fontSize:15,color:T.p1}}>{dist} mi</div>}
                <div style={{fontSize:12,color:T.textSub,marginTop:2}}>{job.city}</div>
                <div style={{fontSize:11,color:T.textLight,marginTop:1}}>{job.neighborhood}</div>
              </div>
            </div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:8}}>
              {(job.disciplines||[]).map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg} sm/>;}) }
              {(job.specialties||[]).map(sid=>{const sp=specs.find(s=>s.id===sid);return sp?<Pill key={sid} label={sp.name} bg="#EDE9FE" fg={T.p1} sm/>:null;}) }
            </div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span style={{fontSize:12,color:T.textSub}}>Age: {job.ageRange}</span>
              {isBlocked
                ?<span style={{fontSize:11,color:T.a1,fontWeight:600}}>Priority window active</span>
                :<span style={{fontSize:13,fontWeight:600,color:T.p1}}>View details →</span>
              }
            </div>
          </div>
        );
      })}
    </div>
  </div>;
}

// ─── Interactive Map Component ────────────────────────────────────────────────
function CaseMap({lat,lon,city,neighborhood,claimed=false}){
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(()=>{
    if(!mapRef.current) return;
    // Load Leaflet dynamically
    if(!window.L){
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";
      document.head.appendChild(link);
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
      script.onload = () => initMap();
      document.head.appendChild(script);
    } else {
      initMap();
    }
    function initMap(){
      if(mapInstanceRef.current){ mapInstanceRef.current.remove(); mapInstanceRef.current=null; }
      const L = window.L;
      const map = L.map(mapRef.current,{zoomControl:false,attributionControl:false}).setView([lat,lon],14);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);
      if(claimed){
        const icon = L.divIcon({html:`<div style="background:linear-gradient(135deg,#6C63FF,#8B5CF6);width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 4px 12px rgba(108,99,255,0.4)"></div>`,className:"",iconAnchor:[18,36]});
        L.marker([lat,lon],{icon}).addTo(map);
      } else {
        // Show blurred area circle for unclaimed
        L.circle([lat,lon],{radius:800,color:T.p1,fillColor:T.p1,fillOpacity:0.15,weight:2}).addTo(map);
      }
      mapInstanceRef.current = map;
    }
    return ()=>{ if(mapInstanceRef.current){mapInstanceRef.current.remove();mapInstanceRef.current=null;} };
  },[lat,lon,claimed]);

  return <div ref={mapRef} style={{width:"100%",height:"100%",borderRadius:16}}/>;
}

// ─── Case Detail Sheet ────────────────────────────────────────────────────────
function CaseDetail({job,cu,users,allDisc,specs,followUpPrefs,signatures,onClaim,onClose,onFollowUp,onComplete,onCancelCase}){
  const me = users.find(u=>u.id===cu.id)||cu;
  const dist = me.lat&&job.lat ? hav(me.lat,me.lon,job.lat,job.lon).toFixed(1) : null;
  const isMine = job.claimedBy===cu.email;
  const isSigned = !!signatures[job.id];
  const sk = job.completed?"Completed":job.status;
  const pActive = job.priorityNurse&&job.priorityUntil&&Date.now()<job.priorityUntil;
  const isBlocked = pActive&&job.priorityNurse!==cu.email;
  const myFU = followUpPrefs[job.id]?.nurseEmail===cu.email;
  const jobSpecs = (job.specialties||[]).map(sid=>specs.find(s=>s.id===sid)).filter(Boolean);

  const openNavigation = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${job.lat},${job.lon}`;
    window.open(url,"_blank");
  };

  return <Sheet title="Case Details" onClose={onClose} noPad>
    {/* Map */}
    <div style={{height:220,position:"relative",margin:"0 0 0 0"}}>
      <CaseMap lat={job.lat} lon={job.lon} city={job.city} neighborhood={job.neighborhood} claimed={isMine}/>
      <div style={{position:"absolute",top:12,right:12,background:"#fff",borderRadius:12,padding:"8px 12px",boxShadow:"0 4px 12px rgba(0,0,0,0.15)"}}>
        {dist&&<div style={{fontWeight:700,fontSize:16,color:T.p1}}>{dist} mi</div>}
        <div style={{fontSize:11,color:T.textSub}}>{isMine?"Your case":"away"}</div>
      </div>
      {job.urgent&&<div style={{position:"absolute",top:12,left:12,background:T.r1,color:"#fff",borderRadius:8,padding:"4px 10px",fontSize:12,fontWeight:700}}>🚨 URGENT</div>}
    </div>

    <div style={{padding:"20px 20px 0"}}>
      {/* Case header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16}}>
        <div>
          <div style={{fontWeight:800,fontSize:20,color:T.text}}>{job.caseRefId}</div>
          <div style={{fontSize:14,color:T.textSub,marginTop:3}}>{job.city} · {job.neighborhood}</div>
        </div>
        <div style={{textAlign:"right"}}>
          <Pill label={sk} bg={sk==="Available"?"#D1FAE5":sk==="Claimed"?"#FEF3C7":"#DBEAFE"} fg={sk==="Available"?"#059669":sk==="Claimed"?"#D97706":"#2563EB"}/>
        </div>
      </div>

      {/* Info grid */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16}}>
        {[["📅","Date",fmtDate(job.date)],["⏰","Shift",job.shift],["⏱","Duration",`${job.shiftHrs} hrs`],["👤","Age Range",job.ageRange]].map(([icon,lbl,val])=>(
          <div key={lbl} style={{background:T.off,borderRadius:12,padding:"10px 12px"}}>
            <div style={{fontSize:11,color:T.textSub,fontWeight:600,textTransform:"uppercase",letterSpacing:0.4,marginBottom:3}}>{icon} {lbl}</div>
            <div style={{fontSize:13,fontWeight:600,color:T.text}}>{val}</div>
          </div>
        ))}
      </div>

      {/* Care needs */}
      {jobSpecs.length>0&&<div style={{marginBottom:16}}>
        <div style={{fontWeight:700,fontSize:14,color:T.text,marginBottom:10}}>Care Needs</div>
        {jobSpecs.map(sp=>(
          <div key={sp.id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
            <div style={{width:22,height:22,borderRadius:"50%",background:"#D1FAE5",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12}}>✓</div>
            <span style={{fontSize:14,color:T.text}}>{sp.name}</span>
            <div style={{marginLeft:"auto",display:"flex",gap:4}}>
              {sp.allowedDisciplines.map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg} sm/>;}) }
            </div>
          </div>
        ))}
      </div>}

      {/* Disciplines */}
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:16}}>
        {(job.disciplines||[]).map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg}/>;}) }
      </div>

      {/* Special notes (only show to claimer) */}
      {isMine&&job.notes&&<div style={{background:"#FEF3C7",borderRadius:12,padding:"12px 14px",marginBottom:16,fontSize:13,color:"#92400E"}}>
        <div style={{fontWeight:700,marginBottom:4}}>📝 Special Notes</div>
        {job.notes}
      </div>}

      {/* Priority warning */}
      {isBlocked&&<div style={{background:"#FEF3C7",borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:13,color:"#92400E",fontWeight:600}}>⭐ Priority window active — available to all soon</div>}

      {/* Navigation button (only after claiming) */}
      {isMine&&!job.completed&&<div style={{marginBottom:12}}>
        <button onClick={openNavigation} style={{width:"100%",padding:"13px",background:gradG,color:"#fff",border:"none",borderRadius:14,fontSize:15,fontWeight:700,cursor:"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",justifyContent:"center",gap:8,boxShadow:"0 4px 15px rgba(16,185,129,0.3)"}}>
          🗺 Open in Maps for Navigation
        </button>
        <div style={{fontSize:11,color:T.textLight,textAlign:"center",marginTop:6}}>Opens your preferred navigation app</div>
      </div>}

      {isSigned&&<div style={{background:"#D1FAE5",borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:13,color:"#059669",fontWeight:600}}>✓ E-signature on file</div>}

      {/* Action buttons */}
      <div style={{display:"flex",flexDirection:"column",gap:10,paddingBottom:20}}>
        {cu.role!=="Admin"&&sk==="Available"&&!isBlocked&&(
          <div style={{display:"flex",gap:10}}>
            <GhostBtn label="Decline" onClick={onClose} full color={T.r1}/>
            <PrimaryBtn label="Accept Case" onClick={()=>onClaim(job.id)} icon="✓"/>
          </div>
        )}
        {isMine&&!job.completed&&<>
          <PrimaryBtn label="✍ Complete Visit & Sign Off" onClick={()=>{onClose();onComplete(job);}} color={gradG}/>
          <button onClick={()=>onFollowUp(job)} style={{width:"100%",padding:"11px",fontSize:13,fontWeight:700,borderRadius:12,background:myFU?"#EDE9FE":T.off,color:myFU?T.p1:T.textSub,border:`1.5px solid ${myFU?T.p1:T.border}`,cursor:"pointer",fontFamily:"inherit"}}>
            {myFU?"📅 Edit Follow-up Availability":"📅 Set Follow-up Availability"}
          </button>
          <GhostBtn label="✕ Cancel Case" onClick={()=>{onClose();onCancelCase&&onCancelCase(job);}} full color={T.r1}/>
        </>}
        {job.completed&&<div style={{textAlign:"center",padding:"12px",fontSize:14,color:T.g1,fontWeight:700,background:"#D1FAE5",borderRadius:12}}>✓ Visit Completed</div>}
      </div>
    </div>
  </Sheet>;
}

// ─── Schedule Screen ──────────────────────────────────────────────────────────
function ScheduleScreen({jobs,cu,users,specs,allDisc,onCasePress,onActiveShift}){
  const [view,setView] = useState("Day");
  const [selDate,setSelDate] = useState(new Date().toISOString().slice(0,10));
  const myJobs = jobs.filter(j=>j.claimedBy===cu.email);
  const today = new Date();
  const todayStr = today.toISOString().slice(0,10);
  const dayLabels = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const activeJob = myJobs.find(j=>j.checkedIn&&!j.checkedOut&&!j.completed);

  // Day strip - 14 days
  const days = Array.from({length:14},(_,i)=>{
    const d=new Date(today); d.setDate(today.getDate()+i);
    return d.toISOString().slice(0,10);
  });

  // Week view - group by day for next 7 days
  const weekDays = Array.from({length:7},(_,i)=>{
    const d=new Date(today); d.setDate(today.getDate()+i);
    const ds=d.toISOString().slice(0,10);
    return {ds, jobs:myJobs.filter(j=>j.date===ds), d};
  });

  // Month view - current month grid
  const monthStart = new Date(today.getFullYear(),today.getMonth(),1);
  const monthDays = new Date(today.getFullYear(),today.getMonth()+1,0).getDate();
  const firstDay = monthStart.getDay();
  const monthJobCounts = {};
  myJobs.forEach(j=>{if(j.date)monthJobCounts[j.date]=(monthJobCounts[j.date]||0)+1;});

  const dayJobs = myJobs.filter(j=>j.date===selDate);

  const CaseRow = ({j})=>{
    const sk=j.completed?"Completed":j.status;
    const sc=sk==="Completed"?{bg:"#D1FAE5",fg:"#059669"}:sk==="Claimed"?{bg:"#FEF3C7",fg:"#D97706"}:{bg:"#EDE9FE",fg:T.p1};
    return <div onClick={()=>onCasePress(j)} style={{display:"flex",gap:12,background:T.card,borderRadius:14,padding:"14px",marginBottom:8,cursor:"pointer",border:`2px solid ${T.text}`,boxShadow:"3px 3px 0px rgba(0,0,0,0.1)",alignItems:"flex-start"}}>
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",minWidth:48,paddingTop:2}}>
        <div style={{fontWeight:700,fontSize:11,color:T.p1,textAlign:"center"}}>{j.shift.split(" – ")[0]}</div>
        <div style={{width:2,height:20,background:T.borderLight,margin:"4px 0"}}/>
        <div style={{fontWeight:600,fontSize:10,color:T.textSub}}>{j.shiftHrs}h</div>
      </div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontWeight:700,fontSize:14,color:T.text}}>{j.caseRefId}</div>
        <div style={{fontSize:12,color:T.textSub,marginTop:1}}>{j.city} · {j.neighborhood}</div>
        <div style={{display:"flex",gap:4,flexWrap:"wrap",marginTop:4}}>
          {(j.specialties||[]).slice(0,2).map(sid=>{const sp=specs.find(s=>s.id===sid);return sp?<Pill key={sid} label={sp.name} bg="#EDE9FE" fg={T.p1} sm/>:null;})}
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4,flexShrink:0,paddingTop:2}}>
        <Pill label={sk} bg={sc.bg} fg={sc.fg} sm/>
        {j.urgent&&<Pill label="Urgent" bg="#FEE2E2" fg={T.r1} sm/>}
      </div>
    </div>;
  };

  return <div style={{paddingBottom:80}}>
    <div style={{background:T.white,padding:"12px 16px 16px",borderRadius:0,marginBottom:12,marginTop:0,marginLeft:0,marginRight:0,borderBottom:`2px solid ${T.border}`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{fontWeight:800,fontSize:22,color:T.text}}>My Schedule</div>
        <div style={{background:"rgba(255,255,255,0.2)",borderRadius:99,padding:"2px"}}>
          {["Day","Week","Month"].map(v=>(
            <button key={v} onClick={()=>setView(v)} style={{padding:"6px 14px",borderRadius:99,border:"none",fontSize:12,fontWeight:600,cursor:"pointer",background:view===v?T.p1:"transparent",color:view===v?"#fff":T.textSub,fontFamily:"inherit"}}>{v}</button>
          ))}
        </div>
      </div>
      {/* Day strip - shown in Day and Week views */}
      {view!=="Month"&&<div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:4}}>
        {days.map(d=>{
          const dd=new Date(d+"T12:00:00");
          const hasJob=myJobs.some(j=>j.date===d);
          const isSel=d===selDate;
          return <div key={d} onClick={()=>setSelDate(d)} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,padding:"8px 10px",borderRadius:12,background:isSel?T.p1:T.off,cursor:"pointer",minWidth:44,flexShrink:0,border:`1px solid ${T.border}`}}>
            <div style={{fontSize:10,fontWeight:600,color:isSel?T.textSub:T.text}}>{dayLabels[dd.getDay()]}</div>
            <div style={{fontWeight:800,fontSize:16,color:isSel?"#fff":T.text}}>{dd.getDate()}</div>
            {hasJob&&<div style={{width:6,height:6,borderRadius:"50%",background:isSel?"#fff":T.p1}}/>}
          </div>;
        })}
      </div>}
    </div>

    <div style={{padding:"0 16px"}}>
      {activeJob&&<div onClick={()=>onActiveShift(activeJob)} style={{background:"#D1FAE5",borderRadius:16,padding:"14px 16px",marginBottom:16,cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",border:`2px solid ${T.g1}`,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)"}}>
        <div><div style={{fontWeight:700,fontSize:14,color:T.g1}}>🟢 Active Shift</div><div style={{fontSize:12,color:"rgba(255,255,255,0.8)",marginTop:2}}>{activeJob.caseRefId} · Tap to manage</div></div>
        <div style={{fontSize:20,color:T.g1}}>›</div>
      </div>}

      {/* DAY VIEW */}
      {view==="Day"&&<>
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>{selDate===todayStr?"Today":fmtDate(selDate)}</div>
        {dayJobs.length===0?<Card><div style={{textAlign:"center",color:T.textSub,padding:"20px 0"}}>No visits this day</div></Card>:dayJobs.map(j=><CaseRow key={j.id} j={j}/>)}
      </>}

      {/* WEEK VIEW */}
      {view==="Week"&&<>
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>This Week</div>
        {weekDays.map(({ds,jobs:wj,d})=>wj.length===0?null:(
          <div key={ds} style={{marginBottom:16}}>
            <div style={{fontSize:12,fontWeight:700,color:T.textSub,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8,display:"flex",alignItems:"center",gap:8}}>
              <span>{ds===todayStr?"TODAY":dayLabels[d.getDay()].toUpperCase()} {d.getDate()}</span>
              <div style={{height:1,flex:1,background:T.border}}/>
              <span>{wj.length} visit{wj.length!==1?"s":""}</span>
            </div>
            {wj.map(j=><CaseRow key={j.id} j={j}/>)}
          </div>
        ))}
        {weekDays.every(({jobs:wj})=>wj.length===0)&&<Card><div style={{textAlign:"center",color:T.textSub,padding:"20px 0"}}>No visits this week</div></Card>}
      </>}

      {/* MONTH VIEW */}
      {view==="Month"&&<>
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>{today.toLocaleDateString("en-US",{month:"long",year:"numeric"})}</div>
        <Card>
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,marginBottom:6}}>
            {["S","M","T","W","T","F","S"].map((d,i)=><div key={i} style={{textAlign:"center",fontSize:11,fontWeight:700,color:T.textSub,padding:"4px 0"}}>{d}</div>)}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2}}>
            {Array.from({length:firstDay}).map((_,i)=><div key={"e"+i}/>)}
            {Array.from({length:monthDays}).map((_,i)=>{
              const day=i+1;
              const ds=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
              const count=monthJobCounts[ds]||0;
              const isToday=ds===todayStr;
              return <div key={day} onClick={()=>{setSelDate(ds);setView("Day");}} style={{aspectRatio:"1",borderRadius:8,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",cursor:"pointer",background:isToday?T.p1:count>0?"#EDE9FE":"transparent",border:isToday?"none":`1px solid ${count>0?T.p1:T.borderLight}`}}>
                <span style={{fontSize:13,fontWeight:isToday||count>0?700:400,color:isToday?"#fff":count>0?T.p1:T.textSub}}>{day}</span>
                {count>0&&!isToday&&<div style={{width:5,height:5,borderRadius:"50%",background:T.p1,marginTop:1}}/>}
                {isToday&&count>0&&<div style={{width:5,height:5,borderRadius:"50%",background:"rgba(255,255,255,0.8)",marginTop:1}}/>}
              </div>;
            })}
          </div>
        </Card>
        <div style={{marginTop:12}}>
          {Object.entries(monthJobCounts).sort().map(([ds,count])=>{
            const dayJobs2=myJobs.filter(j=>j.date===ds);
            return <div key={ds} style={{marginBottom:12}}>
              <div style={{fontSize:12,fontWeight:700,color:T.textSub,marginBottom:6}}>{fmtDate(ds)}</div>
              {dayJobs2.map(j=><CaseRow key={j.id} j={j}/>)}
            </div>;
          })}
          {Object.keys(monthJobCounts).length===0&&<Card><div style={{textAlign:"center",color:T.textSub,padding:"20px 0"}}>No visits this month</div></Card>}
        </div>
      </>}
    </div>
  </div>;
}

// ─── Active Shift Screen ──────────────────────────────────────────────────────
function ActiveShiftScreen({job,cu,specs,onCheckOut,onComplete,onClose}){
  const [elapsed,setElapsed] = useState(0);
  const [tasks,setTasks] = useState(
    (job.specialties||[]).map(sid=>({id:sid,name:specs.find(s=>s.id===sid)?.name||sid,done:false}))
      .concat([{id:"arrived",name:"Arrived at patient location",done:!!job.checkedIn},{id:"notes",name:"Visit notes",done:false}])
  );

  useEffect(()=>{
    if(!job.checkedIn) return;
    const start = new Date(job.checkedIn).getTime();
    const interval = setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),1000);
    return ()=>clearInterval(interval);
  },[job.checkedIn]);

  const fmt = s => {
    const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60;
    return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
  };

  const allDone = tasks.filter(t=>t.id!=="notes").every(t=>t.done);
  const toggleTask = id => setTasks(p=>p.map(t=>t.id===id?{...t,done:!t.done}:t));

  return <div style={{position:"fixed",inset:0,background:T.off,zIndex:200,display:"flex",flexDirection:"column",maxWidth:480,margin:"0 auto"}}>
    {/* Header */}
    <div style={{background:grad,padding:"52px 20px 20px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <button onClick={onClose} style={{background:"rgba(255,255,255,0.25)",border:"1px solid rgba(255,255,255,0.4)",borderRadius:99,padding:"6px 14px",color:"#fff",fontSize:13,fontWeight:600,cursor:"pointer"}}>← Back</button>
        <div style={{fontWeight:700,fontSize:16,color:"#fff"}}>Active Shift</div>
        <div style={{width:60}}/>
      </div>
      <div style={{textAlign:"center"}}>
        <div style={{fontWeight:800,fontSize:18,color:"#fff",marginBottom:4}}>{job.caseRefId}</div>
        <div style={{fontSize:13,color:"rgba(255,255,255,0.7)",marginBottom:16}}>{job.city} · {job.neighborhood}</div>
        <div style={{background:"rgba(255,255,255,0.15)",borderRadius:16,padding:"16px",display:"inline-block",minWidth:200}}>
          <div style={{fontSize:12,color:"rgba(255,255,255,0.7)",marginBottom:4}}>⏱ Time Elapsed</div>
          <div style={{fontWeight:800,fontSize:32,color:"#fff",fontVariantNumeric:"tabular-nums"}}>{fmt(elapsed)}</div>
        </div>
      </div>
    </div>

    {/* Tasks */}
    <div style={{flex:1,overflowY:"auto",padding:"20px 16px"}}>
      <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>Tasks</div>
      {tasks.map(t=>(
        <div key={t.id} onClick={()=>toggleTask(t.id)} style={{display:"flex",alignItems:"center",gap:12,background:T.card,borderRadius:12,padding:"14px",marginBottom:8,cursor:"pointer",border:`1px solid ${t.done?T.g1:T.border}`}}>
          <div style={{width:24,height:24,borderRadius:"50%",background:t.done?T.g1:T.off,border:`2px solid ${t.done?T.g1:T.border}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            {t.done&&<span style={{color:"#fff",fontSize:12,fontWeight:700}}>✓</span>}
          </div>
          <span style={{fontSize:14,color:t.done?T.g1:T.text,fontWeight:t.done?600:400,textDecoration:t.done?"line-through":"none"}}>{t.name}</span>
          <div style={{marginLeft:"auto",color:T.textLight,fontSize:16}}>›</div>
        </div>
      ))}
    </div>

    {/* Bottom actions */}
    <div style={{padding:"16px",background:T.white,borderTop:`1px solid ${T.border}`}}>
      <div style={{display:"flex",gap:10,marginBottom:12}}>
        <button style={{flex:1,padding:"11px",background:"#D1FAE5",color:T.g1,border:"none",borderRadius:12,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>📞 Call Patient</button>
        <button style={{flex:1,padding:"11px",background:"#DBEAFE",color:T.b1,border:"none",borderRadius:12,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>📞 Call Admin</button>
        <button style={{flex:1,padding:"11px",background:T.r2,color:T.r1,border:"none",borderRadius:12,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>🚨 Emergency</button>
      </div>
      {!allDone&&<div style={{fontSize:12,color:T.textSub,textAlign:"center",marginBottom:10,background:T.off,borderRadius:10,padding:"8px"}}>
        ✓ Complete all tasks above, then sign off below
      </div>}
      <PrimaryBtn label="✍ Complete Visit & Sign Off" onClick={onComplete} icon="" color={gradG}/>
    </div>
  </div>;
}

// ─── Messages Screen ──────────────────────────────────────────────────────────
function MessagesScreen({msgs,users,cu,jobs,onSend}){
  const [activeThread,setActiveThread] = useState("admin");
  const [text,setText] = useState("");
  const admin = users.find(u=>u.role==="Admin");
  const bottomRef = useRef(null);
  const QUICK = ["On my way 🚗","Running late ⏰","Need help 🆘","Confirmed ✓"];

  // Build thread list: general admin thread + one per claimed case
  const myCases = jobs.filter(j=>j.claimedBy===cu.email);
  const threads = [
    {id:"admin",label:admin?.name||"Admin",sub:"General",icon:"💬",isAdmin:true},
    ...myCases.map(j=>({id:j.id,label:`Case ${j.caseRefId}`,sub:`${j.city} · ${j.shift}`,icon:"📋",isAdmin:false,job:j}))
  ];

  const currentThread = msgs.filter(m=>{
    if(activeThread==="admin") return (m.caseId===null||m.caseId===undefined)&&((m.from===cu.email&&m.to===admin?.email)||(m.from===admin?.email&&m.to===cu.email));
    return m.caseId===activeThread&&((m.from===cu.email&&m.to===admin?.email)||(m.from===admin?.email&&m.to===cu.email));
  });

  useEffect(()=>bottomRef.current?.scrollIntoView({behavior:"smooth"}),[currentThread.length,activeThread]);

  const send=(t)=>{
    if(!t.trim()) return;
    onSend(t.trim(), activeThread==="admin"?null:activeThread);
    setText("");
  };

  const [showInbox,setShowInbox] = useState(true);

  if(showInbox) return(
    <div style={{paddingBottom:80}}>
      <div style={{background:T.white,padding:"12px 16px 16px",borderRadius:0,marginBottom:12,marginTop:0,marginLeft:0,marginRight:0,borderBottom:`2px solid ${T.border}`}}>
        <div style={{fontWeight:800,fontSize:22,color:T.text}}>Messages</div>
        <div style={{fontSize:13,color:T.textSub,marginTop:4}}>{threads.length} conversation{threads.length!==1?"s":""}</div>
      </div>
      <div style={{padding:"0 16px"}}>
        {threads.map(th=>{
          const lastMsg=msgs.filter(m=>m.caseId===(th.id==="admin"?null:th.id)).slice(-1)[0];
          const unread=msgs.filter(m=>m.to===cu.email&&!m.read&&m.caseId===(th.id==="admin"?null:th.id)).length;
          return(
            <div key={th.id} onClick={()=>{setActiveThread(th.id);setShowInbox(false);}} style={{display:"flex",alignItems:"center",gap:12,background:T.card,borderRadius:14,padding:"14px",marginBottom:10,cursor:"pointer",border:`1px solid ${T.border}`,boxShadow:"0 2px 8px rgba(0,0,0,0.04)"}}>
              <div style={{width:46,height:46,borderRadius:14,background:th.isAdmin?grad:"#EDE9FE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}>{th.icon}</div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontWeight:700,fontSize:14,color:T.text}}>{th.label}</div>
                <div style={{fontSize:12,color:T.textSub,marginTop:1}}>{th.sub}</div>
                {lastMsg&&<div style={{fontSize:12,color:T.textLight,marginTop:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{lastMsg.text}</div>}
              </div>
              <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4,flexShrink:0}}>
                {lastMsg&&<div style={{fontSize:10,color:T.textLight}}>{fmtTime(lastMsg.timestamp)}</div>}
                {unread>0&&<div style={{background:T.p1,color:"#fff",borderRadius:99,fontSize:10,fontWeight:700,padding:"2px 6px",minWidth:18,textAlign:"center"}}>{unread}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const thr = threads.find(t=>t.id===activeThread);
  return(
    <div style={{display:"flex",flexDirection:"column",height:"100vh",paddingBottom:80}}>
      <div style={{background:T.white,padding:"12px 16px 16px",flexShrink:0,borderRadius:0,borderBottom:`2px solid ${T.border}`}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <button onClick={()=>setShowInbox(true)} style={{background:T.off,border:`1px solid ${T.border}`,borderRadius:99,padding:"6px 12px",color:T.text,fontSize:13,fontWeight:600,cursor:"pointer",flexShrink:0}}>←</button>
          <div style={{width:40,height:40,borderRadius:12,background:"rgba(255,255,255,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>{thr?.icon||"💬"}</div>
          <div>
            <div style={{fontWeight:700,fontSize:15,color:"#fff"}}>{thr?.label||"Messages"}</div>
            <div style={{fontSize:12,color:"rgba(255,255,255,0.7)",marginTop:1}}>{thr?.sub||""}</div>
          </div>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px",background:"#F8F7FF"}}>
        {currentThread.length===0&&<div style={{textAlign:"center",color:T.textSub,padding:"30px 0",fontSize:13}}>No messages yet. Say hi! 👋</div>}
        {currentThread.map(m=>{
          const isMe=m.from===cu.email;
          return <div key={m.id} style={{display:"flex",justifyContent:isMe?"flex-end":"flex-start",marginBottom:10}}>
            {!isMe&&<Ava name={admin?.name||"Admin"} size={28} photo={admin?.avatar}/>}
            <div style={{maxWidth:"72%",marginLeft:isMe?0:8}}>
              <div style={{background:isMe?T.p1:"#fff",color:isMe?"#fff":T.text,borderRadius:isMe?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"10px 14px",fontSize:14,lineHeight:1.4,boxShadow:"0 2px 8px rgba(0,0,0,0.08)"}}>{m.text}</div>
              <div style={{fontSize:10,color:T.textLight,marginTop:3,textAlign:isMe?"right":"left"}}>{fmtTime(m.timestamp)}</div>
            </div>
          </div>;
        })}
        <div ref={bottomRef}/>
      </div>
      <div style={{padding:"8px 16px",background:"#fff",borderTop:`1px solid ${T.border}`,display:"flex",gap:6,overflowX:"auto",flexShrink:0}}>
        {QUICK.map(q=><button key={q} onClick={()=>send(q)} style={{padding:"6px 12px",borderRadius:99,background:T.off,border:`1px solid ${T.border}`,fontSize:12,fontWeight:500,color:T.textSub,cursor:"pointer",whiteSpace:"nowrap",fontFamily:"inherit",flexShrink:0}}>{q}</button>)}
      </div>
      <div style={{padding:"12px 16px",background:"#fff",display:"flex",gap:10,alignItems:"center",flexShrink:0}}>
        <input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send(text)} placeholder="Type a message..." style={{...inp,flex:1,padding:"11px 14px",borderRadius:99,marginBottom:0}}/>
        <button onClick={()=>send(text)} disabled={!text.trim()} style={{width:42,height:42,borderRadius:"50%",background:text.trim()?T.p1:"#E5E7EB",border:"none",cursor:text.trim()?"pointer":"default",color:"#fff",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>›</button>
      </div>
    </div>
  );
}

// ─── Case History Screen ──────────────────────────────────────────────────────
function HistoryScreen({jobs,cu,specs,onCasePress}){
  const [filter,setFilter] = useState("Active");
  const myCases = jobs.filter(j=>j.claimedBy===cu.email);
  const filtered = myCases.filter(j=>{
    if(filter==="Active") return !j.completed&&j.status!=="Cancelled";
    if(filter==="Completed") return j.completed;
    if(filter==="Cancelled") return j.status==="Cancelled";
    return true;
  });

  return <div style={{paddingBottom:80}}>
    <div style={{background:T.white,padding:"12px 16px 16px",borderRadius:0,marginBottom:12,marginTop:0,marginLeft:0,marginRight:0,borderBottom:`2px solid ${T.border}`}}>
      <div style={{fontWeight:800,fontSize:22,color:T.text,marginBottom:16}}>Case History</div>
      <div style={{display:"flex",gap:8}}>
        {["Active","Completed","Cancelled","All"].map(f=>(
          <button key={f} onClick={()=>setFilter(f)} style={{padding:"7px 16px",borderRadius:99,border:"none",fontSize:13,fontWeight:600,cursor:"pointer",background:filter===f?T.p1:T.white,color:filter===f?"#fff":T.textSub,border:`2px solid ${filter===f?T.p1:T.border}`,fontFamily:"inherit",whiteSpace:"nowrap"}}>{f}</button>
        ))}
      </div>
    </div>
    <div style={{padding:"0 16px"}}>
      {filtered.length===0?(
        <Card><div style={{textAlign:"center",color:T.textSub,padding:"20px 0"}}>No {filter.toLowerCase()} cases</div></Card>
      ):filtered.map(j=>{
        const sk=j.completed?"Completed":j.status;
        const isComp=j.completed,isActive=!j.completed&&j.status!=="Cancelled";
        const iconBg=isActive?"#EDE9FE":isComp?"#D1FAE5":T.r2;
        const icon=isActive?"📋":isComp?"✅":"❌";
        return <div key={j.id} onClick={()=>onCasePress(j)} style={{display:"flex",alignItems:"center",gap:12,background:T.card,borderRadius:14,padding:"14px",marginBottom:10,cursor:"pointer",border:`1px solid ${T.border}`,boxShadow:"0 2px 8px rgba(0,0,0,0.04)"}}>
          <div style={{width:42,height:42,borderRadius:12,background:iconBg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}>{icon}</div>
          <div style={{flex:1}}>
            <div style={{fontWeight:700,fontSize:14,color:T.text}}>{j.caseRefId}</div>
            <div style={{fontSize:12,color:T.textSub,marginTop:2}}>{fmtDate(j.date)} · {j.shiftHrs} hrs · {j.city}</div>
            <div style={{display:"flex",gap:4,marginTop:4}}>
              {(j.specialties||[]).slice(0,2).map(sid=>{const sp=specs.find(s=>s.id===sid);return sp?<Pill key={sid} label={sp.name} bg="#EDE9FE" fg={T.p1} sm/>:null;})}
            </div>
          </div>
          <div style={{textAlign:"right"}}>
            <Pill label={sk} bg={isActive?"#EDE9FE":isComp?"#D1FAE5":T.r2} fg={isActive?T.p1:isComp?"#059669":T.r1} sm/>
            {j.cancelReason&&<div style={{fontSize:10,color:T.textLight,marginTop:4,maxWidth:80}}>{j.cancelReason}</div>}
          </div>
        </div>;
      })}
    </div>
  </div>;
}

// ─── Notifications Screen ─────────────────────────────────────────────────────
function NotificationsScreen({notifs,onMarkAll,onBack}){
  const today = notifs.filter(n=>new Date(n.time)>new Date(Date.now()-24*3600000));
  const yesterday = notifs.filter(n=>new Date(n.time)<=new Date(Date.now()-24*3600000));
  const iconMap = {urgent:"🚨",message:"💬",confirm:"✅",info:"ℹ️"};

  const Group = ({title,items}) => items.length===0?null:<>
    <div style={{fontSize:12,fontWeight:700,color:T.textSub,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8,marginTop:8}}>{title}</div>
    {items.map(n=>(
      <div key={n.id} style={{display:"flex",gap:12,background:n.read?T.card:"#F5F3FF",borderRadius:14,padding:"14px",marginBottom:8,border:`1px solid ${n.read?T.border:"#DDD6FE"}`}}>
        <div style={{width:40,height:40,borderRadius:12,background:n.read?T.off:"#EDE9FE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>{iconMap[n.type]||"📢"}</div>
        <div style={{flex:1}}>
          <div style={{fontWeight:n.read?500:700,fontSize:14,color:T.text}}>{n.text}</div>
          <div style={{fontSize:12,color:T.textSub,marginTop:2}}>{n.sub}</div>
          <div style={{fontSize:11,color:T.textLight,marginTop:4}}>{fmtDT(n.time)}</div>
        </div>
        {!n.read&&<div style={{width:8,height:8,borderRadius:"50%",background:T.p1,marginTop:4,flexShrink:0}}/>}
      </div>
    ))}
  </>;

  return <div style={{paddingBottom:80}}>
    <div style={{background:T.white,padding:"12px 16px 16px",borderRadius:0,marginBottom:12,marginTop:0,marginLeft:0,marginRight:0,borderBottom:`2px solid ${T.border}`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div style={{fontWeight:800,fontSize:22,color:T.text}}>Notifications</div>
        <button onClick={onMarkAll} style={{background:T.p1,border:`2px solid ${T.p1}`,borderRadius:99,padding:"7px 14px",color:"#fff",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit",boxShadow:"2px 2px 0 rgba(0,0,0,0.08)"}}>Mark all read</button>
      </div>
    </div>
    <div style={{padding:"0 16px"}}>
      <Group title="Today" items={today}/>
      <Group title="Yesterday" items={yesterday}/>
    </div>
  </div>;
}

// ─── Profile Screen ───────────────────────────────────────────────────────────
function ProfileScreen({cu,users,allDisc,specs,onUpdateUser,onLogout,showToast}){
  const [editing,setEditing] = useState(false);
  const me = users.find(u=>u.id===cu.id)||cu;
  const [form,setForm] = useState({name:me.name,email:me.email,phone:me.phone||"",passcode:me.passcode||""});
  const s=(k,v)=>setForm(p=>({...p,[k]:v}));

  const sections = [
    {icon:"👤",label:"Personal Information",action:()=>setEditing(true)},
    {icon:"📋",label:"Credentials & Certifications",action:()=>showToast("Coming soon")},
    {icon:"📅",label:"Availability",action:()=>showToast("Coming soon")},
    {icon:"🔔",label:"Notifications",action:()=>showToast("Coming soon")},
    {icon:"❓",label:"Help & Support",action:()=>showToast("Coming soon")},
    {icon:"ℹ️",label:"About Us",action:()=>showToast("Coming soon")},
  ];

  return <div style={{paddingBottom:80}}>
    {editing&&<Sheet title="Edit Profile" onClose={()=>setEditing(false)}>
      <LI label="Full Name" field="name" value={form.name} onChange={s} placeholder="Your name"/>
      <LI label="Email" field="email" type="email" value={form.email} onChange={s} placeholder="you@example.com"/>
      <LI label="Phone" field="phone" value={form.phone} onChange={s} placeholder="10-digit number"/>
      <LI label="Passcode" field="passcode" type="password" value={form.passcode} onChange={s} placeholder="4-digit passcode" hint="Used for quick sign-in"/>
      <div style={{display:"flex",gap:10}}>
        <GhostBtn label="Cancel" onClick={()=>setEditing(false)} full color={T.textSub}/>
        <PrimaryBtn label="Save" onClick={()=>{onUpdateUser(cu.id,form);setEditing(false);showToast("Profile updated!");}}/>
      </div>
    </Sheet>}

    {/* Profile header */}
    <div style={{background:T.white,padding:"12px 16px 24px",borderRadius:0,marginBottom:12,marginTop:0,marginLeft:0,marginRight:0,borderBottom:`2px solid ${T.border}`,textAlign:"center"}}>
      <div style={{display:"flex",justifyContent:"center",marginBottom:12}}>
        <Ava name={me.name} size={80} photo={me.avatar}/>
      </div>
      <div style={{fontWeight:800,fontSize:22,color:T.text}}>{me.name}</div>
      <div style={{fontSize:14,color:T.textSub,marginTop:4}}>{me.role} · {AGENCY_NAME}</div>
      <div style={{marginTop:8}}>
        <Stars score={me.rating} sz={16}/>
        <div style={{fontSize:12,color:T.textSub,marginTop:2}}>({me.completedCount} reviews)</div>
      </div>
    </div>

    <div style={{padding:"0 16px"}}>
      {/* Stats */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:20}}>
        {[["✅",me.completedCount,"Completed"],["❌",me.cancelCount,"Cancels"],["🪙",`${me.tokens}/${me.maxTokensPerDay}`,"Tokens"]].map(([icon,val,lbl])=>(
          <div key={lbl} style={{background:T.card,borderRadius:14,padding:"12px 8px",textAlign:"center",border:`1px solid ${T.border}`}}>
            <div style={{fontSize:20}}>{icon}</div>
            <div style={{fontWeight:800,fontSize:16,color:T.text,marginTop:4}}>{val}</div>
            <div style={{fontSize:10,color:T.textSub,marginTop:2}}>{lbl}</div>
          </div>
        ))}
      </div>

      {/* Settings sections */}
      <Card style={{padding:0,overflow:"hidden"}}>
        {sections.map((sec,i)=>(
          <div key={sec.label} onClick={sec.action} style={{display:"flex",alignItems:"center",gap:14,padding:"16px",borderBottom:i<sections.length-1?`1px solid ${T.borderLight}`:"none",cursor:"pointer"}}>
            <div style={{width:36,height:36,borderRadius:10,background:T.off,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>{sec.icon}</div>
            <span style={{fontSize:14,fontWeight:500,color:T.text,flex:1}}>{sec.label}</span>
            <span style={{color:T.textLight,fontSize:18}}>›</span>
          </div>
        ))}
      </Card>

      {/* Settings toggles */}
      <Card style={{marginTop:12}}>
        <div style={{fontWeight:700,fontSize:14,color:T.text,marginBottom:12}}>Preferences</div>
        {[["🔔","Push Notifications"],["📧","Email Notifications"]].map(([icon,lbl])=>(
          <div key={lbl} style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
            <span style={{fontSize:18}}>{icon}</span>
            <span style={{fontSize:14,color:T.text,flex:1}}>{lbl}</span>
            <div style={{width:44,height:24,borderRadius:99,background:T.p1,position:"relative",cursor:"pointer"}}>
              <div style={{position:"absolute",right:2,top:2,width:20,height:20,borderRadius:"50%",background:"#fff"}}/>
            </div>
          </div>
        ))}
      </Card>

      <button onClick={onLogout} style={{width:"100%",padding:"14px",background:"#FEF2F2",color:T.r1,border:`1px solid ${T.r2}`,borderRadius:14,fontSize:15,fontWeight:700,cursor:"pointer",fontFamily:"inherit",marginTop:12,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
        🚪 Log Out
      </button>
    </div>
  </div>;
}

// ─── Follow-up Calendar ───────────────────────────────────────────────────────
function FUCal({job,cu,existing,onSave,onClose}){
  const today=new Date();
  const [yr,setYr]=useState(today.getFullYear());
  const [mo,setMo]=useState(today.getMonth());
  const [sel,setSel]=useState(new Set(existing||[]));
  const days=new Date(yr,mo+1,0).getDate(), first=new Date(yr,mo,1).getDay();
  const mName=new Date(yr,mo).toLocaleDateString("en-US",{month:"long",year:"numeric"});
  const tog=ds=>{if(new Date(ds+"T12:00:00")<today)return;setSel(p=>{const s=new Set(p);s.has(ds)?s.delete(ds):s.add(ds);return s;});};
  return <Sheet title="Follow-up Availability" sub={`Case ${job.caseRefId}`} onClose={onClose}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
      <button onClick={()=>mo===0?(setMo(11),setYr(y=>y-1)):setMo(m=>m-1)} style={{background:T.off,border:"none",width:36,height:36,borderRadius:"50%",fontSize:18,cursor:"pointer",color:T.navy}}>‹</button>
      <span style={{fontWeight:700,fontSize:15,color:T.text}}>{mName}</span>
      <button onClick={()=>mo===11?(setMo(0),setYr(y=>y+1)):setMo(m=>m+1)} style={{background:T.off,border:"none",width:36,height:36,borderRadius:"50%",fontSize:18,cursor:"pointer",color:T.navy}}>›</button>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3,marginBottom:3}}>
      {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d=><div key={d} style={{textAlign:"center",fontSize:11,color:T.textSub,fontWeight:700,paddingBottom:3}}>{d}</div>)}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3,marginBottom:16}}>
      {Array.from({length:first}).map((_,i)=><div key={"e"+i}/>)}
      {Array.from({length:days}).map((_,i)=>{
        const day=i+1,ds=`${yr}-${String(mo+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
        const past=new Date(ds+"T12:00:00")<today,isSel=sel.has(ds);
        return <button key={day} onClick={()=>tog(ds)} style={{aspectRatio:"1",borderRadius:8,border:"none",background:isSel?T.p1:past?T.off:T.white,color:isSel?"#fff":past?T.border:T.text,fontSize:13,fontWeight:isSel?700:400,cursor:past?"default":"pointer",outline:isSel?"none":`1px solid ${T.border}`}}>{day}</button>;
      })}
    </div>
    <div style={{fontSize:13,color:T.textSub,marginBottom:14,textAlign:"center"}}>{sel.size>0?`${sel.size} date${sel.size!==1?"s":""} selected`:"No dates selected"}</div>
    <div style={{display:"flex",gap:10}}>
      <GhostBtn label="Cancel" onClick={onClose} full color={T.textSub}/>
      <PrimaryBtn label="Save Availability →" onClick={()=>onSave(job.id,cu.email,[...sel])}/>
    </div>
  </Sheet>;
}

// ─── Cancel Modal ─────────────────────────────────────────────────────────────
function CancelModal({job,onConfirm,onClose}){
  const [reason,setReason]=useState(""),[custom,setCustom]=useState("");
  return <Sheet title="Cancel Case" sub={job.caseRefId} onClose={onClose}>
    {CANCEL_REASONS.map(r=><div key={r} onClick={()=>setReason(r)} style={{padding:"13px 16px",marginBottom:8,borderRadius:12,border:`2px solid ${reason===r?T.r1:T.border}`,background:reason===r?"#FEF2F2":T.white,cursor:"pointer",fontSize:14,color:reason===r?T.r1:T.text,fontWeight:reason===r?700:400}}>{reason===r?"✓  ":""}{r}</div>)}
    {reason==="Other"&&<input value={custom} onChange={e=>setCustom(e.target.value)} placeholder="Describe..." style={{...inp,marginBottom:8}}/>}
    <div style={{background:"#FEF2F2",borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:12,color:T.r1,fontWeight:600}}>Cancelling returns this case to the board and affects your rating.</div>
    <div style={{display:"flex",gap:10}}>
      <GhostBtn label="Keep Case" onClick={onClose} full color={T.textSub}/>
      <PrimaryBtn label="Cancel Case" onClick={()=>reason&&onConfirm(job.id,reason==="Other"?custom||reason:reason)} color={gradR} disabled={!reason}/>
    </div>
  </Sheet>;
}

// ─── E-Signature + Eval Completion ───────────────────────────────────────────
function ESig({job,cu,specs,onSave,onClose}){
  const isEval = job.isEval && cu.role==="RN";
  const cRef=useRef(null);
  const [drawing,setDrawing]=useState(false),[has,setHas]=useState(false);
  const [step,setStep]=useState(isEval?1:3); // 1=specialties, 2=frequency, 3=signature
  // Eval step 1 — specialties
  const [evalSpecs,setEvalSpecs]=useState(job.specialties||[]);
  // Eval step 2 — frequency per discipline
  const [rnFreq,setRnFreq]=useState({freqNum:"2",freqUnit:"week",durNum:"4",durUnit:"weeks"});
  const [lpnFreq,setLpnFreq]=useState({freqNum:"3",freqUnit:"week",durNum:"4",durUnit:"weeks"});
  const lp=useRef(null);
  const togSpec=id=>setEvalSpecs(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);

  // LPN eligibility based on eval-confirmed specialties
  const lpnOk = evalSpecs.length>0 && lpnEligible(evalSpecs, specs);

  useEffect(()=>{
    if(step!==3) return;
    const c=cRef.current; if(!c) return;
    const ctx=c.getContext("2d"); ctx.fillStyle="#fff"; ctx.fillRect(0,0,c.width,c.height);
    ctx.strokeStyle=T.navy; ctx.lineWidth=2.5; ctx.lineCap="round"; ctx.lineJoin="round";
  },[step]);

  const gp=(e,c)=>{const r=c.getBoundingClientRect(),sx=c.width/r.width,sy=c.height/r.height;return e.touches?{x:(e.touches[0].clientX-r.left)*sx,y:(e.touches[0].clientY-r.top)*sy}:{x:(e.clientX-r.left)*sx,y:(e.clientY-r.top)*sy};};
  const sd=e=>{e.preventDefault();setDrawing(true);lp.current=gp(e,cRef.current);};
  const dr=e=>{e.preventDefault();if(!drawing)return;const c=cRef.current,ctx=c.getContext("2d"),pos=gp(e,c);ctx.beginPath();ctx.moveTo(lp.current.x,lp.current.y);ctx.lineTo(pos.x,pos.y);ctx.stroke();lp.current=pos;setHas(true);};
  const ed=e=>{e?.preventDefault();setDrawing(false);};
  const clr=()=>{const c=cRef.current,ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);setHas(false);};

  const submit=()=>{
    if(!has) return;
    const dataUrl=cRef.current.toDataURL("image/png");
    const sn=(isEval?evalSpecs:job.specialties||[]).map(id=>specs.find(s=>s.id===id)?.name||id).join(", ");
    const now=new Date().toISOString();
    // Build eval recs for draft generation
    const evalRecs = isEval ? [
      {disc:"RN", specIds:evalSpecs, ...rnFreq},
      ...(lpnOk?[{disc:"LPN", specIds:evalSpecs.filter(id=>specs.find(s=>s.id===id)?.allowedDisciplines.includes("LPN")), ...lpnFreq}]:[])
    ] : [];
    const freqSummary = isEval ? `RN: ${rnFreq.freqNum}x/${rnFreq.freqUnit} for ${rnFreq.durNum} ${rnFreq.durUnit}${lpnOk?` | LPN: ${lpnFreq.freqNum}x/${lpnFreq.freqUnit} for ${lpnFreq.durNum} ${lpnFreq.durUnit}`:""}` : "";
    const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Daily Itinerary ${job.caseRefId}</title><style>body{font-family:Arial,sans-serif;max-width:700px;margin:40px auto;padding:0 24px;color:#111827;}h1{color:#00B4A6;font-size:22px;font-weight:800;}.sub{color:#6B7280;font-size:13px;margin-bottom:24px;}.g{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;}.f label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#6B7280;display:block;margin-bottom:3px;}.f span{font-size:14px;font-weight:500;}.sig{margin-top:24px;border-top:2px solid #E5E7EB;padding-top:18px;}.badge{display:inline-block;background:#EDE9FE;color:#00B4A6;border-radius:99px;padding:2px 8px;font-size:12px;font-weight:700;margin-right:4px;}img.s{border:1px solid #E5E7EB;border-radius:10px;max-width:320px;}.footer{margin-top:28px;font-size:11px;color:#aaa;border-top:1px solid #eee;padding-top:10px;}.eval{background:#F0FDFA;border:1.5px solid #00B4A6;border-radius:10px;padding:14px;margin-bottom:20px;}</style></head><body><h1>Daily Itinerary${isEval?" — EVALUATION":""}</h1><div class="sub">HomeCare Pro · ${fmtDT(now)}</div>${isEval?`<div class="eval"><strong>Evaluation Summary</strong><br/>Specialties Identified: ${sn}<br/>${freqSummary?`Frequency Recommended: ${freqSummary}`:""}${freqSummary?"<br/>":""}Follow-on staffing drafts have been auto-generated for admin review.</div>`:""}<div class="g"><div class="f"><label>Case Reference ID</label><span>${job.caseRefId}</span></div><div class="f"><label>Status</label><span>${isEval?"Eval Completed":"Visit Completed"}</span></div><div class="f"><label>Date</label><span>${fmtDate(job.date)}</span></div><div class="f"><label>Shift</label><span>${job.shift}</span></div><div class="f"><label>Location</label><span>${job.city}, ${job.neighborhood}</span></div><div class="f"><label>Age Range</label><span>${job.ageRange}</span></div>${sn?`<div class="f"><label>Specialties</label><span>${sn}</span></div>`:""}<div class="f"><label>Employee</label><span>${cu.name}</span></div></div><div class="sig"><label style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#6B7280;display:block;margin-bottom:8px;">Patient/Representative Signature</label><img class="s" src="${dataUrl}" alt="sig"/><div style="font-size:12px;color:#6B7280;margin-top:8px;">Signed ${fmtDT(now)}</div></div><div class="footer">HomeCare Pro · No PHI stored</div></body></html>`;
    const blob=new Blob([html],{type:"text/html"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`Itinerary-${job.caseRefId}.html`;document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
    onSave(job.id,{dataUrl,signedAt:now,isEval,evalSpecs:isEval?evalSpecs:[],evalRecs:isEval?evalRecs:[],freqSummary});
  };

  // Step indicator for eval
  const StepDot=({n})=><div style={{display:"flex",alignItems:"center",gap:6,marginBottom:16}}>
    {[1,2,3].map(i=><div key={i} style={{width:i===n?24:8,height:8,borderRadius:99,background:i===n?T.p1:i<n?"#D1FAE5":T.border,transition:"all 0.2s"}}/>)}
    <span style={{fontSize:12,color:T.textSub,fontWeight:600}}>{["","Specialties","Frequency","Signature"][n]}</span>
  </div>;

  return <Sheet title={isEval?"Complete Evaluation":"Complete Visit"} sub={job.caseRefId} onClose={onClose}>

    {/* STEP 1 — Specialties */}
    {step===1&&<>
      <StepDot n={1}/>
      <div style={{background:"#F0FDFA",borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:12,color:T.p1,fontWeight:600}}>
        🩺 As the evaluating RN, confirm all specialties this patient requires.
      </div>
      <div style={{fontSize:12,fontWeight:700,color:T.textSub,textTransform:"uppercase",letterSpacing:0.5,marginBottom:10}}>Specialties Identified</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:16}}>
        {specs.map(sp=>{const on=evalSpecs.includes(sp.id);return <button key={sp.id} onClick={()=>togSpec(sp.id)} style={{padding:"9px 16px",borderRadius:99,fontSize:13,fontWeight:700,cursor:"pointer",background:on?T.p1:T.off,color:on?"#fff":T.textSub,border:`2px solid ${on?T.p1:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{sp.name}</button>;})}
      </div>
      {evalSpecs.length>0&&<div style={{background:lpnOk?"#D1FAE5":"#FEF3C7",borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:12,color:lpnOk?"#059669":"#92400E",fontWeight:600}}>
        {lpnOk?"✓ LPN eligible for all selected specialties":"⚠ RN only — LPN not eligible for one or more specialties"}
      </div>}
      <div style={{display:"flex",gap:10}}>
        <GhostBtn label="Cancel" onClick={onClose} full color={T.textSub}/>
        <PrimaryBtn label="Next →" onClick={()=>setStep(2)} disabled={evalSpecs.length===0}/>
      </div>
    </>}

    {/* STEP 2 — Frequency */}
    {step===2&&<>
      <StepDot n={2}/>
      <div style={{background:"#F0FDFA",borderRadius:12,padding:"10px 14px",marginBottom:16,fontSize:12,color:T.p1,fontWeight:600}}>
        Recommend visit frequency. Admin will set start date and post the cases.
      </div>
      <FreqPicker label="RN Visits" value={rnFreq} onChange={setRnFreq}/>
      {lpnOk&&<div style={{marginTop:4}}>
        <FreqPicker label="LPN Visits" value={lpnFreq} onChange={setLpnFreq}/>
      </div>}
      <div style={{background:T.off,borderRadius:12,padding:"12px 14px",marginBottom:16,fontSize:12,color:T.textSub,lineHeight:1.6,border:`1px solid ${T.border}`}}>
        <strong>Summary:</strong> RN — {rnFreq.freqNum||"?"} visits per {rnFreq.freqUnit} for {rnFreq.durNum||"?"} {rnFreq.durUnit}
        {lpnOk&&<><br/>LPN — {lpnFreq.freqNum||"?"} visits per {lpnFreq.freqUnit} for {lpnFreq.durNum||"?"} {lpnFreq.durUnit}</>}
      </div>
      <div style={{display:"flex",gap:10}}>
        <GhostBtn label="← Back" onClick={()=>setStep(1)} full color={T.textSub}/>
        <PrimaryBtn label="Next →" onClick={()=>setStep(3)} disabled={!rnFreq.freqNum||!rnFreq.durNum}/>
      </div>
    </>}

    {/* STEP 3 — Signature */}
    {step===3&&<>
      {isEval&&<StepDot n={3}/>}
      <div style={{background:"#EDE9FE",borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:12,color:T.p1,fontWeight:500}}>Daily Itinerary downloads automatically. No PHI is stored.</div>
      <div style={{fontSize:12,fontWeight:600,color:T.textSub,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Patient/Representative Signature</div>
      <div style={{border:`2px dashed ${T.border}`,borderRadius:14,overflow:"hidden",marginBottom:8,background:"#fff",touchAction:"none"}}>
        <canvas ref={cRef} width={440} height={140} style={{display:"block",width:"100%",height:140,cursor:"crosshair",touchAction:"none"}} onMouseDown={sd} onMouseMove={dr} onMouseUp={ed} onMouseLeave={ed} onTouchStart={sd} onTouchMove={dr} onTouchEnd={ed}/>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:14}}>
        <span style={{fontSize:12,color:T.textSub}}>Draw signature above</span>
        <button onClick={clr} style={{fontSize:12,color:T.p1,background:"none",border:"none",cursor:"pointer",fontWeight:700}}>Clear</button>
      </div>
      <div style={{fontSize:11,color:T.textSub,marginBottom:16,padding:"9px 12px",background:T.off,borderRadius:10,lineHeight:1.5}}>By signing, the representative confirms services were rendered for Case {job.caseRefId}.</div>
      <div style={{display:"flex",gap:10}}>
        {isEval?<GhostBtn label="← Back" onClick={()=>setStep(2)} full color={T.textSub}/>:<GhostBtn label="Cancel" onClick={onClose} full color={T.textSub}/>}
        <PrimaryBtn label="Confirm & Download" onClick={submit} disabled={!has} color={gradG}/>
      </div>
    </>}
  </Sheet>;
}

// ─── Admin Dashboard ──────────────────────────────────────────────────────────
function AdminDash({jobs,users,allDisc,specs,followUpPrefs,signatures,onAddJob,onEditJob,onDeleteJob,onUpdateDisc,onUpdateSpecs,onUpdateUser,onInviteUser,showToast,cu,onLogout,msgs,onSendMsg,drafts,onPostDraft,onDeleteDraft}){
  const [tab,setTab]=useState("home");
  const [showForm,setShowForm]=useState(false);
  const [showGenerator,setShowGenerator]=useState(false);
  const [editJob,setEditJob]=useState(null);
  const [delJob,setDelJob]=useState(null);
  const [cFilter,setCFilter]=useState("All");
  const [msgThread,setMsgThread]=useState(null);
  // Generator state
  const [genDisc,setGenDisc]=useState(allDisc[0]||"RN");
  const [genSpecs,setGenSpecs]=useState([]);
  const [genFreq,setGenFreq]=useState({freqNum:"2",freqUnit:"week",durNum:"4",durUnit:"weeks"});
  const [genStart,setGenStart]=useState(new Date(Date.now()+86400000).toISOString().slice(0,10));
  const [genShiftStart,setGenShiftStart]=useState("");
  const [genShiftEnd,setGenShiftEnd]=useState("");
  const [genCity,setGenCity]=useState(CITIES[0]);
  const [genNeighborhood,setGenNeighborhood]=useState(NEIGHBORHOODS[CITIES[0]][0]);
  const [genAgeRange,setGenAgeRange]=useState(AGE_RANGES[3]);

  const stats={total:jobs.length,available:jobs.filter(j=>j.status==="Available"&&!j.completed).length,claimed:jobs.filter(j=>j.status==="Claimed").length,done:jobs.filter(j=>j.completed).length,urgent:jobs.filter(j=>j.urgent&&j.status==="Available").length};
  const staff=users.filter(u=>u.role!=="Admin");
  const me=users.find(u=>u.id===cu.id)||cu;

  // Admin dock - no schedule
  const adminTabs=[
    {id:"home",label:"Home",icon:"🏠"},
    {id:"cases",label:"Cases",icon:"📋"},
    {id:"messages",label:"Messages",icon:"💬"},
    {id:"profile",label:"Profile",icon:"👤"},
  ];

  // Messages: threads per staff member + per case
  const staffThreads = staff.map(u=>{
    const lastMsg=[...(msgs||[])].filter(m=>(m.from===u.email&&m.to===cu.email)||(m.from===cu.email&&m.to===u.email)&&(m.caseId===null||m.caseId===undefined)).slice(-1)[0];
    const unread=(msgs||[]).filter(m=>m.from===u.email&&m.to===cu.email&&!m.read&&!m.caseId).length;
    return {id:`staff_${u.id}`,label:u.name,sub:u.role,icon:"👤",email:u.email,lastMsg,unread};
  });
  const caseThreads = jobs.filter(j=>j.claimedBy).map(j=>{
    const nurse=users.find(u=>u.email===j.claimedBy);
    const lastMsg=[...(msgs||[])].filter(m=>m.caseId===j.id).slice(-1)[0];
    const unread=(msgs||[]).filter(m=>m.caseId===j.id&&m.to===cu.email&&!m.read).length;
    return {id:`case_${j.id}`,label:`Case ${j.caseRefId}`,sub:nurse?nurse.name:"",icon:"📋",caseId:j.id,lastMsg,unread};
  });

  const sendAdminMsg=(text,threadId)=>{
    if(!onSendMsg||!text.trim()) return;
    // Determine recipient
    let toEmail=null,caseId=null;
    if(threadId?.startsWith("staff_")){
      const uid=+threadId.replace("staff_","");
      toEmail=users.find(u=>u.id===uid)?.email;
    } else if(threadId?.startsWith("case_")){
      const jid=threadId.replace("case_","");
      const j=jobs.find(j=>j.id===jid);
      toEmail=j?.claimedBy;
      caseId=jid;
    }
    if(toEmail) onSendMsg(text,caseId,toEmail,cu.email);
  };

  return <div style={{paddingBottom:80}}>

    {/* HOME TAB */}
    {tab==="home"&&<div>
      <div style={{background:"#00B4A6",padding:"16px 16px 20px",borderRadius:24,marginBottom:16,marginTop:12,marginLeft:12,marginRight:12}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
          <Ava name={me.name} size={48} photo={me.avatar}/>
          <div>
            <div style={{fontSize:13,color:"rgba(255,255,255,0.9)",fontWeight:600}}>Welcome back 👋</div>
            <div style={{fontWeight:900,fontSize:20,color:"#fff"}}>{me.name}</div>
            <div style={{fontSize:12,color:"#fff",fontWeight:600,marginTop:2}}>Administrator · HomeCare Pro</div>
          </div>
        </div>
        {/* Stat row */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
          {[["📋",stats.total,"Total"],["✅",stats.available,"Open"],["🚨",stats.urgent,"Urgent"]].map(([icon,val,lbl])=>(
            <div key={lbl} style={{background:"rgba(255,255,255,0.2)",borderRadius:14,padding:"12px",textAlign:"center",border:"1.5px solid rgba(255,255,255,0.3)"}}>
              <div style={{fontSize:20}}>{icon}</div>
              <div style={{fontWeight:800,fontSize:20,color:"#fff",marginTop:2}}>{val}</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.85)"}}>{lbl}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{padding:"0 16px"}}>
        {/* Urgent unclaimed */}
        {stats.urgent>0&&<div style={{background:"#FEF2F2",borderRadius:16,padding:"14px 16px",marginBottom:16,border:`1px solid ${T.r2}`}}>
          <div style={{fontWeight:700,fontSize:14,color:T.r1,marginBottom:10}}>🚨 Urgent Cases — Needs Attention</div>
          {jobs.filter(j=>j.urgent&&j.status==="Available").map(j=>(
            <div key={j.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${T.r2}`}}>
              <div><div style={{fontWeight:600,fontSize:13,color:T.text}}>{j.caseRefId}</div><div style={{fontSize:11,color:T.textSub}}>{j.city} · {j.shift}</div></div>
              <Pill label="Unclaimed" bg={T.r2} fg={T.r1} sm/>
            </div>
          ))}
        </div>}
        {/* Staff activity */}
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>Staff Activity</div>
        {staff.map(u=>{
          const activeCase=jobs.find(j=>j.claimedBy===u.email&&j.checkedIn&&!j.completed);
          const claimedCase=jobs.find(j=>j.claimedBy===u.email&&!j.completed&&j.status==="Claimed");
          return(
            <div key={u.id} style={{display:"flex",alignItems:"center",gap:12,background:T.card,borderRadius:14,padding:"12px 14px",marginBottom:8,border:`1px solid ${T.border}`}}>
              <Ava name={u.name} size={40} photo={u.avatar}/>
              <div style={{flex:1}}>
                <div style={{fontWeight:600,fontSize:14,color:T.text}}>{u.name}</div>
                <div style={{fontSize:12,color:T.textSub}}>{u.role} · <Stars score={u.rating} sz={10}/></div>
                {activeCase&&<div style={{fontSize:11,color:T.g1,fontWeight:600,marginTop:2}}>🟢 On shift: {activeCase.caseRefId}</div>}
                {!activeCase&&claimedCase&&<div style={{fontSize:11,color:T.a1,fontWeight:600,marginTop:2}}>📋 Claimed: {claimedCase.caseRefId}</div>}
                {!activeCase&&!claimedCase&&<div style={{fontSize:11,color:T.textLight,marginTop:2}}>No active case</div>}
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:12,fontWeight:700,color:T.amber}}>🪙 {u.tokens}/{u.maxTokensPerDay}</div>
                <div style={{fontSize:11,color:T.textSub,marginTop:2}}>{u.completedCount} done</div>
              </div>
            </div>
          );
        })}
        {/* Recent cases */}
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12,marginTop:4}}>Recent Cases</div>
        {[...jobs].reverse().slice(0,5).map(job=>{
          const sk=job.completed?"Completed":job.status;
          const sc={Available:T.g1,Claimed:T.a1,Completed:T.b1,Cancelled:T.r1}[sk]||T.textSub;
          return <div key={job.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",background:T.card,borderRadius:12,padding:"12px 14px",marginBottom:8,border:`1px solid ${T.border}`,borderLeft:`3px solid ${job.urgent?T.r1:sc}`}}>
            <div><div style={{display:"flex",alignItems:"center",gap:6}}>{job.urgent&&<Pill label="Urgent" bg={T.r2} fg={T.r1} sm/>}<span style={{fontWeight:600,fontSize:14,color:T.text}}>{job.caseRefId}</span></div><div style={{fontSize:12,color:T.textSub,marginTop:2}}>{job.city} · {fmtDate(job.date)}</div></div>
            <div style={{textAlign:"right"}}><Pill label={sk} bg="#EDE9FE" fg={sc} sm/>{job.claimedBy&&<div style={{fontSize:11,color:T.textSub,marginTop:3}}>{users.find(u=>u.email===job.claimedBy)?.name?.split(" ")[0]||""}</div>}</div>
          </div>;
        })}
      </div>
    </div>}

    {/* CASES TAB */}
    {tab==="cases"&&<div>
      <div style={{background:"#00B4A6",padding:"16px 16px 20px",borderRadius:24,marginBottom:16,marginTop:12,marginLeft:12,marginRight:12}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <div style={{fontWeight:800,fontSize:22,color:"#fff"}}>Cases</div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>setShowGenerator(v=>!v)} style={{padding:"8px 14px",borderRadius:99,border:"2px solid rgba(255,255,255,0.4)",background:showGenerator?"#fff":"rgba(255,255,255,0.15)",color:showGenerator?"#00B4A6":"#fff",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>⚡ Generate</button>
            <PrimaryBtn label="+ Post Case" onClick={()=>setShowForm(true)} full={false} sm/>
          </div>
        </div>
        <div style={{display:"flex",gap:6,overflowX:"auto"}}>
          {["All","Available","Claimed","Completed","Urgent"].map(f=>(
            <button key={f} onClick={()=>setCFilter(f)} style={{padding:"7px 16px",borderRadius:99,border:"none",fontSize:13,fontWeight:600,cursor:"pointer",background:cFilter===f?"#fff":"rgba(255,255,255,0.2)",color:cFilter===f?"#00B4A6":"#fff",whiteSpace:"nowrap",fontFamily:"inherit",flexShrink:0}}>{f}</button>
          ))}
        </div>
      </div>

      {/* Drafts banner */}
      {(drafts||[]).length>0&&<div style={{margin:"0 12px 16px",background:"#FEF3C7",borderRadius:16,padding:"14px 16px",border:"2px solid #F59E0B"}}>
        <div style={{fontWeight:700,fontSize:14,color:"#92400E",marginBottom:10}}>📋 {(drafts||[]).length} Draft Case{(drafts||[]).length!==1?"s":""} Ready to Review</div>
        {(drafts||[]).slice(0,4).map(d=>(
          <div key={d.id} style={{display:"flex",alignItems:"center",gap:10,background:"#fff",borderRadius:10,padding:"10px 12px",marginBottom:8,border:"1px solid #F59E0B"}}>
            <div style={{flex:1}}>
              <div style={{fontWeight:700,fontSize:13,color:T.text}}>{d.caseRefId}</div>
              <div style={{fontSize:11,color:T.textSub}}>{d.city} · {fmtDate(d.date)}</div>
              {d.freqSummary&&<div style={{fontSize:11,color:T.p1,fontWeight:600,marginTop:1}}>{d.freqSummary}</div>}
            </div>
            <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>{(d.disciplines||[]).map(disc=>{const c=dc(disc,allDisc);return <Pill key={disc} label={disc} bg={c.bg} fg={c.fg} sm/>;})}</div>
            <div style={{display:"flex",gap:5}}>
              <button onClick={()=>onPostDraft&&onPostDraft(d)} style={{padding:"5px 10px",borderRadius:8,border:"none",background:"#00B4A6",color:"#fff",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Post</button>
              <button onClick={()=>onDeleteDraft&&onDeleteDraft(d.id)} style={{padding:"5px 10px",borderRadius:8,border:"1px solid #F59E0B",background:"#FEF3C7",color:"#92400E",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>✕</button>
            </div>
          </div>
        ))}
        {(drafts||[]).length>4&&<div style={{fontSize:12,color:"#92400E",fontWeight:600,textAlign:"center"}}>+{(drafts||[]).length-4} more drafts below</div>}
      </div>}

      {/* Case Generator */}
      {showGenerator&&<div style={{margin:"0 12px 16px",background:T.white,borderRadius:16,padding:"16px",border:`2px solid ${T.p1}`,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)"}}>
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:14}}>⚡ Generate Cases from Frequency</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
          <div><div style={{fontSize:11,fontWeight:700,color:T.textSub,marginBottom:5,textTransform:"uppercase",letterSpacing:0.5}}>Discipline</div><select value={genDisc} onChange={e=>setGenDisc(e.target.value)} style={{...inp,padding:"9px 10px"}}>{allDisc.map(d=><option key={d} value={d}>{d}</option>)}</select></div>
          <div><div style={{fontSize:11,fontWeight:700,color:T.textSub,marginBottom:5,textTransform:"uppercase",letterSpacing:0.5}}>City</div><select value={genCity} onChange={e=>{setGenCity(e.target.value);setGenNeighborhood(NEIGHBORHOODS[e.target.value][0]);}} style={{...inp,padding:"9px 10px"}}>{CITIES.map(c=><option key={c} value={c}>{c}</option>)}</select></div>
          <div><div style={{fontSize:11,fontWeight:700,color:T.textSub,marginBottom:5,textTransform:"uppercase",letterSpacing:0.5}}>Neighborhood</div><select value={genNeighborhood} onChange={e=>setGenNeighborhood(e.target.value)} style={{...inp,padding:"9px 10px"}}>{(NEIGHBORHOODS[genCity]||[]).map(n=><option key={n} value={n}>{n}</option>)}</select></div>
          <div><div style={{fontSize:11,fontWeight:700,color:T.textSub,marginBottom:5,textTransform:"uppercase",letterSpacing:0.5}}>Age Range</div><select value={genAgeRange} onChange={e=>setGenAgeRange(e.target.value)} style={{...inp,padding:"9px 10px"}}>{AGE_RANGES.map(a=><option key={a} value={a}>{a}</option>)}</select></div>
        </div>
        <div style={{marginBottom:10}}><div style={{fontSize:11,fontWeight:700,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>Specialties</div><div style={{display:"flex",flexWrap:"wrap",gap:6}}>{specs.map(sp=>{const on=genSpecs.includes(sp.id);return <button key={sp.id} onClick={()=>setGenSpecs(p=>p.includes(sp.id)?p.filter(x=>x!==sp.id):[...p,sp.id])} style={{padding:"5px 12px",borderRadius:99,fontSize:12,fontWeight:600,cursor:"pointer",background:on?T.p1:T.off,color:on?"#fff":T.textSub,border:`1.5px solid ${on?T.p1:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{sp.name}</button>;})} </div></div>
        <FreqPicker value={genFreq} onChange={setGenFreq}/>
        <div style={{marginBottom:10}}><div style={{fontSize:11,fontWeight:700,color:T.textSub,marginBottom:5,textTransform:"uppercase",letterSpacing:0.5}}>Start Date</div><input type="date" value={genStart} onChange={e=>setGenStart(e.target.value)} style={{...inp}}/></div>
        <ShiftPicker startVal={genShiftStart} endVal={genShiftEnd} onChangeStart={setGenShiftStart} onChangeEnd={setGenShiftEnd}/>
        <div style={{display:"flex",gap:10}}>
          <GhostBtn label="Cancel" onClick={()=>setShowGenerator(false)} full color={T.textSub}/>
          <PrimaryBtn label="⚡ Generate Cases" onClick={()=>{
            if(!genFreq.freqNum||!genFreq.durNum||!genStart){showToast("Fill in frequency and start date","error");return;}
            const parentId=`GEN-${Date.now()}`;
            const fakeParent={id:parentId,caseRefId:parentId,city:genCity,neighborhood:genNeighborhood,ageRange:genAgeRange};
            const shift=genShiftStart&&genShiftEnd?buildShift(genShiftStart,genShiftEnd):"";
            const recs=[{disc:genDisc,specIds:genSpecs,...genFreq}];
            const newDrafts=generateDrafts(fakeParent,recs,genStart,specs).map(d=>({...d,shift,shiftStart:genShiftStart,shiftEnd:genShiftEnd,shiftHrs:genShiftStart&&genShiftEnd?shiftHrsFromTimes(genShiftStart,genShiftEnd):1,notes:`Admin-generated · ${genDisc}`}));
            if(onPostDraft) newDrafts.forEach(d=>onPostDraft(d,true));
            showToast(`${newDrafts.length} cases generated!`);
            setShowGenerator(false);
          }} disabled={!genFreq.freqNum||!genFreq.durNum||!genStart}/>
        </div>
      </div>}

      <div style={{padding:"0 12px"}}>
        {jobs.filter(j=>{
          if(cFilter==="Available")return j.status==="Available"&&!j.completed;
          if(cFilter==="Claimed")return j.status==="Claimed";
          if(cFilter==="Completed")return j.completed;
          if(cFilter==="Urgent")return j.urgent&&j.status==="Available";
          return true;
        }).map(job=>{
          const sk=job.completed?"Completed":job.status;
          const sc={Available:T.g1,Claimed:T.a1,Completed:T.b1,Cancelled:T.r1}[sk]||T.textSub;
          return <div key={job.id} style={{background:T.card,borderRadius:14,padding:"14px",marginBottom:10,border:`2px solid ${T.text}`,borderLeft:`4px solid ${job.urgent?T.r1:sc}`,boxShadow:"2px 2px 0 rgba(0,0,0,0.06)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
              <div>
                <div style={{display:"flex",gap:5,alignItems:"center",marginBottom:3}}>
                  {job.urgent&&<Pill label="Urgent" bg={T.r2} fg={T.r1} sm/>}
                  {job.isEval&&<Pill label="EVAL" bg="#EDE9FE" fg={T.p1} sm/>}
                  <span style={{fontWeight:700,fontSize:14,color:T.text}}>{job.caseRefId}</span>
                </div>
                <div style={{fontSize:12,color:T.textSub}}>{job.city} · {job.neighborhood} · {fmtDate(job.date)}</div>
                <div style={{fontSize:12,color:T.textSub,marginTop:1}}>{job.shift} · Age: {job.ageRange}</div>
              </div>
              <div style={{display:"flex",gap:6}}>
                <button onClick={()=>setEditJob(job)} style={{padding:"6px 12px",borderRadius:8,border:`1px solid ${T.border}`,background:T.off,color:T.navy,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Edit</button>
                <button onClick={()=>setDelJob(job)} style={{padding:"6px 12px",borderRadius:8,border:`1px solid ${T.r2}`,background:"#FEF2F2",color:T.r1,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Del</button>
              </div>
            </div>
            <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
              {(job.disciplines||[]).map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg} sm/>;}) }
              {(job.specialties||[]).map(sid=>{const sp=specs.find(s=>s.id===sid);return sp?<Pill key={sid} label={sp.name} bg="#EDE9FE" fg={T.p1} sm/>:null;}) }
              <Pill label={sk} bg="#EDE9FE" fg={sc} sm/>
            </div>
            {job.claimedBy&&<div style={{fontSize:12,color:T.p1,fontWeight:600,marginTop:6}}>Claimed by {users.find(u=>u.email===job.claimedBy)?.name||job.claimedBy}</div>}
          </div>;
        })}
      </div>
    </div>}

    {/* MESSAGES TAB */}
    {tab==="messages"&&msgThread===null&&<div>
      <div style={{background:T.white,padding:"12px 16px 16px",borderRadius:0,marginBottom:12,marginTop:0,marginLeft:0,marginRight:0,borderBottom:`2px solid ${T.border}`}}>
        <div style={{fontWeight:800,fontSize:22,color:T.text}}>Messages</div>
        <div style={{fontSize:13,color:T.textSub,marginTop:4}}>Staff & case threads</div>
      </div>
      <div style={{padding:"0 16px"}}>
        <div style={{fontSize:12,fontWeight:700,color:T.textSub,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Staff Chats</div>
        {staffThreads.map(th=>(
          <div key={th.id} onClick={()=>setMsgThread(th.id)} style={{display:"flex",alignItems:"center",gap:12,background:T.card,borderRadius:14,padding:"14px",marginBottom:8,cursor:"pointer",border:`1px solid ${T.border}`}}>
            <div style={{width:44,height:44,borderRadius:14,background:grad,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>{th.icon}</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontWeight:700,fontSize:14,color:T.text}}>{th.label}</div>
              <div style={{fontSize:12,color:T.textSub}}>{th.sub}</div>
              {th.lastMsg&&<div style={{fontSize:12,color:T.textLight,marginTop:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{th.lastMsg.text}</div>}
            </div>
            {th.unread>0&&<div style={{background:T.p1,color:"#fff",borderRadius:99,fontSize:10,fontWeight:700,padding:"2px 6px"}}>{th.unread}</div>}
          </div>
        ))}
        {caseThreads.length>0&&<><div style={{fontSize:12,fontWeight:700,color:T.textSub,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8,marginTop:16}}>Case Chats</div>
        {caseThreads.map(th=>(
          <div key={th.id} onClick={()=>setMsgThread(th.id)} style={{display:"flex",alignItems:"center",gap:12,background:T.card,borderRadius:14,padding:"14px",marginBottom:8,cursor:"pointer",border:`1px solid ${T.border}`}}>
            <div style={{width:44,height:44,borderRadius:14,background:"#EDE9FE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>{th.icon}</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontWeight:700,fontSize:14,color:T.text}}>{th.label}</div>
              <div style={{fontSize:12,color:T.textSub}}>{th.sub}</div>
              {th.lastMsg&&<div style={{fontSize:12,color:T.textLight,marginTop:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{th.lastMsg.text}</div>}
            </div>
            {th.unread>0&&<div style={{background:T.p1,color:"#fff",borderRadius:99,fontSize:10,fontWeight:700,padding:"2px 6px"}}>{th.unread}</div>}
          </div>
        ))}</>}
      </div>
    </div>}
    {tab==="messages"&&msgThread!==null&&<AdminMsgThread threadId={msgThread} staffThreads={staffThreads} caseThreads={caseThreads} msgs={msgs||[]} cu={cu} onBack={()=>setMsgThread(null)} onSend={(text)=>sendAdminMsg(text,msgThread)}/>}

    {/* PROFILE TAB */}
    {tab==="profile"&&<div>
      <div style={{background:"#00B4A6",padding:"16px 16px 24px",borderRadius:24,marginBottom:16,marginTop:12,marginLeft:12,marginRight:12,textAlign:"center"}}>
        <div style={{display:"flex",justifyContent:"center",marginBottom:12}}><Ava name={me.name} size={72} photo={me.avatar}/></div>
        <div style={{fontWeight:900,fontSize:20,color:"#fff"}}>{me.name}</div>
        <div style={{fontSize:13,color:"rgba(255,255,255,0.9)",marginTop:4}}>Administrator · HomeCare Pro</div>
      </div>
      <div style={{padding:"0 16px"}}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:20}}>
          {[["📋",stats.total,"Total Cases"],["✅",stats.done,"Completed"],["👥",staff.length,"Staff"]].map(([icon,val,lbl])=>(
            <div key={lbl} style={{background:T.card,borderRadius:14,padding:"12px 8px",textAlign:"center",border:`1px solid ${T.border}`}}>
              <div style={{fontSize:20}}>{icon}</div>
              <div style={{fontWeight:800,fontSize:16,color:T.text,marginTop:4}}>{val}</div>
              <div style={{fontSize:10,color:T.textSub,marginTop:2}}>{lbl}</div>
            </div>
          ))}
        </div>
        {/* Roster management */}
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12}}>Employee Roster</div>
        {staff.map(u=>(
          <div key={u.id} style={{background:T.card,borderRadius:14,padding:"14px",marginBottom:10,border:`1px solid ${T.border}`}}>
            <div style={{display:"flex",gap:12,alignItems:"center",marginBottom:10}}>
              <Ava name={u.name} size={42} photo={u.avatar}/>
              <div style={{flex:1}}><div style={{fontWeight:700,fontSize:14,color:T.text}}>{u.name}</div><div style={{fontSize:12,color:T.textSub}}>{u.email}</div><div style={{marginTop:3}}><Stars score={u.rating} sz={11}/></div></div>
              <div style={{display:"flex",gap:4}}>{u.disciplines.map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg} sm/>;})}</div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
              {[["✅",u.completedCount,"Done"],["❌",u.cancelCount,"Cancels"],["🪙",`${u.tokens}/${u.maxTokensPerDay}`,"Tokens"]].map(([icon,val,lbl])=>(
                <div key={lbl} style={{background:T.off,borderRadius:10,padding:"8px",textAlign:"center"}}>
                  <div style={{fontSize:14}}>{icon}</div><div style={{fontWeight:700,fontSize:13,color:T.text}}>{val}</div><div style={{fontSize:10,color:T.textSub}}>{lbl}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {/* Settings */}
        <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:12,marginTop:4}}>Settings</div>
        <Card>
          <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:10}}>Disciplines</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:10}}>
            {allDisc.map(d=>{const c=dc(d,allDisc);return <div key={d} style={{display:"flex",alignItems:"center",gap:5,background:c.bg,borderRadius:99,padding:"5px 12px"}}><span style={{fontSize:13,fontWeight:700,color:c.fg}}>{d}</span><button onClick={()=>onUpdateDisc(allDisc.filter(x=>x!==d))} style={{background:"none",border:"none",cursor:"pointer",color:c.fg,fontSize:16,lineHeight:1}}>×</button></div>;})}
          </div>
          <AddDisciplineInline allDisc={allDisc} onAdd={d=>onUpdateDisc([...allDisc,d])}/>
        </Card>
        <Card style={{marginTop:10}}>
          <div style={{fontWeight:600,fontSize:14,color:T.text,marginBottom:10}}>Specialties</div>
          {specs.map(s=><div key={s.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${T.borderLight}`}}><div><span style={{fontSize:13,fontWeight:600,color:T.text}}>{s.name}</span><div style={{display:"flex",gap:4,marginTop:3}}>{s.allowedDisciplines.map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg} sm/>;})}</div></div><button onClick={()=>onUpdateSpecs(specs.filter(x=>x.id!==s.id))} style={{background:"none",border:"none",cursor:"pointer",color:T.r1,fontSize:20}}>×</button></div>)}
          <AddSpecInline allDisc={allDisc} onAdd={s=>onUpdateSpecs([...specs,s])}/>
        </Card>
        {/* Log out */}
        <button onClick={onLogout} style={{width:"100%",padding:"14px",background:"#FEF2F2",color:T.r1,border:`1px solid ${T.r2}`,borderRadius:14,fontSize:15,fontWeight:700,cursor:"pointer",fontFamily:"inherit",marginTop:16,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          🚪 Log Out
        </button>
      </div>
    </div>}

    {/* Admin dock */}
    <div style={{position:"fixed",bottom:16,left:"50%",transform:"translateX(-50%)",zIndex:100,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{display:"flex",alignItems:"center",gap:4,background:"#00B4A6",borderRadius:99,padding:"8px 10px",boxShadow:"0 8px 32px rgba(0,180,166,0.35)",border:"2px solid rgba(255,255,255,0.2)"}}>
        {adminTabs.map(t=>{
          const isActive=tab===t.id;
          return(
            <button key={t.id} onClick={()=>{setTab(t.id);if(t.id!=="messages")setMsgThread(null);}} style={{position:"relative",display:"flex",alignItems:"center",gap:isActive?7:0,padding:isActive?"9px 16px":"10px 14px",borderRadius:99,border:"none",background:isActive?"rgba(255,255,255,0.15)":"transparent",cursor:"pointer",fontFamily:"inherit"}}>
              <span style={{fontSize:20,lineHeight:1,opacity:isActive?1:0.55}}>{t.icon}</span>
              {isActive&&<span style={{fontSize:12,fontWeight:800,color:"#fff",whiteSpace:"nowrap",letterSpacing:0.2}}>{t.label}</span>}
            </button>
          );
        })}
      </div>
    </div>

    {/* Forms/modals */}
    {showForm&&<PostCaseForm allDisc={allDisc} specs={specs} cities={CITIES} neighborhoods={NEIGHBORHOODS} ageRanges={AGE_RANGES} onSave={f=>{onAddJob(f);setShowForm(false);showToast("Case posted!");}} onClose={()=>setShowForm(false)}/>}
    {editJob&&<EditCaseForm job={editJob} allDisc={allDisc} specs={specs} cities={CITIES} neighborhoods={NEIGHBORHOODS} ageRanges={AGE_RANGES} onSave={f=>{onEditJob(editJob.id,f);setEditJob(null);showToast("Case updated!");}} onClose={()=>setEditJob(null)}/>}
    {delJob&&<Dialog title="Delete case?" onClose={()=>setDelJob(null)}>
      <div style={{fontSize:14,color:T.textSub,marginBottom:20,lineHeight:1.6}}>{delJob.status==="Claimed"?`Claimed by ${users.find(u=>u.email===delJob.claimedBy)?.name||delJob.claimedBy}. Removes it from their schedule.`:"Permanently removes the case."}</div>
      <div style={{display:"flex",gap:10}}><GhostBtn label="Cancel" onClick={()=>setDelJob(null)} full color={T.textSub}/><PrimaryBtn label="Delete" onClick={()=>{onDeleteJob(delJob.id);setDelJob(null);showToast("Deleted.");}} color={gradR}/></div>
    </Dialog>}
  </div>;
}

function AdminMsgThread({threadId,staffThreads,caseThreads,msgs,cu,onBack,onSend}){
  const [text,setText]=useState("");
  const bottomRef=useRef(null);
  const thr=[...staffThreads,...caseThreads].find(t=>t.id===threadId);
  const isCase=threadId.startsWith("case_");
  const caseId=isCase?threadId.replace("case_",""):null;
  const threadMsgs=msgs.filter(m=>isCase?m.caseId===caseId:(m.caseId===null||m.caseId===undefined)&&(m.from===thr?.email||m.to===thr?.email));
  useEffect(()=>bottomRef.current?.scrollIntoView({behavior:"smooth"}),[threadMsgs.length]);
  const send=t=>{if(!t.trim())return;onSend(t.trim());setText("");};
  const QUICK=["On my way 🚗","Running late ⏰","Case confirmed ✓","Please call office 📞"];
  return <div style={{display:"flex",flexDirection:"column",height:"100vh",paddingBottom:80}}>
    <div style={{background:T.white,padding:"12px 16px 16px",flexShrink:0,borderRadius:0,borderBottom:`2px solid ${T.border}`}}>
      <div style={{display:"flex",alignItems:"center",gap:12}}>
        <button onClick={onBack} style={{background:T.off,border:`1px solid ${T.border}`,borderRadius:99,padding:"6px 12px",color:T.text,fontSize:13,fontWeight:600,cursor:"pointer",flexShrink:0}}>←</button>
        <div style={{width:40,height:40,borderRadius:12,background:"rgba(255,255,255,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>{thr?.icon||"💬"}</div>
        <div><div style={{fontWeight:700,fontSize:15,color:T.text}}>{thr?.label||"Chat"}</div><div style={{fontSize:12,color:T.textSub}}>{thr?.sub||""}</div></div>
      </div>
    </div>
    <div style={{flex:1,overflowY:"auto",padding:"16px",background:"#F8F7FF"}}>
      {threadMsgs.length===0&&<div style={{textAlign:"center",color:T.textSub,padding:"30px 0",fontSize:13}}>No messages yet.</div>}
      {threadMsgs.map(m=>{const isMe=m.from===cu.email;return <div key={m.id} style={{display:"flex",justifyContent:isMe?"flex-end":"flex-start",marginBottom:10}}>
        <div style={{maxWidth:"72%"}}>
          <div style={{background:isMe?T.p1:"#fff",color:isMe?"#fff":T.text,borderRadius:isMe?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"10px 14px",fontSize:14,lineHeight:1.4,boxShadow:"0 2px 8px rgba(0,0,0,0.08)"}}>{m.text}</div>
          <div style={{fontSize:10,color:T.textLight,marginTop:3,textAlign:isMe?"right":"left"}}>{fmtTime(m.timestamp)}</div>
        </div>
      </div>;})}
      <div ref={bottomRef}/>
    </div>
    <div style={{padding:"8px 16px",background:"#fff",borderTop:`1px solid ${T.border}`,display:"flex",gap:6,overflowX:"auto",flexShrink:0}}>
      {QUICK.map(q=><button key={q} onClick={()=>send(q)} style={{padding:"6px 12px",borderRadius:99,background:T.off,border:`1px solid ${T.border}`,fontSize:12,fontWeight:500,color:T.textSub,cursor:"pointer",whiteSpace:"nowrap",fontFamily:"inherit",flexShrink:0}}>{q}</button>)}
    </div>
    <div style={{padding:"12px 16px",background:"#fff",display:"flex",gap:10,alignItems:"center",flexShrink:0}}>
      <input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send(text)} placeholder="Type a message..." style={{...inp,flex:1,padding:"11px 14px",borderRadius:99,marginBottom:0}}/>
      <button onClick={()=>send(text)} disabled={!text.trim()} style={{width:42,height:42,borderRadius:"50%",background:text.trim()?T.p1:"#E5E7EB",border:"none",cursor:text.trim()?"pointer":"default",color:"#fff",fontSize:18,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>›</button>
    </div>
  </div>;
}

function AddDisciplineInline({allDisc,onAdd}){
  const [v,setV]=useState(""); const [err,setErr]=useState("");
  const add=()=>{const n=v.trim().toUpperCase();if(!n)return;if(allDisc.includes(n)){setErr("Exists");return;}onAdd(n);setV("");setErr("");};
  return <div style={{display:"flex",gap:8}}>
    <input value={v} onChange={e=>{setV(e.target.value);setErr("");}} placeholder="e.g. PT, OT..." onKeyDown={e=>e.key==="Enter"&&add()} style={{...inp,flex:1}}/>
    <PrimaryBtn label="Add" onClick={add} full={false} sm/>
    {err&&<span style={{fontSize:11,color:T.r1}}>{err}</span>}
  </div>;
}
function AddSpecInline({allDisc,onAdd}){
  const [name,setName]=useState(""),[allowed,setAllowed]=useState([]),[err,setErr]=useState("");
  const tog=d=>setAllowed(p=>p.includes(d)?p.filter(x=>x!==d):[...p,d]);
  const add=()=>{const n=name.trim();if(!n){setErr("Enter name");return;}if(!allowed.length){setErr("Pick disciplines");return;}onAdd({id:"s"+Date.now(),name:n,allowedDisciplines:[...allowed]});setName("");setAllowed([]);setErr("");};
  return <div style={{marginTop:12}}>
    <input value={name} onChange={e=>{setName(e.target.value);setErr("");}} placeholder="New specialty..." style={{...inp,marginBottom:8}}/>
    <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>{allDisc.map(d=>{const on=allowed.includes(d),c=dc(d,allDisc);return <button key={d} onClick={()=>tog(d)} style={{padding:"5px 12px",borderRadius:99,fontSize:12,fontWeight:600,cursor:"pointer",background:on?T.p1:T.off,color:on?"#fff":T.textSub,border:`1.5px solid ${on?T.p1:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{d}</button>;})}</div>
    {err&&<div style={{fontSize:11,color:T.r1,marginBottom:6}}>{err}</div>}
    <PrimaryBtn label="Add Specialty" onClick={add} sm color={T.p2}/>
  </div>;
}

// ─── Shift Picker (two dropdowns) ────────────────────────────────────────────
function ShiftPicker({startVal,endVal,onChangeStart,onChangeEnd}){
  return <div style={{marginBottom:14}}>
    <div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>Shift Time</div>
    <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",gap:8,alignItems:"center"}}>
      <select value={startVal} onChange={e=>onChangeStart(e.target.value)} style={{...inp,padding:"10px 12px"}}>
        <option value="">Start time</option>
        {SHIFT_TIMES.map(t=><option key={t} value={t}>{t}</option>)}
      </select>
      <span style={{fontSize:13,fontWeight:700,color:T.textSub}}>→</span>
      <select value={endVal} onChange={e=>onChangeEnd(e.target.value)} style={{...inp,padding:"10px 12px"}}>
        <option value="">End time</option>
        {SHIFT_TIMES.map(t=><option key={t} value={t}>{t}</option>)}
      </select>
    </div>
    {startVal&&endVal&&<div style={{fontSize:12,color:T.p1,fontWeight:600,marginTop:6}}>
      Shift: {startVal} – {endVal} ({shiftHrsFromTimes(startVal,endVal)} hr{shiftHrsFromTimes(startVal,endVal)!==1?"s":""})
    </div>}
  </div>;
}

// ─── Frequency Picker ─────────────────────────────────────────────────────────
function FreqPicker({label,value,onChange}){
  const s=(k,v)=>onChange({...value,[k]:v});
  return <div style={{marginBottom:12}}>
    {label&&<div style={{fontSize:12,fontWeight:700,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>{label}</div>}
    <div style={{display:"grid",gridTemplateColumns:"60px 1fr 60px 1fr",gap:6,alignItems:"center"}}>
      <input type="number" min={1} max={99} value={value.freqNum||""} onChange={e=>s("freqNum",e.target.value)} placeholder="#" style={{...inp,padding:"9px 10px",textAlign:"center"}}/>
      <select value={value.freqUnit||"week"} onChange={e=>s("freqUnit",e.target.value)} style={{...inp,padding:"9px 10px"}}>
        {FREQ_UNITS.map(u=><option key={u} value={u}>per {u}</option>)}
      </select>
      <input type="number" min={1} max={99} value={value.durNum||""} onChange={e=>s("durNum",e.target.value)} placeholder="#" style={{...inp,padding:"9px 10px",textAlign:"center"}}/>
      <select value={value.durUnit||"weeks"} onChange={e=>s("durUnit",e.target.value)} style={{...inp,padding:"9px 10px"}}>
        {DUR_UNITS.map(u=><option key={u} value={u}>for {u}</option>)}
      </select>
    </div>
    {value.freqNum&&value.durNum&&<div style={{fontSize:11,color:T.p1,marginTop:4,fontWeight:600}}>
      = {Math.min((+value.freqNum||1)*(+value.durNum||1),60)} total visits
    </div>}
  </div>;
}
function PostCaseForm({allDisc,specs,cities,neighborhoods,ageRanges,onSave,onClose}){
  const [f,setF]=useState({
    caseRefId:genCaseId(),city:cities[0],neighborhood:neighborhoods[cities[0]][0],
    date:"",shiftStart:"",shiftEnd:"",shiftHrs:1,
    disciplines:[allDisc[0]],specialties:[],ageRange:ageRanges[3],
    urgent:false,notes:"",isEval:false,followOnDiscs:[],
  });
  const s=(k,v)=>setF(p=>({...p,[k]:v}));
  const togD=d=>{const n=f.disciplines.includes(d)?f.disciplines.filter(x=>x!==d):[...f.disciplines,d];if(n.length)s("disciplines",n);};
  const togS=id=>{const n=f.specialties.includes(id)?f.specialties.filter(x=>x!==id):[...f.specialties,id];s("specialties",n);};
  const togFO=d=>s("followOnDiscs",f.followOnDiscs.includes(d)?f.followOnDiscs.filter(x=>x!==d):[...f.followOnDiscs,d]);
  const save=()=>{
    if(!f.date||!f.shiftStart||!f.shiftEnd||!f.disciplines.length) return;
    const shift=buildShift(f.shiftStart,f.shiftEnd);
    const coords=getCoords(f.city,f.neighborhood);
    onSave({...f,shift,shiftHrs:shiftHrsFromTimes(f.shiftStart,f.shiftEnd),lat:coords[0],lon:coords[1],id:f.caseRefId,status:"Available",claimedBy:null,visitTime:null,priorityNurse:null,priorityUntil:null,priorityHours:2,completed:false,checkedIn:null,checkedOut:null,tasks:[],cancelReason:null,isDraft:false});
  };
  return <Sheet title="Post New Case" onClose={onClose}>
    <div style={{background:"#EDE9FE",borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:12,color:T.p1,fontWeight:500}}>
      Case ID: <strong>{f.caseRefId}</strong> — Record this in your agency spreadsheet.
    </div>
    <LI label="Case Reference ID" field="caseRefId" value={f.caseRefId} onChange={s} hint="Links to your secure records"/>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>City</div><select value={f.city} onChange={e=>{s("city",e.target.value);s("neighborhood",neighborhoods[e.target.value][0]);}} style={{...inp}}>{cities.map(c=><option key={c} value={c}>{c}</option>)}</select></div>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>Neighborhood</div><select value={f.neighborhood} onChange={e=>s("neighborhood",e.target.value)} style={{...inp}}>{(neighborhoods[f.city]||[]).map(n=><option key={n} value={n}>{n}</option>)}</select></div>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>Patient Age Range</div><select value={f.ageRange} onChange={e=>s("ageRange",e.target.value)} style={{...inp}}>{ageRanges.map(a=><option key={a} value={a}>{a}</option>)}</select></div>
    <LI label="Date" field="date" type="date" value={f.date} onChange={s}/>
    <ShiftPicker startVal={f.shiftStart} endVal={f.shiftEnd} onChangeStart={v=>s("shiftStart",v)} onChangeEnd={v=>s("shiftEnd",v)}/>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:8,textTransform:"uppercase",letterSpacing:0.5}}>Disciplines</div><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{allDisc.map(d=>{const on=f.disciplines.includes(d),c=dc(d,allDisc);return <button key={d} onClick={()=>togD(d)} style={{padding:"8px 16px",borderRadius:99,fontSize:13,fontWeight:700,cursor:"pointer",background:on?T.p1:T.off,color:on?"#fff":T.textSub,border:`2px solid ${on?T.p1:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{d}</button>;})}</div></div>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:8,textTransform:"uppercase",letterSpacing:0.5}}>Specialties</div><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{specs.map(sp=>{const on=f.specialties.includes(sp.id);return <button key={sp.id} onClick={()=>togS(sp.id)} style={{padding:"8px 16px",borderRadius:99,fontSize:13,fontWeight:700,cursor:"pointer",background:on?T.p2:T.off,color:on?"#fff":T.textSub,border:`2px solid ${on?T.p2:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{sp.name}</button>;})}</div></div>
    <LI label="Special Notes (visible only to claimer)" field="notes" value={f.notes} onChange={s} placeholder="e.g. Ring doorbell twice"/>
    <div style={{borderTop:`2px solid ${T.border}`,paddingTop:14,marginBottom:14}}>
      <div onClick={()=>s("isEval",!f.isEval)} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",background:f.isEval?"#EDE9FE":T.off,borderRadius:12,cursor:"pointer",border:`2px solid ${f.isEval?T.p1:T.border}`}}>
        <input type="checkbox" checked={f.isEval} readOnly style={{width:18,height:18,accentColor:T.p1}}/>
        <div><div style={{fontSize:14,fontWeight:700,color:f.isEval?T.p1:T.text}}>🩺 Evaluation Visit</div><div style={{fontSize:11,color:T.textSub,marginTop:2}}>RN only. Follow-on cases auto-generated on completion.</div></div>
      </div>
      {f.isEval&&<div style={{marginTop:10,padding:"12px 14px",background:"#F0FDFA",borderRadius:12,border:`1.5px solid ${T.p1}`}}>
        <div style={{fontSize:12,fontWeight:700,color:T.p1,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>Follow-on Disciplines</div>
        <div style={{fontSize:11,color:T.textSub,marginBottom:8}}>RN will confirm specialties on completion. LPN eligibility auto-determined.</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{allDisc.map(d=>{const on=f.followOnDiscs.includes(d),c=dc(d,allDisc);return <button key={d} onClick={()=>togFO(d)} style={{padding:"7px 14px",borderRadius:99,fontSize:13,fontWeight:700,cursor:"pointer",background:on?T.p1:T.white,color:on?"#fff":T.textSub,border:`2px solid ${on?T.p1:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{d}</button>;})}</div>
      </div>}
    </div>
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,padding:"12px 14px",background:"#FEF2F2",borderRadius:12,cursor:"pointer"}} onClick={()=>s("urgent",!f.urgent)}>
      <input type="checkbox" checked={f.urgent} readOnly style={{width:18,height:18}}/>
      <span style={{fontSize:14,fontWeight:700,color:T.r1}}>🚨 Mark as Urgent</span>
    </div>
    <div style={{display:"flex",gap:10}}>
      <GhostBtn label="Cancel" onClick={onClose} full color={T.textSub}/>
      <PrimaryBtn label="Post Case" onClick={save} disabled={!f.date||!f.shiftStart||!f.shiftEnd}/>
    </div>
  </Sheet>;
}

function EditCaseForm({job,allDisc,specs,cities,neighborhoods,ageRanges,onSave,onClose}){
  const [f,setF]=useState({caseRefId:job.caseRefId,city:job.city,neighborhood:job.neighborhood,date:job.date,shift:job.shift||"",shiftStart:job.shiftStart||"",shiftEnd:job.shiftEnd||"",shiftHrs:job.shiftHrs||1,disciplines:job.disciplines||[],specialties:job.specialties||[],ageRange:job.ageRange,urgent:job.urgent||false,notes:job.notes||""});
  const s=(k,v)=>setF(p=>({...p,[k]:v}));
  const togD=d=>{const n=f.disciplines.includes(d)?f.disciplines.filter(x=>x!==d):[...f.disciplines,d];if(n.length)s("disciplines",n);};
  const togS=id=>{const n=f.specialties.includes(id)?f.specialties.filter(x=>x!==id):[...f.specialties,id];s("specialties",n);};
  const save=()=>{const coords=getCoords(f.city,f.neighborhood);const shift=f.shiftStart&&f.shiftEnd?buildShift(f.shiftStart,f.shiftEnd):f.shift;onSave({...f,shift,shiftHrs:f.shiftStart&&f.shiftEnd?shiftHrsFromTimes(f.shiftStart,f.shiftEnd):f.shiftHrs,lat:coords[0],lon:coords[1]});};
  return <Sheet title={`Edit ${job.caseRefId}`} onClose={onClose}>
    {job.status==="Claimed"&&<div style={{background:"#FEF3C7",borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:12,color:"#92400E",fontWeight:600}}>Claimed by {job.claimedBy}. Edits keep it claimed.</div>}
    <LI label="Case Reference ID" field="caseRefId" value={f.caseRefId} onChange={s}/>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>City</div><select value={f.city} onChange={e=>{s("city",e.target.value);s("neighborhood",neighborhoods[e.target.value][0]);}} style={{...inp}}>{cities.map(c=><option key={c} value={c}>{c}</option>)}</select></div>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>Neighborhood</div><select value={f.neighborhood} onChange={e=>s("neighborhood",e.target.value)} style={{...inp}}>{(neighborhoods[f.city]||[]).map(n=><option key={n} value={n}>{n}</option>)}</select></div>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:6,textTransform:"uppercase",letterSpacing:0.5}}>Age Range</div><select value={f.ageRange} onChange={e=>s("ageRange",e.target.value)} style={{...inp}}>{ageRanges.map(a=><option key={a} value={a}>{a}</option>)}</select></div>
    <LI label="Date" field="date" type="date" value={f.date} onChange={s}/>
    <ShiftPicker startVal={f.shiftStart||""} endVal={f.shiftEnd||""} onChangeStart={v=>s("shiftStart",v)} onChangeEnd={v=>s("shiftEnd",v)}/>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:8,textTransform:"uppercase",letterSpacing:0.5}}>Disciplines</div><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{allDisc.map(d=>{const on=f.disciplines.includes(d),c=dc(d,allDisc);return <button key={d} onClick={()=>togD(d)} style={{padding:"8px 16px",borderRadius:99,fontSize:13,fontWeight:700,cursor:"pointer",background:on?T.p1:T.off,color:on?"#fff":T.textSub,border:`2px solid ${on?T.p1:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{d}</button>;})}</div></div>
    <div style={{marginBottom:14}}><div style={{fontSize:12,fontWeight:600,color:T.textSub,marginBottom:8,textTransform:"uppercase",letterSpacing:0.5}}>Specialties</div><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{specs.map(sp=>{const on=f.specialties.includes(sp.id);return <button key={sp.id} onClick={()=>togS(sp.id)} style={{padding:"8px 16px",borderRadius:99,fontSize:13,fontWeight:700,cursor:"pointer",background:on?T.p2:T.off,color:on?"#fff":T.textSub,border:`2px solid ${on?T.p2:T.border}`,fontFamily:"inherit"}}>{on?"✓ ":""}{sp.name}</button>;})}</div></div>
    <LI label="Special Notes" field="notes" value={f.notes} onChange={s}/>
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16,padding:"12px 14px",background:"#FEF2F2",borderRadius:12,cursor:"pointer"}} onClick={()=>s("urgent",!f.urgent)}><input type="checkbox" checked={f.urgent} readOnly style={{width:18,height:18}}/><span style={{fontSize:14,fontWeight:700,color:T.r1}}>🚨 Mark as Urgent</span></div>
    <div style={{display:"flex",gap:10}}><GhostBtn label="Cancel" onClick={onClose} full color={T.textSub}/><PrimaryBtn label="Save Changes" onClick={save}/></div>
  </Sheet>;
}

// ─── App Root ─────────────────────────────────────────────────────────────────
export default function App(){
  const [locked,setLocked] = useState(true);
  const [jobs,setJobs] = useState(INIT_JOBS);
  const [users,setUsers] = useState(INIT_USERS);
  const [allDisc,setAllDisc] = useState(INIT_DISC);
  const [specs,setSpecs] = useState(INIT_SPECS);
  const [cu,setCu] = useState(null);
  const [tab,setTab] = useState("home");
  const [toast,setToast] = useState(null);
  const [followUpPrefs,setFollowUpPrefs] = useState({});
  const [signatures,setSignatures] = useState({});
  const [msgs,setMsgs] = useState(INIT_MSGS);
  const [notifs,setNotifs] = useState(INIT_NOTIFS);
  const [drafts,setDrafts] = useState([]); // draft cases awaiting admin review

  // Modals
  const [selectedCase,setSelectedCase] = useState(null);
  const [fuJob,setFuJob] = useState(null);
  const [signJob,setSignJob] = useState(null);
  const [cancelJob,setCancelJob] = useState(null);
  const [activeShift,setActiveShift] = useState(null);

  const showToast=(msg,type="success")=>{ setToast({msg,type}); setTimeout(()=>setToast(null),3000); };
  const updateUser=(id,data)=>{ setUsers(p=>p.map(u=>u.id===id?{...u,...data}:u)); if(cu?.id===id)setCu(p=>({...p,...data})); };

  const checkTok=(email,date)=>{
    const u=users.find(u=>u.email===email); if(!u)return false;
    return jobs.filter(j=>j.claimedBy===email&&j.date===date&&j.status!=="Cancelled").length<u.maxTokensPerDay;
  };

  const claim=id=>{
    const job=jobs.find(j=>j.id===id);
    if(!job||job.status!=="Available"){showToast("Already claimed.","error");return;}
    const pa=job.priorityNurse&&job.priorityUntil&&Date.now()<job.priorityUntil;
    if(pa&&job.priorityNurse!==cu.email){showToast("Priority window active.","error");return;}
    if(!checkTok(cu.email,job.date)){showToast(`Token limit reached for this date.`,"error");return;}
    setJobs(p=>p.map(j=>j.id===id?{...j,status:"Claimed",claimedBy:cu.email}:j));
    setUsers(p=>p.map(u=>u.email===cu.email?{...u,tokens:u.tokens+1}:u));
    setCu(p=>({...p,tokens:p.tokens+1}));
    setSelectedCase(null);
    showToast("Case claimed! +1 token 🪙");
    // Add notification
    setNotifs(p=>[{id:"n"+Date.now(),text:`You claimed case ${job.caseRefId}`,sub:`${job.city} · ${job.shift}`,time:new Date().toISOString(),read:false,type:"confirm"},...p]);
  };

  const cancelCase=(id,reason)=>{
    setJobs(p=>p.map(j=>j.id===id?{...j,status:"Available",claimedBy:null,visitTime:null,cancelReason:reason}:j));
    setUsers(p=>p.map(u=>u.email===cu.email?{...u,cancelCount:u.cancelCount+1,tokens:Math.max(0,u.tokens-1),rating:Math.max(1,+(u.rating-0.2).toFixed(1))}:u));
    setCu(p=>({...p,cancelCount:p.cancelCount+1,tokens:Math.max(0,p.tokens-1),rating:Math.max(1,+(p.rating-0.2).toFixed(1))}));
    showToast("Case cancelled.","error");
  };

  const saveFU=(cid,email,dates)=>{ setFollowUpPrefs(p=>({...p,[cid]:{nurseEmail:email,availableDates:dates}})); setFuJob(null); showToast("Availability saved!"); };

  const saveSig=(cid,data)=>{
    setSignatures(p=>({...p,[cid]:data}));
    setJobs(p=>p.map(j=>j.id===cid?{...j,completed:true,checkedOut:new Date().toISOString(),
      ...(data.isEval?{evalSpecs:data.evalSpecs}:{})}:j));
    setUsers(p=>p.map(u=>u.email===cu.email?{...u,completedCount:u.completedCount+1,rating:Math.min(5,+(u.rating+0.05).toFixed(2))}:u));
    setCu(p=>({...p,completedCount:p.completedCount+1,rating:Math.min(5,+(p.rating+0.05).toFixed(2))}));
    setSignJob(null); setActiveShift(null);

    // ── Eval automation ──────────────────────────────────────────────────────
    if(data.isEval && data.evalRecs?.length>0){
      const job = jobs.find(j=>j.id===cid);
      if(job){
        // Generate drafts using tomorrow as default start date
        const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate()+1);
        const startDate = tomorrow.toISOString().slice(0,10);
        const newDrafts = generateDrafts(job, data.evalRecs, startDate, specs);
        setDrafts(p=>[...p,...newDrafts]);

        // Notify admin
        const specNames = data.evalSpecs.map(id=>specs.find(s=>s.id===id)?.name||id).join(", ");
        const draftCount = newDrafts.length;
        const adminNotif = {
          id:"n"+Date.now(),
          text:`Eval completed — ${job.caseRefId}`,
          sub:`${specNames} · ${data.freqSummary||""} · ${draftCount} draft case${draftCount!==1?"s":""} ready to review`,
          time:new Date().toISOString(),read:false,type:"eval"
        };
        setNotifs(p=>[adminNotif,...p]);
        showToast(`Eval complete! ${draftCount} draft cases generated for admin.`);
      }
    } else {
      showToast("Visit completed! Itinerary downloaded.");
    }
  };

  const checkIn=(jobId)=>{
    setJobs(p=>p.map(j=>j.id===jobId?{...j,checkedIn:new Date().toISOString()}:j));
    showToast("Checked in ✓");
  };

  const addJob=form=>{
    setJobs(prev=>{
      const mp=Object.entries(followUpPrefs).find(([cid])=>{const mj=prev.find(j=>j.id===cid);return mj&&mj.city===form.city&&mj.neighborhood===form.neighborhood;});
      const pn=mp?mp[1].nurseEmail:null;
      const ph=mp?prev.find(j=>j.id===mp[0])?.priorityHours??2:2;
      if(pn)showToast(`Priority window: ${ph}hr for follow-up clinician`);
      return [...prev,{...form,priorityNurse:pn,priorityUntil:pn?Date.now()+ph*3600000:null,priorityHours:ph}];
    });
  };

  const editJob=(id,f)=>setJobs(p=>p.map(j=>j.id===id?{...j,...f}:j));
  const deleteJob=id=>setJobs(p=>p.filter(j=>j.id!==id));
  const inviteUser=inv=>{setUsers(p=>[...p,{id:Date.now(),name:inv.name,email:inv.email,role:inv.role,phone:inv.phone||"",lat:26.3683,lon:-80.1289,disciplines:[inv.role],tokens:0,maxTokensPerDay:8,cancelCount:0,completedCount:0,rating:5.0,avatar:null,passcode:"1234"}]);showToast(`${inv.name} added!`);};

  const sendMsg=(text,caseId=null)=>{
    const admin=users.find(u=>u.role==="Admin");
    const nm={id:"m"+Date.now(),from:cu.email,to:admin?.email||"alex@agency.com",text,timestamp:new Date().toISOString(),read:false,caseId:caseId||null};
    setMsgs(p=>[...p,nm]);
  };

  const unreadMsgs = msgs.filter(m=>m.to===cu?.email&&!m.read).length;
  const unreadNotifs = notifs.filter(n=>!n.read).length;

  const handleNav=(dest)=>{
    if(dest==="notifications"){ setTab("notifications"); return; }
    if(dest==="history"){ setTab("history"); return; }
    setTab(dest);
  };

  const handleCasePress=(job)=>setSelectedCase(job);

  // Responsive breakpoint
  const [isDesktop,setIsDesktop] = useState(()=>typeof window!=="undefined"?window.innerWidth>=768:false);
  useEffect(()=>{
    const h=()=>setIsDesktop(window.innerWidth>=768);
    window.addEventListener("resize",h);
    return()=>window.removeEventListener("resize",h);
  },[]);

  // Schedule drawer (desktop)
  const [scheduleOpen,setScheduleOpen] = useState(false);
  // Search
  const [searchQ,setSearchQ] = useState("");
  // Admin case view toggle
  const [adminView,setAdminView] = useState("list");
  // Desktop cases panel state
  const [deskCFilter,setDeskCFilter] = useState("All");
  const [showDeskPost,setShowDeskPost] = useState(false);
  const [deskEditJob,setDeskEditJob] = useState(null);
  const [deskDelJob,setDeskDelJob] = useState(null);

  // Show lock screen
  if(locked||!cu) return <LockScreen users={users} onUnlock={u=>{setCu(u);setLocked(false);}}/>;

  const me = users.find(u=>u.id===cu.id)||cu;
  const logout = ()=>{setCu(null);setLocked(true);setTab("home");};

  // Active shift fullscreen (mobile only)
  if(activeShift&&!isDesktop){
    const activeJob=jobs.find(j=>j.id===activeShift.id)||activeShift;
    return <ActiveShiftScreen job={activeJob} cu={me} specs={specs} onCheckOut={()=>{}} onComplete={()=>setSignJob(activeJob)} onClose={()=>setActiveShift(null)}/>;
  }

  // Shared modals JSX (plain variables, not components)
  const modalsJSX = <>
    {selectedCase&&<CaseDetail job={selectedCase} cu={me} users={users} allDisc={allDisc} specs={specs} followUpPrefs={followUpPrefs} signatures={signatures} onClaim={claim} onClose={()=>setSelectedCase(null)} onFollowUp={j=>{setFuJob(j);setSelectedCase(null);}} onComplete={j=>{setSignJob(j);}} onCancelCase={j=>{setCancelJob(j);setSelectedCase(null);}}/>}
    {fuJob&&<FUCal job={fuJob} cu={me} existing={followUpPrefs[fuJob.id]?.availableDates||[]} onSave={saveFU} onClose={()=>setFuJob(null)}/>}
    {signJob&&<ESig job={signJob} cu={me} specs={specs} onSave={saveSig} onClose={()=>setSignJob(null)}/>}
    {cancelJob&&<CancelModal job={cancelJob} onConfirm={(id,r)=>{cancelCase(id,r);setCancelJob(null);}} onClose={()=>setCancelJob(null)}/>}
  </>;

  const toastJSX = toast?<div style={{position:"fixed",top:16,left:"50%",transform:"translateX(-50%)",zIndex:1200,background:toast.type==="success"?T.p1:T.r1,color:"#fff",padding:"12px 22px",borderRadius:14,fontSize:14,fontWeight:700,whiteSpace:"nowrap",boxShadow:"0 4px 20px rgba(108,99,255,0.4)",pointerEvents:"none"}}>{toast.msg}</div>:null;

  // ── DESKTOP LAYOUT ──────────────────────────────────────────────────────────
  if(isDesktop){
    const isAdmin = me.role==="Admin";

    const empNav=[
      {id:"home",label:"Home",icon:"🏠"},
      {id:"cases",label:"Cases (Job Board)",icon:"📋"},
      {id:"schedule",label:"My Schedule",icon:"📅"},
      {id:"messages",label:"Messages",icon:"💬",badge:unreadMsgs},
      {id:"active",label:"Active Shift",icon:"⏱"},
      {id:"history",label:"Case History",icon:"📜"},
      {id:"notifications",label:"Notifications",icon:"🔔",badge:unreadNotifs},
      {id:"profile",label:"Profile / Settings",icon:"⚙️"},
    ];
    const adminNav=[
      {id:"home",label:"Dashboard",icon:"◼"},
      {id:"cases",label:"Cases",icon:"📋"},
      {id:"roster",label:"Staff Roster",icon:"👥"},
      {id:"messages",label:"Messages",icon:"💬",badge:unreadMsgs},
      {id:"settings",label:"Settings",icon:"⚙️"},
    ];
    const navItems = isAdmin?adminNav:empNav;

    // Sidebar JSX
    const sidebarJSX = (
      <div style={{width:200,flexShrink:0,background:T.white,borderRight:`2px solid ${T.text}`,display:"flex",flexDirection:"column",height:"100vh",position:"sticky",top:0,boxShadow:"3px 0 0 rgba(0,0,0,0.06)"}}>
        <div style={{padding:"22px 20px 16px",borderBottom:`2px solid ${T.text}`}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:36,height:36,borderRadius:10,background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,boxShadow:"0 2px 8px rgba(0,0,0,0.1)"}}>
              <svg width="24" height="24" viewBox="0 0 70 70" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs><linearGradient id="teal3" x1="0" y1="0" x2="70" y2="70" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#00C9B1"/><stop offset="100%" stopColor="#0891B2"/></linearGradient></defs>
                <circle cx="22" cy="35" r="9" fill="url(#teal3)"/>
                <path d="M22 38C22 38 17 34 17 31.5C17 29.5 18.5 28 20.5 28C21.5 28 22 28.8 22 28.8C22 28.8 22.5 28 23.5 28C25.5 28 27 29.5 27 31.5C27 34 22 38 22 38Z" fill="white"/>
                <circle cx="54" cy="35" r="9" fill="url(#teal3)"/>
                <rect x="52.5" y="30" width="3" height="10" rx="1.5" fill="white"/>
                <rect x="49" y="33.5" width="10" height="3" rx="1.5" fill="white"/>
                <path d="M19 35C19 26 25 20 35 20C45 20 51 26 51 35C51 44 45 50 35 50C25 50 19 44 19 35Z" stroke="url(#teal3)" strokeWidth="4.5" fill="none"/>
              </svg>
            </div>
            <div>
              <div style={{fontWeight:800,fontSize:14,color:T.text}}>HomeCare Pro</div>
              <div style={{fontSize:11,color:T.textSub}}>{isAdmin?"Admin Portal":"Nursing Staffing"}</div>
            </div>
          </div>
        </div>
        <nav style={{flex:1,padding:"12px 10px",overflowY:"auto"}}>
          {navItems.map(item=>{
            const isAct=tab===item.id||(item.id==="schedule"&&scheduleOpen&&!isAdmin);
            return(
              <button key={item.id} onClick={()=>{
                if(item.id==="schedule"&&!isAdmin){setScheduleOpen(v=>!v);return;}
                setTab(item.id);setScheduleOpen(false);
              }} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:10,border:"none",background:isAct?"#F0FDFA":"transparent",color:isAct?T.p1:T.textSub,fontSize:13,fontWeight:isAct?700:500,cursor:"pointer",textAlign:"left",marginBottom:2,fontFamily:"inherit",position:"relative",border:isAct?`1.5px solid ${T.p1}`:"1.5px solid transparent",borderRadius:10}}>
                <span style={{fontSize:16}}>{item.icon}</span>
                <span style={{flex:1}}>{item.label}</span>
                {item.badge>0&&<div style={{background:T.r1,color:"#fff",borderRadius:99,fontSize:10,fontWeight:700,padding:"1px 6px",minWidth:18,textAlign:"center"}}>{item.badge}</div>}
                {isAct&&<div style={{position:"absolute",left:0,top:"20%",height:"60%",width:3,background:T.p1,borderRadius:"0 3px 3px 0"}}/>}
              </button>
            );
          })}
        </nav>
        {!isAdmin&&(
          <div style={{padding:"12px 16px",borderTop:`2px solid ${T.border}`}}>
            <div style={{fontSize:11,fontWeight:600,color:T.textSub,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Availability</div>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{width:8,height:8,borderRadius:"50%",background:T.g1}}/>
              <span style={{fontSize:13,color:T.text,fontWeight:500,flex:1}}>Available</span>
              <div style={{width:40,height:22,borderRadius:99,background:T.g1,position:"relative",cursor:"pointer"}}>
                <div style={{position:"absolute",right:2,top:2,width:18,height:18,borderRadius:"50%",background:"#fff"}}/>
              </div>
            </div>
          </div>
        )}
        <div style={{padding:"12px 10px",borderTop:`2px solid ${T.border}`}}>
          <button onClick={logout} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:10,border:"none",background:"transparent",color:T.r1,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
            <span style={{fontSize:16}}>🚪</span> Sign Out
          </button>
        </div>
      </div>
    );

    // Header JSX
    const headerJSX = (
      <div style={{height:64,background:T.white,borderBottom:`2px solid ${T.text}`,display:"flex",alignItems:"center",padding:"0 24px",gap:16,flexShrink:0,position:"sticky",top:0,zIndex:50,boxShadow:"0 3px 0 rgba(0,0,0,0.06)"}}>
        <div style={{flex:1,maxWidth:480,position:"relative"}}>
          <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",fontSize:16,color:T.textLight}}>🔍</span>
          <input value={searchQ} onChange={e=>setSearchQ(e.target.value)} placeholder="Search cases, locations, specialties..." style={{...inp,paddingLeft:38,paddingTop:8,paddingBottom:8,borderRadius:99,fontSize:13}}/>
        </div>
        <div style={{flex:1}}/>
        <button onClick={()=>setTab("notifications")} style={{position:"relative",background:"none",border:"none",cursor:"pointer",fontSize:22,padding:4}}>
          🔔
          {unreadNotifs>0&&<div style={{position:"absolute",top:0,right:0,background:T.r1,color:"#fff",borderRadius:99,fontSize:9,fontWeight:700,width:16,height:16,display:"flex",alignItems:"center",justifyContent:"center"}}>{unreadNotifs}</div>}
        </button>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <Ava name={me.name} size={36} photo={me.avatar}/>
          <div>
            <div style={{fontWeight:700,fontSize:13,color:T.text}}>{me.name}</div>
            <div style={{display:"flex",alignItems:"center",gap:5}}>
              <div style={{width:7,height:7,borderRadius:"50%",background:T.g1}}/>
              <span style={{fontSize:11,color:T.textSub}}>{me.role} · Available</span>
            </div>
          </div>
        </div>
      </div>
    );

    // Schedule drawer JSX
    const scheduleDrawerJSX = scheduleOpen?(
      <div style={{width:340,flexShrink:0,background:T.white,borderLeft:`2px solid ${T.text}`,height:"100vh",overflowY:"auto",position:"sticky",top:0,boxShadow:"-3px 0 0 rgba(0,0,0,0.06)"}}>
        <div style={{padding:"20px 20px 0",display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <div style={{fontWeight:700,fontSize:16,color:T.text}}>My Schedule</div>
          <button onClick={()=>setScheduleOpen(false)} style={{background:T.borderLight,border:"none",width:28,height:28,borderRadius:"50%",cursor:"pointer",fontSize:14,color:T.textSub}}>✕</button>
        </div>
        <div style={{padding:"0 16px 40px"}}>
          <ScheduleScreen jobs={jobs} cu={me} users={users} specs={specs} allDisc={allDisc} onCasePress={j=>setSelectedCase(j)} onActiveShift={setActiveShift}/>
        </div>
      </div>
    ):null;

    // Kanban board JSX
    const kbCols=[
      {id:"Available",label:"Available",color:T.g1,bg:"#D1FAE5"},
      {id:"Claimed",label:"Claimed",color:T.a1,bg:"#FEF3C7"},
      {id:"InProgress",label:"In Progress",color:T.b1,bg:"#DBEAFE"},
      {id:"Completed",label:"Completed",color:T.p1,bg:"#EDE9FE"},
    ];
    const getKbCol=j=>j.completed?"Completed":j.checkedIn?"InProgress":j.status;
    const kanbanJSX=(
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,height:"calc(100vh - 200px)"}}>
        {kbCols.map(col=>{
          const colJobs=jobs.filter(j=>getKbCol(j)===col.id);
          return(
            <div key={col.id} style={{background:T.white,borderRadius:16,padding:12,display:"flex",flexDirection:"column",gap:8,overflowY:"auto",border:`2px solid ${T.border}`}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                <div style={{width:10,height:10,borderRadius:"50%",background:col.color}}/>
                <span style={{fontWeight:700,fontSize:13,color:T.text}}>{col.label}</span>
                <span style={{marginLeft:"auto",background:col.bg,color:col.color,borderRadius:99,fontSize:11,fontWeight:700,padding:"1px 8px"}}>{colJobs.length}</span>
              </div>
              {colJobs.map(job=>(
                <div key={job.id} onClick={()=>setSelectedCase(job)} style={{background:T.white,borderRadius:12,padding:"12px",border:`2px solid ${T.text}`,borderLeft:`4px solid ${job.urgent?T.r1:col.color}`,cursor:"pointer",boxShadow:"3px 3px 0 rgba(0,0,0,0.1)"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:6}}>
                    <span style={{fontWeight:700,fontSize:13,color:T.text}}>{job.caseRefId}</span>
                    {job.urgent&&<Pill label="Urgent" bg={T.r2} fg={T.r1} sm/>}
                  </div>
                  <div style={{fontSize:11,color:T.textSub,marginBottom:4}}>{job.city} · {job.neighborhood}</div>
                  <div style={{fontSize:11,color:T.textSub,marginBottom:6}}>{job.shift}</div>
                  <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                    {(job.disciplines||[]).map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg} sm/>;}) }
                  </div>
                  {job.claimedBy&&<div style={{fontSize:11,color:T.p1,fontWeight:600,marginTop:6}}>{users.find(u=>u.email===job.claimedBy)?.name?.split(" ")[0]||""}</div>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    );

    // Admin home JSX
    const adminStats={total:jobs.length,available:jobs.filter(j=>j.status==="Available"&&!j.completed).length,claimed:jobs.filter(j=>j.status==="Claimed").length,done:jobs.filter(j=>j.completed).length,urgent:jobs.filter(j=>j.urgent&&j.status==="Available").length};
    const adminStaff=users.filter(u=>u.role!=="Admin");
    const onShift=jobs.filter(j=>j.checkedIn&&!j.completed);
    const adminHomeJSX=(
      <div style={{display:"grid",gridTemplateColumns:"1fr 320px",gap:24}}>
        <div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:24}}>
            {[["Total Cases",adminStats.total,T.p1,"📋"],["Available",adminStats.available,T.g1,"✅"],["Claimed",adminStats.claimed,T.a1,"🤝"],["Completed",adminStats.done,T.b1,"🏁"],["Urgent Open",adminStats.urgent,T.r1,"🚨"],["Active Staff",adminStaff.length,T.p2,"👥"]].map(([l,v,c,icon])=>(
              <div key={l} style={{background:T.white,borderRadius:16,padding:"20px",border:`2px solid ${T.text}`,boxShadow:"4px 4px 0 rgba(0,0,0,0.1)"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                  <div style={{fontSize:24}}>{icon}</div>
                  <div style={{background:"#EDE9FE",borderRadius:8,padding:"4px 8px",fontSize:11,fontWeight:700,color:c}}>Live</div>
                </div>
                <div style={{fontSize:32,fontWeight:800,color:c,marginBottom:4}}>{v}</div>
                <div style={{fontSize:12,color:T.textSub,fontWeight:600,textTransform:"uppercase",letterSpacing:0.4}}>{l}</div>
              </div>
            ))}
          </div>
          <div style={{background:T.white,borderRadius:16,padding:"20px",border:`2px solid ${T.text}`,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div style={{fontWeight:700,fontSize:16,color:T.text}}>Recent Cases</div>
              <button onClick={()=>setTab("cases")} style={{fontSize:13,color:T.p1,fontWeight:600,background:"none",border:"none",cursor:"pointer"}}>View all →</button>
            </div>
            {[...jobs].reverse().slice(0,6).map(job=>{
              const sk=job.completed?"Completed":job.status;
              const sc={Available:T.g1,Claimed:T.a1,Completed:T.b1,Cancelled:T.r1}[sk]||T.textSub;
              return(
                <div key={job.id} onClick={()=>setSelectedCase(job)} style={{display:"flex",alignItems:"center",gap:14,padding:"12px 0",borderBottom:`1px solid ${T.borderLight}`,cursor:"pointer"}}>
                  <div style={{width:38,height:38,borderRadius:10,background:"#EDE9FE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>📋</div>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:6}}>{job.urgent&&<Pill label="Urgent" bg={T.r2} fg={T.r1} sm/>}<span style={{fontWeight:600,fontSize:14,color:T.text}}>{job.caseRefId}</span></div>
                    <div style={{fontSize:12,color:T.textSub,marginTop:2}}>{job.city} · {job.neighborhood} · {fmtDate(job.date)}</div>
                  </div>
                  <Pill label={sk} bg="#EDE9FE" fg={sc} sm/>
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <div style={{background:T.white,borderRadius:16,padding:"20px",border:`2px solid ${T.text}`,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)",marginBottom:16}}>
            <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:14}}>Staff Activity</div>
            {onShift.length===0&&<div style={{fontSize:13,color:T.textSub,textAlign:"center",padding:"10px 0"}}>No active shifts right now</div>}
            {onShift.map(j=>{
              const nurse=users.find(u=>u.email===j.claimedBy);
              return nurse?<div key={j.id} style={{display:"flex",gap:10,alignItems:"center",marginBottom:10}}>
                <Ava name={nurse.name} size={34} photo={nurse.avatar}/>
                <div style={{flex:1}}><div style={{fontWeight:600,fontSize:13,color:T.text}}>{nurse.name}</div><div style={{fontSize:11,color:T.textSub}}>{j.caseRefId} · {j.city}</div></div>
                <Pill label="On Shift" bg="#D1FAE5" fg={T.g1} sm/>
              </div>:null;
            })}
            {adminStaff.filter(u=>!onShift.find(j=>j.claimedBy===u.email)).slice(0,4).map(u=>(
              <div key={u.id} style={{display:"flex",gap:10,alignItems:"center",marginBottom:10}}>
                <Ava name={u.name} size={34} photo={u.avatar}/>
                <div style={{flex:1}}><div style={{fontWeight:600,fontSize:13,color:T.text}}>{u.name}</div><div style={{fontSize:11,color:T.textSub}}>{u.role}</div></div>
                <Pill label="Available" bg="#D1FAE5" fg={T.g1} sm/>
              </div>
            ))}
          </div>
          <div style={{background:T.white,borderRadius:16,padding:"20px",border:`2px solid ${T.text}`,boxShadow:"3px 3px 0 rgba(0,0,0,0.08)"}}>
            <div style={{fontWeight:700,fontSize:15,color:T.text,marginBottom:14}}>🚨 Urgent Unclaimed</div>
            {jobs.filter(j=>j.urgent&&j.status==="Available").length===0&&<div style={{fontSize:13,color:T.textSub,textAlign:"center",padding:"10px 0"}}>None right now</div>}
            {jobs.filter(j=>j.urgent&&j.status==="Available").map(j=>(
              <div key={j.id} onClick={()=>setSelectedCase(j)} style={{background:"#FEF2F2",borderRadius:12,padding:"12px",marginBottom:8,cursor:"pointer",border:`1px solid ${T.r2}`}}>
                <div style={{fontWeight:700,fontSize:13,color:T.r1,marginBottom:2}}>{j.caseRefId}</div>
                <div style={{fontSize:12,color:T.textSub}}>{j.city} · {j.shift}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );

    // Admin cases JSX
    const deskFiltered=jobs.filter(j=>{
      const q=searchQ.toLowerCase();
      if(q&&!j.caseRefId.toLowerCase().includes(q)&&!j.city.toLowerCase().includes(q)&&!(j.specialties||[]).some(sid=>specs.find(s=>s.id===sid)?.name.toLowerCase().includes(q))) return false;
      if(deskCFilter==="Available") return j.status==="Available"&&!j.completed;
      if(deskCFilter==="Claimed") return j.status==="Claimed";
      if(deskCFilter==="Completed") return j.completed;
      if(deskCFilter==="Urgent") return j.urgent&&j.status==="Available";
      return true;
    });
    const adminCasesJSX=(
      <div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <div style={{fontWeight:800,fontSize:22,color:T.text}}>Cases</div>
          <div style={{display:"flex",gap:10,alignItems:"center"}}>
            <div style={{display:"flex",background:T.off,borderRadius:10,padding:3,border:`1px solid ${T.border}`}}>
              {[["list","☰ List"],["kanban","⬜ Board"]].map(([v,l])=>(
                <button key={v} onClick={()=>setAdminView(v)} style={{padding:"6px 14px",borderRadius:8,border:"none",fontSize:12,fontWeight:600,cursor:"pointer",background:adminView===v?T.white:"transparent",color:adminView===v?T.p1:T.textSub,fontFamily:"inherit"}}>{l}</button>
              ))}
            </div>
            <PrimaryBtn label="+ Post Case" onClick={()=>setShowDeskPost(true)} full={false} sm/>
          </div>
        </div>
        <div style={{display:"flex",gap:8,marginBottom:16}}>
          {["All","Available","Claimed","Completed","Urgent"].map(f=>(
            <button key={f} onClick={()=>setDeskCFilter(f)} style={{padding:"7px 16px",borderRadius:99,border:`1px solid ${deskCFilter===f?"transparent":T.border}`,fontSize:13,fontWeight:600,cursor:"pointer",background:deskCFilter===f?T.p1:T.white,color:deskCFilter===f?"#fff":T.textSub,fontFamily:"inherit"}}>{f}</button>
          ))}
        </div>
        {adminView==="kanban"?kanbanJSX:(
          <div style={{background:T.white,borderRadius:16,border:`2px solid ${T.text}`,overflow:"hidden",boxShadow:"3px 3px 0 rgba(0,0,0,0.08)"}}>
            <div style={{display:"grid",gridTemplateColumns:"130px 1fr 130px 160px 140px 90px 120px",padding:"10px 16px",background:T.off,borderBottom:`2px solid ${T.text}`}}>
              {["Case ID","Location","Date","Shift","Disciplines","Status","Actions"].map(h=><div key={h} style={{fontSize:11,fontWeight:700,color:T.textSub,textTransform:"uppercase",letterSpacing:0.4}}>{h}</div>)}
            </div>
            {deskFiltered.length===0&&<div style={{padding:40,textAlign:"center",color:T.textSub}}>No cases match</div>}
            {deskFiltered.map(job=>{
              const sk=job.completed?"Completed":job.status;
              const sc={Available:T.g1,Claimed:T.a1,Completed:T.b1,Cancelled:T.r1}[sk]||T.textSub;
              return(
                <div key={job.id} style={{display:"grid",gridTemplateColumns:"130px 1fr 130px 160px 140px 90px 120px",padding:"13px 16px",borderBottom:`1px solid ${T.border}`,alignItems:"center",borderLeft:`3px solid ${job.urgent?T.r1:sc}`}}>
                  <div><div style={{fontWeight:700,fontSize:13,color:T.text}}>{job.caseRefId}</div>{job.urgent&&<Pill label="Urgent" bg={T.r2} fg={T.r1} sm/>}</div>
                  <div><div style={{fontSize:13,fontWeight:500,color:T.text}}>{job.city}</div><div style={{fontSize:11,color:T.textSub}}>{job.neighborhood}</div></div>
                  <div style={{fontSize:12,color:T.textSub}}>{fmtDate(job.date)}</div>
                  <div style={{fontSize:12,color:T.textSub}}>{job.shift}</div>
                  <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>{(job.disciplines||[]).map(d=>{const c=dc(d,allDisc);return <Pill key={d} label={d} bg={c.bg} fg={c.fg} sm/>;})}</div>
                  <Pill label={sk} bg="#EDE9FE" fg={sc} sm/>
                  <div style={{display:"flex",gap:6}}>
                    <button onClick={()=>setDeskEditJob(job)} style={{padding:"5px 10px",borderRadius:8,border:`1px solid ${T.border}`,background:T.off,color:T.navy,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Edit</button>
                    <button onClick={()=>setDeskDelJob(job)} style={{padding:"5px 10px",borderRadius:8,border:`1px solid ${T.r2}`,background:"#FEF2F2",color:T.r1,fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Del</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {showDeskPost&&<PostCaseForm allDisc={allDisc} specs={specs} cities={CITIES} neighborhoods={NEIGHBORHOODS} ageRanges={AGE_RANGES} onSave={f=>{addJob(f);setShowDeskPost(false);showToast("Case posted!");}} onClose={()=>setShowDeskPost(false)}/>}
        {deskEditJob&&<EditCaseForm job={deskEditJob} allDisc={allDisc} specs={specs} cities={CITIES} neighborhoods={NEIGHBORHOODS} ageRanges={AGE_RANGES} onSave={f=>{editJob(deskEditJob.id,f);setDeskEditJob(null);showToast("Updated!");}} onClose={()=>setDeskEditJob(null)}/>}
        {deskDelJob&&<Dialog title="Delete case?" onClose={()=>setDeskDelJob(null)}>
          <div style={{fontSize:14,color:T.textSub,marginBottom:20,lineHeight:1.6}}>{deskDelJob.status==="Claimed"?"This removes it from the nurse's schedule.":"This permanently removes the case."}</div>
          <div style={{display:"flex",gap:10}}>
            <GhostBtn label="Cancel" onClick={()=>setDeskDelJob(null)} full color={T.textSub}/>
            <PrimaryBtn label="Delete" onClick={()=>{deleteJob(deskDelJob.id);setDeskDelJob(null);showToast("Deleted.");}} color={gradR}/>
          </div>
        </Dialog>}
      </div>
    );

    // Main content for desktop
    let desktopMain;
    if(isAdmin){
      if(tab==="home") desktopMain=adminHomeJSX;
      else if(tab==="cases") desktopMain=adminCasesJSX;
      else if(tab==="roster") desktopMain=<AdminDash jobs={jobs} users={users} allDisc={allDisc} specs={specs} followUpPrefs={followUpPrefs} signatures={signatures} onAddJob={addJob} onEditJob={editJob} onDeleteJob={deleteJob} onUpdateDisc={setAllDisc} onUpdateSpecs={setSpecs} onUpdateUser={updateUser} onInviteUser={inviteUser} showToast={showToast} cu={me} onLogout={logout} msgs={msgs} onSendMsg={(text,caseId,toEmail,fromEmail)=>{const nm={id:"m"+Date.now(),from:fromEmail||cu.email,to:toEmail||cu.email,text,timestamp:new Date().toISOString(),read:false,caseId:caseId||null};setMsgs(p=>[...p,nm]);}} drafts={drafts} onPostDraft={(d,autoPost)=>{if(autoPost){setJobs(p=>[...p,{...d,status:"Available",isDraft:false}]);setDrafts(p=>p.filter(x=>x.id!==d.id));showToast("Case posted!");}else{setJobs(p=>[...p,{...d,status:"Available",isDraft:false}]);setDrafts(p=>p.filter(x=>x.id!==d.id));showToast("Draft posted!");}}} onDeleteDraft={(id)=>{setDrafts(p=>p.filter(x=>x.id!==id));showToast("Draft removed.");}}/>;
      else if(tab==="messages") desktopMain=<MessagesScreen msgs={msgs} users={users} cu={me} jobs={jobs} onSend={sendMsg}/>;
      else if(tab==="settings") desktopMain=<AdminDash jobs={jobs} users={users} allDisc={allDisc} specs={specs} followUpPrefs={followUpPrefs} signatures={signatures} onAddJob={addJob} onEditJob={editJob} onDeleteJob={deleteJob} onUpdateDisc={setAllDisc} onUpdateSpecs={setSpecs} onUpdateUser={updateUser} onInviteUser={inviteUser} showToast={showToast} cu={me} onLogout={logout} msgs={msgs} onSendMsg={(text,caseId,toEmail,fromEmail)=>{const nm={id:"m"+Date.now(),from:fromEmail||cu.email,to:toEmail||cu.email,text,timestamp:new Date().toISOString(),read:false,caseId:caseId||null};setMsgs(p=>[...p,nm]);}} drafts={drafts} onPostDraft={(d,autoPost)=>{if(autoPost){setJobs(p=>[...p,{...d,status:"Available",isDraft:false}]);setDrafts(p=>p.filter(x=>x.id!==d.id));showToast("Case posted!");}else{setJobs(p=>[...p,{...d,status:"Available",isDraft:false}]);setDrafts(p=>p.filter(x=>x.id!==d.id));showToast("Draft posted!");}}} onDeleteDraft={(id)=>{setDrafts(p=>p.filter(x=>x.id!==id));showToast("Draft removed.");}}/>;
      else desktopMain=adminHomeJSX;
    } else {
      const filteredJobs=searchQ?jobs.filter(j=>{const q=searchQ.toLowerCase();return j.caseRefId.toLowerCase().includes(q)||j.city.toLowerCase().includes(q)||(j.specialties||[]).some(sid=>specs.find(s=>s.id===sid)?.name.toLowerCase().includes(q));}):jobs;
      if(tab==="home") desktopMain=<HomeScreen cu={me} jobs={jobs} users={users} allDisc={allDisc} specs={specs} onNav={t=>setTab(t)} notifs={notifs} onCasePress={setSelectedCase}/>;
      else if(tab==="cases") desktopMain=<CasesScreen jobs={filteredJobs} cu={me} users={users} allDisc={allDisc} specs={specs} followUpPrefs={followUpPrefs} onCasePress={setSelectedCase} onClaim={claim}/>;
      else if(tab==="messages") desktopMain=<MessagesScreen msgs={msgs} users={users} cu={me} jobs={jobs} onSend={sendMsg}/>;
      else if(tab==="profile") desktopMain=<ProfileScreen cu={me} users={users} allDisc={allDisc} specs={specs} onUpdateUser={updateUser} onLogout={logout} showToast={showToast}/>;
      else if(tab==="notifications") desktopMain=<NotificationsScreen notifs={notifs} onMarkAll={()=>setNotifs(p=>p.map(n=>({...n,read:true})))} onBack={()=>setTab("home")}/>;
      else if(tab==="history") desktopMain=<HistoryScreen jobs={jobs} cu={me} specs={specs} onCasePress={setSelectedCase}/>;
      else if(tab==="active"){const aj=jobs.find(j=>j.checkedIn&&!j.completed&&j.claimedBy===cu.email);desktopMain=aj?<ActiveShiftScreen job={aj} cu={me} specs={specs} onCheckOut={()=>{}} onComplete={()=>setSignJob(aj)} onClose={()=>setTab("home")}/>:<div style={{padding:40,textAlign:"center",color:T.textSub,fontSize:15}}>No active shift right now.</div>;}
      else desktopMain=<HomeScreen cu={me} jobs={jobs} users={users} allDisc={allDisc} specs={specs} onNav={t=>setTab(t)} notifs={notifs} onCasePress={setSelectedCase}/>;
    }

    return(
      <div style={{display:"flex",height:"100vh",fontFamily:"'Nunito',-apple-system,BlinkMacSystemFont,sans-serif",background:T.off,overflow:"hidden"}}>
        {toastJSX}
        {modalsJSX}
        {sidebarJSX}
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
          {headerJSX}
          <div style={{flex:1,display:"flex",overflow:"hidden"}}>
            <div style={{flex:1,overflowY:"auto",padding:"28px",background:T.off}}>
              {desktopMain}
            </div>
            {scheduleDrawerJSX}
          </div>
        </div>
      </div>
    );
  }

  // ── MOBILE LAYOUT ───────────────────────────────────────────────────────────
  // Admin gets their own full experience on mobile
  if(me.role==="Admin"){
    return(
      <div style={{maxWidth:480,margin:"0 auto",background:T.off,minHeight:"100vh",fontFamily:"'Nunito',-apple-system,BlinkMacSystemFont,sans-serif",position:"relative"}}>
        {toastJSX}
        {modalsJSX}
        <div style={{overflowY:"auto",height:"100vh"}}>
          <AdminDash jobs={jobs} users={users} allDisc={allDisc} specs={specs} followUpPrefs={followUpPrefs} signatures={signatures} onAddJob={addJob} onEditJob={editJob} onDeleteJob={deleteJob} onUpdateDisc={setAllDisc} onUpdateSpecs={setSpecs} onUpdateUser={updateUser} onInviteUser={inviteUser} showToast={showToast} cu={me} onLogout={logout} msgs={msgs} onSendMsg={(text,caseId,toEmail,fromEmail)=>{const nm={id:"m"+Date.now(),from:fromEmail||cu.email,to:toEmail||cu.email,text,timestamp:new Date().toISOString(),read:false,caseId:caseId||null};setMsgs(p=>[...p,nm]);}} drafts={drafts} onPostDraft={(d,autoPost)=>{if(autoPost){setJobs(p=>[...p,{...d,status:"Available",isDraft:false}]);setDrafts(p=>p.filter(x=>x.id!==d.id));showToast("Case posted!");}else{setJobs(p=>[...p,{...d,status:"Available",isDraft:false}]);setDrafts(p=>p.filter(x=>x.id!==d.id));showToast("Draft posted!");}}} onDeleteDraft={(id)=>{setDrafts(p=>p.filter(x=>x.id!==id));showToast("Draft removed.");}}/>
        </div>
      </div>
    );
  }

  // Employee mobile layout
  return (
    <div style={{maxWidth:480,margin:"0 auto",background:T.off,minHeight:"100vh",fontFamily:"'Nunito',-apple-system,BlinkMacSystemFont,sans-serif",position:"relative"}}>
      {toastJSX}
      {modalsJSX}
      <div style={{overflowY:"auto",height:"100vh",paddingBottom:tab==="messages"?0:80}}>
        {tab==="home"&&<HomeScreen cu={me} jobs={jobs} users={users} allDisc={allDisc} specs={specs} onNav={handleNav} notifs={notifs} onCasePress={handleCasePress}/>}
        {tab==="cases"&&<CasesScreen jobs={jobs} cu={me} users={users} allDisc={allDisc} specs={specs} followUpPrefs={followUpPrefs} onCasePress={handleCasePress} onClaim={claim}/>}
        {tab==="schedule"&&<ScheduleScreen jobs={jobs} cu={me} users={users} specs={specs} allDisc={allDisc} onCasePress={j=>{if(j.checkedIn&&!j.completed)setActiveShift(j);else setSelectedCase(j);}} onActiveShift={setActiveShift}/>}
        {tab==="messages"&&<MessagesScreen msgs={msgs} users={users} cu={me} jobs={jobs} onSend={sendMsg}/>}
        {tab==="profile"&&<ProfileScreen cu={me} users={users} allDisc={allDisc} specs={specs} onUpdateUser={updateUser} onLogout={logout} showToast={showToast}/>}
        {tab==="notifications"&&<NotificationsScreen notifs={notifs} onMarkAll={()=>setNotifs(p=>p.map(n=>({...n,read:true})))} onBack={()=>setTab("home")}/>}
        {tab==="history"&&<HistoryScreen jobs={jobs} cu={me} specs={specs} onCasePress={setSelectedCase}/>}
      </div>
      <Dock active={tab} onChange={setTab} notifCount={unreadNotifs} msgCount={unreadMsgs}/>
    </div>
  );
}
