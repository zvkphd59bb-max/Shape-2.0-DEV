/* Shape 2.0 DEV — Perfil profissional estável
   Cadastro interno autodeclarado. Não consulta CRN/CREF nem afirma validação oficial. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!window.supabase || !window.SHAPE_SUPABASE_URL || !window.SHAPE_SUPABASE_PUBLISHABLE_KEY) return;

  const db = window.supabase.createClient(
    window.SHAPE_SUPABASE_URL,
    window.SHAPE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  let rendering = false;
  let lastUserId = null;

  function toast(message, error = false) {
    const el = $('toast');
    if (!el) { alert(message); return; }
    el.textContent = message;
    el.classList.toggle('error', error);
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 4200);
  }

  function styles() {
    if ($('shapeProfessionalStyles')) return;
    const st = document.createElement('style');
    st.id = 'shapeProfessionalStyles';
    st.textContent = `
      .sp-wrap{margin-top:18px}.sp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      .sp-field{margin:10px 0}.sp-field label{display:block;color:#91a1b2;font-size:12px;margin-bottom:6px}
      .sp-field input,.sp-field textarea,.sp-field select{width:100%;background:#0c141d;border:1px solid #273544;border-radius:10px;padding:11px 12px;color:#f3f7fb}
      .sp-choice{display:flex;align-items:center;gap:10px;background:#0d151f;border:1px solid #273544;border-radius:12px;padding:12px}
      .sp-choice input{width:auto}.sp-status{border:1px solid #273544;border-radius:12px;padding:12px;margin-top:10px}
      .sp-status b{display:block;margin-bottom:4px}.sp-muted{color:#91a1b2;font-size:12px}
      @media(max-width:700px){.sp-grid{grid-template-columns:1fr}}
    `;
    document.head.appendChild(st);
  }

  async function sessionUser() {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    return data.session?.user || null;
  }

  async function render() {
    if (rendering || $('pageTitle')?.textContent?.trim() !== 'Perfil' || $('shapeProfessionalProfile')) return;
    rendering = true;
    try {
      const host = $('pageContent');
      const user = await sessionUser();
      if (!host || !user) return;
      lastUserId = user.id;

      const { data: account, error: accountError } = await db
        .from('shape_account_profiles').select('account_type').eq('user_id', user.id).maybeSingle();
      if (accountError) throw accountError;
      if (account?.account_type !== 'professional') return;

      const [{ data: profile, error: profileError }, { data: creds, error: credsError }] = await Promise.all([
        db.from('shape_professional_profiles')
          .select('display_name,professional_types,bio,phone,public_contact_email')
          .eq('user_id', user.id).maybeSingle(),
        db.from('shape_professional_credentials')
          .select('professional_type,council_region,registration_number,registered_name')
          .eq('user_id', user.id)
      ]);
      if (profileError) throw profileError;
      if (credsError) throw credsError;

      const list = creds || [];
      const nutri = list.find(x => x.professional_type === 'nutritionist');
      const trainer = list.find(x => x.professional_type === 'trainer');
      const types = Array.isArray(profile?.professional_types) ? profile.professional_types : list.map(x => x.professional_type);
      const isN = types.includes('nutritionist') || !!nutri;
      const isT = types.includes('trainer') || !!trainer;

      const statusCard = (label, item) => item
        ? `<div class="sp-status"><b>${label}: Cadastrado no Shape</b><span class="sp-muted">Informação declarada pelo profissional. O aplicativo não consulta nem valida o conselho.</span><div class="sp-muted">Registro informado: ${esc(item.council_region)} • ${esc(item.registration_number)}</div></div>`
        : `<div class="sp-status"><b>${label}: Ainda não cadastrado</b><span class="sp-muted">Preencha os dados para registrar esta categoria no Shape.</span></div>`;

      host.insertAdjacentHTML('beforeend', `
        <section id="shapeProfessionalProfile" class="card sp-wrap">
          <div class="eyebrow" style="color:#b7a2ff">SHAPE PRO • CADASTRO PROFISSIONAL</div>
          <h2 style="margin:6px 0">Seu perfil profissional</h2>
          <p class="muted">Cadastre seus dados profissionais para uso dentro do Shape. Os números de CRN/CREF são informados por você; não fazemos consulta externa aos conselhos.</p>
          <form id="spProfessionalForm">
            <div class="sp-field"><label>Nome profissional completo</label><input id="spName" required maxlength="160" value="${esc(profile?.display_name || user.user_metadata?.name || '')}" placeholder="Seu nome profissional"></div>
            <div class="sp-field"><label>Quais categorias deseja cadastrar?</label>
              <div class="sp-grid">
                <label class="sp-choice"><input id="spNutritionist" type="checkbox" ${isN?'checked':''}> Nutricionista</label>
                <label class="sp-choice"><input id="spTrainer" type="checkbox" ${isT?'checked':''}> Treinador</label>
              </div>
            </div>
            <div id="spNutriFields" class="${isN?'':'hidden'}">
              <h3>Registro de Nutricionista</h3><div class="sp-grid">
                <div class="sp-field"><label>Conselho / região</label><select id="spCrnRegion">
                  ${['CRN-2/RS','CRN-1','CRN-3','CRN-4','CRN-5','CRN-6','CRN-7','CRN-8','CRN-9','CRN-10','CRN-11'].map(x=>`<option value="${x}" ${nutri?.council_region===x?'selected':''}>${x.replace('/',' / ')}</option>`).join('')}
                </select></div>
                <div class="sp-field"><label>Número CRN</label><input id="spCrnNumber" value="${esc(nutri?.registration_number||'')}" placeholder="Número de inscrição"></div>
              </div>
            </div>
            <div id="spTrainerFields" class="${isT?'':'hidden'}">
              <h3>Registro de Treinador</h3><div class="sp-grid">
                <div class="sp-field"><label>Conselho / região</label><select id="spCrefRegion">
                  ${Array.from({length:25},(_,i)=>`CREF${i+1}`).map(x=>`<option value="${x}" ${trainer?.council_region===x?'selected':''}>${x}</option>`).join('')}
                </select></div>
                <div class="sp-field"><label>Número CREF</label><input id="spCrefNumber" value="${esc(trainer?.registration_number||'')}" placeholder="Número de inscrição"></div>
              </div>
            </div>
            <div class="sp-grid">
              <div class="sp-field"><label>Telefone profissional (opcional)</label><input id="spPhone" value="${esc(profile?.phone||'')}" placeholder="(00) 00000-0000"></div>
              <div class="sp-field"><label>E-mail profissional (opcional)</label><input id="spEmail" type="email" value="${esc(profile?.public_contact_email||user.email||'')}"></div>
            </div>
            <div class="sp-field"><label>Apresentação profissional (opcional)</label><textarea id="spBio" maxlength="1000">${esc(profile?.bio||'')}</textarea></div>
            <button class="btn" type="submit">Salvar cadastro profissional</button>
          </form>
          <div class="sectionhead"><h3>Situação dos registros</h3></div>
          ${statusCard('Nutricionista',nutri)}${statusCard('Treinador',trainer)}
        </section>
      `);

      $('spNutritionist').onchange = () => $('spNutriFields').classList.toggle('hidden', !$('spNutritionist').checked);
      $('spTrainer').onchange = () => $('spTrainerFields').classList.toggle('hidden', !$('spTrainer').checked);

      $('spProfessionalForm').onsubmit = async e => {
        e.preventDefault();
        const name = $('spName').value.trim();
        const wantsN = $('spNutritionist').checked;
        const wantsT = $('spTrainer').checked;
        if (!name) return toast('Informe seu nome profissional.', true);
        if (!wantsN && !wantsT) return toast('Selecione pelo menos uma categoria.', true);
        if (wantsN && !$('spCrnNumber').value.trim()) return toast('Informe o número do CRN.', true);
        if (wantsT && !$('spCrefNumber').value.trim()) return toast('Informe o número do CREF.', true);

        const professionalTypes = [...(wantsN?['nutritionist']:[]), ...(wantsT?['trainer']:[])];
        const { error: saveProfileError } = await db.from('shape_professional_profiles').upsert({
          user_id:user.id, professional_type:professionalTypes[0], professional_types:professionalTypes,
          display_name:name, phone:$('spPhone').value.trim()||null,
          public_contact_email:$('spEmail').value.trim()||user.email||null, bio:$('spBio').value.trim()||null
        }, { onConflict:'user_id' });
        if (saveProfileError) return toast('Não foi possível salvar o perfil: '+saveProfileError.message, true);

        const registrations = [];
        if (wantsN) registrations.push({professional_type:'nutritionist',council_region:$('spCrnRegion').value,registration_number:$('spCrnNumber').value.trim()});
        if (wantsT) registrations.push({professional_type:'trainer',council_region:$('spCrefRegion').value,registration_number:$('spCrefNumber').value.trim()});

        for (const item of registrations) {
          const row = {...item,user_id:user.id,registered_name:name,verification_status:'pending',verified_at:null,last_checked_at:null,rejection_reason:null};
          const {data:existing,error:readError} = await db.from('shape_professional_credentials')
            .select('id').eq('user_id',user.id).eq('professional_type',item.professional_type).maybeSingle();
          if (readError) return toast('Perfil salvo, mas não foi possível consultar o registro salvo: '+readError.message,true);
          const result = existing?.id
            ? await db.from('shape_professional_credentials').update(row).eq('id',existing.id)
            : await db.from('shape_professional_credentials').insert(row);
          if (result.error) return toast('Perfil salvo, mas houve erro ao salvar a categoria: '+result.error.message,true);
        }
        toast('Cadastro profissional salvo dentro do Shape. Nenhuma consulta externa foi realizada.');
        $('shapeProfessionalProfile')?.remove();
        setTimeout(render, 0);
      };
    } catch (error) {
      console.error('[Shape] Erro ao abrir perfil profissional:', error);
      const host = $('pageContent');
      if (host && !$('shapeProfessionalProfile')) {
        host.insertAdjacentHTML('beforeend', `<div id="shapeProfessionalProfile" class="card sp-wrap"><h2>Perfil profissional</h2><p class="sp-muted">Não foi possível carregar esta tela. Detalhe: ${esc(error?.message || 'erro inesperado')}</p></div>`);
      }
    } finally {
      rendering = false;
    }
  }

  function start() {
    styles();
    const host = $('pageContent');
    if (!host) return;
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if ($('pageTitle')?.textContent?.trim() !== 'Perfil') {
          $('shapeProfessionalProfile')?.remove();
          return;
        }
        render();
      });
    });
    observer.observe(host, { childList:true, subtree:true });
    $('nav')?.addEventListener('click', () => setTimeout(render, 0));
    if ($('pageTitle')?.textContent?.trim() === 'Perfil') render();
  }

  db.auth.onAuthStateChange((event, session) => {
    if (session?.user && session.user.id !== lastUserId) {
      lastUserId = session.user.id;
      setTimeout(render, 0);
    }
    if (!session) {
      lastUserId = null;
      $('shapeProfessionalProfile')?.remove();
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();