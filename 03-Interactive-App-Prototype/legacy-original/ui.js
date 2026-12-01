'use strict';
const key='vasooli-demo-v1';let state;let selected;let customerView=false;
try{const p=JSON.parse(localStorage.getItem(key));if(p?.version===1&&p.items?.length)state=p}catch{}
state=state||VB.demo();selected=state.items[0].id;
const $=s=>document.querySelector(s);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,action,primary=false,disabled=false)=>{const b=node('button',text,primary?'primary':'');b.type='button';b.disabled=disabled;b.addEventListener('click',action);return b};
const notice=(message,error=false)=>{const e=$('#message');e.textContent=message;e.classList.toggle('error',error)};
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};
const apply=(fn,message='Updated.')=>{try{fn();save();render();notice(message)}catch(e){notice(e.message,true)}};
const labelled=(title,input)=>{const l=node('label',title);l.append(input);return l};
const field=(name,value,type='text')=>{const input=node('input');input.name=name;input.type=type;input.value=value;input.required=true;if(type==='text')input.inputMode='decimal';return input};
const status=e=>!VB.remaining(e)?'Settled':e.paused?'Paused':e.request?'Payment pending':e.plan?'Promise tracked':e.consent?'Open':'No consent';
function render(){
  $('#clock').textContent='Demo clock • '+VB.when(state.now);
  $('#minimum').value=String(state.min);
  const c=$('#customers');c.replaceChildren();
  state.items.forEach(e=>{const b=btn(e.name,()=>{selected=e.id;notice('');render()});b.className='selection';b.setAttribute('aria-pressed',String(e.id===selected));b.append(node('strong',VB.rupees(VB.remaining(e))+' · '+status(e),'quiet'));c.append(b)});
  const e=VB.get(state,selected), left=VB.remaining(e);
  const main=$('#workspace');main.replaceChildren();
  const box=node('div',undefined,'panel');main.append(box);
  box.append(btn(customerView?'Back to merchant view':'Preview customer page',()=>{customerView=!customerView;notice('');render()}));
  if(customerView){
    box.append(node('h2','Your tab at Gupta General Store'),node('p',e.name+' · '+status(e),'quiet'),node('h3',VB.rupees(left)+' outstanding'));
    if(e.plan&&left)box.append(node('p','Agreed follow-up: '+VB.when(e.plan.at),'quiet'));
    if(e.request)box.append(btn('Simulate paying '+VB.rupees(e.request.value),()=>apply(()=>VB.confirm(state,e.id,e.request.id,e.request.value),'Demo payment recorded.'),true));
    if(left&&!e.paused)box.append(btn('Question this balance',()=>apply(()=>VB.pause(state,e.id,'Disputed balance'),'The merchant will review this balance.')));
    if(left&&e.paused!=='Customer opted out')box.append(btn('Stop reminders',()=>apply(()=>VB.pause(state,e.id,'Customer opted out'),'Reminders stopped.')));
    box.append(node('p','Fictional preview only. This is not a secure or shareable link.','quiet'));
    return;
  }

  box.append(node('span',status(e),'pill'),node('h2',e.name),node('p',e.paused||'Customer balance and next action','quiet'));
  const metrics=node('div',undefined,'metric');box.append(metrics);
  for(const [name,value] of [['Original',e.original],['Confirmed',e.paid],['Outstanding',left]]){const k=node('div',undefined,'');k.append(node('span',name,'quiet'),node('strong',VB.rupees(value)));metrics.append(k)}
  const upcoming=VB.next(e);
  if(upcoming){const section=node('div',undefined,'box');box.append(section);section.append(node('h3',upcoming.label),node('p','Due '+VB.when(upcoming.at),'quiet'),btn([18,'review'].includes(upcoming.key)?'Log merchant review':'Simulate due reminder',()=>apply(()=>VB.remind(state,e.id),'Reminder step recorded.'),true,upcoming.at>state.now))}
  if(e.plan&&left){box.append(node('p','Promise: '+VB.rupees(e.plan.balance)+' on '+VB.when(e.plan.at),'quiet'))}
  if(e.request){const pay=node('div',undefined,'pay');box.append(pay);pay.append(node('h3','Mock payment request'),node('p',VB.rupees(e.request.value)+' · no money will move.','quiet'),btn('Simulate confirmed payment',()=>apply(()=>VB.confirm(state,e.id,e.request.id,e.request.value),'Demo payment recorded.'),true))}
  if(left&&e.consent&&!e.paused&&!e.plan){
    const form=node('form',undefined,'box');box.append(form);form.append(node('h3','Simulate a customer split proposal'));
    const sample=e.id==='sharma'&&left===85000;const follow=VB.date(state.now+864e5*(sample?4:1));
    const fields=node('div',undefined,'fields');fields.append(labelled('Upfront ₹',field('today',sample?'450':'')),labelled('Later ₹',field('later',sample?'400':'')),labelled('Promise date',field('followup',follow,'date')));form.append(fields);
    const submit=node('button','Check split & create mock payment','primary');form.append(submit);
    form.addEventListener('submit',ev=>{ev.preventDefault();apply(()=>VB.propose(state,e.id,Object.fromEntries(new FormData(form))),'Split accepted. Mock payment request created.')});
  }
  if(left){const controls=node('div',undefined,'box');box.append(controls);controls.append(node('h3','Merchant controls'));
    const actions=node('div',undefined,'actions');controls.append(actions);
    if(!e.paused){actions.append(btn('Flag a dispute',()=>apply(()=>VB.pause(state,e.id,'Disputed balance'),'Dispute flagged. Customer messaging paused.')),btn('Record opt-out',()=>apply(()=>VB.pause(state,e.id,'Customer opted out'),'Opt-out recorded. Customer messaging stopped.')))}
    else if(e.paused==='Disputed balance'&&e.consent)actions.append(btn('Resolve dispute',()=>apply(()=>VB.resume(state,e.id),'Dispute resolved.')))
  }
  const journal=node('div',undefined,'panel');main.append(journal);journal.append(node('h2','Activity log'),node('p','Customer-facing messages shown here are simulated.','quiet'));
  for(const row of e.events.slice().reverse()){const div=node('div',undefined,'event');div.append(node('strong',row.actor),node('span',' · '+VB.when(row.t),'quiet'),node('p',row.text));journal.append(div)}
}
$('#add').addEventListener('submit',ev=>{ev.preventDefault();const f=new FormData(ev.currentTarget);apply(()=>{selected=VB.newEntry(state,{...Object.fromEntries(f),consent:f.has('consent')});ev.currentTarget.reset()},'Demo balance added.')});
$('#minimum').addEventListener('change',ev=>apply(()=>{state.min=Number(ev.target.value)},'Minimum upfront payment updated.'));
$('#day').addEventListener('click',()=>apply(()=>{state.now+=864e5},'Demo clock advanced one day.'));
$('#time').addEventListener('click',()=>apply(()=>{state.now=VB.clock(VB.date(state.now+(VB.allowed(state.now)?0:864e5)),VB.allowed(state.now)?'21:00':'10:00')},'Demo clock updated.'));
$('#reset').addEventListener('click',()=>{if(confirm('Reset this browser’s demo ledger and activity?'))apply(()=>{state=VB.demo();selected=state.items[0].id;customerView=false},'Demo reset.')});
render();
