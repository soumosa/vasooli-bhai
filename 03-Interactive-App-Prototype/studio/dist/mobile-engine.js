'use strict';

/* Fictional, browser-local product simulation. No transport or AI service is connected. */
const VBM = (() => {
  const DAY = 86400000;
  const HOUR = 3600000;
  const IST = 19800000;
  const BASE_TIME = Date.parse('2026-11-30T17:30:00+05:30');
  const CHANNELS = ['paytm', 'sms'];
  const LANGUAGES = ['hi', 'mr', 'en'];
  const MAX_COMMANDS = 500;
  const MAX_CUSTOMERS = 100;
  const MAX_AMOUNT = 999999999;
  const fail = message => { throw new Error(message); };
  const copy = value => JSON.parse(JSON.stringify(value));
  const day = timestamp => new Date(timestamp + IST).toISOString().slice(0, 10);
  const clock = (value, hour = 18) => Date.parse(value + 'T' + String(hour).padStart(2, '0') + ':00:00+05:30');
  const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
  const check = (condition, message) => { if (!condition) fail(message); };
  const validAmount = value => Number.isSafeInteger(value) && value >= 0 && value <= MAX_AMOUNT;
  const clean = (value, label, maximum = 500, optional = false) => {
    if (optional && (value === undefined || value === null || value === '')) return '';
    check(typeof value === 'string', 'Enter ' + label + '.');
    const text = value.trim();
    check(text.length > 0 && text.length <= maximum && !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(text), 'Enter ' + label + ' (up to ' + maximum + ' characters).');
    return text;
  };
  function number(value) {
    check(typeof value === 'string' || typeof value === 'number', 'Enter a valid amount in rupees.');
    const text = String(value).trim();
    check(/^\d{1,7}(\.\d{1,2})?$/.test(text), 'Enter a valid amount in rupees.');
    const [whole, fraction = ''] = text.split('.');
    const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    check(validAmount(result), 'The amount is outside this demo’s range.');
    return result;
  }
  const money = value => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', minimumFractionDigits: value % 100 ? 2 : 0, maximumFractionDigits: 2}).format(value / 100);
  const date = timestamp => new Intl.DateTimeFormat('en-IN', {timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short'}).format(timestamp) + ' IST';
  const balance = customer => customer.original - customer.paid - customer.adjustments.reduce((sum, entry) => sum + entry.amount, 0);
  const get = (state, id) => state.customers.find(customer => customer.id === id) || fail('Choose a customer.');
  const withinHours = timestamp => { const hour = new Date(timestamp + IST).getUTCHours(); return hour >= 9 && hour < 20; };
  const channelName = channel => channel === 'paytm' ? 'Paytm app' : 'SMS';
  function id(state, prefix) { state.sequence += 1; return prefix + '-' + state.sequence; }
  function activity(state, actor, kind, title, text, customerId) {
    const event = {id: id(state, 'event'), actor, kind, title, text, at: state.now};
    if (customerId) event.customerId = customerId;
    state.activity.push(event);
  }
  function chat(state, role, text) { state.merchantChat.push({id: id(state, 'chat'), role, text, at: state.now}); }
  function makeCustomer(customerId, name, phone, original, language, preferredChannel, consent, now) {
    return {id: customerId, name, phone, language, pushAvailable: preferredChannel === 'paytm', original, paid: 0, payments: [], adjustments: [],
      consent: {paytm: consent && preferredChannel === 'paytm', sms: consent && preferredChannel === 'sms', at: consent ? now : null, source: consent ? 'Fictional customer permission recorded for this demo' : 'Permission not recorded', records: {}},
      preferredChannel, paused: null, proposal: null, promise: null, request: null, review: null,
      nextAt: now, lastOutboundAt: null, lastReplyAt: null};
  }
  function create() {
    const state = {version: 1, now: BASE_TIME, sequence: 0,
      agent: {enabled: false, mode: 'review', language: 'hi', dailyCap: 1, cooldownHours: 72},
      channels: {paytm: {status: 'not_setup', productionEligible: false}, sms: {status: 'not_setup', productionEligible: false}},
      customers: [makeCustomer('yn', 'Y N', '98••• ••210', 85000, 'hi', 'paytm', true, BASE_TIME), makeCustomer('vinayak', 'Vinayak K', '97••• ••641', 125000, 'hi', 'sms', false, BASE_TIME), makeCustomer('jaipal', 'Jaipal', '99••• ••862', 60000, 'hi', 'sms', true, BASE_TIME)],
      messages: [], activity: [], merchantChat: [], providerEvents: [], history: []};
    for (const customer of state.customers) activity(state, 'Merchant', 'ledger', 'Opening balance', money(customer.original) + ' added to ' + customer.name + '’s fictional tab.', customer.id);
    chat(state, 'agent', 'Namaste Sourabh ji. Main Vasooli Bhai, aapki dukaan ka khata assistant. Aap samose sambhaliye; main reminders, replies aur hisaab ek jagah rakhunga.');
    return state;
  }
  function totals(state) {
    const result = {original: 0, adjustments: 0, outstanding: 0, collected: 0, digital: 0, cash: 0, openCustomers: 0, needsReview: 0, dueToday: 0};
    for (const customer of state.customers) {
      result.original += customer.original;
      result.adjustments += customer.adjustments.reduce((sum, item) => sum + item.amount, 0);
      result.outstanding += balance(customer);
      result.collected += customer.paid;
      result.digital += customer.payments.filter(item => item.method === 'digital').reduce((sum, item) => sum + item.amount, 0);
      result.cash += customer.payments.filter(item => item.method === 'cash').reduce((sum, item) => sum + item.amount, 0);
      if (balance(customer) > 0) result.openCustomers += 1;
      if (customer.review || (customer.proposal && customer.proposal.status === 'pending')) result.needsReview += 1;
      if (balance(customer) > 0 && customer.nextAt !== null && customer.nextAt <= state.now && !customer.paused) result.dueToday += 1;
    }
    return result;
  }
  function next(state, customer) {
    if (!balance(customer)) return null;
    if (customer.paused) return {label: pauseLabel(customer.paused), at: null, reason: customer.review || 'Customer outreach is paused.'};
    if (customer.proposal?.status === 'pending') return {label: 'Approve the customer’s proposal', at: null, reason: 'The merchant must approve before the plan changes.'};
    if (customer.review) return {label: 'Merchant review', at: null, reason: customer.review};
    if (customer.request?.status === 'processing') return {label: 'Await payment result', at: null, reason: 'A payment attempt does not reduce the balance.'};
    if (customer.request?.status === 'failed') return {label: 'Customer can retry payment', at: null, reason: 'The failed attempt did not credit the ledger.'};
    if (!customer.consent[customer.preferredChannel]) return {label: 'Record customer permission', at: null, reason: 'No ' + channelName(customer.preferredChannel) + ' permission is recorded.'};
    if (customer.preferredChannel === 'paytm' && !customer.pushAvailable) return {label: 'Paytm notification unavailable', at: null, reason: 'This customer has no linked Paytm notification endpoint. Select SMS only with separate permission.'};
    if (state.channels[customer.preferredChannel].status !== 'demo_ready') return {label: 'Set up the demo channel', at: null, reason: channelName(customer.preferredChannel) + ' is not configured in the demo.'};
    if (!state.agent.enabled) return {label: 'Enable Vasooli Bhai', at: null, reason: 'The agent is paused.'};
    const pending = state.messages.find(message => message.customerId === customer.id && message.status === 'draft');
    if (pending) return {label: 'Review message draft', at: pending.at, reason: 'Nothing is sent until the merchant approves.'};
    if (customer.nextAt !== null) return {label: customer.promise ? 'Follow up on the promise' : 'Next reminder', at: customer.nextAt, reason: customer.nextAt <= state.now ? 'Due in the simulated schedule.' : 'No reminder is due yet.'};
    return null;
  }
  function pauseLabel(reason) { return ({merchant: 'Paused by merchant', dispute: 'Resolve disputed balance', optout: 'Customer opted out', wrong_number: 'Wrong number quarantined', claimed_paid: 'Verify claimed payment'})[reason] || 'Merchant review'; }
  function cancelDrafts(state, customer, reason) {
    for (const message of state.messages) if (message.customerId === customer.id && message.status === 'draft') {
      message.status = 'cancelled'; message.statusReason = reason;
    }
  }
  function clearPending(state, customer, reason) {
    cancelDrafts(state, customer, reason);
    if (customer.request) { activity(state, 'System', 'request', 'Payment request cancelled', reason, customer.id); customer.request = null; }
    if (customer.proposal?.status === 'pending') {
      customer.proposal = null;
      if (customer.review === 'Customer repayment proposal awaiting merchant approval.') customer.review = null;
    }
  }
  function contactCheck(state, customer, channel, kind = 'reminder') {
    check(state.agent.enabled, 'Enable Vasooli Bhai before sending a demo message.');
    check(balance(customer) > 0, 'This balance is settled.');
    check(!customer.paused, 'Outreach is paused: ' + pauseLabel(customer.paused) + '.');
    check(CHANNELS.includes(channel) && channel === customer.preferredChannel, 'Use the customer’s selected channel.');
    check(state.channels[channel].status === 'demo_ready', 'Set up the ' + channelName(channel) + ' demo channel first.');
    check(channel !== 'paytm' || customer.pushAvailable, 'This customer has no linked Paytm notification endpoint. Select SMS only with separate permission.');
    check(customer.consent[channel], 'Record fresh customer permission for ' + channelName(channel) + ' first.');
    check(withinHours(state.now), 'Demo messages can be sent from 9 AM until 8 PM IST.');
    if (kind === 'reminder') {
      check(!customer.review, 'Resolve the merchant review before another reminder.');
      check(!customer.proposal || customer.proposal.status !== 'pending', 'Review the pending repayment proposal first.');
      check(customer.request?.status !== 'processing', 'Wait for the active payment result.');
      check(customer.nextAt !== null && customer.nextAt <= state.now, 'No reminder is due yet.');
      if (customer.lastOutboundAt !== null) check(state.now >= customer.lastOutboundAt + state.agent.cooldownHours * HOUR, 'Wait for the reminder cooldown before contacting this customer again.');
      const count = state.messages.filter(message => message.customerId === customer.id && message.direction === 'outbound' && message.kind === 'reminder' && ['sent', 'delivered', 'failed'].includes(message.status) && day(message.sentAt) === day(state.now)).length;
      check(count < state.agent.dailyCap, 'The daily reminder limit has been reached.');
    }
  }
  function reminderText(customer) {
    if (customer.preferredChannel === 'sms') {
      if (customer.language === 'hi') return 'Namaste, Sourabh ke Swadisht Soumose se aapke khate ka update hai. Apna balance dekhne, jawab dene ya reminders band karne ke liye customer page kholen. Is SMS sender ko reply na karein. Demo message.';
      if (customer.language === 'mr') return 'Sourabh ke Swadisht Soumose कडून आपल्या खात्याबद्दल अपडेट आहे. माहिती, उत्तर किंवा स्मरणपत्रे थांबवण्यासाठी सुरक्षित ग्राहक पृष्ठ उघडा. या SMS प्रेषकाला उत्तर देऊ नका. डेमो संदेश.';
      return 'Sourabh ke Swadisht Soumose has an account update for you. Open the secure customer page to view it, respond, or stop reminders. Do not reply to this SMS sender. Demo message.';
    }
    const due = money(balance(customer));
    if (customer.language === 'hi') return 'Namaste ' + customer.name + ', main Sourabh ke Swadisht Soumose ka digital assistant Vasooli Bhai hoon. Aapke khate mein ' + due + ' baaki hain. Payment, doosri tareekh, ya balance par sawaal ho toh batayein. Reminders band karne ke liye STOP chunein.';
    if (customer.language === 'mr') return 'नमस्कार ' + customer.name + '. मी Sourabh ke Swadisht Soumose चा डिजिटल सहाय्यक Vasooli Bhai. आपल्या खात्यात ' + due + ' बाकी आहेत. पेमेंट, दुसरी तारीख किंवा शंका असल्यास कळवा. स्मरणपत्रे थांबवण्यासाठी STOP निवडा.';
    return 'Hi ' + customer.name + ', I’m Vasooli Bhai, Sourabh ke Swadisht Soumose’s digital assistant. Your tab has ' + due + ' outstanding. You can pay, suggest a date, or ask about the balance. Choose STOP to stop reminders.';
  }
  function newMessage(state, customer, text, kind, direction = 'outbound') {
    const message = {id: id(state, 'message'), customerId: customer.id, channel: customer.preferredChannel, direction, kind, text, status: direction === 'inbound' ? 'received' : 'draft', at: state.now, balanceAtDraft: balance(customer)};
    message.source = message.channel === 'paytm' ? 'paytm_inbox' : 'secure_reply_page';
    if (message.channel === 'paytm' && direction === 'outbound') message.notificationPreview = 'Sourabh ke Swadisht Soumose has an update to your tab. Open Paytm to view it.';
    if (message.channel === 'sms' && direction === 'outbound') message.responseRoute = 'Secure customer page (simulated); do not reply to the SMS header';
    state.messages.push(message);
    return message;
  }
  function sendMessage(state, customer, message) {
    contactCheck(state, customer, message.channel, message.kind);
    check(message.balanceAtDraft === balance(customer), 'This draft is stale. Create a fresh message for the current balance.');
    message.status = 'sent'; message.sentAt = state.now;
    if (message.kind === 'reminder') {
      customer.lastOutboundAt = state.now;
      customer.nextAt = state.now + state.agent.cooldownHours * HOUR;
      if (customer.promise && customer.promise.at <= state.now) {
        if (!customer.request) customer.request = {id: id(state, 'request'), amount: Math.min(customer.promise.amount, balance(customer)), status: 'pending', attempt: 0};
        customer.promise.reminded = true;
        customer.nextAt = customer.promise.at + DAY;
      }
    }
    activity(state, 'Vasooli Bhai', 'message', 'Demo message sent', channelName(message.channel) + ': ' + message.text, customer.id);
  }
  function remind(state, customer) {
    if (customer.promise?.reminded && customer.promise.at + DAY <= state.now && balance(customer) > 0 && !customer.paused) {
      customer.review = 'Promised payment is overdue. Review with the merchant before further outreach.';
      customer.nextAt = null;
      activity(state, 'Vasooli Bhai', 'review', 'Missed promise needs review', customer.review, customer.id);
      return;
    }
    contactCheck(state, customer, customer.preferredChannel);
    check(!state.messages.some(message => message.customerId === customer.id && message.status === 'draft' && message.kind === 'reminder'), 'A reminder draft is already waiting for approval.');
    const message = newMessage(state, customer, reminderText(customer), 'reminder');
    if (state.agent.mode === 'auto') sendMessage(state, customer, message);
    else activity(state, 'Vasooli Bhai', 'approval', 'Reminder ready for approval', 'A ' + channelName(message.channel) + ' draft is ready. No message has been sent.', customer.id);
  }
  function replyText(intent, customer, payload) {
    const defaults = {full: 'I would like to pay the full balance.', split: 'Can I pay ' + money(payload.today ?? 0) + ' now and ' + money(payload.later ?? 0) + ' later?', promise: 'I can pay on ' + (payload.date || 'the proposed date') + '.', paid: 'I have already paid. Please check.', dispute: 'I have a question about this balance.', stop: 'STOP. Please stop reminders.', wrong_number: 'Wrong number. This balance is not mine.', help: 'Please ask the shopkeeper to contact me.', other: 'I need help with this tab.'};
    return clean(payload.text || defaults[intent], 'the customer reply', 1000);
  }
  function proposedDate(state, value) {
    check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'Choose a valid promise date.');
    const timestamp = clock(value);
    check(Number.isFinite(timestamp) && day(timestamp) === value && timestamp > state.now && timestamp <= state.now + 90 * DAY, 'Choose a date within the next 90 days.');
    return timestamp;
  }
  function newRequest(state, customer, amount) {
    check(validAmount(amount) && amount > 0 && amount <= balance(customer), 'The payment request exceeds the outstanding balance.');
    check(customer.request?.status !== 'processing', 'Wait for the active payment result before replacing its request.');
    customer.request = {id: id(state, 'request'), amount, status: 'pending', attempt: 0};
    activity(state, 'System', 'request', 'Demo payment request created', money(amount) + ' requested; the outstanding balance has not changed.', customer.id);
  }
  function customerReply(state, payload) {
    const customer = get(state, payload.id);
    const intents = ['full', 'split', 'promise', 'paid', 'dispute', 'stop', 'wrong_number', 'help', 'other'];
    check(intents.includes(payload.intent), 'Choose a supported reply for this demo.');
    check(balance(customer) > 0 || ['stop', 'wrong_number', 'help', 'other'].includes(payload.intent), 'This tab is already settled.');
    check(state.channels[customer.preferredChannel].status === 'demo_ready', 'Set up the selected demo channel before simulating a reply.');
    check(customer.preferredChannel !== 'paytm' || customer.pushAvailable, 'This customer has no linked Paytm notification endpoint.');
    check(customer.consent[customer.preferredChannel] || ['stop', 'wrong_number'].includes(payload.intent) || state.messages.some(message => message.customerId === customer.id && ['sent', 'delivered', 'failed'].includes(message.status)), 'The customer must grant permission or have an existing conversation before this reply.');
    if (['optout', 'wrong_number'].includes(customer.paused) && !['stop', 'wrong_number'].includes(payload.intent)) fail('This contact is suppressed. Record fresh permission after opt-out, or create a verified new customer record after a wrong number.');
    const prepared = {...payload};
    if (payload.intent === 'split') {
      prepared.today = number(payload.today); prepared.later = number(payload.later); prepared.at = proposedDate(state, payload.date);
      check(prepared.today > 0 && prepared.later > 0 && prepared.today + prepared.later === balance(customer), 'Both parts must be positive and total the outstanding balance.');
      check(prepared.today * 2 >= balance(customer), 'The demo requires at least 50% upfront.');
    }
    if (payload.intent === 'promise') prepared.at = proposedDate(state, payload.date);
    const message = newMessage(state, customer, replyText(payload.intent, customer, prepared), 'reply', 'inbound');
    message.intent = payload.intent; customer.lastReplyAt = state.now;
    cancelDrafts(state, customer, 'Customer replied; review the latest context.');
    const title = {full: 'Payment requested', split: 'Split proposal received', promise: 'Promise date proposed', paid: 'Payment claim needs verification', dispute: 'Balance disputed', stop: 'Customer opted out', wrong_number: 'Wrong number reported', help: 'Human help requested', other: 'Reply needs review'}[payload.intent];
    if (payload.intent === 'stop') {
      customer.paused = 'optout'; customer.review = 'Customer opted out. No channel fallback or further reminders.'; customer.nextAt = null;
      customer.consent.paytm = false; customer.consent.sms = false; customer.consent.at = state.now; customer.consent.source = 'Customer STOP reply';
      message.interpretation = 'Opt-out'; message.nextStep = 'Suppress outreach on every channel until fresh explicit permission is recorded.';
    } else if (payload.intent === 'wrong_number') {
      customer.paused = 'wrong_number'; customer.review = 'Wrong number. Verify the contact separately; do not message this record.'; customer.nextAt = null;
      customer.consent.paytm = false; customer.consent.sms = false;
      message.interpretation = 'Wrong recipient'; message.nextStep = 'Quarantine this contact. Balance stays unchanged.';
    } else if (payload.intent === 'dispute') {
      customer.paused = 'dispute'; customer.review = 'Review the bill and resolve the customer’s question.'; customer.nextAt = null;
      message.interpretation = 'Disputed balance'; message.nextStep = 'Pause reminders and ask the merchant to resolve the dispute.';
    } else if (payload.intent === 'paid') {
      customer.paused = 'claimed_paid'; customer.review = 'Customer says paid. Match a payment event or record a verified cash receipt.'; customer.nextAt = null;
      message.interpretation = 'Unverified payment claim'; message.nextStep = 'Verify the payment; do not reduce the balance from the reply alone.';
    } else if (customer.paused) {
      message.interpretation = 'Reply received on a paused case'; message.nextStep = customer.review || 'Merchant must resolve the existing pause before changing the plan.';
    } else if (!state.agent.enabled) {
      customer.review = 'New customer reply while the agent is paused. The merchant must review it.';
      message.interpretation = 'Captured; agent paused'; message.nextStep = customer.review;
    } else if (payload.intent === 'split' || payload.intent === 'promise') {
      check(customer.request?.status !== 'processing', 'Wait for the active payment result before changing the plan.');
      customer.proposal = payload.intent === 'split'
        ? {type: 'split', today: prepared.today, later: prepared.later, date: payload.date, at: prepared.at, status: 'pending'}
        : {type: 'promise', today: 0, later: balance(customer), date: payload.date, at: prepared.at, status: 'pending'};
      customer.review = 'Customer repayment proposal awaiting merchant approval.'; customer.nextAt = null;
      message.interpretation = payload.intent === 'split' ? 'Two-part repayment proposal' : 'Promise-date proposal'; message.nextStep = 'Merchant approval is required; the balance is unchanged.';
    } else if (payload.intent === 'full') {
      check(!customer.paused, 'Resolve the paused case before creating a payment request.');
      newRequest(state, customer, balance(customer));
      customer.review = null;
      message.interpretation = 'Ready to pay'; message.nextStep = 'Customer can start the demo payment; await the matched success event.';
    } else {
      customer.paused = 'merchant'; customer.review = 'Customer asked for human help. Read the reply before responding.'; customer.nextAt = null;
      message.interpretation = payload.intent === 'help' ? 'Human assistance requested' : 'Uncertain intent'; message.nextStep = 'Route to the merchant instead of guessing.';
    }
    activity(state, 'Customer', 'reply', title, message.text + ' Next: ' + message.nextStep, customer.id);
    chat(state, 'agent', customer.name + ': ' + title + '. ' + message.nextStep);
  }
  function maybeSettled(state, customer) {
    if (balance(customer) === 0) {
      customer.request = null; customer.proposal = null; customer.promise = null; customer.nextAt = null; customer.review = null;
      if (!['optout', 'wrong_number'].includes(customer.paused)) customer.paused = null;
      cancelDrafts(state, customer, 'The tab is settled.');
    } else if (!customer.paused && !customer.review && customer.nextAt === null) {
      customer.nextAt = Math.max(customer.promise?.at ?? state.now, (customer.lastOutboundAt ?? state.now - 72 * HOUR) + 72 * HOUR);
    }
  }
  const handlers = {
    configure_agent(state, payload) {
      const mode = payload.mode ?? state.agent.mode;
      const language = payload.language ?? state.agent.language;
      const cap = payload.dailyCap === undefined ? state.agent.dailyCap : Number(payload.dailyCap);
      check(['review', 'auto'].includes(mode), 'Choose review-first or automatic demo mode.');
      check(LANGUAGES.includes(language), 'Choose a supported language.');
      check(Number.isInteger(cap) && cap >= 1 && cap <= 2, 'Choose a daily reminder cap of 1 or 2.');
      state.agent.mode = mode; state.agent.language = language; state.agent.dailyCap = cap;
      activity(state, 'Merchant', 'agent', 'Agent preferences updated', (mode === 'review' ? 'Review-first' : 'Automatic demo') + ' mode, ' + cap + ' reminder(s) per customer per day, and a 72-hour reminder cooldown.');
    },
    enable_agent(state) {
      check(!state.agent.enabled, 'Vasooli Bhai is already enabled in the demo.'); state.agent.enabled = true;
      activity(state, 'Merchant', 'agent', 'Vasooli Bhai enabled', 'Demo assistant enabled. No live messaging or payment provider is connected.');
      chat(state, 'agent', 'I’m ready. I’ll keep the ledger, replies, and follow-ups together. Your first reminders will follow the selected approval mode.');
    },
    pause_agent(state) {
      check(state.agent.enabled, 'The agent is already paused.'); state.agent.enabled = false;
      activity(state, 'Merchant', 'agent', 'All automation paused', 'No new demo outbound messages can be sent until the agent is enabled. Inbound replies can still be captured.');
      chat(state, 'agent', 'Paused. I will still record replies, but I will not send messages.');
    },
    setup_channel(state, payload) {
      check(CHANNELS.includes(payload.channel), 'Choose Paytm app notifications or SMS.');
      state.channels[payload.channel].status = 'demo_ready';
      activity(state, 'Merchant', 'channel', channelName(payload.channel) + ' simulation ready', payload.channel === 'paytm' ? 'Paytm notification delivery is simulated. Production needs a Paytm merchant integration, a linked customer account, and notification permission.' : 'No SMS was sent. Production requires an approved sender route, registrations, templates, and a secure response/opt-out page.');
    },
    add_customer(state, payload) {
      check(state.customers.length < MAX_CUSTOMERS, 'This demo supports up to 100 customer tabs.');
      const name = clean(payload.name, 'a customer name', 60); const original = number(payload.dueAmount);
      check(original > 0, 'The opening balance must be greater than zero.');
      const language = payload.language || state.agent.language; const channel = payload.channel || 'paytm';
      check(LANGUAGES.includes(language), 'Choose a supported language.'); check(CHANNELS.includes(channel), 'Choose a supported channel.');
      const rawPhone = clean(payload.phone || 'Demo contact', 'a fictional contact', 30);
      const digits = rawPhone.replace(/\D/g, '');
      const phone = digits.length >= 4 ? '••••••' + digits.slice(-4) : rawPhone;
      const customer = makeCustomer(id(state, 'customer'), name, phone, original, language, channel, payload.consent === true, state.now);
      customer.pushAvailable = typeof payload.pushAvailable === 'boolean' ? payload.pushAvailable : channel === 'paytm';
      check(channel !== 'paytm' || !payload.consent || customer.pushAvailable, 'Paytm notification permission needs a linked Paytm customer in this demo.');
      state.customers.push(customer);
      activity(state, 'Merchant', 'ledger', 'Customer tab added', money(original) + ' opening balance; ' + (payload.consent === true ? 'fictional channel permission recorded.' : 'permission still required before any reminder.'), customer.id);
    },
    set_consent(state, payload) {
      const customer = get(state, payload.id); check(CHANNELS.includes(payload.channel), 'Choose a supported channel.'); check(typeof payload.allowed === 'boolean', 'Specify whether permission was given.');
      check(customer.paused !== 'wrong_number', 'This number is quarantined. Create a new verified customer record instead.');
      check(payload.channel !== 'paytm' || !payload.allowed || customer.pushAvailable, 'A linked Paytm notification endpoint is required before granting Paytm notification permission.');
      customer.consent[payload.channel] = payload.allowed; customer.consent.at = state.now;
      customer.consent.source = payload.source ? clean(payload.source, 'the permission source', 200) : payload.allowed ? 'Fresh explicit fictional customer permission recorded by merchant' : 'Customer permission withdrawn';
      customer.consent.records[payload.channel] = {allowed: payload.allowed, at: state.now, source: customer.consent.source};
      cancelDrafts(state, customer, 'Contact permission changed.');
      if (payload.allowed && customer.paused === 'optout') { customer.paused = null; customer.review = null; customer.preferredChannel = payload.channel; customer.nextAt = Math.max(state.now, (customer.lastOutboundAt ?? state.now - 72 * HOUR) + 72 * HOUR); }
      activity(state, 'Merchant', 'consent', payload.allowed ? 'Customer permission recorded' : 'Permission withdrawn', channelName(payload.channel) + ': ' + customer.consent.source + '.', customer.id);
    },
    set_channel(state, payload) {
      const customer = get(state, payload.id); check(CHANNELS.includes(payload.channel), 'Choose a supported channel.');
      customer.preferredChannel = payload.channel; cancelDrafts(state, customer, 'Selected channel changed.');
      activity(state, 'Merchant', 'channel', 'Customer channel selected', channelName(payload.channel) + ' selected. Existing pause, consent, and cooldown checks still apply; no fallback message was sent.', customer.id);
    },
    remind(state, payload) { remind(state, get(state, payload.id)); },
    run_due(state) {
      check(state.agent.enabled, 'Enable Vasooli Bhai before running follow-ups.');
      let queued = 0;
      for (const customer of state.customers) {
        if (!balance(customer) || customer.paused || customer.review || customer.nextAt === null || customer.nextAt > state.now) continue;
        try { remind(state, customer); queued += 1; } catch (error) { activity(state, 'Vasooli Bhai', 'skip', 'Follow-up held', error.message, customer.id); }
      }
      activity(state, 'Vasooli Bhai', 'scheduler', 'Demo follow-up check complete', queued + ' eligible customer(s) processed. Blocked cases were left for review.');
    },
    approve_message(state, payload) {
      const message = state.messages.find(item => item.id === payload.messageId); check(message && message.status === 'draft' && message.direction === 'outbound', 'Choose a current message draft.');
      sendMessage(state, get(state, message.customerId), message);
      activity(state, 'Merchant', 'approval', 'Message approved', 'The selected demo message was approved and sent in the simulation.', message.customerId);
    },
    delivery(state, payload) {
      const message = state.messages.find(item => item.id === payload.messageId);
      check(message && message.direction === 'outbound', 'Choose an outbound demo message.'); check(['delivered', 'failed'].includes(payload.status), 'Choose delivered or failed.');
      if (message.status === payload.status) return;
      check(message.status === 'sent', 'Only a sent message can receive a delivery result.');
      message.status = payload.status; message.deliveryAt = state.now;
      if (payload.status === 'failed') get(state, message.customerId).review = 'Message delivery failed. Verify contact and consent before choosing a fallback.';
      activity(state, 'System simulator', 'delivery', payload.status === 'delivered' ? 'Demo message delivered' : 'Demo delivery failed', payload.status === 'delivered' ? 'Delivery confirmed in the simulation. Delivery is not payment.' : 'No automatic switch to another channel. Merchant review is required.', message.customerId);
    },
    customer_reply: customerReply,
    merchant_reply(state, payload) {
      const customer = get(state, payload.id); const text = clean(payload.text, 'the merchant reply', 1000);
      const channel = customer.preferredChannel;
      check(!['optout', 'wrong_number'].includes(customer.paused), 'This contact is suppressed. A manual reply cannot override opt-out or wrong-number quarantine.');
      check(state.channels[channel].status === 'demo_ready', 'Set up the selected demo channel before replying.');
      check(channel !== 'paytm' || customer.pushAvailable, 'This customer has no linked Paytm notification endpoint.');
      check(customer.consent[channel], 'Record customer permission for the selected channel before replying.');
      check(withinHours(state.now), 'Demo replies can be sent from 9 AM until 8 PM IST.');
      cancelDrafts(state, customer, 'Merchant took over the conversation.');
      const message = newMessage(state, customer, text, 'merchant_reply');
      message.actor = 'Merchant'; message.status = 'sent'; message.sentAt = state.now;
      message.notificationPreview = 'Sourabh ke Swadisht Soumose has sent you a reply. Open the ' + (channel === 'paytm' ? 'Paytm app' : 'secure customer page') + ' to read it.';
      message.source = channel === 'paytm' ? 'paytm_inbox' : 'secure_reply_page';
      if (!customer.paused) {
        customer.paused = 'merchant';
        if (!customer.review) customer.review = 'Merchant is handling this conversation. Return it to the agent when ready.';
      }
      customer.lastOutboundAt = state.now;
      activity(state, 'Merchant', 'message', 'Merchant reply sent in demo', text + ' Automated follow-ups remain paused for this customer.', customer.id);
    },
    decline_proposal(state, payload) {
      const customer = get(state, payload.id); check(customer.proposal?.status === 'pending', 'There is no pending repayment proposal to decline.');
      const note = clean(payload.note, 'the reason for declining', 500);
      customer.proposal = null;
      if (customer.review === 'Customer repayment proposal awaiting merchant approval.') customer.review = null;
      customer.nextAt = customer.paused ? null : Math.max(state.now, customer.promise?.at ?? state.now, (customer.lastOutboundAt ?? state.now - 72 * HOUR) + 72 * HOUR);
      cancelDrafts(state, customer, 'Merchant declined the pending proposal.');
      activity(state, 'Merchant', 'proposal', 'Repayment proposal declined', note + ' The balance is unchanged. No customer message was sent automatically.', customer.id);
    },
    approve_proposal(state, payload) {
      const customer = get(state, payload.id); const proposal = customer.proposal;
      check(proposal && proposal.status === 'pending', 'There is no pending repayment proposal.'); check(!customer.paused || customer.paused === 'merchant', 'Resolve this paused case before approving a plan.');
      check(customer.request?.status !== 'processing', 'Wait for the active payment result.');
      check(proposal.today + proposal.later === balance(customer), 'The balance changed. Ask for a fresh proposal.');
      check(proposal.at > state.now, 'This promise date has passed. Ask for a fresh proposal.');
      clearPending(state, customer, 'Merchant approved a new repayment plan.');
      proposal.status = 'approved'; customer.proposal = proposal; customer.promise = {at: proposal.at, amount: proposal.later, reminded: false}; customer.review = null; customer.nextAt = proposal.at;
      if (proposal.today > 0) newRequest(state, customer, proposal.today);
      activity(state, 'Merchant', 'proposal', 'Repayment proposal approved', proposal.type === 'split' ? money(proposal.today) + ' now; ' + money(proposal.later) + ' on ' + date(proposal.at) + '.' : money(proposal.later) + ' promised for ' + date(proposal.at) + '.', customer.id);
    },
    start_payment(state, payload) {
      const customer = get(state, payload.id); const request = customer.request;
      check(request && ['pending', 'failed'].includes(request.status), 'There is no pending payment to start.');
      check(balance(customer) >= request.amount, 'This payment request is stale.');
      if (request.status === 'failed') request.id = id(state, 'request');
      request.attempt = (request.attempt || 0) + 1; request.status = 'processing';
      activity(state, 'Customer', 'payment', 'Demo payment processing', money(request.amount) + ' initiated. The ledger is waiting for a matching success event.', customer.id);
    },
    payment_result(state, payload) {
      const customer = get(state, payload.id); const requestId = payload.requestId || customer.request?.id; const amount = payload.amount ?? customer.request?.amount;
      check(typeof requestId === 'string' && validAmount(amount) && amount > 0, 'A valid request ID and amount are required.');
      check(['succeeded', 'failed'].includes(payload.status), 'Choose a payment outcome.');
      const existing = customer.payments.find(payment => payment.id === requestId);
      if (existing) { check(existing.amount === amount && existing.method === 'digital' && payload.status === 'succeeded', 'This callback conflicts with the recorded payment.'); return; }
      const request = customer.request;
      check(request && request.id === requestId && request.amount === amount, 'The payment result does not match the active request and amount.');
      if (request.status === 'failed' && payload.status === 'failed') return;
      check(request.status === 'processing', 'Start the payment before simulating its result.');
      state.providerEvents.push({id: id(state, 'provider'), customerId: customer.id, requestId, amount, status: payload.status, at: state.now, attempt: request.attempt});
      if (payload.status === 'failed') {
        request.status = 'failed'; activity(state, 'System simulator', 'payment', 'Demo payment failed', 'No money credited. The customer can retry with a new attempt.', customer.id); return;
      }
      check(amount <= balance(customer), 'This payment would exceed the balance.');
      customer.payments.push({id: requestId, amount, method: 'digital', at: state.now}); customer.paid += amount; customer.request = null;
      if (customer.paused === 'claimed_paid') { customer.paused = null; customer.review = null; }
      cancelDrafts(state, customer, 'A confirmed payment changed the balance.');
      if (customer.promise) customer.promise.amount = Math.min(customer.promise.amount, balance(customer));
      maybeSettled(state, customer);
      activity(state, 'System simulator', 'payment', 'Demo payment confirmed', money(amount) + ' received. ' + money(balance(customer)) + ' remains outstanding.', customer.id);
      chat(state, 'agent', customer.name + '’s ' + money(amount) + ' demo payment is confirmed. Remaining: ' + money(balance(customer)) + '.');
    },
    record_cash(state, payload) {
      const customer = get(state, payload.id); const amount = number(payload.amount); const note = clean(payload.note, 'a cash receipt note', 300);
      check(amount > 0 && amount <= balance(customer), 'Cash received must be positive and no more than the outstanding balance.');
      check(customer.request?.status !== 'processing', 'Wait for the active payment result before recording cash.');
      clearPending(state, customer, 'Verified cash receipt changed the balance.');
      customer.payments.push({id: id(state, 'cash'), amount, method: 'cash', note, at: state.now}); customer.paid += amount;
      if (customer.paused === 'claimed_paid') { customer.paused = null; customer.review = null; }
      if (customer.promise) customer.promise.amount = Math.min(customer.promise.amount, balance(customer));
      maybeSettled(state, customer);
      activity(state, 'Merchant', 'payment', 'Cash receipt recorded', money(amount) + ' verified by merchant. ' + note, customer.id);
    },
    add_charge(state, payload) {
      const customer = get(state, payload.id); const amount = number(payload.amount); const note = clean(payload.note, 'a purchase note', 300);
      check(amount > 0 && validAmount(customer.original + amount), 'Enter a positive purchase amount within this demo’s range.');
      check(customer.request?.status !== 'processing', 'Wait for the active payment result before adding a purchase.');
      clearPending(state, customer, 'A new purchase changed the balance.');
      customer.original += amount; customer.proposal = null; customer.promise = null;
      customer.nextAt = customer.paused ? null : Math.max(state.now, (customer.lastOutboundAt ?? state.now - 72 * HOUR) + 72 * HOUR);
      if (customer.review === 'Customer repayment proposal awaiting merchant approval.') customer.review = null;
      activity(state, 'Merchant', 'ledger', 'New purchase added', money(amount) + ' added to the tab. ' + note, customer.id);
    },
    adjust_balance(state, payload) {
      const customer = get(state, payload.id); const amount = number(payload.amount); const reason = clean(payload.reason, 'an adjustment reason', 300);
      check(amount > 0 && amount <= balance(customer), 'The credit adjustment must be positive and no more than the balance.');
      check(customer.request?.status !== 'processing', 'Wait for the active payment result before adjusting the balance.');
      clearPending(state, customer, 'A merchant credit adjustment changed the balance.');
      customer.adjustments.push({id: id(state, 'adjustment'), amount, reason, at: state.now});
      if (customer.promise) customer.promise.amount = Math.min(customer.promise.amount, balance(customer));
      maybeSettled(state, customer);
      activity(state, 'Merchant', 'adjustment', 'Balance credit recorded', money(amount) + ' credited to the balance, not counted as money collected. Reason: ' + reason, customer.id);
    },
    pause_customer(state, payload) {
      const customer = get(state, payload.id); check(balance(customer) > 0, 'This tab is settled.');
      check(!customer.paused, 'This customer is already paused.'); customer.paused = 'merchant';
      customer.review = 'Merchant paused outreach.'; cancelDrafts(state, customer, 'Merchant paused outreach.');
      activity(state, 'Merchant', 'pause', 'Customer follow-ups paused', 'No further outreach until the merchant resumes this customer.', customer.id);
    },
    resume_customer(state, payload) {
      const customer = get(state, payload.id); check(customer.paused === 'merchant', 'Only a merchant pause can be resumed here. Resolve other exceptions explicitly.');
      const note = clean(payload.note || 'Merchant resumed this customer.', 'a resumption note', 300);
      customer.paused = null; customer.review = null; customer.nextAt = Math.max(state.now, (customer.lastOutboundAt ?? state.now - 72 * HOUR) + 72 * HOUR);
      activity(state, 'Merchant', 'pause', 'Customer follow-ups resumed', note + ' Consent, contact hours, and cooldown still apply.', customer.id);
    },
    resolve_review(state, payload) {
      const customer = get(state, payload.id); check(customer.review, 'There is no review waiting for this customer.');
      check(!['optout', 'wrong_number'].includes(customer.paused), 'This suppression cannot be cleared by resolving a review.');
      check(customer.proposal?.status !== 'pending', 'Approve the repayment proposal instead.');
      const note = clean(payload.note, 'the merchant’s resolution', 500);
      if (customer.paused === 'claimed_paid') check(payload.result === 'not_received', 'For a payment claim, record a verified payment or explicitly confirm that it was not received.');
      customer.paused = null; customer.review = null; customer.nextAt = Math.max(state.now, (customer.lastOutboundAt ?? state.now - 72 * HOUR) + 72 * HOUR);
      activity(state, 'Merchant', 'review', 'Case review resolved', note + (payload.result === 'not_received' ? ' Merchant checked and recorded: payment not received.' : ''), customer.id);
    },
    schedule_followup(state, payload) {
      const customer = get(state, payload.id); check(balance(customer) > 0, 'This tab is settled.'); check(!customer.paused, 'Resolve the paused case before scheduling another reminder.');
      const at = proposedDate(state, payload.date);
      check(customer.lastOutboundAt === null || at >= customer.lastOutboundAt + 72 * HOUR, 'The date must respect the 72-hour reminder cooldown.');
      customer.nextAt = at; cancelDrafts(state, customer, 'Follow-up date changed.');
      activity(state, 'Merchant', 'schedule', 'Follow-up scheduled', 'Next reminder: ' + date(at) + '. No message sent now.', customer.id);
    },
    merchant_command(state, payload) {
      const text = clean(payload.text, 'a message for Vasooli Bhai', 1000); chat(state, 'merchant', text);
      const lower = text.toLowerCase(); const figures = totals(state);
      if (/pause|stop|band|रोक|थांब/.test(lower)) chat(state, 'agent', 'I can pause all follow-ups. Use “Pause agent” to confirm. I have not changed your settings.');
      else if (/due|follow|remind|next|baaki|बाकी/.test(lower)) {
        const due = state.customers.filter(customer => balance(customer) && customer.nextAt !== null && customer.nextAt <= state.now && !customer.paused);
        chat(state, 'agent', due.length ? due.map(customer => customer.name + ': ' + money(balance(customer))).join('; ') + '. Use “Run due follow-ups” to apply consent, channel, and approval checks.' : 'No unpaused follow-up is due at the current demo time. Review the customer list for pending approvals and exceptions.');
      } else if (/collect|balance|summary|kitna|financ|total|कितना|जमा/.test(lower)) chat(state, 'agent', money(figures.outstanding) + ' outstanding across ' + figures.openCustomers + ' open tabs. Confirmed collected: ' + money(figures.collected) + ' (' + money(figures.digital) + ' digital, ' + money(figures.cash) + ' cash). Credits: ' + money(figures.adjustments) + '. ' + figures.needsReview + ' case(s) need your review.');
      else chat(state, 'agent', 'I can show the collection summary, explain who needs a follow-up, or help pause reminders. Use the customer actions to approve a plan, record verified cash, or resolve a dispute. This demo uses predefined intent rules.');
    },
    advance_day(state, payload) {
      const days = payload.days ?? 1; check(Number.isInteger(days) && days >= 1 && days <= 30, 'Advance by 1 to 30 demo days.'); state.now += days * DAY;
      activity(state, 'Presenter', 'clock', 'Demo clock advanced', date(state.now) + '. Run due follow-ups to process the queue.');
    },
    set_clock(state, payload) {
      const hour = Number(payload.hour); check(Number.isInteger(hour) && hour >= 0 && hour <= 23, 'Choose an hour from 0 to 23.');
      let timestamp = clock(day(state.now), hour); if (timestamp < state.now) timestamp += DAY; state.now = timestamp;
      activity(state, 'Presenter', 'clock', 'Demo clock changed', date(state.now) + '.');
    }
  };
  function validate(state) {
    check(plain(state) && state.version === 1 && Number.isSafeInteger(state.now) && state.now >= BASE_TIME && state.now <= BASE_TIME + 15000 * DAY, 'Invalid demo state.');
    check(Array.isArray(state.customers) && state.customers.length <= MAX_CUSTOMERS && Array.isArray(state.messages) && state.messages.length <= 2500 && Array.isArray(state.activity) && state.activity.length <= 4000 && Array.isArray(state.history) && state.history.length <= MAX_COMMANDS, 'The demo has reached its data limit. Export a copy before starting a fresh demo.');
    check(plain(state.agent) && ['review', 'auto'].includes(state.agent.mode) && typeof state.agent.enabled === 'boolean' && LANGUAGES.includes(state.agent.language) && [1, 2].includes(state.agent.dailyCap) && state.agent.cooldownHours === 72, 'Invalid agent preferences.');
    for (const channel of CHANNELS) check(plain(state.channels[channel]) && ['not_setup', 'demo_ready'].includes(state.channels[channel].status) && state.channels[channel].productionEligible === false, 'Live channel access cannot be enabled by this demo.');
    const seen = new Set();
    for (const customer of state.customers) {
      check(typeof customer.id === 'string' && !seen.has(customer.id), 'Invalid customer identifier.'); seen.add(customer.id);
      check(validAmount(customer.original) && customer.original > 0 && validAmount(customer.paid) && Array.isArray(customer.payments) && Array.isArray(customer.adjustments), 'Invalid ledger values.');
      check(customer.payments.every(payment => validAmount(payment.amount) && payment.amount > 0 && ['cash', 'digital'].includes(payment.method)), 'Invalid payment record.');
      check(customer.paid === customer.payments.reduce((sum, payment) => sum + payment.amount, 0), 'Confirmed payment totals do not match the ledger.');
      check(new Set(customer.payments.map(payment => payment.id)).size === customer.payments.length, 'Duplicate payment recorded.');
      check(customer.adjustments.every(item => validAmount(item.amount) && item.amount > 0), 'Invalid adjustment.');
      check(validAmount(balance(customer)), 'The balance cannot be negative.');
      check(CHANNELS.includes(customer.preferredChannel) && LANGUAGES.includes(customer.language) && typeof customer.consent.paytm === 'boolean' && typeof customer.consent.sms === 'boolean' && typeof customer.pushAvailable === 'boolean', 'Invalid customer channel preferences.');
      check([null, 'merchant', 'dispute', 'optout', 'wrong_number', 'claimed_paid'].includes(customer.paused), 'Invalid outreach pause.');
      if (customer.request) check(validAmount(customer.request.amount) && customer.request.amount > 0 && customer.request.amount <= balance(customer) && ['pending', 'processing', 'failed'].includes(customer.request.status), 'Invalid payment request.');
    }
    const messageIds = new Set();
    for (const message of state.messages) {
      check(!messageIds.has(message.id) && seen.has(message.customerId), 'Invalid message record.'); messageIds.add(message.id);
      check(['draft', 'sent', 'delivered', 'failed', 'received', 'cancelled'].includes(message.status) && CHANNELS.includes(message.channel), 'Invalid message state.');
    }
    return state;
  }
  function perform(state, action, payload = {}) {
    validate(state);
    check(typeof action === 'string' && Object.hasOwn(handlers, action), 'Unknown demo action.');
    check(plain(payload), 'Action details must be an object.');
    check(state.history.length < MAX_COMMANDS, 'This demo has reached 500 actions. Export a copy before resetting.');
    let serialized;
    try { serialized = JSON.stringify(payload); } catch { fail('Invalid action details.'); }
    check(serialized.length <= 6000, 'The action is too large.');
    const normalized = JSON.parse(serialized); const result = copy(state);
    handlers[action](result, normalized);
    result.history.push({action, payload: normalized});
    return validate(result);
  }
  function serialize(state) { validate(state); return {version: 1, history: copy(state.history)}; }
  function restore(input) {
    if (typeof input === 'string') { check(input.length <= 3000000, 'The saved demo is too large.'); try { input = JSON.parse(input); } catch { fail('The saved demo is not valid JSON.'); } }
    check(plain(input) && input.version === 1 && Array.isArray(input.history) && input.history.length <= MAX_COMMANDS && Object.keys(input).every(key => ['version', 'history'].includes(key)), 'Invalid saved demo.');
    let result = create();
    for (const item of input.history) {
      check(plain(item) && Object.keys(item).every(key => ['action', 'payload'].includes(key)) && typeof item.action === 'string' && plain(item.payload), 'Invalid saved action.');
      result = perform(result, item.action, item.payload);
    }
    return result;
  }
  return {create, perform, serialize, restore, money, number, date, day, clock, balance, totals, get, next, validate, actions: Object.keys(handlers)};
})();

if (typeof module !== 'undefined') module.exports = VBM;
