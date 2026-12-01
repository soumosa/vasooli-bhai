'use strict';

const MOBILE_STORAGE = 'vasooli-phone-personas-v3';
const q = selector => document.querySelector(selector);
const roleList = ['merchant', 'customer', 'operations'];
const sections = ['home', 'dashboard', 'customers', 'customer', 'agent', 'activity', 'settings'];
let state = VBM.create();
let perspective = 'merchant';
let section = 'home';
let selected = 'yn';
let customerFilter = 'all';
let customerSearch = '';
let smsResponse = false;
let showAllActivity = false;
let stored = true;
let welcomeNote = '';
let noticeTimer;

try {
  const saved = JSON.parse(localStorage.getItem(MOBILE_STORAGE));
  if (saved) {
    state = VBM.restore(saved.session);
    perspective = roleList.includes(saved.perspective) ? saved.perspective : 'merchant';
    section = sections.includes(saved.section) ? saved.section : 'home';
    selected = state.customers.some(c => c.id === saved.selected) ? saved.selected : 'yn';
  }
} catch {
  welcomeNote = 'A fresh mobile demo is ready. Your earlier walkthrough and ledger are separate.';
}

function e(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function box(className, ...children) { const n = e('div', null, className); n.append(...children.filter(Boolean)); return n; }
function btn(label, handler, className = 'secondary', disabled = false) {
  const n = e('button', label, className); n.type = 'button'; n.disabled = disabled;
  if (handler) n.addEventListener('click', handler);
  return n;
}
function link(label, href, className = 'ghost') { const n = e('a', label, className); n.href = href; return n; }
function tag(text, tone = 'neutral') { return e('span', text, 'badge ' + tone); }
function icon(name) {
  const paths = {
    home: 'M3 10 12 3l9 7M5 9v11h5v-6h4v6h5V9',
    people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    bot: 'M12 3v3M9 3h6M5 7h14v13H5zM2 11v5M22 11v5M9 11v2M15 11v2M9 17h6',
    activity: 'M3 12h4l3-8 4 16 3-8h4',
    wallet: 'M3 6h17v14H3zM3 6V3h14M15 11h6v5h-6z',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
    chat: 'M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5M8 10h8M8 14h5',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M10 2h4l1 3 3 1 3 3-2 3 2 3-3 3-3 1-1 3h-4l-1-3-3-1-3-3 2-3-2-3 3-3 3-1z',
    qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v7h-6M6 6h1M17 6h1M6 17h1',
    sound: 'M5 7h14v14H5zM9 4h6M9 11v5M12 9v9M15 11v5',
    bank: 'M3 9h18L12 3 3 9M5 10v9M10 10v9M15 10v9M20 10v9M3 21h18',
    plus: 'M12 4v16M4 12h16',
    check: 'M4 12l5 5L20 6',
    clock: 'M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
    shield: 'M12 3 3 7v6c0 4 9 9 9 9s9-5 9-9V7zM8 12l3 3 5-6',
    back: 'M15 5 8 12l7 7',
    pause: 'M8 4v16M16 4v16'
  };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true'); svg.classList.add('icon');
  const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', paths[name] || paths.receipt); svg.append(path); return svg;
}
function avatar(name, agent = false) {
  const n = e('span', agent ? null : name.split(/\s+/).slice(0,2).map(s=>s[0]).join(''), agent ? 'agent-avatar' : 'customer-avatar');
  if(agent) n.append(icon('bot')); return n;
}
function card(title, copy, className = 'card') {
  const n = e('section', null, className);
  if(title) n.append(e('h3', title, 'card-title'));
  if(copy) n.append(e('p', copy, 'card-copy')); return n;
}
function metric(label, value, note) {
  const n = box('stat-card', e('span',label,'stat-label'), e('strong',value,'stat-value'));
  if(note) n.append(e('span',note,'tiny')); return n;
}
function detailList(rows) {
  const n = e('dl',null,'detail-grid');
  rows.forEach(([key,value])=>n.append(e('dt',key),e('dd',value))); return n;
}
function money(n) { return VBM.money(n); }
function when(n) { return VBM.date(n); }
function dateInput(offset = 4) { return new Date(state.now + offset * 86400000 + 19800000).toISOString().slice(0,10); }
function customer() { return VBM.get(state, selected); }
function notice(text, error = false) { const n=q('#toast'); n.textContent=text; n.classList.toggle('is-error',error); clearTimeout(noticeTimer); noticeTimer=setTimeout(()=>{n.textContent='';},7000); }
function save() {
  try { localStorage.setItem(MOBILE_STORAGE, JSON.stringify({version:1,session:VBM.serialize(state),perspective,section,selected})); stored=true; }
  catch { stored=false; }
}
function act(action, payload = {}, message = 'Demo updated.', close = true) {
  try {
    state = VBM.perform(state, action, payload); save();
    if(close && q('#app-dialog').open) q('#app-dialog').close();
    render(); notice(message + (!stored ? ' Storage is unavailable; keep this tab open.' : '')); return true;
  } catch(error) {
    notice(error.message,true);
    const target=q('#form-error'); if(target){target.textContent=error.message;target.focus();}
    return false;
  }
}
function batch(actions, message) {
  try {
    let next=state; for(const [action,payload] of actions) next=VBM.perform(next,action,payload||{});
    state=next;save();if(q('#app-dialog').open)q('#app-dialog').close();render();notice(message);return true;
  } catch(error) {notice(error.message,true);const target=q('#form-error');if(target)target.textContent=error.message;return false;}
}
function navigate(nextSection, id) { perspective='merchant';section=nextSection;if(id)selected=id;save();render();q('#app-content').focus({preventScroll:true}); }
function switchView(role) { perspective=role;smsResponse=false;save();render();q('#app-content').focus({preventScroll:true}); }
function formField(label, type, value, options={}) {
  const wrap=e('label',null,'form-field');wrap.append(e('span',label));
  const input=e(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;
  input.setAttribute('aria-label',label);
  if(value!==undefined)input.value=value;
  for(const [key,val] of Object.entries(options)){if(key in input)input[key]=val;else input.setAttribute(key,val);}
  wrap.append(input);return {wrap,input};
}
function selectField(label, choices, value) {
  const wrap=e('label',null,'form-field');wrap.append(e('span',label));
  const input=e('select');input.setAttribute('aria-label',label);for(const [val,text] of choices){const opt=e('option',text);opt.value=val;input.append(opt);}input.value=value;wrap.append(input);return{wrap,input};
}
function checkField(label, checked=false) {
  const wrap=e('label',null,'check-row');const input=e('input');input.type='checkbox';input.checked=checked;wrap.append(input,e('span',label));return{wrap,input};
}
function dialog(title, content) {
  q('#dialog-title').textContent=title;q('#dialog-body').replaceChildren(content);
  if(!q('#app-dialog').open)q('#app-dialog').showModal();
}
function formShell(copy) {
  const f=e('form',null,'stack');if(copy)f.append(e('p',copy,'muted'));
  const error=e('p','', 'form-error');error.id='form-error';error.setAttribute('role','alert');error.tabIndex=-1;f.append(error);return f;
}
function submitForm(f,label,handler) {
  const b=e('button',label,'primary full');b.type='submit';f.append(b);
  f.addEventListener('submit',event=>{event.preventDefault();handler();});
}
function appHeader(title, subtitle, back) {
  const row=box('app-header');
  if(back){const b=btn('',()=>navigate(back),'icon-btn');b.setAttribute('aria-label','Back to '+(back==='home'?'Paytm home':back));b.append(icon('back'));row.append(b);}
  row.append(box('grow',e('h2',title,'app-heading'),e('p',subtitle,'tiny')));
  if(title!=='Paytm for Business'&&perspective==='merchant'){const b=btn('',()=>navigate('settings'),'icon-btn');b.setAttribute('aria-label','Agent settings');b.append(icon('settings'));row.append(b);}
  else if(perspective==='merchant')row.append(e('span','S','avatar'));
  return row;
}
function customerStatus(c) {
  if(VBM.balance(c)===0) return ['Settled','success'];
  const pauses={merchant:'Merchant handling',dispute:'Balance disputed',optout:'Contact stopped',wrong_number:'Wrong number',claimed_paid:'Verify payment'};
  if(c.paused)return [pauses[c.paused]||c.paused,c.paused==='merchant'?'neutral':'warning'];
  if(c.proposal?.status==='pending')return ['Approval needed','warning'];
  if(c.request?.status==='processing')return ['Payment processing','info'];
  if(c.request?.status==='failed')return ['Payment failed','warning'];
  if(c.promise)return ['Promise recorded','info'];
  if(!c.consent[c.preferredChannel])return ['Permission needed','warning'];
  return ['Open tab','neutral'];
}
function customerRow(c) {
  const row=btn('',()=>navigate('customer',c.id),'customer-row');const s=customerStatus(c);
  row.append(avatar(c.name),box('customer-meta',e('strong',c.name),e('span',c.phone||'Fictional contact','tiny'),tag(s[0],s[1])),box('customer-amount',e('strong',money(VBM.balance(c))),e('span',c.preferredChannel==='paytm'?'Paytm app':'SMS','tiny')));return row;
}
function renderHome() {
  const n=box('app-page');
  n.append(appHeader('Paytm for Business','Sourabh ke Swadisht Soumose'));
  const welcome=card('Namaste, Sourabh ji','Your business, all in one place.','card paytm-home-card');
  welcome.append(box('home-balance',e('span','Payments received today','muted'),e('strong','—','home-amount'),tag('Other Paytm features disabled','neutral')));
  n.append(welcome);
  n.append(e('h3','Your business tools','section-title'));
  const grid=box('service-grid');
  [['qr','Accept payments'],['bank','Settlements'],['sound','Soundbox'],['wallet','Business loans']].forEach(([ic,label])=>{
    const b=btn('',null,'service-tile',true);b.append(icon(ic),e('span',label),e('small','Not in demo'));grid.append(b);
  });n.append(grid);
  const featured=card(null,null,'featured-service');
  featured.append(box('row',avatar('',true),box('grow',e('span','NEW · AI KHATA ASSISTANT','eyebrow'),e('h3','Vasooli Bhai','agent-title'))));
  featured.append(e('p','Aap dukaan sambhaliye. Udhaar ka hisaab hum saath sambhalenge.','featured-copy'));
  const total=VBM.totals(state);
  featured.append(box('stat-grid',metric('Outstanding',money(total.outstanding)),metric('Customer tabs',String(state.customers.length))));
  featured.append(btn('Open Vasooli Bhai',()=>navigate('dashboard'),'primary full'));n.append(featured);
  n.append(box('alert info',icon('shield'),e('p','Only Vasooli Bhai is interactive in this concept. Existing Paytm services are shown for context.')));
  return n;
}
function agentBanner() {
  const n=card(null,null,'agent-card');
  n.append(box('row',avatar('',true),box('grow',e('h3','Vasooli Bhai','card-title'),e('p',state.agent.enabled?'Your khata assistant is ready.':'A helping hand for your khata.','card-copy')),tag(state.agent.enabled?'On':'Off',state.agent.enabled?'success':'neutral')));
  n.append(e('p',state.agent.enabled?(state.agent.mode==='review'?'I prepare reminders. You approve each one before it goes out.':'I can send permitted demo reminders within your rules. Exceptions come to you.'):'Enable the agent to prepare reminders, organise customer replies, and keep every next step in view.','card-copy'));
  if(!state.agent.enabled)n.append(btn('Enable Vasooli Bhai',setupAgent,'primary full'));
  else n.append(box('row',btn('Talk to Bhai',()=>navigate('agent'),'primary'),btn('Pause agent',()=>act('pause_agent',{},'Agent paused. Incoming replies still reach your inbox.'),'secondary')));
  return n;
}
function renderDashboard() {
  const n=box('app-page');const totals=VBM.totals(state);
  n.append(appHeader('Vasooli Bhai','Sourabh ke Swadisht Soumose','home'),agentBanner());
  const finance=card('Your khata at a glance','Confirmed payments and cash receipts, in one place.');
  finance.append(box('money-card',e('span','Total outstanding','muted'),e('strong',money(totals.outstanding),'money-total')));
  finance.append(box('stat-grid',metric('Collected',money(totals.collected),'Digital + recorded cash'),metric('Due for follow-up',String(totals.dueToday),'Customer tabs')));
  finance.append(btn('View financial breakdown',financialDialog,'ghost full'));n.append(finance);
  const next=card('Let Bhai handle the follow-ups',state.agent.mode==='review'?'Prepare due reminders, then review the drafts.':'Run the demo queue using your contact rules.');
  next.append(btn(state.agent.mode==='review'?'Prepare due reminders':'Run due reminders',()=>act('run_due',{},'Due customers checked. Review the activity for drafts, sends, or holds.'),'primary full',!state.agent.enabled));
  n.append(next);
  const drafts=state.messages.filter(m=>m.status==='draft');
  if(drafts.length)n.append(draftCard(drafts[0],drafts.length));
  const reviews=state.customers.filter(c=>c.review||c.proposal?.status==='pending'||['dispute','claimed_paid','wrong_number'].includes(c.paused));
  if(reviews.length){const p=card('Needs your attention',reviews.length+' customer decision'+(reviews.length===1?'':'s'));reviews.slice(0,3).forEach(c=>p.append(customerRow(c)));n.append(p);}
  const quick=box('action-grid',btn('Add an udhaar entry',addCustomer,'secondary'),btn('View all customers',()=>navigate('customers'),'secondary'));
  n.append(quick);
  const tip=card('One conversation. One clear next step.','Replies, approvals, payment results, and follow-ups stay connected to the customer’s tab.','card light-card');n.append(tip);
  return n;
}
function draftCard(m,count) {
  const c=VBM.get(state,m.customerId);const n=card('Review before sending',c.name+' · '+channelLabel(m.channel));
  n.append(tag('Draft'+(count>1?' · '+count+' waiting':''),'warning'),e('p',m.text,'draft-preview'));
  n.append(btn('Approve reminder',()=>act('approve_message',{messageId:m.id},'Reminder sent in the simulation. No real message was sent.'),'primary full'));
  return n;
}
function channelLabel(channel) { return channel==='paytm'?'Paytm app':'SMS'; }
function renderCustomers() {
  const n=box('app-page');n.append(appHeader('Customers','Every tab, promise, and conversation','dashboard'));
  n.append(btn('Add an udhaar entry',addCustomer,'primary full'));
  const search=formField('Find a customer','search',customerSearch,{placeholder:'Search by name'});
  search.input.addEventListener('input',()=>{customerSearch=search.input.value;renderCustomerList(list);});
  n.append(search.wrap);
  const filter=selectField('Show',[['all','All customers'],['review','Needs attention'],['open','Open balances'],['settled','Settled'],['stopped','Contact stopped']],customerFilter);
  filter.input.addEventListener('change',()=>{customerFilter=filter.input.value;renderCustomerList(list);});n.append(filter.wrap);
  const list=box('customer-list');n.append(list);renderCustomerList(list);return n;
}
function renderCustomerList(list) {
  const shown=state.customers.filter(c=>{
    if(!c.name.toLowerCase().includes(customerSearch.toLowerCase()))return false;
    if(customerFilter==='review')return !!(c.review||c.proposal?.status==='pending'||c.paused||!c.consent[c.preferredChannel]);
    if(customerFilter==='open')return VBM.balance(c)>0;
    if(customerFilter==='settled')return VBM.balance(c)===0;
    if(customerFilter==='stopped')return ['optout','wrong_number'].includes(c.paused);
    return true;
  });
  list.replaceChildren(...shown.map(customerRow));if(!shown.length)list.append(e('p','No matching customer tabs.','empty-state'));
}
function renderCustomerDetail() {
  const c=customer();const n=box('app-page');const s=customerStatus(c);
  n.append(appHeader(c.name,'Customer tab · '+(c.phone||'fictional contact'),'customers'));
  const top=card(null,null,'card');
  top.append(tag(s[0],s[1]),box('money-card',e('span','Outstanding balance','muted'),e('strong',money(VBM.balance(c)),'money-total')));
  top.append(detailList([['Purchases',money(c.original)],['Confirmed paid',money(c.paid)],['Credit adjustments',money((c.adjustments||[]).reduce((sum,a)=>sum+a.amount,0))]]));n.append(top);
  if(c.proposal?.status==='pending'){
    const p=card('Customer proposal',c.proposal.type==='promise'?'The customer has asked for another date.':'The customer has proposed a split payment.');
    p.append(detailList(c.proposal.type==='promise'?[['Proposed date',c.proposal.date],['Amount',money(VBM.balance(c))]]:[['Upfront',money(c.proposal.today)],['Later',money(c.proposal.later)],['Promise date',c.proposal.date]]));
    p.append(btn('Approve customer proposal',()=>act('approve_proposal',{id:c.id},'Proposal approved. The next step is now scheduled.'),'primary full'),btn('Request a different plan',()=>declineDialog(c),'secondary full'));n.append(p);
  }
  if((c.review||c.paused)&&c.proposal?.status!=='pending'){
    const p=card('Merchant review',c.review||s[0]);
    if(['optout','wrong_number'].includes(c.paused))p.append(e('p',c.paused==='optout'?'Do not contact this person again unless they give fresh permission.':'This number is quarantined. Correct the customer identity before opening a new contact record.','muted'));
    else if(c.paused==='merchant')p.append(btn('Return to agent',()=>act('resume_customer',{id:c.id,note:'Merchant returned the case to the agent.'},'Case returned to the agent.'),'secondary full'));
    else p.append(btn('Record review outcome',()=>reviewDialog(c),'secondary full'));
    n.append(p);
  }
  const customerDrafts=state.messages.filter(m=>m.customerId===c.id&&m.status==='draft');
  customerDrafts.forEach(m=>n.append(draftCard(m,1)));
  if(c.promise){const p=card('Repayment promise','Track the agreed date without repeated nudges.');p.append(detailList([['Promised amount',money(c.promise.amount)],['Follow-up',when(c.promise.at)]]));n.append(p);}
  const next=VBM.next(state,c);
  if(next){const p=card('Next action',next.label);p.append(e('p',next.at?when(next.at):next.reason,'muted'));n.append(p);}
  if(c.request){const p=card('Payment request','Money is recorded only after a matching success result.');p.append(detailList([['Requested',money(c.request.amount)],['Status',c.request.status],['Reference',c.request.id]]));p.append(btn('Open customer payment view',()=>switchView('customer'),'secondary full'));n.append(p);}
  const actions=card('Manage this tab');
  actions.append(box('action-grid',btn('Record cash payment',()=>cashDialog(c),'secondary',VBM.balance(c)===0),btn('Add a purchase',()=>chargeDialog(c),'secondary'),btn('Correct balance',()=>adjustDialog(c),'secondary',VBM.balance(c)===0),btn('Set follow-up date',()=>followupDialog(c),'secondary',VBM.balance(c)===0)));
  actions.append(box('action-grid',btn('Prepare reminder',()=>act('remind',{id:c.id},'Reminder checked against contact rules.'),'secondary',!state.agent.enabled||VBM.balance(c)===0),btn('Take over conversation',()=>act('pause_customer',{id:c.id},'Agent outreach paused for this customer.'),'secondary',!!c.paused||VBM.balance(c)===0)));
  actions.append(btn('Contact preferences',()=>contactDialog(c),'ghost full'));
  actions.append(btn('Reply as shopkeeper',()=>merchantReplyDialog(c),'secondary full',['optout','wrong_number'].includes(c.paused)));
  n.append(actions);
  const chat=card('Conversation','Messages and customer replies stay with this tab.');
  const messages=state.messages.filter(m=>m.customerId===c.id);
  if(messages.length)chat.append(messageList(messages));else chat.append(e('p','No messages yet.','empty-state'));
  chat.append(btn('Open customer perspective',()=>switchView('customer'),'secondary full'));n.append(chat);
  const trail=card('Customer activity');trail.append(activityList(state.activity.filter(a=>a.customerId===c.id)));n.append(trail);
  return n;
}


function setupAgent() {
  const f=formShell('Choose how Bhai should help with your shop’s khata.');
  const mode=selectField('How should Bhai work?',[['review','Prepare drafts for my approval'],['auto','Send permitted reminders automatically']],state.agent.mode);
  const language=selectField('Merchant language',[['hi','Hindi / Hinglish'],['mr','Marathi'],['en','English']],state.agent.language);
  const paytm=checkField('Paytm app notifications',true);
  const sms=checkField('SMS with a customer response link',true);
  f.append(mode.wrap,language.wrap,paytm.wrap,sms.wrap,box('alert info',e('p','Customers need permission for the selected channel. Defaults: 9 AM–8 PM IST, one reminder per day at most, and 72 hours between unanswered reminders.')));
  submitForm(f,state.agent.enabled?'Save agent settings':'Enable agent',()=>{
    const actions=[['configure_agent',{mode:mode.input.value,language:language.input.value,dailyCap:1}]];
    if(paytm.input.checked)actions.push(['setup_channel',{channel:'paytm'}]);
    if(sms.input.checked)actions.push(['setup_channel',{channel:'sms'}]);
    if(!state.agent.enabled)actions.push(['enable_agent',{}]);batch(actions,'Vasooli Bhai is ready in the demo. Your settings have been saved.');
  });
  dialog('Meet your khata assistant',f);
}
function addCustomer() {
  const f=formShell('Add a fictional customer tab. No contact is imported or messaged.');
  const name=formField('Customer name','text','',{required:true,maxLength:60,placeholder:'e.g. Mehta ji'});
  const phone=formField('Contact label · fictional','text','',{maxLength:30,placeholder:'e.g. 98••• ••125'});
  const amount=formField('Outstanding amount · ₹','number','',{required:true,min:'0.01',step:'0.01'});
  const language=selectField('Customer language',[['hi','Hindi / Hinglish'],['mr','Marathi'],['en','English']],'hi');
  const channel=selectField('Preferred reminder channel',[['paytm','Paytm app notification'],['sms','SMS with response link']],'paytm');
  const consent=checkField('Customer has explicitly allowed reminders on this channel',false);
  const push=checkField('Customer has a linked Paytm app with notifications available',true);
  f.append(name.wrap,phone.wrap,amount.wrap,language.wrap,channel.wrap,consent.wrap,push.wrap);
  submitForm(f,'Add customer tab',()=>{
    if(act('add_customer',{name:name.input.value,phone:phone.input.value,dueAmount:amount.input.value,language:language.input.value,channel:channel.input.value,consent:consent.input.checked,pushAvailable:push.input.checked},'Customer tab added.')){
      selected=state.customers[state.customers.length-1].id;navigate('customer');
    }
  });dialog('Add an udhaar entry',f);
}
function cashDialog(c) {
  const f=formShell('Record cash only after the merchant has received it. This is a manual receipt, separate from digital payment confirmation.');
  const amount=formField('Cash received · ₹','number',(VBM.balance(c)/100).toFixed(2),{required:true,min:'0.01',step:'0.01'});
  const note=formField('Receipt note','textarea','',{required:true,maxLength:300,placeholder:'e.g. Received at the shop counter'});
  f.append(amount.wrap,note.wrap);submitForm(f,'Confirm cash receipt',()=>act('record_cash',{id:c.id,amount:amount.input.value,note:note.input.value},'Cash receipt recorded. The balance has been updated.'));dialog('Record cash payment',f);
}
function chargeDialog(c) {
  const f=formShell('Add a purchase to this customer’s ledger. Any old unpaid request or proposal will be replaced so it cannot use the wrong balance.');
  const amount=formField('New purchase · ₹','number','',{required:true,min:'0.01',step:'0.01'});
  const note=formField('Purchase details','textarea','',{required:true,maxLength:300,placeholder:'e.g. Groceries on 30 November'});
  f.append(amount.wrap,note.wrap);submitForm(f,'Add purchase',()=>act('add_charge',{id:c.id,amount:amount.input.value,note:note.input.value},'Purchase added to the ledger.'));dialog('Add a purchase',f);
}
function adjustDialog(c) {
  const f=formShell('Correct an overcharge or record a waived amount. A credit reduces what is owed; it is never counted as money collected.');
  const amount=formField('Credit adjustment · ₹','number','',{required:true,min:'0.01',step:'0.01'});
  const reason=formField('Reason for correction','textarea','',{required:true,maxLength:300,placeholder:'e.g. Duplicate item corrected after checking bill'});
  f.append(amount.wrap,reason.wrap);submitForm(f,'Apply credit adjustment',()=>act('adjust_balance',{id:c.id,amount:amount.input.value,reason:reason.input.value},'Credit adjustment recorded separately from collections.'));dialog('Correct the balance',f);
}
function followupDialog(c) {
  const f=formShell('Set the next follow-up at 6 PM IST. Customer permission, contact limits, and any pause still apply.');
  const date=formField('Follow-up date','date',dateInput(),{required:true,min:dateInput(0),max:dateInput(89)});
  f.append(date.wrap);submitForm(f,'Schedule follow-up',()=>act('schedule_followup',{id:c.id,date:date.input.value},'Follow-up date recorded.'));dialog('Set a follow-up date',f);
}
function reviewDialog(c) {
  const paid=c.paused==='claimed_paid';
  const f=formShell(paid?'A payment claim is not a receipt. If cash was verified, record it as cash. Otherwise check the payment records before marking the claim unmatched.':'Record what you checked with the customer. Correct the balance separately if the bill was wrong.');
  const note=formField('Review note','textarea','',{required:true,maxLength:300});
  f.append(note.wrap);
  if(paid)f.append(btn('Record verified cash instead',()=>cashDialog(c),'secondary full'));
  submitForm(f,paid?'Record payment not found':'Resolve and return to agent',()=>act('resolve_review',{id:c.id,note:note.input.value,...(paid?{result:'not_received'}:{})},'Review outcome recorded.'));dialog(paid?'Verify the payment claim':'Resolve customer review',f);
}
function declineDialog(c) {
  const f=formShell('Record why this proposal needs a different plan. The customer balance stays unchanged. You can then reply as the shopkeeper.');
  const note=formField('Reason / requested change','textarea','',{required:true,maxLength:300});f.append(note.wrap);
  submitForm(f,'Record proposal decision',()=>act('decline_proposal',{id:c.id,note:note.input.value},'Proposal decision recorded. No automatic customer message was sent.'));dialog('Request a different plan',f);
}
function merchantReplyDialog(c) {
  const f=formShell('Take over the conversation with an explicit demo reply. The selected channel’s permission, contact hours, and stop requests still apply.');
  const text=formField('Your reply to '+c.name,'textarea','',{required:true,maxLength:1000,placeholder:'e.g. I am checking your bill and will update you.'});f.append(text.wrap);
  submitForm(f,'Send shopkeeper reply in demo',()=>act('merchant_reply',{id:c.id,text:text.input.value},'Shopkeeper reply recorded in the simulation. Agent outreach stays paused for this case.'));dialog('Reply as shopkeeper',f);
}
function contactDialog(c) {
  if(c.paused==='wrong_number'){
    const p=card('Contact quarantined','This number was reported as belonging to someone else. No reminder, channel change, or new permission can reactivate this record. Verify the correct identity separately, then create a new customer record.');
    dialog('Contact preferences',p);return;
  }
  const f=formShell(c.paused==='wrong_number'?'This record is quarantined. Create a new verified customer record after correcting the identity.':'Record a fresh customer choice. Changing channel never carries permission over automatically.');
  const channel=selectField('Preferred channel',[['paytm','Paytm app notification'],['sms','SMS with response link']],c.preferredChannel);
  const paytm=checkField('Customer explicitly permits Paytm reminders',c.consent.paytm);
  paytm.input.disabled=!c.pushAvailable;
  const sms=checkField('Customer explicitly permits SMS reminders',c.consent.sms);
  const source=formField('Permission evidence / note','text','',{required:true,maxLength:200,placeholder:'e.g. Customer requested this at the shop'});
  f.append(channel.wrap,paytm.wrap,sms.wrap,source.wrap,e('p',c.pushAvailable?'Paytm notification endpoint is available in this demo.':'No Paytm notification endpoint is linked for this customer. Use an independently permitted SMS route.','tiny'));
  submitForm(f,'Save customer preference',()=>{
    const actions=[];
    if(paytm.input.checked!==c.consent.paytm)actions.push(['set_consent',{id:c.id,channel:'paytm',allowed:paytm.input.checked,source:source.input.value}]);
    if(sms.input.checked!==c.consent.sms)actions.push(['set_consent',{id:c.id,channel:'sms',allowed:sms.input.checked,source:source.input.value}]);
    if(channel.input.value!==c.preferredChannel)actions.push(['set_channel',{id:c.id,channel:channel.input.value}]);
    if(!actions.length){q('#app-dialog').close();notice('No preference changed.');return;}
    batch(actions,'Contact preference saved with an activity record.');
  });dialog('Contact preferences',f);
}
function financialDialog() {
  const t=VBM.totals(state);const p=card('A ledger you can explain');
  p.append(detailList([['Total purchases',money(t.original)],['Confirmed digital',money(t.digital)],['Recorded cash',money(t.cash)],['Credit adjustments',money(t.adjustments)],['Outstanding',money(t.outstanding)]]));
  p.append(e('p','Purchases − confirmed digital − recorded cash − credits = outstanding. A promise, sent message, or payment attempt is not a collection.','muted'));
  p.append(btn('Export financial CSV',exportCsv,'secondary full'));dialog('Financial breakdown',p);
}
function renderAgent() {
  const n=box('app-page');n.append(appHeader('Talk to Vasooli Bhai','Your shop’s assistant, inside Paytm','dashboard'));
  n.append(box('row',avatar('',true),box('grow',e('strong','Bhai is listening'),e('p',state.agent.enabled?'Agent enabled':'Agent paused','tiny'))));
  const chat=box('chat-list');
  state.merchantChat.forEach(m=>{
    chat.append(box('message-bubble '+(m.role==='merchant'?'outbound':'agent'),e('p',m.text.replace('1 open tabs','1 open tab').replace('0 case(s) need your review.','No cases need your review.')),e('span',when(m.at),'message-meta')));
  });n.append(chat);
  n.append(box('reply-options',btn('Give me a summary',()=>act('merchant_command',{text:'summary'},'Summary added to your conversation.'),'secondary'),btn('Who needs follow-up?',()=>act('merchant_command',{text:'due'},'Follow-up summary added.'),'secondary'),btn('Pause all reminders',()=>act('merchant_command',{text:'pause all'},'Your command has been recorded.'),'secondary')));
  const form=e('form',null,'stack');
  const text=formField('Message Bhai','textarea','',{required:true,maxLength:500,placeholder:'Try “summary” or “who is due?”'});
  form.append(text.wrap);submitForm(form,'Send to Bhai',()=>act('merchant_command',{text:text.input.value},'Agent response added.'));n.append(form);
  n.append(e('p','Bhai asks you to review unclear replies before changing a customer’s plan.','tiny'));
  if(state.agent.enabled)n.append(btn('Pause agent now',()=>act('pause_agent',{},'Agent paused. New replies are still recorded.'),'secondary full'));
  return n;
}
function messageList(messages, includeInterpretation=true) {
  const list=box('chat-list');
  messages.forEach(m=>{
    const bubble=box('message-bubble '+(m.direction==='inbound'?'inbound':'outbound'));
    bubble.append(e('span',m.direction==='inbound'?'Customer':(m.actor==='Merchant'?'Shopkeeper':'Vasooli Bhai')+' · '+channelLabel(m.channel),'message-author'),e('p',m.text));
    if(m.responseRoute)bubble.append(e('p',m.responseRoute,'tiny'));
    bubble.append(e('span',m.status+' · '+when(m.at),'message-meta'));
    if(includeInterpretation && m.interpretation)bubble.append(box('reply-interpretation',e('strong',m.interpretation),e('p',m.nextStep||'','tiny')));
    list.append(bubble);
  });return list;
}
function activityList(events) {
  const list=box('activity-list');
  if(!events.length){list.append(e('p','Activity appears when someone takes a step.','empty-state'));return list;}
  [...events].reverse().forEach(a=>{
    const customerName=state.customers.find(c=>c.id===a.customerId)?.name;
    const body=box('grow');if(customerName)body.append(e('p',customerName,'activity-customer'));
    body.append(box('row between',e('strong',a.title),tag(a.actor,'neutral')),e('p',a.text,'muted'),e('span',when(a.at),'tiny'));
    const item=box('activity-item',e('span','', 'activity-dot'),body);
    list.append(item);
  });return list;
}
function renderActivity() {
  const n=box('app-page');n.append(appHeader('Activity & finances','Every action has an actor and a reason','dashboard'));
  const t=VBM.totals(state);
  n.append(box('stat-grid',metric('Collected',money(t.collected)),metric('Outstanding',money(t.outstanding))),btn('View financial breakdown',financialDialog,'secondary full'));
  const drafts=state.messages.filter(m=>m.status==='draft');
  if(drafts.length){n.append(e('h3','Waiting for your approval','section-title'));drafts.forEach(m=>n.append(draftCard(m,1)));}
  const businessActivity=state.activity.filter(a=>a.actor!=='Presenter');
  n.append(box('row between',e('h3','Complete activity log','section-title'),tag(String(businessActivity.length)+' events')));
  n.append(activityList(showAllActivity?businessActivity:businessActivity.slice(-25)));
  if(!showAllActivity&&businessActivity.length>25)n.append(btn('Show all activity',()=>{showAllActivity=true;render();},'secondary full'));
  n.append(box('action-grid',btn('Export finances',exportCsv,'secondary'),btn('Export full log',exportLog,'secondary')));
  return n;
}
function renderSettings() {
  const n=box('app-page');n.append(appHeader('Agent settings','You decide how Bhai helps','dashboard'));
  const p=card('Agent controls');p.append(detailList([['Status',state.agent.enabled?'Enabled':'Paused'],['Mode',state.agent.mode==='review'?'Review before sending':'Automatic reminders'],['Contact window','9 AM–8 PM IST'],['Reminder spacing',state.agent.cooldownHours+' hours'],['Daily maximum',String(state.agent.dailyCap)+' reminder / customer']]));
  p.append(btn('Configure agent',setupAgent,'primary full'));if(state.agent.enabled)p.append(btn('Pause all agent outreach',()=>act('pause_agent',{},'Agent paused globally.'),'secondary full'));n.append(p);
  const channels=card('Customer reminder channels','Use the channel the customer has agreed to.');
  ['paytm','sms'].forEach(channel=>{
    const ready=state.channels[channel].status==='demo_ready';
    const p=box('channel-card',box('row between',e('strong',channelLabel(channel)),tag(ready?'Ready':'Not set up',ready?'info':'neutral')));
    p.append(e('p',channel==='paytm'?'A notification opens the customer’s balance and conversation inside Paytm. Requires a linked app and notification permission.':'An SMS opens a secure response page. The branded SMS header itself is not a reply inbox.','muted'));
    p.append(e('p',channel==='paytm'?'Production Paytm integration is not connected.':'Production sender registration, templates, and route approval are not connected.','tiny'));
    if(!ready)p.append(btn('Set up '+channelLabel(channel)+' demo',()=>act('setup_channel',{channel},'Channel prepared for the simulation.'),'secondary full'));channels.append(p);
  });n.append(channels);
  const notifications=card('Merchant updates','Bhai’s summaries, approval requests, disputes, and payment updates stay in your Paytm workspace. Customer sender settings are separate.');
  notifications.append(tag('In-app activity inbox','info'),btn('Open activity inbox',()=>navigate('activity'),'secondary full'));n.append(notifications);
  const safeguards=card('Customer control','Stopping reminders suppresses contact across both channels. Wrong numbers are quarantined; disputes and payment claims require a merchant review.');
  n.append(safeguards);return n;
}
function chooseCustomer() {
  const field=selectField('Customer preview',state.customers.map(c=>[c.id,c.name+' · '+money(VBM.balance(c))]),selected);
  field.input.addEventListener('change',()=>{selected=field.input.value;smsResponse=false;save();render();});return field.wrap;
}
function reply(intent,text,extra={}) {
  act('customer_reply',{id:selected,intent,...(text?{text}:{}),...extra},'Customer response recorded. Merchant and agent views now share the same next step.');
}
function proposalDialog(c,type) {
  const f=formShell(type==='split'?'Ask for two payments. The merchant must approve your proposal before a new plan is created.':'Propose a date that works for you. The merchant can review it.');
  const date=formField('Proposed date','date',dateInput(),{required:true,min:dateInput(0),max:dateInput(89)});
  date.wrap.classList.add('readable-date-field');const readableDate=e('span','','readable-date');readableDate.setAttribute('aria-hidden','true');date.wrap.append(readableDate);
  const dateLabel=e('p','','tiny');const refreshDate=()=>{if(date.input.value){const d=new Date(date.input.value+'T12:00:00+05:30');dateLabel.textContent=new Intl.DateTimeFormat('en-IN',{dateStyle:'full'}).format(d)+' · 6 PM IST';readableDate.textContent=new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric'}).format(d);}};date.input.addEventListener('input',refreshDate);refreshDate();
  const message=formField('Message to shopkeeper','textarea','',{required:true,maxLength:1000,placeholder:'Tell Sourabh what works for you'});
  if(type==='split'){
    const first=VBM.balance(c)===85000?45000:Math.ceil(VBM.balance(c)/2);
    const now=formField('Pay now · ₹','number',(first/100).toFixed(2),{required:true,min:'0.01',step:'0.01'});
    const later=formField('Pay later · ₹','number',((VBM.balance(c)-first)/100).toFixed(2),{required:true,min:'0.01',step:'0.01'});
    f.append(now.wrap,later.wrap,date.wrap,dateLabel,message.wrap,e('p','The shop requests at least 50% now. Both parts must total '+money(VBM.balance(c))+'.','tiny'));
    submitForm(f,'Send split proposal',()=>reply('split',message.input.value,{today:now.input.value,later:later.input.value,date:date.input.value}));
  } else {
    f.append(date.wrap,dateLabel,message.wrap);submitForm(f,'Propose payment date',()=>reply('promise',message.input.value,{date:date.input.value}));
  }
  dialog(type==='split'?'Pay in two parts':'Ask for more time',f);
}

function paidClaim(c) {
  const f=formShell('Tell the shopkeeper when and how you paid. Your balance stays unchanged until they verify it.');
  const note=formField('Payment details','textarea','',{required:true,maxLength:1000,placeholder:'For example: paid cash at the counter today'});f.append(note.wrap);
  submitForm(f,'Ask shopkeeper to verify',()=>reply('paid',note.input.value));dialog('I already paid',f);
}
function paymentReview(c) {
  const f=formShell('Sourabh ke Swadisht Soumose');
  const b=box('money-card',e('span','Amount to pay','muted'),e('strong',money(c.request.amount),'money-total'));f.append(b);
  f.append(detailList([['Method','UPI'],['Customer',c.name],['Remaining after confirmation',money(VBM.balance(c)-c.request.amount)]]));
  f.append(e('p','Concept payment · no money will move.','tiny'));
  submitForm(f,'Confirm '+money(c.request.amount)+' payment',()=>act('start_payment',{id:c.id},'Payment is processing.'));dialog('Confirm payment',f);
}

function renderCustomerView() {
  const c=customer();const n=box('app-page customer-preview');const isSms=c.preferredChannel==='sms';
  n.append(appHeader(isSms?(smsResponse?'Customer response page':'SMS inbox'):(smsResponse?'Your shop conversation':'Paytm customer inbox'),c.name));

  if(c.paused==='wrong_number'){
    n.append(card('This contact is stopped','You reported that this shop account is not yours. No further reminders will be sent to this contact. The shopkeeper must verify the correct person.'));
    return n;
  }
  const messages=state.messages.filter(m=>m.customerId===c.id&&m.status!=='draft'&&m.status!=='cancelled');
  if(!smsResponse){
    const inbox=card('From Sourabh ke Swadisht Soumose',isSms?'Preview of a branded SMS reminder.':'A discreet notification opens your private shop conversation.');
    const outgoing=messages.filter(m=>m.direction==='outbound'&&m.status!=='failed');
    if(outgoing.length){
      outgoing.forEach(m=>{const b=box('message-bubble outbound',e('p',m.notificationPreview||m.text),e('span',m.status+' · '+when(m.at),'message-meta'));b.append(btn(isSms?'Open balance & respond':'Open notification',()=>{smsResponse=true;render();},'secondary full'));inbox.append(b);});
    } else inbox.append(e('p','No reminder has been sent in this demo. Prepare and approve one from the merchant view.','empty-state'));
    n.append(inbox,box('alert info',e('p',isSms?'Replies happen on the customer response page. A branded SMS sender is not a reply inbox.':'The notification avoids balance details. The customer opens their linked Paytm account to review and respond.')));
    return n;
  }
  n.append(btn(isSms?'Back to SMS inbox':'Back to notifications',()=>{smsResponse=false;render();},'ghost'));
  const noticeCard=card('Sourabh ke Swadisht Soumose',isSms?'Your private shop account':'A shop update is waiting in your Paytm inbox.');
  noticeCard.append(box('money-card',e('span','Your outstanding balance','muted'),e('strong',money(VBM.balance(c)),'money-total')));
  const status=customerStatus(c);noticeCard.append(tag(status[0],status[1]));n.append(noticeCard);
  if(!messages.length)n.append(e('p','No notification yet. The merchant can prepare your first reminder.','empty-state'));
  else n.append(messageList(messages,false));
  if(c.proposal?.status==='pending')n.append(box('alert info',e('p','Your proposal is waiting for the shopkeeper’s approval. The balance has not changed.')));
  if(c.promise)n.append(card('Your agreed date',money(c.promise.amount)+' · '+when(c.promise.at)));
  if(c.request){
    const p=card('Your payment request',money(c.request.amount)+' · '+c.request.status);
    if(c.request.status==='processing')p.append(e('p','Waiting for the payment result. Starting payment has not reduced your balance.','muted'));
    else { if(c.request.status==='failed')p.append(e('p','Payment not confirmed. Your shop balance is unchanged. You can try again.','alert warning'));p.append(btn(c.request.status==='failed'?'Retry payment':'Pay '+money(c.request.amount),()=>paymentReview(c),'primary full')); }
    n.append(p);
  }
  const suppressed=['optout','wrong_number'].includes(c.paused);
  if(VBM.balance(c)>0&&!suppressed){
    const p=card('What would you like to do?','Choose a reply or write to the shopkeeper.');
    p.append(box('reply-options',btn('Pay full balance',()=>reply('full'),'primary'),btn('Pay in two parts',()=>proposalDialog(c,'split'),'secondary'),btn('I need more time',()=>proposalDialog(c,'promise'),'secondary'),btn('I already paid',()=>paidClaim(c),'secondary'),btn('Question this balance',()=>reply('dispute'),'secondary'),btn('Talk to the shopkeeper',()=>reply('help'),'secondary')));
    const f=e('form',null,'stack');const message=formField('Write a response','textarea','',{required:true,maxLength:1000,placeholder:'A question or clarification for the shopkeeper'});
    f.append(message.wrap);submitForm(f,'Send response',()=>{
      const text=message.input.value.trim();
      const intent=/^(stop|unsubscribe|stop reminders)[.!]?$/i.test(text)?'stop':/\bwrong number\b/i.test(text)?'wrong_number':'other';
      reply(intent,text);
    });p.append(f,e('p','Questions and unusual requests reach the shopkeeper for review.','tiny'));n.append(p);
  }
  if(suppressed)n.append(card('Contact is stopped',c.paused==='wrong_number'?'This contact is quarantined. The shopkeeper must verify the correct person.':'No more collection reminders will be sent unless you give fresh permission.'));
  else n.append(box('action-grid',btn('Stop reminders',()=>reply('stop'),'ghost'),btn('This is not my balance',()=>reply('wrong_number'),'ghost')));
  if(c.payments.length){
    const receipts=card('Payment receipts');
    c.payments.forEach(p=>receipts.append(box('receipt-row',e('strong',money(p.amount)),e('span',p.method==='cash'?'Cash recorded by merchant':'Confirmed digital payment','muted'),e('span',when(p.at||p.t),'tiny'),e('span',p.id,'tiny'))));n.append(receipts);
  }
  return n;
}


function renderOperations() {
  const n=box('app-page');
  n.append(appHeader('Operations console','Demo delivery and payment simulator'));
  const t=VBM.totals(state);
  const events=state.providerEvents||[];
  const successes=events.filter(p=>p.status==='succeeded');
  const providerTotal=successes.reduce((sum,p)=>sum+p.amount,0);
  const matching=successes.every(result=>VBM.get(state,result.customerId).payments.some(p=>p.id===result.requestId&&p.amount===result.amount&&p.method==='digital'));
  const p=card('Reconcile confirmed payments','Cash receipts are tracked separately from the payment provider.');
  p.append(box('stat-grid',metric('Provider confirmed',money(providerTotal)),metric('Digital ledger',money(t.digital))),detailList([['Difference',money(providerTotal-t.digital)],['Recorded cash',money(t.cash)],['Credit adjustments',money(t.adjustments)]]),tag(matching&&providerTotal===t.digital?'Digital records match':'Needs investigation',matching&&providerTotal===t.digital?'success':'warning'));n.append(p);
  const processing=state.customers.filter(c=>c.request?.status==='processing');
  const payments=card('Payment results','Only a matching successful result credits the ledger.');
  if(!processing.length)payments.append(e('p','No payment is processing. A customer must start the demo payment first.','empty-state'));
  processing.forEach(c=>{
    const r=c.request;const item=box('channel-card',e('strong',c.name+' · '+money(r.amount)),e('p','Attempt '+r.attempt+' · '+r.id,'tiny'));
    item.append(box('action-grid',btn('Simulate payment success',()=>act('payment_result',{id:c.id,requestId:r.id,amount:r.amount,status:'succeeded'},'Successful payment matched and credited once.'),'primary'),btn('Simulate payment failure',()=>act('payment_result',{id:c.id,requestId:r.id,amount:r.amount,status:'failed'},'Failed attempt recorded. No money was credited.'),'secondary')));payments.append(item);
  });n.append(payments);
  const delivery=card('Message delivery','Delivery and payment are separate events.');
  const sent=state.messages.filter(m=>m.direction==='outbound'&&m.status==='sent');
  if(!sent.length)delivery.append(e('p','No outbound message is waiting for a demo delivery result.','empty-state'));
  sent.forEach(m=>{
    const c=VBM.get(state,m.customerId);const item=box('channel-card',e('strong',c.name+' · '+channelLabel(m.channel)),e('p',m.notificationPreview||m.text,'muted'));
    item.append(box('action-grid',btn('Mark delivered',()=>act('delivery',{messageId:m.id,status:'delivered'},'Demo delivery recorded. The balance is unchanged.'),'secondary'),btn('Simulate delivery failure',()=>act('delivery',{messageId:m.id,status:'failed'},'Delivery failure recorded for merchant review. No fallback was sent.'),'secondary')));delivery.append(item);
  });n.append(delivery);
  const history=card('Provider event log');
  if(!events.length)history.append(e('p','No payment results yet.','empty-state'));
  [...events].reverse().forEach(p=>history.append(box('receipt-row',e('strong',money(p.amount)+' · '+p.status),e('span',VBM.get(state,p.customerId).name,'muted'),e('span',p.requestId,'tiny'),e('span',when(p.at),'tiny'))));n.append(history);
  n.append(card('Production connection','This console is a simulator. It does not connect to Paytm payment, push notification, or SMS services.'));
  return n;
}
function renderNav() {
  const nav=q('#bottom-nav');nav.replaceChildren();
  if(perspective!=='merchant'){
    nav.append(btn('Return to merchant',()=>switchView('merchant'),'nav-item'));return;
  }
  const home=section==='home';
  const items=home?[['home','Home','home',false],['receipt','Payments',null,true],['bank','Settlements',null,true],['people','Account',null,true]]:[['home','Overview','dashboard'],['people','Customers','customers'],['bot','Bhai','agent'],['activity','Activity','activity']];
  items.forEach(([name,label,dest,disabled])=>{
    const current=dest===section||(dest==='customers'&&section==='customer');
    const b=btn('',dest?()=>navigate(dest):null,'nav-item'+(current?' active':''),!!disabled);b.append(icon(name),e('span',label));
    if(current)b.setAttribute('aria-current','page');if(disabled)b.setAttribute('title','Not available in this demo');nav.append(b);
  });
}
function guideState() {
  const c=customer();
  if(!state.agent.enabled)return {title:'Enable Bhai inside Paytm',copy:'Open Vasooli Bhai from the merchant’s Paytm home. Choose review-before-send for the first run.',button:'Open merchant dashboard',action:()=>navigate('dashboard'),index:0};
  const draft=state.messages.find(m=>m.customerId===c.id&&m.status==='draft');
  if(draft)return {title:'Review the reminder',copy:'The agent prepared a draft for '+c.name+'. The merchant sees the exact message before approving it.',button:'Review customer tab',action:()=>navigate('customer',c.id),index:1};
  if(c.proposal?.status==='pending')return {title:'Approve the customer’s proposal',copy:'The reply is recorded verbatim. Amounts and dates stay proposed until the merchant approves.',button:'Open merchant approval',action:()=>navigate('customer',c.id),index:3};
  if(c.request?.status==='processing')return {title:'Confirm the payment result',copy:'The request is processing. Simulate a provider result to demonstrate reconciliation without moving money.',button:'Open operations',action:()=>switchView('operations'),index:4};
  if(c.request&&['pending','failed'].includes(c.request.status))return {title:c.request.status==='failed'?'Retry the failed payment':'Customer starts payment',copy:'Open the customer’s tab to start the requested amount. A failed attempt keeps the balance intact.',button:'Open customer view',action:()=>{switchView('customer');smsResponse=true;render();},index:4};
  if(c.paused||c.review)return {title:'Handle the exception',copy:VBM.next(state,c)?.reason||'Review the original reply and choose the appropriate merchant action.',button:'Open merchant review',action:()=>navigate('customer',c.id),index:3};
  if(VBM.balance(c)===0)return {title:'The tab is settled',copy:'Compare the customer’s receipt, the merchant’s ledger, and the matched digital events. Other customer tabs remain independent.',button:'View finances',action:financialDialog,index:5};
  const conversation=state.messages.some(m=>m.customerId===c.id&&m.direction==='outbound'&&['sent','delivered'].includes(m.status));
  if(c.promise){
    const due=c.nextAt!==null&&c.nextAt<=state.now;
    return {title:due?'Process the promised follow-up':'Keep the promise in view',copy:'The remaining balance is '+money(VBM.balance(c))+'. Follow-up: '+when(c.promise.at)+'. Use the demo clock to show what happens next.',button:due?'Run due reminders':'Advance to follow-up',action:due?()=>act('run_due',{},'Due follow-ups processed.'):()=>advanceTo(c.promise.at),index:5};
  }
  if(conversation)return {title:'Hear the customer’s response',copy:'Switch to the customer. Open the Paytm notification or SMS response page, then propose a split, pay, ask a question, or stop reminders.',button:'Open customer inbox',action:()=>switchView('customer'),index:2};
  return {title:'Prepare the first reminder',copy:'Y N uses Paytm notifications. Jaipal uses SMS. Vinayak K has no contact permission, so Bhai must hold the SMS reminder.',button:'Open dashboard',action:()=>navigate('dashboard'),index:1};
}
function advanceTo(at) {
  const days=Math.max(0,Math.floor((at-state.now)/86400000));
  const hour=new Date(at+19800000).getUTCHours();
  const actions=[];let remaining=days;while(remaining){const chunk=Math.min(remaining,30);actions.push(['advance_day',{days:chunk}]);remaining-=chunk;}
  actions.push(['set_clock',{hour}]);
  batch(actions,'Demo clock advanced to the next stage. Run due reminders when ready.');
}
function renderPresenter() {
  const panel=q('#presenter-panel');panel.replaceChildren();
  const guide=guideState();
  panel.append(e('p','THE CONNECTED DEMO','eyebrow'),e('h2',guide.title),e('p',guide.copy),btn(guide.button,guide.action,'primary full'));
  const progress=card('A complete customer journey');
  [['Enable the agent','Merchant sets the rules'],['Prepare & approve','Notification or SMS, with permission'],['Listen to the customer','Original reply + clear next action'],['Make the decision','Approve, pause, resolve, or take over'],['Confirm the money','Payment result or verified cash'],['Follow through','Promise, receipt, and activity log']].forEach(([title,copy],i)=>{
    progress.append(box('guide-step '+(i<guide.index?'done':i===guide.index?'current':''),e('span',i<guide.index?'✓':String(i+1),'step-number'),box('grow',e('strong',title),e('p',copy))));
  });panel.append(progress);
  const selectedControl=selectField('Follow this customer',state.customers.map(c=>[c.id,c.name]),selected);
  selectedControl.input.addEventListener('change',()=>{selected=selectedControl.input.value;smsResponse=false;save();render();});
  panel.append(selectedControl.wrap);
  const controls=box('demo-control',box('grow',e('strong','Demo clock · IST'),e('span',when(state.now),'tiny')),btn('+1 day',()=>act('advance_day',{days:1},'Demo clock advanced. Run due reminders to process the queue.'),'secondary'),btn('Set 9 PM',()=>act('set_clock',{hour:21},'Demo clock is outside contact hours.'),'secondary'));
  panel.append(controls);
  const last=state.activity[state.activity.length-1];
  if(last)panel.append(box('trace-list',box('trace-item',e('strong','Latest: '+last.title),e('p',last.text),e('span',last.actor+' · '+when(last.at),'tiny'))));
  const note=card('What is real in this demo?','The screens and state transitions work. AI replies are prepared rules; push, SMS, customer links, payments, and role identity are simulated.');
  note.append(e('p','Other Paytm features are disabled. No customer is contacted and no money moves.','tiny'),link('Read the walkthrough guide','walkthrough.html','secondary full'));
  panel.append(note,btn('Restart mobile demo',resetDialog,'ghost full'));
}
function resetDialog() {
  const p=card('Start a fresh fictional shop?','This resets only the mobile demo. The guided stories and original ledger have their own saved state.');
  p.append(btn('Export log first',exportLog,'secondary full'),btn('Restart mobile demo now',()=>{
    state=VBM.create();perspective='merchant';section='home';selected='yn';smsResponse=false;showAllActivity=false;save();q('#app-dialog').close();render();notice('Fresh mobile demo ready.');
  },'primary full'));dialog('Restart the mobile demo',p);
}
function download(filename,body,type) {
  const url=URL.createObjectURL(new Blob([body],{type}));const a=e('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportCsv() {
  const clean=value=>'"'+String(value).replace(/"/g,'""').replace(/^[=+\-@]/,"'"+String(value)[0])+'"';
  const rows=[['Customer','Purchases INR','Digital collected INR','Cash received INR','Credit adjustments INR','Outstanding INR','Contact status']];
  state.customers.forEach(c=>rows.push([c.name,(c.original/100).toFixed(2),(c.payments.filter(p=>p.method==='digital').reduce((s,p)=>s+p.amount,0)/100).toFixed(2),(c.payments.filter(p=>p.method==='cash').reduce((s,p)=>s+p.amount,0)/100).toFixed(2),(c.adjustments.reduce((s,p)=>s+p.amount,0)/100).toFixed(2),(VBM.balance(c)/100).toFixed(2),customerStatus(c)[0]]));
  download('vasooli-demo-finances.csv','\uFEFF'+rows.map(row=>row.map(clean).join(',')).join('\r\n'),'text/csv;charset=utf-8');notice('Financial CSV exported.');
}
function exportLog() {
  download('vasooli-demo-activity.json',JSON.stringify({kind:'fictional-vasooli-mobile-demo',exportedDemoTime:when(state.now),totals:VBM.totals(state),activity:state.activity,messages:state.messages,customers:state.customers,providerEvents:state.providerEvents,session:VBM.serialize(state)},null,2),'application/json');notice('Complete demo activity exported.');
}
function render() {
  document.body.dataset.view=perspective;
  for(const role of roleList)q('#view-'+role).setAttribute('aria-pressed',String(perspective===role));
  const headings={merchant:['Your shop’s new helping hand.','Vasooli Bhai, inside the merchant’s Paytm app.'],customer:['A reminder. A reply. A way forward.','Paytm notifications or SMS lead to the same customer tab.'],operations:['Every event, accounted for.','Follow delivery, payment results, and the shared ledger.']};
  q('#app-title').textContent=headings[perspective][0];q('#app-subtitle').textContent=headings[perspective][1];
  let content;
  if(perspective==='customer')content=renderCustomerView();
  else if(perspective==='operations')content=renderOperations();
  else content=({home:renderHome,dashboard:renderDashboard,customers:renderCustomers,customer:renderCustomerDetail,agent:renderAgent,activity:renderActivity,settings:renderSettings}[section]||renderHome)();
  q('#app-content').replaceChildren(content);q('#app-content').scrollTop=0;renderNav();renderPresenter();
}
for(const role of roleList)q('#view-'+role).addEventListener('click',()=>switchView(role));
q('#dialog-close').addEventListener('click',()=>q('#app-dialog').close());
q('.site-brand').addEventListener('click',event=>{event.preventDefault();navigate('home');});
render();
if(welcomeNote)notice(welcomeNote);

