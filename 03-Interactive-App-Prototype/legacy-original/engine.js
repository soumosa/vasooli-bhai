'use strict';
const VB=(()=>{
  const fail=m=>{throw Error(m)};
  const day=864e5, ist=198e5;
  const date=(t)=>new Date(t+ist).toISOString().slice(0,10);
  const clock=(d,h)=>Date.parse(d+'T'+h+':00+05:30');
  const number=s=>{const t=String(s).trim(); if(!/^\d{1,7}(\.\d{1,2})?$/.test(t))fail('Enter a valid amount in rupees.'); const [w,f='']=t.split('.');return Number(w)*100+Number(f.padEnd(2,'0'))};
  const rupees=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:n%100===0?0:2,minimumFractionDigits:n%100===0?0:2}).format(n/100);
  const when=t=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(t)+' IST';
  const stages=[[3,'Friendly nudge'],[7,'Payment reminder'],[12,'Offer a split'],[18,'Merchant review']];
  const allowed=t=>{const h=new Date(t+ist).getUTCHours();return h>=9&&h<20};
  const line=(e,actor,text,t)=>e.events.push({actor,text,t});
  const demo=()=>({version:1,now:clock('2026-11-30','10:00'),min:50,items:[{id:'sharma',name:'Sharma ji',language:'hi',original:85000,paid:0,opened:'2026-11-27',consent:true,paused:null,plan:null,request:null,payments:[],done:[],events:[{actor:'Merchant',text:'“Sharma ji ka ₹850 baaki hai.” Ledger entry created.',t:clock('2026-11-27','10:00')}]}]});
  const remaining=e=>e.original-e.paid;
  const get=(s,id)=>s.items.find(e=>e.id===id)||fail('Choose a ledger entry.');
  const newEntry=(s,{name,amount,language,consent})=>{
    name=String(name).trim();
    if(!name||name.length>60)fail('Enter a customer name (up to 60 characters).');
    const original=number(amount);if(original<=0)fail('Amount must be greater than zero.');
    if(!['hi','mr','en'].includes(language))fail('Choose a language.');
    let id=globalThis.crypto?.randomUUID?.()||'case-'+Date.now()+'-'+Math.random().toString(36).slice(2);
    const e={id,name,language,original,paid:0,opened:date(s.now),consent:consent===true,paused:null,plan:null,request:null,payments:[],done:[],events:[]};
    s.items.push(e);line(e,'Merchant','Opened a '+rupees(original)+' balance.',s.now);return id;
  };
  const outbound=(s,e)=>{if(!remaining(e))fail('This balance is settled.');if(e.paused)fail('Customer messaging is paused.');if(!e.consent)fail('Customer consent is required to simulate a send.');if(!allowed(s.now))fail('Sending is allowed from 9:00 AM until 8:00 PM IST.')};
  const next=e=>{
    if(!remaining(e)||e.paused||!e.consent)return null;
    if(e.plan){
      if(!e.plan.reminded&&!e.request)return {at:e.plan.at,label:'Promise reminder',key:'promise'};
      if(!e.plan.reviewed)return {at:e.plan.at+day,label:'Review missed promise',key:'review'};
      return null;
    }
    const upcoming=stages.find(([n])=>!e.done.includes(n));
    if(!upcoming)return null;
    const [n,label]=upcoming;
    return {at:clock(date(clock(e.opened,'09:00')+day*n),'09:00'),label,key:n};
  };
  const draft=(e,stage)=>{
    const b=rupees(remaining(e)),n=e.name;
    if(e.language==='hi')return stage===12?`Namaste ${n}. ${b} baaki hain. Agar ek saath dena mushkil ho, toh kya do hisson mein dena theek rahega?`:`Namaste ${n}. Aapke khate mein ${b} baaki hain. Koi sawaal ho ya doosri tareekh theek rahe, toh bataiye.`;
    if(e.language==='mr')return stage===12?`नमस्कार ${n}. ${b} बाकी आहेत. दोन हप्त्यांत भरणे सोयीचे आहे का?`:`नमस्कार ${n}. आपल्या खात्यात ${b} बाकी आहेत. काही प्रश्न असल्यास किंवा दुसरी तारीख सोयीची असल्यास कळवा.`;
    return stage===12?`Hi ${n}, ${b} is outstanding. Would paying in two parts be easier?`:`Hi ${n}, ${b} remains on your tab. Please let us know if you have a question or need another date.`;
  };
  const remind=(s,id)=>{
    const e=get(s,id), n=next(e);if(!n||n.at>s.now)fail('No reminder is due yet.');
    if(n.key==='review'){e.plan.reviewed=true;line(e,'Merchant review','Repayment promise still open. Review before contacting the customer.',s.now);return}
    if(n.key===18){e.done.push(18);line(e,'Merchant review','Day 18: Review this balance before any further contact. Nothing sent.',s.now);return}
    outbound(s,e);if(n.key==='promise'){e.plan.reminded=true;issue(s,e,e.plan.balance);line(e,'Simulated send',draft(e,n.key),s.now);return}
    e.done.push(n.key);line(e,'Simulated send',draft(e,n.key),s.now);
    if(n.key===7)issue(s,e,remaining(e));
  };
  const issue=(s,e,value)=>{
    if(e.request)fail('There is already a pending payment request.');
    if(!Number.isInteger(value)||value<1||value>remaining(e))fail('Invalid payment amount.');
    e.request={value,id:e.id+'-payment-'+e.events.length+'-'+s.now};
    line(e,'Simulator','Mock payment request for '+rupees(value)+'. No real payment link.',s.now);
  };
  const propose=(s,id,{today,later,followup})=>{
    const e=get(s,id);outbound(s,e);if(e.plan)fail('Resolve the current plan first.');
    const first=number(today),balance=number(later);
    if(first<1||balance<1||first+balance!==remaining(e))fail('Both payments must be positive and add up to the outstanding balance.');
    if(first*100<remaining(e)*s.min)fail('The first payment does not meet the '+s.min+'% minimum.');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(followup))fail('Choose a valid promise date.');
    const at=clock(followup,'18:00');
    if(!Number.isFinite(at)||date(at)!==followup||at<=s.now||at>s.now+day*90)fail('The promise must be in the next 90 days.');
    if(e.request){line(e,'Simulator','Superseded the previous unpaid mock request.',s.now);e.request=null}
    e.plan={first,balance,at,reminded:false,reviewed:false};
    line(e,'Customer proposal',rupees(first)+' now and '+rupees(balance)+' on '+when(at)+'.',s.now);
    line(e,'Policy','Accepted under the '+s.min+'% minimum-upfront rule.',s.now);
    issue(s,e,first);
  };
  const confirm=(s,id,paymentId,amount)=>{
    const e=get(s,id);
    if(e.payments.some(p=>p.id===paymentId))return false;
    const q=e.request;if(!q||q.id!==paymentId||q.value!==amount)fail('The payment event does not match the open request.');
    e.paid+=q.value;e.payments.push({id:q.id,amount:q.value,t:s.now});e.request=null;
    if(e.plan&&remaining(e)===0)e.plan.balance=0;
    line(e,'Payment simulator','Confirmed '+rupees(q.value)+'. '+(remaining(e)?rupees(remaining(e))+' remaining.':'Balance settled.'),s.now);
    if(!e.paused&&e.consent&&allowed(s.now)){
      const thanks={hi:'Shukriya, '+e.name+'. Aapka bhugtaan darj ho gaya.',mr:'धन्यवाद, '+e.name+'. आपले पेमेंट नोंदवले आहे.',en:'Thank you, '+e.name+'. Your payment has been recorded.'};
      line(e,'Simulated send',thanks[e.language],s.now);
    }else line(e,'Policy','No customer acknowledgment: messaging is paused, outside hours, or not permitted.',s.now);
    return true;
  };
  const pause=(s,id,reason)=>{const e=get(s,id);if(!remaining(e)||(e.paused&&!(e.paused==='Disputed balance'&&reason==='Customer opted out')))fail('No active balance to pause.');if(!['Disputed balance','Customer opted out'].includes(reason))fail('Select a valid pause reason.');e.paused=reason;if(reason==='Customer opted out')e.consent=false;line(e,'Merchant review',reason+'. All new customer messages stopped.',s.now)};
  const resume=(s,id)=>{const e=get(s,id);if(e.paused!=='Disputed balance'||!e.consent)fail('Only a resolved dispute with existing consent can be resumed.');e.paused=null;line(e,'Merchant','Merchant marked the dispute resolved.',s.now)};
  return {demo,newEntry,number,rupees,when,date,clock,allowed,remaining,get,next,remind,propose,confirm,pause,resume};
})();
if(typeof module!=='undefined')module.exports=VB;
