/* Shape 2.0 DEV — Gestão de alunos / convites / vínculos */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!window.supabase || !window.SHAPE_SUPABASE_URL || !window.SHAPE_SUPABASE_PUBLISHABLE_KEY) return;
  const db = window.supabase.createClient(window.SHAPE_SUPABASE_URL, window.SHAPE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let currentUser = null, accountType = 'free', currentTab = 'students';

  function styles() {
    if ($('shapeStudentStyles')) return;
    const st = document.createElement('style'); st.id='shapeStudentStyles';
    st.textContent = `
      .sm-wrap{display:grid;gap:16px}.sm-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
      .sm-tab{background:#202d3a;color:var(--text);border:1px solid var(--line);padding:9px 13px;border-radius:10px}
      .sm-tab.active{background:#214a3b;border-color:#48e0a0;color:#fff}
      .sm-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--line)}
      .sm-row:last-child{border-bottom:0}.sm-muted{font-size:12px;color:var(--muted)}
      .sm-form{display:grid;grid-template-columns:1.3fr 1fr auto;gap:10px;align-items:end}
      .sm-form label{display:block;font-size:12px;color:var(--muted);margin-bottom:6px}
      .sm-pill{display:inline-block;border:1px solid var(--line);padding:4px 8px;border-radius:30px;color:var(--muted);font-size:11px}
      .sm-empty{padding:24px;text-align:center;border:1px dashed var(--line);border-radius:12px;color:var(--muted)}
      @media(max-width:700px){.sm-form{grid-template-columns:1fr}.sm-row{align-items:flex-start;flex-direction:column}}
    `;
    document.head.appendChild(st);
  }

  function notify(message, isError=false) {
    const toast=$('toast');
    if (toast) { toast.textContent=message; toast.classList.toggle('error',isError); toast.classList.remove('hidden'); setTimeout(()=>toast.classList.add('hidden'),3800); }
    else alert(message);
  }

  async function getUser() {
    const {data}=await db.auth.getSession();
    return data.session?.user || null;
  }

  function addNav() {
    const nav=$('nav');
    if (!nav || $('shapeStudentNav')) return;
    const b=document.createElement('button');
    b.id='shapeStudentNav'; b.type='button';
    b.innerHTML='<span class="ico">♧</span>Gestão de alunos';
    b.addEventListener('click', async e=>{
      e.preventDefault(); e.stopPropagation();
      document.querySelectorAll('#nav button').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      $('pageEyebrow').textContent='ESPAÇO PROFISSIONAL';
      $('pageTitle').textContent='Gestão de alunos';
      currentTab=accountType==='professional'?'students':'professionals';
      await renderManager();
    });
    nav.appendChild(b);
  }

  async function renderManager() {
    const host=$('pageContent');
    if (!host || !$('pageTitle')) return;
    const user=await getUser();
    if (!user) return;
    currentUser=user;
    const {data:acc,error:accErr}=await db.from('shape_account_profiles').select('account_type').eq('user_id',user.id).maybeSingle();
    if (accErr) { host.innerHTML=`<div class="card">${esc(accErr.message)}</div>`; return; }
    accountType=acc?.account_type||'free';
    if (accountType==='professional') await renderProfessionalManager(host);
    else await renderStudentManager(host);
  }

  async function renderProfessionalManager(host) {
    const {data:creds,error:credErr}=await db.from('shape_professional_credentials')
      .select('professional_type,verification_status').eq('user_id',currentUser.id);
    if (credErr) { host.innerHTML=`<div class="card">Não foi possível carregar suas verificações: ${esc(credErr.message)}</div>`; return; }
    const verified=(creds||[]).filter(c=>c.verification_status==='verified').map(c=>c.professional_type);
    const {data:links,error:linkErr}=await db.rpc('shape_get_my_student_links');
    const {data:invites,error:inviteErr}=await db.from('shape_professional_invites')
      .select('id,invite_email,professional_type,status,created_at,expires_at')
      .eq('professional_user_id',currentUser.id).order('created_at',{ascending:false});
    if (linkErr || inviteErr) {
      host.innerHTML=`<div class="card">Não foi possível carregar a gestão: ${esc(linkErr?.message||inviteErr?.message)}</div>`;
      return;
    }
    const active=(links||[]).filter(x=>x.link_status==='active');
    const pending=(invites||[]).filter(x=>x.status==='pending');
    const options=verified.map(t=>`<option value="${t}">${t==='nutritionist'?'Nutricionista':'Treinador'}</option>`).join('');
    host.innerHTML=`
      <div id="shapeStudentManager" class="sm-wrap">
        <div class="card">
          <div class="eyebrow" style="color:#b7a2ff">SHAPE PRO • GESTÃO</div>
          <h2 style="margin:6px 0">Sua carteira de alunos</h2>
          <p class="muted">Convide alunos e acompanhe os vínculos profissionais. Cada categoria depende de verificação oficial individual.</p>
          <div class="grid three" style="margin-top:16px">
            <div class="card"><small class="muted">Alunos ativos</small><div style="font-size:28px;font-weight:800">${active.length}</div></div>
            <div class="card"><small class="muted">Convites pendentes</small><div style="font-size:28px;font-weight:800">${pending.length}</div></div>
            <div class="card"><small class="muted">Categorias liberadas</small><div style="font-size:28px;font-weight:800">${verified.length}/2</div></div>
          </div>
        </div>
        <div class="card">
          <div class="sectionhead" style="margin-top:0"><h2>Convidar aluno</h2></div>
          ${verified.length?`<form id="smInviteForm" class="sm-form">
            <div><label>E-mail do aluno</label><input id="smInviteEmail" type="email" required placeholder="aluno@email.com"></div>
            <div><label>Categoria profissional</label><select id="smInviteType">${options}</select></div>
            <button class="btn" type="submit">Enviar convite</button>
          </form>`:`<div class="sm-empty">Nenhuma categoria está liberada para convites. Complete seu perfil e aguarde a verificação oficial do CRN/CREF.</div>`}
        </div>
        <div class="card">
          <div class="sectionhead" style="margin-top:0"><h2>Alunos vinculados</h2><span class="sm-pill">${active.length} ativos</span></div>
          ${active.length?active.map(x=>`<div class="sm-row"><div><b>${esc(x.student_name||'Aluno')}</b><div class="sm-muted">${esc(x.student_email||'')} • ${x.professional_type==='nutritionist'?'Nutricionista':'Treinador'}</div><div class="sm-muted">Vínculo desde ${new Date(x.linked_at).toLocaleDateString('pt-BR')}</div></div><button class="btn danger small" data-end-link="${x.link_id}">Encerrar vínculo</button></div>`).join(''):`<div class="sm-empty">Seus alunos aparecerão aqui quando aceitarem um convite.</div>`}
        </div>
        <div class="card">
          <div class="sectionhead" style="margin-top:0"><h2>Convites enviados</h2><span class="sm-pill">${pending.length} pendentes</span></div>
          ${(invites||[]).length?(invites||[]).map(x=>`<div class="sm-row"><div><b>${esc(x.invite_email)}</b><div class="sm-muted">${x.professional_type==='nutritionist'?'Nutricionista':'Treinador'} • ${new Date(x.created_at).toLocaleDateString('pt-BR')}</div></div><span class="sm-pill">${({pending:'Pendente',accepted:'Aceito',declined:'Recusado',revoked:'Revogado',expired:'Expirado'})[x.status]||esc(x.status)}</span></div>`).join(''):`<div class="sm-empty">Você ainda não enviou convites.</div>`}
        </div>
      </div>`;
    const form=$('smInviteForm');
    if(form) form.onsubmit=async e=>{
      e.preventDefault();
      const email=$('smInviteEmail').value.trim(),type=$('smInviteType').value;
      const {data,error}=await db.rpc('shape_send_professional_invite',{p_email:email,p_professional_type:type});
      if(error){notify(error.message,true);return;}
      notify('Convite criado. O envio de e-mail automático ainda será conectado; o aluno poderá encontrá-lo ao entrar com esse e-mail.');
      await renderProfessionalManager($('pageContent'));
    };
    host.querySelectorAll('[data-end-link]').forEach(b=>b.onclick=async()=>{
      if(!confirm('Deseja encerrar este vínculo? O histórico será preservado.')) return;
      const {error}=await db.rpc('shape_end_student_link',{p_link_id:b.dataset.endLink,p_reason:'Encerrado pelo profissional'});
      if(error){notify(error.message,true);return;}
      notify('Vínculo encerrado. O histórico foi preservado.');
      await renderProfessionalManager($('pageContent'));
    });
  }

  async function renderStudentManager(host) {
    const {data:invites,error}=await db.from('shape_professional_invites')
      .select('id,professional_user_id,professional_type,invite_email,invite_token,status,created_at,expires_at')
      .eq('status','pending').order('created_at',{ascending:false});
    const {data:links,error:linkErr}=await db.rpc('shape_get_my_professional_links');
    if(error || linkErr) {
      host.innerHTML=`<div class="card">Não foi possível carregar seus convites: ${esc(error?.message||linkErr?.message)}</div>`;
      return;
    }
    const {data:profile}=await db.from('shape_professional_profiles').select('user_id,display_name').in('user_id',(links||[]).map(x=>x.other_user_id));
    const nameById=Object.fromEntries((profile||[]).map(p=>[p.user_id,p.display_name]));
    const active=(links||[]).filter(x=>x.link_status==='active');
    host.innerHTML=`
      <div id="shapeStudentManager" class="sm-wrap">
        <div class="card"><div class="eyebrow" style="color:#b7a2ff">SHAPE • MEUS PROFISSIONAIS</div>
          <h2 style="margin:6px 0">Convites e acompanhamento</h2>
          <p class="muted">Aceite convites de profissionais que tenham enviado o convite para o e-mail da sua conta.</p>
          <div class="grid two" style="margin-top:14px">
            <div class="card"><small class="muted">Profissionais ativos</small><div style="font-size:28px;font-weight:800">${active.length}</div></div>
            <div class="card"><small class="muted">Convites disponíveis</small><div style="font-size:28px;font-weight:800">${(invites||[]).length}</div></div>
          </div>
        </div>
        <div class="card"><div class="sectionhead" style="margin-top:0"><h2>Convites recebidos</h2></div>
          ${(invites||[]).length?(invites||[]).map(x=>`<div class="sm-row"><div><b>${x.professional_type==='nutritionist'?'Nutricionista':'Treinador'}</b><div class="sm-muted">Convite para ${esc(x.invite_email)} • ${new Date(x.created_at).toLocaleDateString('pt-BR')}</div></div><button class="btn" data-accept-invite="${esc(x.invite_token)}">Aceitar convite</button></div>`).join(''):`<div class="sm-empty">Nenhum convite pendente para o e-mail desta conta.</div>`}
        </div>
        <div class="card"><div class="sectionhead" style="margin-top:0"><h2>Meus profissionais</h2></div>
          ${active.length?active.map(x=>`<div class="sm-row"><div><b>${esc(nameById[x.other_user_id]||x.professional_name||'Profissional')}</b><div class="sm-muted">${x.professional_type==='nutritionist'?'Nutricionista':'Treinador'} • ${esc(x.professional_email||'')}</div></div><button class="btn danger small" data-end-link="${x.link_id}">Encerrar vínculo</button></div>`).join(''):`<div class="sm-empty">Os profissionais vinculados aparecerão aqui.</div>`}
        </div>
      </div>`;
    host.querySelectorAll('[data-accept-invite]').forEach(b=>b.onclick=async()=>{
      const {error}=await db.rpc('shape_accept_professional_invite',{p_token:b.dataset.acceptInvite});
      if(error){notify(error.message,true);return;}
      notify('Convite aceito! Seu vínculo foi criado.');
      await renderStudentManager($('pageContent'));
    });
    host.querySelectorAll('[data-end-link]').forEach(b=>b.onclick=async()=>{
      if(!confirm('Deseja encerrar este vínculo? O histórico será preservado.')) return;
      const {error}=await db.rpc('shape_end_student_link',{p_link_id:b.dataset.endLink,p_reason:'Encerrado pelo aluno'});
      if(error){notify(error.message,true);return;}
      notify('Vínculo encerrado. O histórico foi preservado.');
      await renderStudentManager($('pageContent'));
    });
  }

  function attach() {
    styles();
    const nav=$('nav'),host=$('pageContent');
    if(!nav||!host) return;
    addNav();
    const observer=new MutationObserver(()=>{
      if($('pageTitle')?.textContent?.trim()==='Gestão de alunos') {
        if(!$('shapeStudentManager')) renderManager();
      }
    });
    observer.observe(host,{childList:true,subtree:true});
    nav.addEventListener('click',e=>{
      if(e.target.closest('#shapeStudentNav')) return;
      $('shapeStudentNav')?.classList.remove('active');
    });
    if ($('pageTitle')?.textContent?.trim()==='Gestão de alunos') renderManager();
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',attach);
  else attach();
  db.auth.onAuthStateChange((event,session)=>{if(session?.user)currentUser=session.user;});
})();
