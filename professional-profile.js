/* Shape 2.0 DEV — Perfil profissional e solicitação de verificação.
   Carregar depois do script principal do Shape e do config.js.
   Não aprova registros: apenas envia os dados para verificação pendente. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  if (!window.supabase || !window.SHAPE_SUPABASE_URL || !window.SHAPE_SUPABASE_PUBLISHABLE_KEY) return;
  const db = window.supabase.createClient(
    window.SHAPE_SUPABASE_URL,
    window.SHAPE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const statusLabel = {
    pending: ['Em análise', 'Seu cadastro foi enviado e aguarda confirmação oficial.'],
    verified: ['Verificado', 'Registro confirmado. Esta categoria profissional pode usar os recursos Pro.'],
    rejected: ['Não confirmado', 'Os dados não foram confirmados. Revise as informações e envie novamente.'],
    unavailable: ['Consulta indisponível', 'A fonte oficial não respondeu. O acesso permanece bloqueado até a confirmação.'],
    suspended: ['Registro irregular', 'O registro não está regular. Os recursos desta categoria permanecem bloqueados.']
  };
  let lastSessionUser = null;

  async function sessionUser() {
    const { data } = await db.auth.getSession();
    return data.session?.user || null;
  }

  function addStyles() {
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

  async function renderProfessionalProfile() {
    const host = $('pageContent');
    if (!host || $('shapeProfessionalProfile')) return;
    const user = await sessionUser();
    if (!user) return;
    lastSessionUser = user.id;
    const { data: account, error: accountError } = await db
      .from('shape_account_profiles').select('account_type').eq('user_id', user.id).maybeSingle();
    if (accountError) {
      host.insertAdjacentHTML('beforeend', `<div id="shapeProfessionalProfile" class="card sp-wrap"><h2>Perfil profissional</h2><p class="sp-muted">Não foi possível consultar o tipo da conta: ${esc(accountError.message)}</p></div>`);
      return;
    }
    if (account?.account_type !== 'professional') return;

    const { data: profile } = await db.from('shape_professional_profiles')
      .select('display_name,professional_types,bio,phone,public_contact_email')
      .eq('user_id', user.id).maybeSingle();
    const { data: creds, error: credError } = await db.from('shape_professional_credentials')
      .select('professional_type,council_region,registration_number,registered_name,verification_status,last_checked_at,verified_at,rejection_reason')
      .eq('user_id', user.id);
    const list = creds || [];
    const nutri = list.find(x => x.professional_type === 'nutritionist');
    const trainer = list.find(x => x.professional_type === 'trainer');
    const types = profile?.professional_types || list.map(x => x.professional_type);
    const isN = types.includes('nutritionist') || !!nutri;
    const isT = types.includes('trainer') || !!trainer;

    const statusCard = (label, item) => {
      if (!item) return `<div class="sp-status"><b>${label}: Não cadastrado</b><span class="sp-muted">Preencha os dados para iniciar a verificação.</span></div>`;
      const [title, desc] = statusLabel[item.verification_status] || ['Pendente', 'Aguardando análise.'];
      return `<div class="sp-status"><b>${label}: ${esc(title)}</b><span class="sp-muted">${esc(desc)}</span><div class="sp-muted">Registro: ${esc(item.council_region)} • ${esc(item.registration_number)}${item.last_checked_at ? ' • Última consulta: '+new Date(item.last_checked_at).toLocaleDateString('pt-BR') : ''}</div>${item.rejection_reason ? `<div class="sp-muted">Motivo: ${esc(item.rejection_reason)}</div>` : ''}</div>`;
    };

    host.insertAdjacentHTML('beforeend', `
      <section id="shapeProfessionalProfile" class="card sp-wrap">
        <div class="eyebrow" style="color:#b7a2ff">SHAPE PRO • CADASTRO PROFISSIONAL</div>
        <h2 style="margin:6px 0">Seu perfil profissional</h2>
        <p class="muted">Você pode cadastrar uma ou as duas categorias. Cada registro é verificado separadamente em fonte oficial. Enquanto a confirmação não ocorrer, os recursos daquela categoria permanecem bloqueados.</p>
        <form id="spProfessionalForm">
          <div class="sp-field"><label>Nome profissional completo</label><input id="spName" required maxlength="160" value="${esc(profile?.display_name || user.user_metadata?.name || '')}" placeholder="Nome conforme o conselho"></div>
          <div class="sp-field"><label>Quais categorias deseja habilitar?</label>
            <div class="sp-grid">
              <label class="sp-choice"><input id="spNutritionist" type="checkbox" ${isN?'checked':''}> Nutricionista</label>
              <label class="sp-choice"><input id="spTrainer" type="checkbox" ${isT?'checked':''}> Treinador</label>
            </div>
          </div>
          <div id="spNutriFields" class="${isN?'':'hidden'}">
            <h3>Registro de Nutricionista</h3>
            <div class="sp-grid">
              <div class="sp-field"><label>Conselho / região</label><select id="spCrnRegion"><option value="CRN-2/RS">CRN-2 / RS</option><option value="CRN-1">CRN-1</option><option value="CRN-3">CRN-3</option><option value="CRN-4">CRN-4</option><option value="CRN-5">CRN-5</option><option value="CRN-6">CRN-6</option><option value="CRN-7">CRN-7</option><option value="CRN-8">CRN-8</option><option value="CRN-9">CRN-9</option><option value="CRN-10">CRN-10</option><option value="CRN-11">CRN-11</option></select></div>
              <div class="sp-field"><label>Número CRN</label><input id="spCrnNumber" value="${esc(nutri?.registration_number||'')}" placeholder="Número de inscrição"></div>
            </div>
          </div>
          <div id="spTrainerFields" class="${isT?'':'hidden'}">
            <h3>Registro de Treinador</h3>
            <div class="sp-grid">
              <div class="sp-field"><label>Conselho / região</label><select id="spCrefRegion"><option value="CREF2/RS">CREF2 / RS</option><option value="CREF1">CREF1</option><option value="CREF3">CREF3</option><option value="CREF4">CREF4</option><option value="CREF5">CREF5</option><option value="CREF6">CREF6</option><option value="CREF7">CREF7</option><option value="CREF8">CREF8</option><option value="CREF9">CREF9</option><option value="CREF10">CREF10</option><option value="CREF11">CREF11</option><option value="CREF12">CREF12</option><option value="CREF13">CREF13</option><option value="CREF14">CREF14</option><option value="CREF15">CREF15</option><option value="CREF16">CREF16</option><option value="CREF17">CREF17</option><option value="CREF18">CREF18</option><option value="CREF19">CREF19</option><option value="CREF20">CREF20</option><option value="CREF21">CREF21</option><option value="CREF22">CREF22</option><option value="CREF23">CREF23</option><option value="CREF24">CREF24</option><option value="CREF25">CREF25</option></select></div>
              <div class="sp-field"><label>Número CREF</label><input id="spCrefNumber" value="${esc(trainer?.registration_number||'')}" placeholder="Número de inscrição"></div>
            </div>
          </div>
          <div class="sp-grid">
            <div class="sp-field"><label>Telefone profissional (opcional)</label><input id="spPhone" value="${esc(profile?.phone||'')}" placeholder="(00) 00000-0000"></div>
            <div class="sp-field"><label>E-mail profissional (opcional)</label><input id="spEmail" type="email" value="${esc(profile?.public_contact_email||user.email||'')}"></div>
          </div>
          <div class="sp-field"><label>Apresentação profissional (opcional)</label><textarea id="spBio" maxlength="1000" placeholder="Conte brevemente sobre sua atuação">${esc(profile?.bio||'')}</textarea></div>
          <button class="btn" type="submit">Enviar cadastro para verificação</button>
          <p class="sp-muted">O envio não libera automaticamente o Pro. O sistema só altera o status para verificado depois de uma confirmação confiável do conselho. Consulta indisponível significa acesso pendente.</p>
          ${credError ? `<p class="sp-muted">Aviso ao carregar situação: ${esc(credError.message)}</p>` : ''}
        </form>
        <div class="sectionhead"><h3>Situação dos registros</h3></div>
        ${statusCard('Nutricionista',nutri)}
        ${statusCard('Treinador',trainer)}
      </section>
    `);

    $('spNutritionist').onchange = () => $('spNutriFields').classList.toggle('hidden', !$('spNutritionist').checked);
    $('spTrainer').onchange = () => $('spTrainerFields').classList.toggle('hidden', !$('spTrainer').checked);
    $('spProfessionalForm').onsubmit = async (e) => {
      e.preventDefault();
      const name = $('spName').value.trim();
      const wantsN = $('spNutritionist').checked;
      const wantsT = $('spTrainer').checked;
      if (!wantsN && !wantsT) { alert('Selecione Nutricionista, Treinador ou ambos.'); return; }
      if (wantsN && !$('spCrnNumber').value.trim()) { alert('Informe o número do CRN.'); return; }
      if (wantsT && !$('spCrefNumber').value.trim()) { alert('Informe o número do CREF.'); return; }

      const types = [ ...(wantsN?['nutritionist']:[]), ...(wantsT?['trainer']:[]) ];
      const primary = types[0];
      const { error: pErr } = await db.from('shape_professional_profiles').upsert({
        user_id: user.id,
        professional_type: primary,
        professional_types: types,
        display_name: name,
        phone: $('spPhone').value.trim() || null,
        public_contact_email: $('spEmail').value.trim() || null,
        bio: $('spBio').value.trim() || null
      }, { onConflict: 'user_id' });
      if (pErr) { alert('Não foi possível salvar o perfil: '+pErr.message); return; }

      const requests = [];
      if (wantsN) requests.push(db.rpc('shape_submit_professional_credential', {
        p_professional_type: 'nutritionist',
        p_council_region: $('spCrnRegion').value,
        p_registration_number: $('spCrnNumber').value.trim(),
        p_registered_name: name
      }));
      if (wantsT) requests.push(db.rpc('shape_submit_professional_credential', {
        p_professional_type: 'trainer',
        p_council_region: $('spCrefRegion').value,
        p_registration_number: $('spCrefNumber').value.trim(),
        p_registered_name: name
      }));
      const results = await Promise.all(requests);
      const failed = results.find(x => x.error);
      if (failed) { alert('Perfil salvo, mas houve erro ao enviar uma das categorias: '+failed.error.message); return; }
      alert('Cadastro enviado. As categorias selecionadas estão pendentes de verificação oficial; nenhuma foi aprovada automaticamente.');
      $('shapeProfessionalProfile').remove();
      await renderProfessionalProfile();
    };
  }

  function maybeRender() {
    if ($('pageTitle')?.textContent?.trim() === 'Perfil') renderProfessionalProfile();
    else $('shapeProfessionalProfile')?.remove();
  }

  function start() {
    addStyles();
    const target = $('pageContent');
    if (!target) return;
    const observer = new MutationObserver(() => {
      if ($('pageTitle')?.textContent?.trim() === 'Perfil') {
        $('shapeProfessionalProfile')?.remove();
        renderProfessionalProfile();
      } else {
        $('shapeProfessionalProfile')?.remove();
      }
    });
    observer.observe(target, { childList: true, subtree: true });
    $('nav')?.addEventListener('click', () => setTimeout(maybeRender, 50));
    maybeRender();
  }

  db.auth.onAuthStateChange((event, session) => {
    if (session?.user && session.user.id !== lastSessionUser) setTimeout(maybeRender, 100);
    if (!session) { lastSessionUser = null; $('shapeProfessionalProfile')?.remove(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
