"use strict";
const CATEGORIES = ["Office supplies","IT equipment","Catering","Cleaning","Maintenance","Construction materials"];
const REGIONS = ["Addis Ababa","Oromia","Amhara","Tigray","Sidama","Hawassa","Dire Dawa"];
const BUYERS = [
 ["Ministry of Revenue","MoR"],["Addis Ababa University","AAU"],["Tikur Anbessa Specialized Hospital","TASH"],
 ["Ministry of Health","MoH"],["Ethiopian Roads Administration","ERA"],["Hawassa University","HU"],
 ["Ministry of Education","MoE"],["St. Paul's Hospital Millennium Medical College","SPHMMC"],
 ["Addis Ababa City Administration","AACA"],["Ethiopian Electric Utility","EEU"],
 ["Mekelle University","MU"],["Ministry of Agriculture","MoA"]
];
const TITLES = {
 "Office supplies":["Supply of stationery and office consumables","Supply of printing paper and toner cartridges","Supply of office furniture for regional offices"],
 "IT equipment":["Supply of desktop computers and printers","Supply of network switches and cabling","Supply of laptops for district offices"],
 "Catering":["Catering service for staff training programme","Supply of packed meals for examination centres","Canteen service for hospital staff"],
 "Cleaning":["Cleaning service for office buildings","Supply of cleaning chemicals and equipment","Waste collection service for campus"],
 "Maintenance":["Maintenance of generators and UPS units","Repair of office air conditioning systems","Vehicle maintenance service, framework agreement"],
 "Construction materials":["Supply of cement and reinforcement bars","Supply of plumbing fittings and pipes","Supply of electrical installation materials"]
};
const dayMs = 86400000;
const today = new Date(); today.setHours(9,0,0,0);
function fmtDate(d){return d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});}
function fmtETB(n){return n.toLocaleString("en-GB")+" ETB";}
function daysLeft(t){return Math.max(0,Math.round((t.deadline-today)/dayMs));}

let seed = 14;
function rnd(){seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;}
function makeNotices(){
  const out=[];let i=0;
  for(const [buyer,code] of BUYERS){
    for(let k=0;k<3;k++){
      const cat=CATEGORIES[Math.floor(rnd()*CATEGORIES.length)];
      const title=TITLES[cat][Math.floor(rnd()*TITLES[cat].length)];
      const days=1+Math.floor(rnd()*14);
      const deadline=new Date(today.getTime()+days*dayMs);
      const security=[10000,20000,30000,50000,75000,100000,150000,200000][Math.floor(rnd()*8)];
      const region=REGIONS[Math.floor(rnd()*REGIONS.length)];
      const ref=code+"-NCB-"+(cat==="IT equipment"?"G":"NC")+"-"+String(100+Math.floor(rnd()*900))+"-2026-BID-Open";
      const docs=["Renewed trade licence","Tax clearance certificate","Bid security (CPO or bank guarantee)","SME letter, if applicable","Technical proposal","Financial proposal, sealed separately"];
      out.push({id:"t"+(i++),buyer,title,category:cat,region,ref,deadline,security,
        fee:[200,300,500,1000][Math.floor(rnd()*4)],
        clarify:new Date(deadline.getTime()-3*dayMs),
        docs,ready:docs.map(()=>rnd()>0.35),
        source:""});
    }
  }
  for(const t of out){
    t.source=[t.buyer,"Invitation to Bid: "+t.title,"Reference: "+t.ref,
      "Region: "+t.region+". Category: "+t.category+".",
      "Bid security: "+fmtETB(t.security)+", CPO or bank guarantee. Participation fee: "+fmtETB(t.fee)+".",
      "Clarification questions close "+fmtDate(t.clarify)+", 5:00 PM.",
      "Bid submission deadline: "+fmtDate(t.deadline)+", 2:00 PM. Bids opened the same day at 2:30 PM.",
      "Required documents: "+t.docs.join("; ")+".",
      "Demo notice modelled on e-GP format."].join("\n");
  }
  return out;
}

