
const KEY='symptomEntriesV1';
const $=id=>document.getElementById(id);
let deferredPrompt=null;

function todayISO(){return new Date().toISOString().slice(0,10)}
function nowTime(){return new Date().toTimeString().slice(0,5)}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return []}}
function save(entries){localStorage.setItem(KEY,JSON.stringify(entries))}
function val(id){return $(id).value}
function num(id){return Number($(id).value||0)}

document.querySelectorAll('input[type=range]').forEach(r=>{
  const out=document.querySelector(`output[for="${r.id}"]`);
  const sync=()=>out&&(out.value=r.value);
  r.addEventListener('input',sync); sync();
});

document.querySelectorAll('.tab').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.tab,.panel').forEach(x=>x.classList.remove('active'));
  btn.classList.add('active'); $(btn.dataset.tab).classList.add('active');
  if(btn.dataset.tab==='historial') renderHistory();
  if(btn.dataset.tab==='resumen') renderSummary();
}));

async function compressImage(file){
  if(!file) return '';
  return new Promise((resolve,reject)=>{
    const img=new Image(), reader=new FileReader();
    reader.onload=e=>img.src=e.target.result;
    reader.onerror=reject;
    img.onload=()=>{
      const max=1100, scale=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas');
      c.width=Math.round(img.width*scale); c.height=Math.round(img.height*scale);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      resolve(c.toDataURL('image/jpeg',.7));
    };
    reader.readAsDataURL(file);
  });
}

function collectJoints(){
  return [...document.querySelectorAll('#jointChips input:checked')].map(x=>x.value);
}

function redFlags(e){
  const alerts=[];
  if(e.handSwelling>=7) alerts.push('Inflamación intensa.');
  if(e.handClosure>=7) alerts.push('Limitación marcada para cerrar la mano.');
  if(e.infection==='intenso') alerts.push('Malestar o infección intensa.');
  if(e.handPain>=8) alerts.push('Dolor articular muy alto.');
  return alerts;
}

$('entryForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  const photo=await compressImage($('photo').files[0]);
  const entry={
    id: Date.now(),
    date:val('date'),time:val('time'),
    sleepHours:num('sleepHours'),sleepQuality:num('sleepQuality'),
    fatigue:num('fatigue'),musclePain:num('musclePain'),bodyStiffness:num('bodyStiffness'),cardio:num('cardio'),
    handSwelling:num('handSwelling'),handPain:num('handPain'),handClosure:num('handClosure'),
    morningStiffness:val('morningStiffness'),joints:collectJoints(),jointNotes:val('jointNotes'),
    peeling:num('peeling'),itch:num('itch'),photo,
    trainingType:val('trainingType'),trainingMinutes:num('trainingMinutes'),rpe:num('rpe'),
    stress:num('stress'),sunMinutes:num('sunMinutes'),infection:val('infection'),
    meds:val('meds'),notes:val('notes')
  };
  let entries=load();
  const existing=entries.findIndex(x=>x.date===entry.date);
  if(existing>=0 && !confirm('Ya existe un registro para esa fecha. ¿Quieres sustituirlo?')) return;
  if(existing>=0) entries.splice(existing,1);
  entries.push(entry); entries.sort((a,b)=>a.date.localeCompare(b.date));
  save(entries);
  const flags=redFlags(entry);
  $('alertBox').textContent=flags.length ? 'Atención: '+flags.join(' ')+' Si aparece calor intenso, enrojecimiento, fiebre o pérdida importante de movilidad, consulta.' : 'Registro guardado.';
  $('alertBox').classList.remove('hidden');
  setTimeout(()=>$('alertBox').classList.add('hidden'),6000);
});

$('resetBtn').addEventListener('click',resetForm);
function resetForm(){
  $('entryForm').reset(); $('date').value=todayISO(); $('time').value=nowTime();
  document.querySelectorAll('input[type=range]').forEach(r=>{r.dispatchEvent(new Event('input'))});
}

function renderHistory(){
  const filter=val('searchDate');
  const list=load().filter(e=>!filter||e.date===filter).sort((a,b)=>b.date.localeCompare(a.date));
  $('historyList').innerHTML=list.length?'':'<div class="card">Aún no hay registros.</div>';
  list.forEach(e=>{
    const div=document.createElement('div'); div.className='history-item';
    div.innerHTML=`
      <div class="history-head"><strong>${e.date} ${e.time||''}</strong><span>${e.joints?.join(', ')||'Sin articulaciones marcadas'}</span></div>
      <div class="badges">
        <span class="badge">Inflamación ${e.handSwelling}/10</span>
        <span class="badge">Dolor ${e.handPain}/10</span>
        <span class="badge">Fatiga ${e.fatigue}/10</span>
        <span class="badge">Descamación ${e.peeling}/3</span>
        <span class="badge">Sueño ${e.sleepQuality}/10</span>
      </div>
      ${e.jointNotes?`<p><b>Articulaciones:</b> ${escapeHtml(e.jointNotes)}</p>`:''}
      ${e.notes?`<p><b>Notas:</b> ${escapeHtml(e.notes)}</p>`:''}
      ${e.photo?`<img class="history-photo" src="${e.photo}" alt="Foto de manos">`:''}
      <div class="history-actions"><button class="secondary" data-edit="${e.id}">Editar</button><button class="danger" data-del="${e.id}">Eliminar</button></div>`;
    $('historyList').appendChild(div);
  });
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>deleteEntry(Number(b.dataset.del)));
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editEntry(Number(b.dataset.edit)));
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function deleteEntry(id){if(confirm('¿Eliminar este registro?')){save(load().filter(e=>e.id!==id));renderHistory()}}
function editEntry(id){
  const e=load().find(x=>x.id===id); if(!e)return;
  Object.entries(e).forEach(([k,v])=>{if($(k)&&k!=='photo'&&!Array.isArray(v))$(k).value=v});
  document.querySelectorAll('#jointChips input').forEach(x=>x.checked=(e.joints||[]).includes(x.value));
  document.querySelectorAll('input[type=range]').forEach(r=>r.dispatchEvent(new Event('input')));
  document.querySelector('[data-tab="registro"]').click();
}
$('searchDate').addEventListener('change',renderHistory);
$('clearFilter').addEventListener('click',()=>{$('searchDate').value='';renderHistory()});

