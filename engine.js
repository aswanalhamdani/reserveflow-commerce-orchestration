/* ReserveFlow simulation engine — pure, integer-cents, no external services. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReserveFlow=api;})(typeof window!=='undefined'?window:globalThis,()=>{
'use strict';
const HOUR=3600000, INITIAL='2026-12-28T17:00:00.000Z';
const RESOURCES=['Studio A','Studio B','Workshop C'];
const ended=b=>['conflict','expired','cancelled'].includes(b.status);
const lock=b=>['awaiting_calendar','confirmed'].includes(b.status);
const clone=x=>JSON.parse(JSON.stringify(x));
const iso=t=>new Date(t).toISOString();
function requireRule(ok,msg){if(!ok)throw new Error(msg);}
function date(v){requireRule(typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v),'Use UTC ISO timestamps.');const x=Date.parse(v);requireRule(Number.isFinite(x)&&iso(x).slice(0,19)===v.slice(0,19),'Invalid calendar timestamp.');return x;}
function createState(){return {version:1,now:INITIAL,bookings:{},ledger:[],calendar:[],events:[],receipts:{}};}
function get(s,id){requireRule(typeof id==='string'&&Object.hasOwn(s.bookings,id),'Unknown booking.');return s.bookings[id];}
function financials(s,id){let b=get(s,id),capturedCents=0,refundedCents=0;for(const row of s.ledger){if(row.bookingId!==id)continue;if(row.kind==='refund')refundedCents+=row.cents;else capturedCents+=row.cents;}const netCents=capturedCents-refundedCents;return {capturedCents,refundedCents,netCents,balanceCents:ended(b)?0:Math.max(0,b.totalCents-netCents),refundDueCents:ended(b)?netCents:0};}
const stable=x=>JSON.stringify(Object.keys(x).sort().map(k=>[k,x[k]]));
function append(s,c,kind,cents){requireRule(Number.isSafeInteger(cents)&&cents>0,'Invalid payment amount.');s.ledger.push({eventId:c.eventId,bookingId:c.bookingId,kind,cents,time:s.now});}
function expire(s){
 const unpaid=[],calendarTimeout=[],now=date(s.now);
 for(const b of Object.values(s.bookings)){
   if(b.status==='awaiting_deposit'&&date(b.expiresAt)<=now){b.status='expired';unpaid.push(b.id);}
   else if(b.status==='awaiting_calendar'&&date(b.start)<=now){
     b.status='expired';b.calendarStatus='expired';b.calendarOperation=null;calendarTimeout.push(b.id);
   }
 }
 return {unpaid,calendarTimeout};
}
function apply(input,c){
 requireRule(c&&typeof c==='object'&&typeof c.type==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(c.eventId||''),'Valid event ID is required.');
 const fingerprint=stable(c);if(Object.hasOwn(input.receipts,c.eventId)){requireRule(input.receipts[c.eventId].fingerprint===fingerprint,'Event ID already used with different payload.');return {state:input,duplicate:true,message:'Duplicate event ignored — no repeated side effects.'};}
 const s=clone(input);let b, message='';
 if(c.type==='advance'){requireRule(Number.isInteger(c.hours)&&c.hours>0&&c.hours<=8760,'Advance 1–8760 whole hours.');s.now=iso(date(s.now)+c.hours*HOUR);const expired=expire(s);message='Clock advanced '+c.hours+'h. '+expired.unpaid.length+' unpaid booking(s) expired. '+expired.calendarTimeout.length+' unconfirmed reservation(s) expired at scheduled start.';if(expired.calendarTimeout.length)message+=' Calendar timeout: '+expired.calendarTimeout.join(', ')+'. Holds released; captured funds require refund review.';}
 else if(c.type==='create'){
   requireRule(typeof c.bookingId==='string'&&/^RF-\d{3,6}$/.test(c.bookingId)&&!Object.hasOwn(s.bookings,c.bookingId),'Unique RF booking ID required.');
   requireRule(typeof c.customer==='string'&&c.customer.trim().length>0&&c.customer.length<=80,'Fictional guest name required (80 characters max).');
   requireRule(RESOURCES.includes(c.resource),'Unknown resource.');
   const start=date(c.start),end=date(c.end);requireRule(start>=date(s.now)&&end>start,'Booking must have a future start and end after start.');
   requireRule(Number.isSafeInteger(c.totalCents)&&c.totalCents>=100&&c.totalCents<=100000000,'Total must be $1–$1,000,000.');
   requireRule(Number.isInteger(c.depositBps)&&c.depositBps>=100&&c.depositBps<=10000,'Deposit must be 1–100%.');
   const depositCents=Math.floor((c.totalCents*c.depositBps+5000)/10000);
   s.bookings[c.bookingId]={id:c.bookingId,customer:c.customer.trim(),resource:c.resource,start:iso(start),end:iso(end),totalCents:c.totalCents,depositBps:c.depositBps,depositCents,createdAt:s.now,status:'draft',expiresAt:null,depositCaptured:false,balanceInvoiced:false,balanceCaptured:false,calendarStatus:'none',calendarAttempts:0,calendarOperation:null,conflictWith:null};
   message='Draft order created; no reservation held.';
 }else{
   b=get(s,c.bookingId);const f=financials(s,b.id);
   switch(c.type){
   case 'invoice_deposit':
     requireRule(b.status==='draft','Only a draft can issue a deposit invoice.');requireRule(date(b.start)>date(s.now),'Booking start has passed.');b.status='awaiting_deposit';b.expiresAt=iso(Math.min(date(s.now)+48*HOUR,date(b.start)));message='Deposit invoice issued; unpaid offer expires in up to 48 hours.';break;
   case 'deposit_failed':
     requireRule(b.status==='awaiting_deposit','No active deposit invoice.');message='Simulated payment declined; no funds captured or slot held.';break;
   case 'capture_deposit':{
     requireRule(!b.depositCaptured&&b.expiresAt&&['awaiting_deposit','expired','cancelled'].includes(b.status),'No eligible unpaid deposit invoice.');
     requireRule(c.amountCents===undefined||c.amountCents===b.depositCents,'Deposit amount does not match invoice.');
     append(s,c,'deposit',b.depositCents);b.depositCaptured=true;
     if(ended(b)){message='Late deposit recorded; refund review required. No booking reactivated.';break;}
     const clash=Object.values(s.bookings).find(x=>x.id!==b.id&&lock(x)&&x.resource===b.resource&&date(x.start)<date(b.end)&&date(b.start)<date(x.end));
     if(clash){b.status='conflict';b.conflictWith=clash.id;message='Capacity conflict with '+clash.id+'; booking rejected and deposit flagged for refund.';}
     else {b.status='awaiting_calendar';b.calendarStatus='pending';b.calendarOperation='upsert';message='Deposit recorded and exclusive slot held. Calendar confirmation pending.';}break;}
   case 'calendar_failed':
     requireRule(['pending','failed','cancel_pending'].includes(b.calendarStatus)&&b.calendarOperation,'No pending calendar operation.');b.calendarAttempts++;b.calendarStatus='failed';message='Calendar connector failed; operation retained for retry.';break;
   case 'calendar_success':
     requireRule(['pending','failed','cancel_pending'].includes(b.calendarStatus)&&b.calendarOperation,'No pending calendar operation.');b.calendarAttempts++;
     if(b.calendarOperation==='upsert'){
       requireRule(b.status==='awaiting_calendar'&&date(s.now)<date(b.start),'Booking no longer eligible for confirmation.');
       s.calendar=s.calendar.filter(x=>x.bookingId!==b.id);s.calendar.push({bookingId:b.id,resource:b.resource,start:b.start,end:b.end});b.status='confirmed';b.calendarStatus='synced';message='Calendar event synchronized; reservation confirmed.';
     }else{requireRule(b.status==='cancelled','Calendar removal requires cancellation.');s.calendar=s.calendar.filter(x=>x.bookingId!==b.id);b.calendarStatus='removed';message='Calendar cancellation synchronized.';}
     b.calendarOperation=null;break;
   case 'invoice_balance':
     requireRule(b.status==='confirmed'&&!b.balanceInvoiced&&f.balanceCents>0,'No eligible balance to invoice.');b.balanceInvoiced=true;message='Remaining balance invoiced on the original order.';break;
   case 'balance_failed':
     requireRule(b.status==='confirmed'&&b.balanceInvoiced&&!b.balanceCaptured,'No active balance invoice.');message='Balance payment declined; no additional funds captured.';break;
   case 'capture_balance':
     requireRule(b.status==='confirmed'&&b.balanceInvoiced&&!b.balanceCaptured&&f.balanceCents>0,'No eligible outstanding balance.');requireRule(c.amountCents===undefined||c.amountCents===f.balanceCents,'Balance payment does not match invoice.');append(s,c,'balance',f.balanceCents);b.balanceCaptured=true;message='Balance settled on original order; captured amount reconciles to contract total.';break;
   case 'cancel':
     requireRule(!ended(b),'Booking is already closed.');b.status='cancelled';
     if(s.calendar.some(x=>x.bookingId===b.id)){b.calendarStatus='cancel_pending';b.calendarOperation='remove';}
     else{b.calendarStatus='none';b.calendarOperation=null;}
     message='Reservation released. '+(f.netCents>0?'Captured funds require a refund review.':'No captured funds to refund.');break;
   case 'refund':
     requireRule(ended(b)&&f.refundDueCents>0,'No refundable captured amount.');append(s,c,'refund',f.refundDueCents);message='Simulated refund recorded for full remaining refundable amount.';break;
   default:throw new Error('Unknown operation.');
   }
 }
 s.events.push({eventId:c.eventId,type:c.type,bookingId:c.bookingId||null,time:s.now,message});Object.defineProperty(s.receipts,c.eventId,{value:{fingerprint},enumerable:true,writable:true,configurable:true});
 return {state:s,duplicate:false,message};
}
function report(s){const rows=Object.values(s.bookings);const r={bookingCount:rows.length,confirmed:0,held:0,awaiting:0,closed:0,contractCents:0,capturedCents:0,refundedCents:0,netCents:0,balanceCents:0,refundDueCents:0,pendingCalendar:0,fullyPaid:0};for(const b of rows){let f=financials(s,b.id);if(b.status==='confirmed'){r.confirmed++;if(f.balanceCents===0)r.fullyPaid++;}if(b.status==='awaiting_calendar')r.held++;if(b.status==='awaiting_deposit')r.awaiting++;if(ended(b))r.closed++;if(lock(b))r.contractCents+=b.totalCents;if(lock(b))r.balanceCents+=f.balanceCents;if(b.calendarOperation)r.pendingCalendar++;for(const k of ['capturedCents','refundedCents','netCents','refundDueCents'])r[k]+=f[k];}return r;}
function actions(s,id){const b=get(s,id),f=financials(s,id),a=[];if(b.status==='draft'&&date(b.start)>date(s.now))a.push('invoice_deposit');if(b.status==='awaiting_deposit')a.push('capture_deposit','deposit_failed');if(['expired','cancelled'].includes(b.status)&&b.expiresAt&&!b.depositCaptured)a.push('capture_deposit');if(b.calendarOperation)a.push('calendar_success','calendar_failed');if(b.status==='confirmed'&&f.balanceCents>0){if(!b.balanceInvoiced)a.push('invoice_balance');else if(!b.balanceCaptured)a.push('capture_balance','balance_failed');}if(!ended(b))a.push('cancel');if(f.refundDueCents>0)a.push('refund');return a;}
function scenario(name='overview'){let s=createState(),i=0;const go=(type,id,more={})=>{s=apply(s,{type,bookingId:id,eventId:'seed-'+(++i),...more}).state;};
 const create=(id,customer,resource,start,end,totalCents=120000,depositBps=5000)=>go('create',id,{customer,resource,start:'2027-01-05T'+start+':00Z',end:'2027-01-05T'+end+':00Z',totalCents,depositBps});
 const bill=id=>go('invoice_deposit',id),pay=id=>go('capture_deposit',id),sync=id=>go('calendar_success',id);
 create('RF-001','Alex Morgan','Studio A','10:00','12:00');
 if(name==='happy')return s;
 bill('RF-001');
 if(name==='late'){go('advance',null,{hours:48});return s;}
 pay('RF-001');
 if(name==='retry'||name==='calendar_timeout'){go('calendar_failed','RF-001');if(name==='calendar_timeout')go('advance',null,{hours:Math.ceil((date(s.bookings['RF-001'].start)-date(s.now))/HOUR)});return s;}
 sync('RF-001');
 if(name==='conflict'){create('RF-002','Jordan Ellis','Studio A','11:00','13:00',85000);bill('RF-002');return s;}
 requireRule(name==='overview','Unknown scenario.');
 create('RF-002','Jordan Ellis','Studio B','09:00','11:00',85000);bill('RF-002');pay('RF-002');sync('RF-002');go('invoice_balance','RF-002');go('capture_balance','RF-002');
 create('RF-003','Casey Reed','Workshop C','13:00','15:00',60000);bill('RF-003');pay('RF-003');go('calendar_failed','RF-003');
 create('RF-004','Taylor Brooks','Studio A','11:00','13:00',90000);bill('RF-004');pay('RF-004');
 create('RF-005','Riley Stone','Studio B','13:00','16:00',150000);bill('RF-005');
 return s;
}
return {createState,apply,financials,report,actions,scenario,RESOURCES};
});