let tenders = makeNotices();
const PROFILE_KEY="signal-am-profile-v1";
function normalizeProfile(raw){
  const cats=Array.isArray(raw&&raw.cats)?raw.cats.filter(c=>CATEGORIES.includes(c)):[];
  return {cats:cats.length?cats:["Office supplies","IT equipment"],
    region:REGIONS.includes(raw&&raw.region)?raw.region:"Addis Ababa",
    ceiling:Number.isFinite(raw&&raw.ceiling)&&raw.ceiling>=0?Math.round(raw.ceiling):100000};
}
function loadProfile(){
  try{return normalizeProfile(JSON.parse(localStorage.getItem(PROFILE_KEY)||"null"));}
  catch(e){return normalizeProfile(null);}
}
function saveProfile(){
  try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));return true;}
  catch(e){return false;}
}
let profile = loadProfile();
let lang = "en";
const filters = {fits:false,week:false,watch:false,category:""};
const WATCH_KEY="signal-am-watchlist-v1";
let watchlist=loadWatch();
let watchPersisted=true;

function fitScore(t){
  let s=0;const reasons=[];
  if(profile.cats.includes(t.category)){s+=50;reasons.push("your trade category");}
  if(t.region===profile.region){s+=25;reasons.push("your region");}
  if(t.security<=profile.ceiling){s+=25;reasons.push("bid security within your ceiling");}
  else reasons.push("bid security above your ceiling");
  return {score:s,reasons};
}
function ranked(list){
  return [...list].sort((a,b)=>fitScore(b).score-fitScore(a).score||daysLeft(a)-daysLeft(b));
}
function stamp(t,landed){
  const d=daysLeft(t);
  return `<span class="stamp ${d<=3?"urgent":"calm"}${landed?" landed":""}">CLOSES ${fmtDate(t.deadline).toUpperCase()}<br>${d===0?"TODAY":d===1?"1 DAY LEFT":d+" DAYS LEFT"}</span>`;
}
function summary(t){
  if(lang==="am"){
    return `${t.buyer} ለ${t.title} ጨረታ አውጥቷል። የመዝጊያ ቀን ${fmtDate(t.deadline)} ነው። የጨረታ ዋስትና ${fmtETB(t.security)} ሲሆን በCPO ወይም በባንክ ዋስትና ይቀርባል። (Amharic draft, awaiting fluent review.)`;
  }
  const f=fitScore(t);
  return `${t.buyer} wants: ${t.title.toLowerCase()}. Bids close ${fmtDate(t.deadline)}. Bid security ${fmtETB(t.security)}, CPO or bank guarantee. Fit for your business: ${f.score} of 100 (${f.reasons.join(", ")}).`;
}
const $=id=>document.getElementById(id);
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(){
  $("dateline").textContent = today.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})+" · Addis Ababa";
  const week=tenders.filter(t=>daysLeft(t)<=7);
  const fits=tenders.filter(t=>fitScore(t).score>=75);
  $("standfirst").textContent=`${week.length} tenders close this week. ${fits.length} fit your trade licence, region and bid security ceiling. The deadline is the loudest thing on this page, on purpose.`;
  $("profile-summary").textContent=`${profile.cats.join(" and ")||"No categories chosen"}, ${profile.region}, bid security up to ${fmtETB(profile.ceiling)}.`;
  let list=ranked(tenders);
  if(filters.fits)list=list.filter(t=>fitScore(t).score>=75);
  if(filters.week)list=list.filter(t=>daysLeft(t)<=7);
  if(filters.category)list=list.filter(t=>t.category===filters.category);
  if(filters.watch)list=list.filter(t=>isWatched(t.id));
  const lead=list[0];
  $("lead").innerHTML=lead?`
    <div><p class="meta">Closest strong fit · ${lead.ref}</p>
    <h3>${lead.title}</h3>
    <p>${lead.buyer}, ${lead.region}. ${lead.category}. Bid security <span class="meta">${fmtETB(lead.security)}</span>.</p>
    <p class="${fitScore(lead).score>=75?"fit":"fit-no"}">Fit ${fitScore(lead).score} of 100: ${fitScore(lead).reasons.join(", ")}.</p>
    <button class="text-button" data-open="${lead.id}">Read the notice</button> ${watchBtn(lead)}</div>
    <div><p class="days">${daysLeft(lead)}<small>${daysLeft(lead)===1?"day left":"days left"}</small></p>${stamp(lead)}</div>`:"";
  $("board").innerHTML=list.slice(1).map(t=>`<li>
    <div><button class="title" data-open="${t.id}">${t.title}</button>
    <p class="meta">${t.buyer} · ${t.ref} · ${t.region}</p>
    <p>${t.category}. Bid security <span class="meta">${fmtETB(t.security)}</span>.
    <span class="${fitScore(t).score>=75?"fit":"fit-no"}">Fit ${fitScore(t).score} of 100</span> ${watchBtn(t)}</p></div>
    ${stamp(t)}</li>`).join("");
  const empty=list.length===0;
  $("board-empty").hidden=!empty;
  if(empty){
    const which=filters.watch?"the watchlist filter. Watch a tender first, then it stays here after a reload":filters.category?`the ${filters.category} filter`:filters.fits?"the fits-my-business filter":"the closing-this-week filter";
    $("board-empty-text").textContent=`No tenders match. ${which[0].toUpperCase()+which.slice(1)} emptied the board. Clear it, or paste a notice below.`;
  }
  document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>openReader(b.dataset.open)));
  document.querySelectorAll("[data-watch]").forEach(b=>b.addEventListener("click",()=>{
    const t=tenders.find(x=>x.id===b.dataset.watch);if(!t)return;
    watchlist=toggleWatchEntry(watchlist,watchEntryOf(t));saveWatch();render();
  }));
  renderWatchBar();
}
function renderWatchBar(){
  const n=watchlist.length;
  const next=[...watchlist].sort((a,b)=>new Date(a.deadlineISO)-new Date(b.deadlineISO))[0];
  $("watch-summary").textContent=n===0
    ?"Watchlist is empty. Tap Watch on a tender and it stays saved on this device after a reload."
    :n+(n===1?" tender":" tenders")+" saved on this device. Next closing: "+next.title+", "+fmtDate(new Date(next.deadlineISO))+"."
      +(watchPersisted?"":" Saving failed in this browser, so the list lasts for this visit only.");
  $("watch-ics").disabled=n===0;
  $("watch-clear").disabled=n===0;
  $("watch-hint").textContent=n===0
    ?"Calendar export wakes when the watchlist has a tender."
    :"The .ics file carries each closing at 2:00 PM Addis Ababa time, each clarification deadline, and reminders two days and four hours before closing.";
}
function openReader(id){
  const t=tenders.find(x=>x.id===id);if(!t)return;
  $("reader").hidden=false;
  $("reader-title").textContent=t.title;
  $("reader-source").textContent=t.source;
  const rows=[["Buyer",t.buyer],["Reference",t.ref],["Category",t.category],["Region",t.region],
    ["Closing date",fmtDate(t.deadline)+", 2:00 PM ("+daysLeft(t)+" days left)"],
    ["Clarification deadline",fmtDate(t.clarify)+", 5:00 PM"],
    ["Bid security",fmtETB(t.security)+". CPO or bank guarantee. SME letter accepted."],
    ["Participation fee",fmtETB(t.fee)],
    ["Fit for your business",fitScore(t).score+" of 100: "+fitScore(t).reasons.join(", ")+"."]];
  $("reader-fields").innerHTML=rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join("");
  $("reader-summary").textContent=summary(t);
  $("reader-summary").lang=lang==="am"?"am":"en";
  $("reader-docs").innerHTML=t.docs.map((d,i)=>`<li><span class="${t.ready[i]?"tick":"gap"}">${t.ready[i]?"Ready":"Missing"}</span><span>${esc(d)}</span></li>`).join("");
  const checks=fitChecklist(t,profile,today);
  const gaps=checks.filter(c=>c.state==="gap").length;
  $("reader-fit-note").textContent=gaps===0
    ?"No blocking gap against your profile. Check the watch items, then bid."
    :gaps+(gaps===1?" blocking gap":" blocking gaps")+" against your profile. Clear those before you spend on the bid.";
  $("reader-fit").innerHTML=checks.map(c=>`<li><span class="${c.state==="ready"?"tick":c.state==="gap"?"gap":"watch-tag"}">${c.state==="ready"?"Ready":c.state==="gap"?"Gap":"Watch"}</span><span><strong>${esc(c.label)}.</strong> ${esc(c.detail)}</span></li>`).join("");
  const rw=$("reader-watch");
  rw.textContent=isWatched(t.id)?"Watching this tender":"Watch this tender";
  rw.setAttribute("aria-pressed",String(isWatched(t.id)));
  rw.onclick=()=>{watchlist=toggleWatchEntry(watchlist,watchEntryOf(t));saveWatch();render();openReader(t.id);};
  $("reader-ics").onclick=()=>downloadICS([watchEntryOf(t)],(t.ref||"tender").replace(/[^A-Za-z0-9-]+/g,"-")+".ics");
  $("reader-remove").onclick=()=>{
    if(confirm("Remove this tender from your board?")){
      tenders=tenders.filter(x=>x.id!==id);watchlist=watchlist.filter(e=>e.id!==id);saveWatch();$("reader").hidden=true;render();
    }
  };
  $("reader").scrollIntoView({behavior:"smooth"});
}