function renderSummary(){
  const cutoff=new Date(); cutoff.setDate(cutoff.getDate()-29);
  const entries=load().filter(e=>new Date(e.date)>=cutoff).sort((a,b)=>a.date.localeCompare(b.date));
  const avg=(k)=>entries.length?(entries.reduce((s,e)=>s+Number(e[k]||0),0)/entries.length).toFixed(1):'—';
  const inflDays=entries.filter(e=>e.handSwelling>0).length;
  $('stats').innerHTML=`
    <div class="stat"><strong>${entries.length}</strong>Días registrados</div>
    <div class="stat"><strong>${inflDays}</strong>Días con inflamación</div>
    <div class="stat"><strong>${avg('handSwelling')}</strong>Inflamación media</div>
    <div class="stat"><strong>${avg('fatigue')}</strong>Fatiga media</div>
    <div class="stat"><strong>${avg('sleepQuality')}</strong>Sueño medio</div>
    <div class="stat"><strong>${entries.filter(e=>e.peeling>0).length}</strong>Días con descamación</div>`;
  drawChart(entries);
}
function drawChart(entries){
  const c=$('chart'), ctx=c.getContext('2d'), dpr=window.devicePixelRatio||1;
  const w=c.clientWidth||700,h=220;c.width=w*dpr;c.height=h*dpr;ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,w,h);ctx.strokeStyle='#d1d5db';ctx.lineWidth=1;
  for(let i=0;i<=5;i++){const y=20+i*(h-40)/5;ctx.beginPath();ctx.moveTo(35,y);ctx.lineTo(w-10,y);ctx.stroke()}
  if(!entries.length){ctx.fillStyle='#6b7280';ctx.fillText('Sin datos',w/2-20,h/2);return}
  const plot=(key,dash=[])=>{
    ctx.setLineDash(dash);ctx.strokeStyle='#111827';ctx.lineWidth=2;ctx.beginPath();
    entries.forEach((e,i)=>{const x=35+i*(w-50)/Math.max(1,entries.length-1);const y=h-20-(Number(e[key]||0)/10)*(h-40);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
    ctx.stroke();ctx.setLineDash([]);
  };
  plot('handSwelling',[]); plot('fatigue',[5,4]);
  ctx.fillStyle='#111827';ctx.fillText('Inflamación',40,14);ctx.fillText('Fatiga (discontinua)',130,14);
}

$('exportCsv').onclick=()=>{
  const entries=load(); if(!entries.length)return alert('No hay datos.');
  const cols=['date','time','sleepHours','sleepQuality','fatigue','musclePain','bodyStiffness','cardio','handSwelling','handPain','handClosure','morningStiffness','joints','jointNotes','peeling','itch','trainingType','trainingMinutes','rpe','stress','sunMinutes','infection','meds','notes'];
  const esc=v=>`"${String(Array.isArray(v)?v.join('|'):(v??'')).replaceAll('"','""')}"`;
  const csv=[cols.join(','),...entries.map(e=>cols.map(k=>esc(e[k])).join(','))].join('\n');
  downloadBlob(csv,'seguimiento_sintomas.csv','text/csv;charset=utf-8');
};
$('exportJson').onclick=()=>downloadBlob(JSON.stringify(load(),null,2),'seguimiento_sintomas_backup.json','application/json');
$('importJson').onchange=async ev=>{
  try{
    const data=JSON.parse(await ev.target.files[0].text());
    if(!Array.isArray(data))throw new Error();
    if(confirm('Esto sustituirá los datos actuales. ¿Continuar?')){save(data);renderSummary();alert('Datos importados.')}
  }catch{alert('Archivo JSON no válido.')}
};
$('deleteAll').onclick=()=>{if(confirm('¿Borrar todos los registros? Esta acción no se puede deshacer.')){localStorage.removeItem(KEY);renderSummary()}};
function downloadBlob(content,name,type){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)
}

window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('installBtn').classList.remove('hidden')});
$('installBtn').onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();deferredPrompt=null;$('installBtn').classList.add('hidden')}};
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

$('date').value=todayISO();$('time').value=nowTime();
