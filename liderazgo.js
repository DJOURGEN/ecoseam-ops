(function(){
'use strict';
const LS='seamx_liderazgo_borradores_v1';
const CRITERIOS=["Realiza o verifica la charla previa al trabajo.","Lidera y acompaña a su personal en la elaboración del IPERC continuo, brindando recomendaciones.","Verifica que el IPERC, PETS y permisos aplicables estén vigentes y correspondan a la tarea.","Confirma que el personal conoce los riesgos y controles críticos.","Verifica las competencias, autorizaciones y condiciones del personal asignado.","Confirma que los equipos, herramientas y EPP sean los adecuados y estén en condiciones seguras.","Verifica que la delimitación del área esté completa y el control de accesos.","Verifica que ninguna persona esté expuesta a una línea de fuego.","Distribuye funciones y responsabilidades antes de iniciar.","Comprueba que la secuencia de trabajo esté definida y sea comprendida por el equipo.","Mantiene comunicación efectiva con el personal durante la ejecución.","Interviene oportunamente ante actos o condiciones inseguras.","Detiene la actividad cuando identifica un riesgo no controlado.","No presiona al personal para acelerar trabajos omitiendo controles.","Se reforzó y empoderó a los trabajadores para detener trabajos inseguros.","Verifica nuevamente los riesgos cuando cambian las condiciones de trabajo.","Promueve el reporte de incidentes, cuasi accidentes y condiciones inseguras.","Corrige las desviaciones y evita normalizar prácticas inseguras."];
const PRIORITARIOS=[3,4,7,12,13,15];
let records=[],editing=null;
let remote=[],remoteOwner=null,busy=false;
function local(){try{return JSON.parse(localStorage.getItem(LS)||'[]')}catch(e){return []}}
function mine(r){return r.evaluator_login ? r.evaluator_login===APP.user?.login : String(r.evaluator||'').trim().toLowerCase()===String(APP.user?.name||'').trim().toLowerCase();}
function get(){
 const localRows=local().filter(r=>isEvaluator()?mine(r):String(r.supervisor_id)===String(APP.user?.id));
 const shared=remoteOwner===APP.user?.id?remote:[];
 const synced=new Set(shared.filter(r=>mine(r)).map(r=>r.clientId));
 return [...shared,...localRows.filter(r=>!synced.has(r.id))];
}
function status(msg){const el=read('lead-sync-state');if(el)el.textContent=msg;}
async function authorized(){
 const client=window.seamxSignatureDb;if(!client||!APP.user?.id)return null;
 const {data,error}=await client.auth.getUser();if(error||!data?.user?.id)return null;
 const p=await client.from('usuarios').select('id,auth_user_id,activo').eq('id',APP.user.id).eq('activo',true).maybeSingle();
 return !p.error&&p.data?.auth_user_id===data.user.id?client:null;
}
function mapped(r){const key=String(r.origen_cliente_key||''),clientId=key.includes(':')?key.slice(key.indexOf(':')+1):null,c=r.compromisos?.[0]||{};
 return {id:'db-'+r.id,dbId:r.id,clientId,supervisor_id:r.supervisor_id,supervisor:r.supervisor_nombre,evaluator:r.evaluador_nombre,evaluator_login:r.evaluador_login,fecha:r.fecha,area:r.area,actividad:r.actividad,guardia:r.guardia,answers:Array.isArray(r.respuestas)?r.respuestas:[],points:Number(r.puntaje_obtenido),max:Number(r.puntaje_maximo),pct:Number(r.porcentaje)||0,crit:!!r.riesgo_critico,strengths:r.fortalezas,improve:r.oportunidades,commitment:c.texto,owner:c.responsable,due:c.fecha,next:r.fecha_proxima,verified:!!c.verificado,formato:r.fase,created:r.created_at};}
async function syncHistory(){
 if(busy||!APP.user?.id)return;
 busy=true;const userId=APP.user.id;
 try{
 const client=await authorized();
 if(!client){status('Historial centralizado: habilita tu sesión en el panel de firmas. Los borradores se conservan en este equipo.');return;}
 let result=await client.functions.invoke('seamx-liderazgo-sync',{body:{op:'list'}});
 if(result.error||!result.data?.ok)throw Error('No se pudo consultar Supabase');
 if(APP.user?.id!==userId)return;
 remoteOwner=userId;remote=(result.data.rows||[]).map(mapped);
 let pending=0,uploaded=0;
 if(isEvaluator()){
 const keys=new Set(remote.filter(mine).map(r=>r.clientId));
 for(const r of local().filter(mine)){
 if(keys.has(r.id))continue;
 const save=await client.functions.invoke('seamx-liderazgo-sync',{body:{...r,op:'save',formato:r.formato||'Formato histórico (criterios originales)'}});
 if(save.error||!save.data?.ok)pending++;else uploaded++;
 }
 if(uploaded){result=await client.functions.invoke('seamx-liderazgo-sync',{body:{op:'list'}});if(!result.error&&result.data?.ok&&APP.user?.id===userId)remote=result.data.rows.map(mapped);}
 }
 status('Supabase: '+remote.length+' evaluaciones compartidas'+(pending?' · '+pending+' borradores pendientes de sincronizar':''));
 if(APP.currentView==='liderazgo')window.seamxLeadRender?.();else if(APP.currentView==='opsdashboard')window.seamxLeadDashboard?.();
 }catch(e){status('Sin conexión al historial centralizado. Se conservan los borradores.');console.warn('Liderazgo:',e.message);}
 finally{busy=false;}
}
window.seamxLeadSync=syncHistory;
window.addEventListener('online',syncHistory);
setInterval(()=>{if(['liderazgo','opsdashboard'].includes(APP.currentView))syncHistory();},30000);
function persist(){try{localStorage.setItem(LS,JSON.stringify([...local().filter(r=>!mine(r)),...records.filter(r=>!r.dbId&&mine(r))]));return true}catch(e){alert('No se pudo guardar el registro localmente.');return false}}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function read(id){return document.getElementById(id)}
function val(id){return read(id)?.value?.trim()||''}
function isEvaluator(){return ['admin','gerencia','jefatura'].includes(APP.user?.role)}
function date(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function supervisorOptions(users){users=users||APP.data?.usuarios||[];users=users.filter(u=>{const role=String(u.rol||u.role||'').toLowerCase();return (role==='supervisor'||role==='supervisor_hse')&&(u.activo===true||u.activo===1||u.activo==='true'||u.activo==='t'||u.activo==null)});return users.map(u=>{const name=[u.nombre,u.apellido].filter(Boolean).join(' ')||u.name||u.login;return '<option value="'+esc(u.id)+'" data-name="'+esc(name)+'">'+esc(name)+'</option>'}).join('')}
async function setup(){
 const select=read('lead-supervisor');if(!select)return;
 ['lead-next','lead-evaluator-signature','lead-supervisor-signature'].forEach(id=>read(id)?.closest('label')?.remove());
 const retained=select.value;
 select.disabled=true;select.innerHTML='<option value="">Consultando supervisores…</option>';
 let users=(APP.data?.usuarios||[]).filter(u=>['supervisor','supervisor_hse'].includes(String(u.rol||u.role||'').toLowerCase()));
 try{
  const {data,error}=await db.from('usuarios').select('id,login,nombre,apellido,rol,activo').in('rol',['supervisor','supervisor_hse']).order('nombre',{ascending:true});
  if(error)throw error;
  if(Array.isArray(data))users=data;
 }catch(error){console.error('SEAMX Liderazgo: no se pudo consultar supervisores',error);}
 const active=users.filter(u=>u.activo!==false&&u.activo!==0&&u.activo!=='false'&&u.activo!=='f').sort((a,b)=>String(a.nombre||'').localeCompare(String(b.nombre||''),'es'));
 select.innerHTML='<option value="">Seleccionar supervisor</option>'+supervisorOptions(active);
 select.disabled=active.length===0;
 const role=APP.user?.role;
 // La lista debe permitir seleccionar cualquiera de los supervisores activos a perfiles evaluadores.
 if(isEvaluator() && active.length)select.disabled=false;
 const userOnly=role==='supervisor'||role==='supervisor_hse';
 if(retained&&Array.from(select.options).some(o=>o.value===retained))select.value=retained;
 if(!active.length){select.innerHTML='<option value="">No se encontraron supervisores activos</option>';select.disabled=true;select.title='Verifica el acceso al listado de usuarios';}
 const hint=read('lead-supervisor-status');if(hint)hint.textContent=active.length?active.length+' supervisores activos disponibles':'No se pudieron cargar supervisores activos';
 if(!val('lead-date'))read('lead-date').value=date();
 read('lead-evaluator').textContent=APP.user?.name||APP.user?.nombre||APP.user?.login||'';
 read('lead-form').style.display=isEvaluator()?'block':'none';
 const tabs=document.querySelector('.lead-tabs');if(tabs)tabs.style.display=isEvaluator()?'flex':'none';
 const report=read('lead-report-tab');if(report&&!isEvaluator()){read('lead-eval-tab').hidden=true;report.hidden=false}
 const sTable=read('lead-supervisors')?.closest('.table-wrap');if(sTable)sTable.style.display=userOnly?'none':'';
 const recordList=read('lead-records')?.closest('.table-wrap');if(recordList)recordList.style.display=userOnly?'none':'';
 const privateIndicator=read('lead-private-indicator');if(privateIndicator)privateIndicator.style.display=userOnly?'block':'none';
 read('lead-access').style.display=isEvaluator()?'none':'block';if(!isEvaluator())read('lead-access').textContent='Resultados y retroalimentación de tu evaluación. Se muestran tus evaluaciones autorizadas y sincronizadas.';
 if(!read('lead-criteria').children.length)read('lead-criteria').innerHTML=CRITERIOS.map((x,i)=>{
 const radios=['2','1','0','NA'].map(v=>'<label title="'+({2:'Cumple',1:'Cumple parcialmente',0:'No cumple',NA:'No aplica'}[v])+'"><input type="radio" name="lead-q'+i+'" value="'+v+'" onchange="seamxLeadScore()">'+(v==='NA'?'N/A':v)+'</label>').join('');
 return '<div class="lead-criterion" role="row"><span class="lead-n" role="cell">'+(i+1)+'</span><div class="lead-criterion-label" role="cell">'+esc(x)+(PRIORITARIOS.includes(i+1)?'<span class="lead-critical-label">Control prioritario</span>':'')+'</div><div class="lead-options" role="cell">'+radios+'</div><div role="cell"><input class="lead-note" id="lead-note-'+i+'" aria-label="Observación o evidencia del criterio '+(i+1)+'" placeholder="Observaciones / evidencia (obligatoria para 0, 1 o N/A)"></div></div>';
 }).join('');
 if(!read('lead-sync-state')){const e=document.createElement('p');e.id='lead-sync-state';e.setAttribute('role','status');e.style.cssText='padding:10px;background:#eef6f0;color:#245237;font-size:12px';read('lead-kpis')?.before(e);}
 seamxLeadScore();seamxLeadRender();
 window.seamxLiderazgoFirmasRefresh?.();await syncHistory();
}
function scoreInfo(){
 const answers=CRITERIOS.map((_,i)=>{const el=document.querySelector('input[name="lead-q'+i+'"]:checked');return el?{v:el.value,note:val('lead-note-'+i)}:null});
 const applied=answers.filter(a=>a&&a.v!=='NA'), points=applied.reduce((n,a)=>n+Number(a.v),0),max=applied.length*2;
 const pct=max?100*points/max:null;
 const gaps=answers.filter(a=>a&&(a.v==='0'||a.v==='1'||a.v==='NA')&&!a.note);
 return{answers,points,max,pct,gaps};
}
window.seamxLeadScore=function(){const p=scoreInfo(),out=read('lead-score');if(out)out.textContent=p.pct===null?'Sin puntuación':p.points+' / '+p.max+' · '+p.pct.toFixed(1)+'%';const state=read('lead-level');if(state)state.textContent=p.pct===null?'Pendiente':p.pct>=90?'Satisfactorio':p.pct>=80?'Con oportunidades de mejora':'Requiere plan de mejora'};
window.seamxLeadSave=async function(){
 if(!isEvaluator())return alert('Solo Gerencia, Jefatura y Administración pueden realizar evaluaciones.');
 const supervisor=read('lead-supervisor'),id=supervisor.value,name=supervisor.selectedOptions[0]?.dataset.name||'';
 const p=scoreInfo();
 if(!id||!val('lead-date')||!val('lead-activity')||!val('lead-area'))return alert('Indica supervisor, fecha, actividad y área.');
 if(p.answers.some(a=>a===null))return alert('Califica los 18 criterios. Utiliza N/A cuando no aplique.');
 if(!p.max)return alert('Debe existir al menos un criterio aplicable.');
 if(p.gaps.length)return alert('Justifica cada criterio con 0, 1 o N/A.');
 
 const newRec={formato:'HSE.FO.CMA.129 v.01',evaluator_login:APP.user.login,firma_evaluador:'',firma_supervisor:'',id:editing||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),supervisor_id:id,supervisor:name,evaluator:APP.user?.name||APP.user?.nombre||APP.user?.login||'',fecha:val('lead-date'),area:val('lead-area'),actividad:val('lead-activity'),guardia:val('lead-shift'),fase:'Evaluación de campo',answers:p.answers,points:p.points,max:p.max,pct:p.pct,crit:false,action:'',strengths:val('lead-strengths'),improve:val('lead-improve'),commitment:val('lead-commitment'),owner:val('lead-owner'),due:val('lead-due'),next:'',verified:false,created:new Date().toISOString()};
 records=get().filter(r=>r.id!==newRec.id);records.push(newRec);
 if(!persist())return;
 editing=null;read('lead-form').querySelectorAll('input:not([type=radio]):not([type=checkbox]), textarea').forEach(el=>{if(el.id!=='lead-evaluator')el.value=''});read('lead-form').querySelectorAll('input[type=radio],input[type=checkbox]').forEach(el=>el.checked=false);read('lead-criteria').querySelectorAll('.lead-note').forEach(n=>n.value='');
 read('lead-date').value=date();read('lead-supervisor').value='';seamxLeadScore();seamxLeadRender();
 await syncHistory();
 const saved=remoteOwner===APP.user?.id&&remote.some(r=>mine(r)&&r.clientId===newRec.id);
 alert(saved?'Evaluación guardada en Supabase. La firma es un proceso posterior.':'Borrador protegido en este equipo. Habilita tu sesión del panel de firmas para sincronizarlo.');

};


window.seamxLeadRequestSignature=async function(id){
 if(!isEvaluator())return alert('Solo Administración, Gerencia y Jefatura pueden solicitar firmas.');
 const r=get().find(x=>String(x.id)===String(id));
 if(!r)return alert('La evaluación no está disponible en este dispositivo.');
 const session=await window.seamxSignatureDb.auth.getUser();
 if(session.error||!session.data?.user?.id)
    return alert('Primero verifica tu cuenta con la contraseña nueva de Supabase Auth en el panel de firmas.');
 const owner=await window.seamxSignatureDb.from('usuarios').select('id,login,rol,activo').eq('auth_user_id',session.data.user.id).eq('activo',true).maybeSingle();
 if(owner.error||owner.data?.id!==APP.user?.id||!['admin','gerencia','jefatura'].includes(owner.data?.rol))
    return alert('La cuenta autenticada no coincide con quien inició sesión.');
 if(!confirm('¿Enviar esta evaluación al supervisor para que la revise y firme personalmente?'))return;
 if(r.dbId&&(!mine(r)||!r.clientId))return alert('La solicitud debe emitirla el evaluador original.');
 const payload={id:r.clientId||r.id,supervisor_id:r.supervisor_id,fecha:r.fecha,area:r.area,
    actividad:r.actividad,guardia:r.guardia||'',answers:r.answers,
    strengths:r.strengths||'',improve:r.improve||'',commitment:r.commitment||'',
    owner:r.owner||'',due:r.due||'',next:r.next||''};
 const result=await window.seamxSignatureDb.functions.invoke('seamx-liderazgo-sync',{body:payload});
 if(result.error||!result.data?.ok)
    return alert('No se pudo enviar la evaluación. '+(result.data?.error||result.error?.message||'Intenta nuevamente.'));
 alert('Solicitud enviada. El supervisor podrá firmarla con su cuenta de Supabase Auth.');
 window.seamxLiderazgoFirmasRefresh?.();
};
window.seamxLeadView=function(id){
 const r=get().find(x=>String(x.id)===String(id));if(!r)return alert('Evaluación no encontrada');
 const lines=['Formato: '+(r.formato||'Histórico; criterios originales'),'Supervisor: '+r.supervisor,'Fecha: '+r.fecha,'Área: '+r.area,'Actividad: '+r.actividad,'Resultado: '+Number(r.pct).toFixed(1)+'%','Fortalezas: '+(r.strengths||'—'),'Oportunidades: '+(r.improve||'—'),'Compromiso: '+(r.commitment||'—')];
 (r.answers||[]).forEach((a,i)=>lines.push((i+1)+'. '+(r.formato==='HSE.FO.CMA.129 v.01'?CRITERIOS[i]:'Criterio original '+(i+1))+' — '+(a?.v||'—')+(a?.note?' | '+a.note:'')));
 const dlg=document.getElementById('seamx-lead-detail')||document.createElement('dialog');dlg.id='seamx-lead-detail';dlg.style.cssText='max-width:min(900px,92vw);max-height:86vh;overflow:auto;padding:22px;border:1px solid #8caf9b;background:#fff;color:#17432d';if(!dlg.parentNode)document.body.appendChild(dlg);
 dlg.innerHTML='<h2>Evaluación de liderazgo</h2><pre style="white-space:pre-wrap;font:13px/1.6 system-ui">'+esc(lines.join('\n'))+'</pre><button type="button">Cerrar</button>';dlg.querySelector('button').onclick=()=>dlg.close();if(r.formato==='HSE.FO.CMA.129 v.01'){const b=document.createElement('button');b.type='button';b.textContent='Imprimir / Guardar PDF';b.onclick=()=>window.seamxLeadPrint(r.id);dlg.append(' ',b);}dlg.showModal();
};
window.seamxLeadEdit=function(id){
 if(!isEvaluator())return alert('Solo Gerencia, Jefatura y Administración pueden editar');
 const r=get().find(x=>String(x.id)===String(id));if(!r)return alert('Evaluación no encontrada');
 if(r.dbId)return alert('Registro centralizado: edición bloqueada para conservar la trazabilidad.');
 editing=r.id;
 const fields={'lead-date':r.fecha,'lead-area':r.area,'lead-activity':r.actividad,'lead-shift':r.guardia,'lead-strengths':r.strengths,'lead-improve':r.improve,'lead-commitment':r.commitment,'lead-owner':r.owner,'lead-due':r.due,'lead-next':r.next,'lead-evaluator-signature':r.firma_evaluador,'lead-supervisor-signature':r.firma_supervisor};
 Object.entries(fields).forEach(([k,v])=>{const el=read(k);if(el)el.value=v||''});
 const sup=read('lead-supervisor');if(sup)sup.value=String(r.supervisor_id);
 (r.answers||[]).forEach((a,i)=>{const radio=document.querySelector('input[name="lead-q'+i+'"][value="'+a.v+'"]');if(radio)radio.checked=true;const note=read('lead-note-'+i);if(note)note.value=a.note||''});
 read('lead-eval-tab').hidden=false;read('lead-report-tab').hidden=true;seamxLeadScore();read('lead-eval-tab').scrollIntoView({behavior:'smooth'});
};

window.seamxLeadDelete=async function(id){
 if(!isEvaluator())return alert('No tienes permiso para eliminar evaluaciones.');
 const r=get().find(x=>String(x.id)===String(id));if(!r)return alert('No se encontró la evaluación.');
 if(!confirm('¿Eliminar la evaluación de '+r.supervisor+' del '+r.fecha+'? Esta acción es definitiva y elimina también la solicitud de firma asociada.'))return;
 if(busy)return alert('Hay una sincronización en curso. Intenta nuevamente.');
 if(r.dbId){
   busy=true;
   try{
     const client=await authorized();if(!client)return alert('Habilita tu sesión en el panel de firmas para eliminar.');
     const result=await client.functions.invoke('seamx-liderazgo-sync',{body:{op:'delete',evaluacion_id:r.dbId}});
     if(result.error||!result.data?.ok)throw Error('No se pudo eliminar el registro centralizado.');
     const remaining=local().filter(x=>!(x.id===r.clientId&&x.evaluator_login===r.evaluator_login));
     localStorage.setItem(LS,JSON.stringify(remaining));
     remote=remote.filter(x=>String(x.dbId)!==String(r.dbId));
     records=get();
   }catch(e){alert(e.message);return;}finally{busy=false;}
 }else{
   records=get().filter(x=>String(x.id)!==String(id));
   if(!persist())return;
 }
 if(editing===id)editing=null;
 seamxLeadRender();
 if(r.dbId)await syncHistory();
};
window.seamxLeadVerify=function(id){if(!isEvaluator())return;const x=records.find(r=>r.id===id);if(!x)return;if(x.dbId)return alert('La verificación centralizada aún no está habilitada.');if(!x.commitment)return alert('No existe compromiso asociado.');if(!confirm('¿Se verificó la implementación efectiva del compromiso en campo?'))return;x.verified=true;x.verifiedAt=new Date().toISOString();persist();seamxLeadRender()};
function grouped(){const map={};records.forEach(r=>{const n=r.supervisor||'Sin identificar';(map[n]??=[]).push(r)});return Object.entries(map).sort((a,b)=>a[0].localeCompare(b[0]))}
window.seamxLeadRender=function(){
 records=get();
 const tbl=read('lead-supervisors');if(!tbl)return;
 const visible=isEvaluator()?records:records.filter(r=>String(r.supervisor_id)===String(APP.user?.id));
 const source=records;records=visible;
 const n=records.length,pending=records.filter(r=>r.commitment&&!r.verified).length,critical=records.filter(r=>r.crit&&!r.verified).length,avg=n?records.reduce((t,r)=>t+Number(r.pct||0),0)/n:null;
 read('lead-kpis').innerHTML=[['Evaluaciones',n],['Promedio',avg===null?'—':avg.toFixed(1)+'%'],['Compromisos pendientes',pending],['Críticos sin verificar',critical]].map(([l,v])=>'<div class="lead-kpi"><small>'+l+'</small><b>'+v+'</b></div>').join('');
 tbl.innerHTML=grouped().map(([name,a])=>{a.sort((x,y)=>x.fecha.localeCompare(y.fecha));const first=a[0],last=a[a.length-1],improvement=last.pct-first.pct,pending=a.filter(x=>x.commitment&&!x.verified).length,cr=a.filter(x=>x.crit&&!x.verified).length;return '<tr><td>'+esc(name)+'</td><td>'+a.length+'</td><td>'+last.pct.toFixed(1)+'%</td><td>'+(a.length>1?(improvement>=0?'+':'')+improvement.toFixed(1)+' pp':'—')+'</td><td>'+pending+'</td><td>'+cr+'</td></tr>'}).join('')||'<tr><td colspan="6">No hay evaluaciones disponibles. Revisa el estado de sincronización.</td></tr>';
 read('lead-records').innerHTML=records.slice().sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(r=>'<tr><td>'+esc(r.fecha)+'</td><td>'+esc(r.supervisor)+'</td><td>'+r.pct.toFixed(1)+'%</td><td>'+esc(r.commitment||'—')+'</td><td>'+(r.verified?'Verificado':r.commitment&&isEvaluator()?'<button class="lead-btn-alt" onclick="seamxLeadVerify(\''+esc(r.id)+'\')">Verificar en campo</button>':'—')+' <button class="lead-btn-alt" onclick="seamxLeadView(\''+esc(r.id)+'\')">Ver</button> '+(isEvaluator()?'<button class="lead-btn-alt" onclick="seamxLeadEdit(\''+esc(r.id)+'\')">Editar</button>':'')+(isEvaluator()?'<button class="lead-btn-alt" style="color:#a83232" onclick="seamxLeadDelete(\''+esc(r.id)+'\')">Eliminar</button>':'')+'</td></tr>').join('')||'<tr><td colspan="5">Sin registros</td></tr>';
 if(isEvaluator()){
   read('lead-records')?.querySelectorAll('tr').forEach((tr,i)=>{
     const r=records.slice().sort((a,b)=>b.fecha.localeCompare(a.fecha))[i];
     if(!r)return;
     const btn=document.createElement('button');btn.type='button';btn.className='lead-btn-alt';
     btn.textContent='Solicitar firma';
     btn.addEventListener('click',()=>window.seamxLeadRequestSignature(r.id));
     tr.lastElementChild?.append(' ',btn);
   });
 }
 records=source;
 if(APP.currentView === 'opsdashboard')window.seamxLeadDashboard();
};
let dashboardChart = null;
let dashboardUser = null;

function dashboardScore(value){
 if(value === 0 || value === '0')return 0;
 if(value === 1 || value === '1')return 1;
 if(value === 2 || value === '2')return 2;
 return null;
}

window.seamxLeadDashboard = function(){
 const panel = read('lead-dashboard-summary');
 if(!panel)return;

 const user = APP.user;
 const evaluator = isEvaluator();
 const supervisor = ['supervisor','supervisor_hse'].includes(user?.role);
 const select = read('lead-dashboard-supervisor');
 const chartBox = read('lead-dashboard-radar');
 const criteria = read('lead-dashboard-criteria');
 const note = read('lead-dashboard-note');
 const kpis = read('lead-dashboard-values');
 const previous = dashboardUser === user?.id ? select.value : '';
 dashboardUser = user?.id;
 dashboardChart?.destroy();
 dashboardChart = null;

 panel.hidden = !evaluator && !supervisor;
 if(panel.hidden){
  select.replaceChildren();
  criteria.replaceChildren();
  kpis.replaceChildren();
  note.textContent = '';
  chartBox.hidden = true;
  return;
 }

 let evaluations = get();
 if(!Array.isArray(evaluations))evaluations = [];
 evaluations = evaluations.filter(r=>r && (evaluator ||
  (user.id != null && r.supervisor_id != null && String(user.id) === String(r.supervisor_id))));

 read('lead-dashboard-filter').hidden = !evaluator;
 if(evaluator){
  const roster = new Map();
  for(const u of APP.data?.usuarios || []){
   if(u.id == null || !['supervisor','supervisor_hse'].includes(String(u.rol || u.role).toLowerCase()) ||
      [false,0,'false','f'].includes(u.activo))continue;
   const name = [u.nombre,u.apellido].filter(Boolean).join(' ') || u.name || u.login;
   if(name)roster.set('id:'+u.id,name);
  }
  const recordKey = r=>r.supervisor_id != null && r.supervisor_id !== '' ?
   'id:'+r.supervisor_id : 'name:'+(r.supervisor || '');
  for(const r of evaluations){
   const key = recordKey(r);
   if(r.supervisor && !roster.has(key))roster.set(key,r.supervisor);
  }
  const options = [...roster].sort((a,b)=>a[1].localeCompare(b[1],'es'));
  select.replaceChildren(new Option('Todos los supervisores',''),
   ...options.map(([key,name])=>new Option(name,key)));
  if(roster.has(previous))select.value = previous;
  if(select.value)evaluations = evaluations.filter(r=>recordKey(r) === select.value);
 }else{
  select.replaceChildren();
 }

 const count = evaluations.length;
 const average = count ? evaluations.reduce((sum,r)=>sum+Number(r.pct || 0),0)/count : null;
 const indicators = [['Evaluaciones disponibles',count],['Promedio',average === null ? '—' : average.toFixed(1)+'%']];
 if(evaluator)indicators.push(
  ['Compromisos pendientes',evaluations.filter(r=>r.commitment && !r.verified).length],
  ['Críticas sin verificar',evaluations.filter(r=>r.crit && !r.verified).length]);
 kpis.innerHTML = indicators.map(([label,value])=>'<div class="lead-kpi"><small>'+label+'</small><b>'+value+'</b></div>').join('');

 const scores = CRITERIOS.map((_,index)=>{
  const values = evaluations.filter(r=>r.formato==='HSE.FO.CMA.129 v.01').map(r=>dashboardScore(r.answers?.[index]?.v)).filter(v=>v !== null);
  return values.length ? values.reduce((sum,value)=>sum+value,0)/values.length : null;
 });
 const hasScores = scores.some(score=>score !== null);
 chartBox.hidden = !hasScores;
 criteria.replaceChildren();
 if(!hasScores){
  note.textContent = count ? 'Las evaluaciones de esta selección no tienen puntuaciones por criterio.' :
   'No hay evaluaciones de esta selección disponibles.';
  return;
 }
 note.textContent = 'Promedio por criterio en escala de 0 a 2. Excluye N/A. Historial compartido y borradores pendientes.';
 const scoreText = value=>value === null ? 'Sin datos' : value.toLocaleString('es-PE',{maximumFractionDigits:2});
 criteria.innerHTML = CRITERIOS.map((criterion,index)=>
  '<tr><th scope="row">C'+(index+1)+' · '+esc(criterion)+'</th><td>'+scoreText(scores[index])+'</td></tr>').join('');
 const plot = read('lead-dashboard-plot');
 plot.hidden = typeof Chart !== 'function';
 if(plot.hidden)return;
 dashboardChart = new Chart(read('ops-lead-radar'),{
  type:'radar',
  data:{
   labels:CRITERIOS.map((_,index)=>'C'+(index+1)),
   datasets:[{data:scores,borderColor:'#1d673e',backgroundColor:'rgba(29,103,62,.18)',
    borderWidth:2,pointBackgroundColor:'#1d673e',pointRadius:3,pointHitRadius:8,spanGaps:false,
    fill:scores.every(score=>score !== null)}]
  },
  options:{
   responsive:true,maintainAspectRatio:false,animation:false,
   scales:{r:{min:0,max:2,ticks:{stepSize:1},pointLabels:{color:'#294739',font:{size:11}}}},
   plugins:{legend:{display:false},tooltip:{callbacks:{
    title:()=>[],
    label:item=>item.label+' · '+scoreText(item.raw)+' / 2',
    afterLabel:item=>CRITERIOS[item.dataIndex].match(/.{1,40}(?:\s|$)|\S+/g)
   }}}
  }
 });
};
window.addEventListener('storage',event=>{
 if((event.key === LS || event.key === null) && APP.currentView === 'opsdashboard')window.seamxLeadDashboard();
});
window.seamxLeadInit=setup;
function printEvaluation(r){
 const e=esc, fmt=r.formato==='HSE.FO.CMA.129 v.01';
 const header=n=>'<table class="head"><tr><td rowspan="3" class="brand"><img src="'+e(new URL('logo-ecoseam.png',location.href).href)+'" alt="ECOSEAM"></td><th colspan="2">CHECK LIST DE VERIFICACIÓN DE LIDERAZGO Y ACOMPAÑAMIENTO EN CAMPO</th><td rowspan="3" class="client">COMPAÑÍA<br>MINERA<br>ANTAMINA</td></tr><tr><td>Código: HSE.FO.CMA.129</td><td>Versión: 01</td></tr><tr><td>Fecha de Elaboración: 24/10/2026</td><td>Página '+n+' de 2</td></tr></table>';
 const footer='<footer>HSE.FO.CMA.129 v.01 CHECK LIST DE VERIFICACIÓN DE LIDERAZGO Y ACOMPAÑAMIENTO EN CAMPO</footer>';
 const rows=(r.answers||[]).map((a,i)=>'<tr><td class="num">'+(i+1)+'</td><td>'+e(fmt?CRITERIOS[i]:'Criterio original '+(i+1))+'</td><td class="score">'+e(a?.v==='NA'?'N/A':a?.v??'')+'</td><td class="note">'+e(a?.note)+'</td></tr>').join('');
 const block=(label,value)=>'<h3>'+label+'</h3><div class="field">'+e(value)+'</div>';
 const pct=r.pct==null?'—':Number(r.pct).toFixed(1)+' %';
 const html='<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Evaluación de liderazgo</title><style>@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;color:#111;font:11pt Arial,sans-serif;background:white}table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{border:1px solid #222;padding:4px;overflow-wrap:anywhere;vertical-align:middle}.head{font-size:8pt;margin-bottom:5mm}.head th{font-size:9pt}.brand{width:15%;text-align:center}.brand img{width:100%;max-height:20mm;object-fit:contain}.client{width:16%;text-align:center}.meta{margin:2mm 0;font-size:10pt;overflow-wrap:anywhere}.criteria{font-size:9pt}.criteria th,.scale th{background:#92d050;color:#111;text-align:center;print-color-adjust:exact;-webkit-print-color-adjust:exact}.criteria td{padding:2px 4px}.num,.score{text-align:center}.note,.field{white-space:pre-wrap;overflow-wrap:anywhere}.sheet{min-height:272mm;display:flex;flex-direction:column}.sheet+.sheet{break-before:page}footer{font-size:7pt;margin-top:auto;padding-top:5mm}h3{font-size:11pt;margin:5mm 0 2mm}.field{border:1px solid #222;border-radius:3mm;min-height:20mm;padding:3mm;font-size:10pt}.scale{font-size:10pt;margin-top:2mm}.scale td:first-child{text-align:center;width:12%}.identity{margin-top:6mm;font-size:10pt;overflow-wrap:anywhere}tr,.field{break-inside:avoid}thead{display:table-header-group}@media print{body{background:white}}</style></head><body><section class="sheet">'+header(1)+'<p class="meta"><b>Actividad:</b> '+e(r.actividad)+'<br><b>Fecha:</b> '+e(r.fecha)+' · <b>Área:</b> '+e(r.area)+' · <b>Guardia:</b> '+e(r.guardia)+'</p><p class="meta"><b>Objetivo:</b> Evaluar el liderazgo visible, la conducta preventiva y la capacidad del supervisor para garantizar que las actividades se desarrollen bajo condiciones seguras.</p><table class="criteria"><colgroup><col style="width:5%"><col style="width:55%"><col style="width:12%"><col style="width:28%"></colgroup><thead><tr><th>N.°</th><th>Criterio de verificación</th><th>Puntaje</th><th>Observaciones / evidencia</th></tr></thead><tbody>'+rows+'</tbody></table>'+footer+'</section><section class="sheet">'+header(2)+'<p><b>Resultado:</b> '+e(r.points)+' / '+e(r.max)+' = '+e(pct)+'</p>'+block('Fortalezas observadas:',r.strengths)+block('Oportunidades de mejora identificadas:',r.improve)+block('Compromisos del jefe del área:',r.commitment)+'<h3>Escala de evaluación:</h3><table class="scale"><colgroup><col style="width:12%"><col></colgroup><tr><th>Valor</th><th>Criterio</th></tr><tr><td>2</td><td>Cumple: el requisito se encuentra implementado y se verifica en campo.</td></tr><tr><td>1</td><td>Cumple parcialmente: existen brechas que deben corregirse.</td></tr><tr><td>0</td><td>No cumple: el requisito no está implementado o se evidencia incumplimiento.</td></tr><tr><td>N/A</td><td>No aplica: se debe justificar en observaciones.</td></tr></table><div class="identity"><b>Evaluador:</b> '+e(r.evaluator)+'</div><div class="identity"><b>Supervisor evaluado:</b> '+e(r.supervisor)+'</div>'+footer+'</section></body></html>';
 const frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:1px;height:1px;right:0;bottom:0;border:0;opacity:0;pointer-events:none';frame.title='Impresión de evaluación de liderazgo';frame.onload=()=>{const w=frame.contentWindow;w.addEventListener('afterprint',()=>frame.remove(),{once:true});w.focus();w.print();};frame.srcdoc=html;document.body.appendChild(frame);
}
window.seamxLeadPrint=function(id){
 if(id!=null){const r=get().find(x=>String(x.id)===String(id));if(!r)return alert('Evaluación no encontrada');if(r.formato!=='HSE.FO.CMA.129 v.01')return alert('Este registro histórico no corresponde al formato vigente.');return printEvaluation(r);}
 if(!isEvaluator())return;
 const sup=read('lead-supervisor'),p=scoreInfo();
 if(!sup?.value||!val('lead-date')||!val('lead-activity')||!val('lead-area')||p.answers.some(a=>a===null)||!p.max||p.gaps.length)return alert('Completa la evaluación antes de imprimir o selecciona una evaluación guardada en Seguimiento.');
 printEvaluation({...p,formato:'HSE.FO.CMA.129 v.01',supervisor:sup.selectedOptions[0]?.dataset.name||'',evaluator:APP.user?.name||APP.user?.nombre||APP.user?.login||'',fecha:val('lead-date'),actividad:val('lead-activity'),area:val('lead-area'),guardia:val('lead-shift'),strengths:val('lead-strengths'),improve:val('lead-improve'),commitment:val('lead-commitment')});
};
window.seamxLeadExport=function(){if(!isEvaluator())return;const payload=JSON.stringify(get(),null,2),blob=new Blob([payload],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='seamx_evaluaciones_liderazgo_'+date()+'.json';a.click();URL.revokeObjectURL(url)};
})();