/* Paste-and-extract: deterministic parser, never guesses a missing field. */
function extract(text){
  const get=(re)=>{const m=text.match(re);return m?m[1].trim():null;};
  const MONTHS={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
  const parseDate=(raw)=>{
    if(!raw)return null;
    const named=raw.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
    if(named){
      const mi=MONTHS[named[2].slice(0,3).toLowerCase()];
      const d=+named[1],y=+named[3];
      if(mi===undefined||d<1||d>31)return null;
      const dt=new Date(y,mi,d);
      return isNaN(dt)||dt.getDate()!==d?null:dt;
    }
    const num=raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if(num){
      const d=+num[1],mo=+num[2],y=+num[3];
      if(mo<1||mo>12||d<1||d>31)return null;
      const dt=new Date(y,mo-1,d);
      return isNaN(dt)||dt.getDate()!==d?null:dt;
    }
    return null;
  };
  const ref=get(/reference[:\s]+([A-Z0-9][A-Z0-9\-]{5,})/i)||get(/\b([A-Z]{2,6}-(?:NCB|ICB|RFQ)-[A-Z0-9\-]+)\b/);
  const buyer=get(/^(.{3,80})$/m);
  const title=get(/(?:invitation to bid|tender(?: title)?)[:\s]+(.{5,120})/i);
  const secRaw=get(/bid security[:\s]*(?:ETB\s*)?([\d,]{4,})/i)||get(/bid security[:\s]*([\d,]{4,})\s*ETB/i);
  const feeRaw=get(/(?:participation fee|fee)[:\s]*(?:ETB\s*)?([\d][\d,]*)/i)||get(/(?:participation fee|fee)[:\s]*([\d][\d,]*)\s*ETB/i);
  const dateRe=/\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/i;
  const dateRaw=get(new RegExp("(?:^|\\n)(?![^\\n]*clarification)[^\\n]*?(?:deadline|closing date|submission)[^\n]*?(" + dateRe.source + ")","i"))
    ||get(new RegExp("(?:^|\\n)(?![^\\n]*clarification)[^\\n]*?(" + dateRe.source + ")","i"));
  const clarifyRaw=get(new RegExp("(?:clarification)[^\\n]*?(" + dateRe.source + ")","i"));
  const docsRaw=get(/required documents[:\s]*([^\n]+)/i);
  const docs=docsRaw?docsRaw.split(";").map(s=>s.trim().replace(/\.$/,"")).filter(s=>s.length>0):[];
  const lower=text.toLowerCase();
  const cat=CATEGORIES.find(c=>lower.includes(c.toLowerCase()))
    ||(/computer|laptop|printer|network/.test(lower)?"IT equipment":null)
    ||(/stationery|paper|toner|furniture/.test(lower)?"Office supplies":null)
    ||(/catering|meal|canteen/.test(lower)?"Catering":null)
    ||(/cleaning|waste/.test(lower)?"Cleaning":null)
    ||(/maintenance|repair|generator/.test(lower)?"Maintenance":null)
    ||(/cement|plumbing|construction/.test(lower)?"Construction materials":null);
  const region=REGIONS.find(r=>lower.includes(r.toLowerCase()))||null;
  return {buyer,title,ref,category:cat,region,
    security:secRaw?parseInt(secRaw.replace(/,/g,""),10):null,
    fee:feeRaw?parseInt(feeRaw.replace(/,/g,""),10):null,
    deadline:parseDate(dateRaw),
    clarify:parseDate(clarifyRaw),
    docs};
}

/* Watchlist, calendar export, fit checklist: pure helpers, unit tested. */
function watchEntryOf(t){
  return {id:t.id,ref:t.ref,title:t.title,buyer:t.buyer,category:t.category,region:t.region,
    security:t.security,fee:t.fee||0,
    deadlineISO:new Date(t.deadline).toISOString(),
    clarifyISO:t.clarify?new Date(t.clarify).toISOString():null};
}
function toggleWatchEntry(entries,entry){
  return entries.some(e=>e.id===entry.id)?entries.filter(e=>e.id!==entry.id):[...entries,entry];
}
function loadWatch(){
  try{
    const raw=localStorage.getItem(WATCH_KEY);
    const list=raw?JSON.parse(raw):[];
    return Array.isArray(list)?list.filter(e=>e&&e.id&&e.deadlineISO):[];
  }catch(e){return [];}
}
function saveWatch(){
  try{localStorage.setItem(WATCH_KEY,JSON.stringify(watchlist));watchPersisted=true;}
  catch(e){watchPersisted=false;}
}
function isWatched(id){return watchlist.some(e=>e.id===id);}
function icsEscape(v){
  return String(v??"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
}
function icsStamp(d){
  const p=n=>String(n).padStart(2,"0");
  return d.getUTCFullYear()+p(d.getUTCMonth()+1)+p(d.getUTCDate())+"T"+p(d.getUTCHours())+p(d.getUTCMinutes())+p(d.getUTCSeconds())+"Z";
}
/* Tender times are Addis Ababa time (UTC+3, no daylight saving).
   Closing is 2:00 PM EAT, clarification 5:00 PM EAT, unless a Date
   already carries the day only, which is how this app stores them. */
function eatToUTC(day,hourEAT){
  const d=new Date(day);
  return new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),hourEAT-3,0,0));
}
function buildICS(entries,now){
  const stamp=icsStamp(now||new Date());
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Signal Am//Tender Watch//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  for(const e of entries){
    const deadline=new Date(e.deadlineISO||e.deadline);
    if(isNaN(deadline))continue;
    const uid=icsEscape((e.ref||e.id||"tender").replace(/\s+/g,"-"))+"@signal-am-tender-watch";
    lines.push("BEGIN:VEVENT","UID:"+uid,"DTSTAMP:"+stamp,
      "DTSTART:"+icsStamp(eatToUTC(deadline,14)),
      "DTEND:"+icsStamp(eatToUTC(deadline,15)),
      "SUMMARY:"+icsEscape("Bid closes: "+e.title+" ("+(e.ref||"no reference")+")"),
      "DESCRIPTION:"+icsEscape(e.buyer+", "+e.region+". "+e.category+". Bid security "+fmtETB(e.security||0)+", CPO or bank guarantee. Participation fee "+fmtETB(e.fee||0)+". Check the source notice before bidding."),
      "BEGIN:VALARM","TRIGGER:-P2D","ACTION:DISPLAY","DESCRIPTION:"+icsEscape("Two days left: "+e.title),"END:VALARM",
      "BEGIN:VALARM","TRIGGER:-PT4H","ACTION:DISPLAY","DESCRIPTION:"+icsEscape("Bid closes today at 2:00 PM: "+e.title),"END:VALARM",
      "END:VEVENT");
    if(e.clarifyISO||e.clarify){
      const clarify=new Date(e.clarifyISO||e.clarify);
      if(!isNaN(clarify)){
        lines.push("BEGIN:VEVENT","UID:clarify-"+uid,"DTSTAMP:"+stamp,
          "DTSTART:"+icsStamp(eatToUTC(clarify,17)),
          "DTEND:"+icsStamp(eatToUTC(clarify,18)),
          "SUMMARY:"+icsEscape("Clarification questions close: "+e.title+" ("+(e.ref||"no reference")+")"),
          "DESCRIPTION:"+icsEscape("Last chance to ask "+e.buyer+" about this tender. Check the source notice."),
          "END:VEVENT");
      }
    }
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n")+"\r\n";
}
function fitChecklist(t,prof,nowDay){
  const out=[];
  const days=Math.max(0,Math.round((new Date(t.deadline)-nowDay)/dayMs));
  const missing=(t.docs||[]).filter((d,i)=>!(t.ready||[])[i]);
  out.push(prof.cats.includes(t.category)
    ?{state:"ready",label:"Trade category",detail:t.category+" is on your licence profile."}
    :{state:"gap",label:"Trade category",detail:t.category+" is not in your profile ("+(prof.cats.join(", ")||"none chosen")+"). Check your licence covers it."});
  out.push(t.region===prof.region
    ?{state:"ready",label:"Region",detail:t.region+" is your home region."}
    :{state:"watch",label:"Region",detail:t.region+", not "+prof.region+". Price delivery and travel before you bid."});
  out.push(t.security<=prof.ceiling
    ?{state:"ready",label:"Bid security",detail:fmtETB(t.security)+" is within your "+fmtETB(prof.ceiling)+" ceiling."}
    :{state:"gap",label:"Bid security",detail:fmtETB(t.security)+" is "+fmtETB(t.security-prof.ceiling)+" above your "+fmtETB(prof.ceiling)+" ceiling. Arrange the CPO or guarantee first."});
  out.push(missing.length===0
    ?{state:"ready",label:"Documents",detail:"All "+(t.docs||[]).length+" listed documents marked ready."}
    :{state:days<=3?"gap":"watch",label:"Documents",detail:missing.length+" still missing: "+missing.join("; ")+"."});
  out.push(days===0
    ?{state:"gap",label:"Time left",detail:"Closes today at 2:00 PM."}
    :days<=3
    ?{state:"watch",label:"Time left",detail:days+(days===1?" day":" days")+" left. Sealed financial proposal and CPO come first."}
    :{state:"ready",label:"Time left",detail:days+" days left, closing "+fmtDate(new Date(t.deadline))+" at 2:00 PM."});
  if(t.clarify){
    const cDays=Math.round((new Date(t.clarify)-nowDay)/dayMs);
    out.push(cDays<0
      ?{state:"watch",label:"Clarification window",detail:"Closed "+fmtDate(new Date(t.clarify))+". Bid on the notice as written."}
      :{state:"ready",label:"Clarification window",detail:"Questions close "+fmtDate(new Date(t.clarify))+", 5:00 PM."});
  }
  return out;
}
function downloadICS(entries,filename){
  const blob=new Blob([buildICS(entries,new Date())],{type:"text/calendar;charset=utf-8"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=filename;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
function watchBtn(t){
  const on=isWatched(t.id);
  return `<button class="watch-btn${on?" is-on":""}" data-watch="${esc(t.id)}" aria-pressed="${on}">${on?"Watching":"Watch"}</button>`;
}

const SAMPLE=["Addis Ababa University","Invitation to Bid: Supply of desktop computers and printers for registrar offices",
 "Reference: AAU-NCB-G-441-2026-BID-Open","Region: Addis Ababa. Category: IT equipment.",
 "Bid security: 50,000 ETB, CPO or bank guarantee. Participation fee: 500 ETB.",
 "Clarification questions close in three days, 5:00 PM."].join("\n");

function wire(){
  const catSel=$("filter-category");
  CATEGORIES.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;catSel.appendChild(o);});
  catSel.addEventListener("change",()=>{filters.category=catSel.value;render();});
  document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>{
    const k=b.dataset.filter;filters[k]=!filters[k];
    b.setAttribute("aria-pressed",String(filters[k]));render();
  }));
  $("clear-filters").addEventListener("click",()=>{
    filters.fits=filters.week=filters.watch=false;filters.category="";catSel.value="";
    document.querySelectorAll(".filter").forEach(b=>b.setAttribute("aria-pressed","false"));render();
  });
  for(const [id,code] of [["lang-en","en"],["lang-am","am"]]){
    $(id).addEventListener("click",()=>{
      lang=code;
      $("lang-en").classList.toggle("is-on",code==="en");
      $("lang-am").classList.toggle("is-on",code==="am");
      $("lang-en").setAttribute("aria-pressed",String(code==="en"));
      $("lang-am").setAttribute("aria-pressed",String(code==="am"));
      $("draft-note").hidden=code!=="am";
      render();
    });
  }
  $("profile-cats").innerHTML=CATEGORIES.map(c=>`<label><input type="checkbox" value="${c}" ${profile.cats.includes(c)?"checked":""}> ${c}</label>`).join("");
  $("profile-region").innerHTML=REGIONS.map(r=>`<option ${r===profile.region?"selected":""}>${r}</option>`).join("");
  $("profile-ceiling").value=profile.ceiling;
  $("profile-edit").addEventListener("click",()=>{$("profile-form").hidden=false;});
  $("profile-cancel").addEventListener("click",()=>{$("profile-form").hidden=true;});
  $("profile-form").addEventListener("submit",e=>{
    e.preventDefault();
    profile.cats=[...$("profile-cats").querySelectorAll("input:checked")].map(i=>i.value);
    profile.region=$("profile-region").value;
    profile.ceiling=parseInt($("profile-ceiling").value,10)||0;
    $("profile-form").hidden=true;saveProfile();render();
  });
  const ta=$("paste-text"),btn=$("paste-extract");
  ta.addEventListener("input",()=>{
    btn.disabled=ta.value.trim().length<40;
    $("paste-hint").textContent=btn.disabled
      ?"Paste a notice first. The button wakes when there is text to read."
      :"Ready. Reading takes under ten seconds.";
  });
  $("paste-sample").addEventListener("click",()=>{
    const d=new Date(today.getTime()+2*dayMs);
    ta.value=SAMPLE+`\nBid submission deadline: ${fmtDate(d)}, 2:00 PM.\nRequired documents: Renewed trade licence; Tax clearance certificate; Bid security (CPO or bank guarantee).`;
    ta.dispatchEvent(new Event("input"));
  });
  btn.addEventListener("click",()=>{
    const x=extract(ta.value);
    const missing=[];
    const cell=(label,val)=>`<tr><th>${label}</th><td>${val??'<span class="not-stated">Not stated in the notice</span>'}</td></tr>`;
    if(!x.deadline)missing.push("closing date");
    if(!x.security)missing.push("bid security");
    if(!x.ref)missing.push("reference number");
    let landed="";
    if(x.deadline&&x.title){
      const t={id:"p"+Date.now(),buyer:x.buyer||"Buyer not stated",title:x.title,
        category:x.category||"Office supplies",region:x.region||profile.region,
        ref:x.ref||"No reference stated",deadline:x.deadline,security:x.security||0,fee:x.fee||0,
        clarify:x.clarify||new Date(x.deadline.getTime()-3*dayMs),
        docs:x.docs.length?x.docs:["Renewed trade licence","Tax clearance certificate","Bid security (CPO or bank guarantee)"],
        ready:(x.docs.length?x.docs:[1,2,3]).map((_,i)=>i<2),source:ta.value};
      tenders.unshift(t);render();
      landed=`<p>${stamp(t,true)} <strong>On your board.</strong> Fit ${fitScore(t).score} of 100: ${fitScore(t).reasons.join(", ")}.</p>`;
    }
    $("paste-result").innerHTML=
      `<table class="extract-table">${cell("Buyer",x.buyer)}${cell("Title",x.title)}${cell("Reference",x.ref)}
       ${cell("Category",x.category)}${cell("Region",x.region)}
       ${cell("Bid security",x.security?fmtETB(x.security)+". CPO or bank guarantee.":null)}
       ${cell("Closing date",x.deadline?fmtDate(x.deadline):null)}
       ${cell("Participation fee",x.fee?fmtETB(x.fee):null)}
       ${cell("Clarification deadline",x.clarify?fmtDate(x.clarify):null)}
       ${cell("Documents",x.docs.length?x.docs.join("; "):null)}</table>`
      +(missing.length?`<p class="not-stated">Could not read: ${missing.join(", ")}. Your pasted text is kept above. Check the source notice for these fields.</p>`:"")
      +landed;
  });
  $("watch-ics").addEventListener("click",()=>downloadICS(watchlist,"signal-am-deadlines.ics"));
  $("watch-clear").addEventListener("click",()=>{
    if(confirm("Clear the whole watchlist?")){watchlist=[];saveWatch();render();}
  });
  $("reader-close").addEventListener("click",()=>{$("reader").hidden=true;window.scrollTo({top:0,behavior:"smooth"});});
}
wire();render();
