/* Shape 2.0 — Beta para Personais
   Carregar DEPOIS de professional-profile.js e student-management.js.
   Não consulta CRN/CREF. O registro é declarado pelo próprio usuário.
*/
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  if (!window.supabase || !window.SHAPE_SUPABASE_URL || !window.SHAPE_SUPABASE_PUBLISHABLE_KEY) return;

  const db = window.supabase.createClient(
    window.SHAPE_SUPABASE_URL,
    window.SHAPE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));

  function toast(message, error = false) {
    const el = $('toast');
    if (!el) return alert(message);
    el.textContent = message;
    el.classList.toggle('error', error);
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 4200);
  }

  async function currentUser() {
    const { data } = await db.auth.getSession();
    return data.session?.user || null;
  }

  function addStyles() {
    if ($('shapeBetaStyles')) return;
    const style = document.createElement('style');
    style.id = 'shapeBetaStyles';
    style.textContent = `
      .beta-banner{border:1px solid #365a4b;background:linear-gradient(120deg,#142b24,#111c25);border-radius:15px;padding:15px 17px;margin-bottom:16px}
      .beta-banner strong{color:#66e6ae}.beta-banner p{color:#a8b8c5;margin:5px 0 0;font-size:13px}
      .beta-feedback{display:grid;gap:12px}.beta-feedback label{display:block;color:#91a1b2;font-size:12px;margin-bottom:6px}
      .beta-feedback input,.beta-feedback select,.beta-feedback textarea{width:100%;background:#0c141d;border:1px solid #273544;border-radius:10px;padding:11px 12px;color:#f3f7fb}
      .beta-feedback textarea{min-height:130px}.beta-note{font-size:12px;color:#91a1b2}
      .beta-rating{display:flex;gap:8px;flex-wrap:wrap}.beta-rating label{display:flex;align-items:center;gap:5px;background:#182330;padding:8px 10px;border-radius:9px}
      .beta-rating input{width:auto}
    `;
    document.head.appendChild(style);
  }

  function showBetaBanner() {
    const host = $('pageContent');
    if (!host || $('shapeBetaBanner')) return;
    const banner = document.createElement('div');
    banner.id = 'shapeBetaBanner';
    banner.className = 'beta-banner';
    banner.innerHTML = '<strong>SHAPE 2.0 • PRO BETA</strong><p>Você está testando uma versão em desenvolvimento. Use as funções normalmente e envie seu feedback pelo menu “Feedback Beta”.</p>';
    host.prepend(banner);
  }

  function replaceVerificationLanguage() {
    const root = $('pageContent');
    if (!root) return;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const node of nodes) {
      node.nodeValue = node.nodeValue
        .replaceAll('Seu cadastro foi enviado e aguarda confirmação oficial.', 'Seu cadastro profissional está ativo dentro do Shape.')
        .replaceAll('Registro confirmado. Esta categoria profissional pode usar os recursos Pro.', 'Cadastro declarado pelo profissional e registrado no Shape. Não houve consulta externa.')
        .replaceAll('Verificado', 'Cadastro ativo no Shape')
        .replaceAll('Pendente', 'Cadastro')
        .replaceAll('Cada registro é verificado separadamente em fonte oficial.', 'Os dados de CRN/CREF são informados pelo próprio profissional. O Shape não consulta os conselhos.')
        .replaceAll('Enviar cadastro para verificação', 'Salvar cadastro profissional')
        .replaceAll('Preencha os dados para iniciar a verificação.', 'Preencha os dados para cadastrar esta categoria no Shape.')
        .replaceAll('O envio não libera automaticamente o Pro. O sistema só altera o status para verificado depois de uma confirmação confiável do conselho. Consulta indisponível significa acesso pendente.', 'O cadastro ativa a categoria dentro do Shape. CRN/CREF são informações declaradas pelo profissional e não são validadas externamente pelo aplicativo.');
    }
  }

  async function saveProfessionalForm(form) {
    const user = await currentUser();
    if (!user) return toast('Entre na sua conta novamente.', true);

    const name = $('spName')?.value.trim();
    const wantsN = !!$('spNutritionist')?.checked;
    const wantsT = !!$('spTrainer')?.checked;
    if (!name) return toast('Informe seu nome profissional.', true);
    if (!wantsN && !wantsT) return toast('Selecione Nutricionista, Treinador ou ambos.', true);
    if (wantsN && !$('spCrnNumber')?.value.trim()) return toast('Informe o número do CRN.', true);
    if (wantsT && !$('spCrefNumber')?.value.trim()) return toast('Informe o número do CREF.', true);

    const types = [...(wantsN ? ['nutritionist'] : []), ...(wantsT ? ['trainer'] : [])];
    const { error: profileError } = await db.from('shape_professional_profiles').upsert({
      user_id: user.id,
      professional_type: types[0],
      professional_types: types,
      display_name: name,
      phone: $('spPhone')?.value.trim() || null,
      public_contact_email: $('spEmail')?.value.trim() || user.email || null,
      bio: $('spBio')?.value.trim() || null
    }, { onConflict: 'user_id' });

    if (profileError) return toast('Erro ao salvar perfil: ' + profileError.message, true);

    const registrations = [];
    if (wantsN) registrations.push({
      professional_type: 'nutritionist',
      council_region: $('spCrnRegion').value,
      registration_number: $('spCrnNumber').value.trim()
    });
    if (wantsT) registrations.push({
      professional_type: 'trainer',
      council_region: $('spCrefRegion').value,
      registration_number: $('spCrefNumber').value.trim()
    });

    for (const item of registrations) {
      const row = {
        user_id: user.id,
        professional_type: item.professional_type,
        council_region: item.council_region,
        registration_number: item.registration_number,
        registered_name: name,
        verification_status: 'verified',
        verified_at: new Date().toISOString(),
        last_checked_at: null,
        rejection_reason: null
      };
      const { data: existing, error: readError } = await db.from('shape_professional_credentials')
        .select('id').eq('user_id', user.id).eq('professional_type', item.professional_type).maybeSingle();
      if (readError) return toast('Perfil salvo, mas não foi possível localizar o registro: ' + readError.message, true);

      const result = existing?.id
        ? await db.from('shape_professional_credentials').update(row).eq('id', existing.id)
        : await db.from('shape_professional_credentials').insert(row);
      if (result.error) return toast('Perfil salvo, mas houve erro ao registrar a categoria: ' + result.error.message, true);
    }

    toast('Cadastro profissional salvo no Shape. Nenhuma consulta externa foi realizada.');
    $('shapeProfessionalProfile')?.remove();
    // O script original pode recriar o formulário; a atualização força a interface a recarregar o estado.
    setTimeout(() => location.reload(), 700);
  }

  function installProfessionalOverride() {
    document.addEventListener('submit', (event) => {
      if (event.target?.id !== 'spProfessionalForm') return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      saveProfessionalForm(event.target);
    }, true);
  }

  function addFeedbackNav() {
    const nav = $('nav');
    if (!nav || $('shapeBetaFeedbackNav')) return;
    const button = document.createElement('button');
    button.id = 'shapeBetaFeedbackNav';
    button.type = 'button';
    button.innerHTML = '<span class="ico">✎</span>Feedback Beta';
    button.addEventListener('click', () => renderFeedback());
    nav.appendChild(button);
  }

  async function renderFeedback() {
    const user = await currentUser();
    if (!user) return toast('Entre na sua conta para enviar feedback.', true);
    document.querySelectorAll('#nav button').forEach(b => b.classList.remove('active'));
    $('shapeBetaFeedbackNav')?.classList.add('active');
    $('pageEyebrow').textContent = 'PROGRAMA DE TESTES';
    $('pageTitle').textContent = 'Feedback Beta';
    $('shapeBetaBanner')?.remove();

    const host = $('pageContent');
    host.innerHTML = `
      <div class="card">
        <div class="eyebrow">AJUDE A EVOLUIR O SHAPE</div>
        <h2 style="margin:6px 0 8px">Como está sendo sua experiência?</h2>
        <p class="muted">Conte o que funcionou bem, o que ficou confuso e o que você gostaria de melhorar. Seu feedback será enviado à equipe do Shape.</p>
        <form id="shapeBetaFeedbackForm" class="beta-feedback">
          <div><label>O que você quer relatar?</label><select id="betaCategory" required>
            <option value="experiencia">Experiência geral</option><option value="treinos">Treinos</option>
            <option value="alunos">Gestão de alunos</option><option value="perfil">Cadastro / perfil</option>
            <option value="erro">Encontrei um erro</option><option value="ideia">Sugestão de melhoria</option>
          </select></div>
          <div><label>Como você avalia o Shape?</label><div class="beta-rating">
            ${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" ${n===5?'checked':''}> ${n}</label>`).join('')}
          </div></div>
          <div><label>Conte sua experiência</label><textarea id="betaMessage" required minlength="8" maxlength="3000" placeholder="Ex.: Achei fácil montar um treino, mas tive dificuldade para..."></textarea></div>
          <button class="btn" type="submit">Enviar feedback</button>
          <p class="beta-note">Não inclua dados pessoais ou informações de saúde de alunos no relato.</p>
        </form>
      </div>
      <div class="card" style="margin-top:14px"><h3 style="margin-top:0">O que testar</h3>
        <ul class="muted"><li>Criar e editar treinos.</li><li>Organizar exercícios, séries e repetições.</li><li>Convidar alunos e testar os vínculos.</li><li>Usar o app no celular e no computador.</li><li>Relatar qualquer erro ou dificuldade.</li></ul>
      </div>`;

    $('shapeBetaFeedbackForm').onsubmit = async (e) => {
      e.preventDefault();
      const payload = {
        user_id: user.id,
        category: $('betaCategory').value,
        rating: Number(new FormData(e.target).get('rating') || 5),
        message: $('betaMessage').value.trim(),
        app_version: 'Shape 2.0 Pro Beta'
      };
      const { error } = await db.from('shape_beta_feedback').insert(payload);
      if (error) return toast('Não foi possível enviar: ' + error.message, true);
      toast('Feedback enviado. Obrigado por ajudar a melhorar o Shape!');
      e.target.reset();
    };
  }

  function watchPageChanges() {
    const host = $('pageContent');
    if (!host) return;
    const observer = new MutationObserver(() => {
      if ($('pageTitle')?.textContent?.trim() === 'Perfil') {
        showBetaBanner();
        replaceVerificationLanguage();
      }
    });
    observer.observe(host, { childList: true, subtree: true, characterData: true });
  }

  function start() {
    addStyles();
    installProfessionalOverride();
    addFeedbackNav();
    watchPageChanges();
    if ($('pageTitle')?.textContent?.trim() === 'Perfil') {
      showBetaBanner();
      replaceVerificationLanguage();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
