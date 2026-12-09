/* Shape 2.0 — ferramentas de beta. Não substitui nem intercepta o cadastro profissional. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!window.supabase || !window.SHAPE_SUPABASE_URL || !window.SHAPE_SUPABASE_PUBLISHABLE_KEY) return;
  const db = window.supabase.createClient(window.SHAPE_SUPABASE_URL, window.SHAPE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true }
  });
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function toast(message,error=false) {
    const el=$('toast');
    if(!el){alert(message);return;}
    el.textContent=message;el.classList.toggle('error',error);el.classList.remove('hidden');
    setTimeout(()=>el.classList.add('hidden'),4200);
  }
  async function currentUser() {
    const {data,error}=await db.auth.getSession();
    if(error) throw error;
    return data.session?.user||null;
  }
  function addStyles() {
    if($('shapeBetaStyles')) return;
    const st=document.createElement('style');st.id='shapeBetaStyles';
    st.textContent=`
      .beta-banner{border:1px solid #365a4b;background:linear-gradient(120deg,#142b24,#111c25);border-radius:15px;padding:15px 17px;margin-bottom:16px}
      .beta-banner strong{color:#66e6ae}.beta-banner p{color:#a8b8c5;margin:5px 0 0;font-size:13px}
      .beta-feedback{display:grid;gap:12px}.beta-feedback label{display:block;color:#91a1b2;font-size:12px;margin-bottom:6px}
      .beta-feedback input,.beta-feedback select,.beta-feedback textarea{width:100%;background:#0c141d;border:1px solid #273544;border-radius:10px;padding:11px 12px;color:#f3f7fb}
      .beta-feedback textarea{min-height:130px}.beta-note{font-size:12px;color:#91a1b2}
      .beta-rating{display:flex;gap:8px;flex-wrap:wrap}.beta-rating label{display:flex;align-items:center;gap:5px;background:#182330;padding:8px 10px;border-radius:9px}
      .beta-rating input{width:auto}
    `;
    document.head.appendChild(st);
  }
  function showBanner() {
    const host=$('pageContent');
    if(!host || $('shapeBetaBanner') || $('pageTitle')?.textContent?.trim()!=='Perfil') return;
    const b=document.createElement('div');b.id='shapeBetaBanner';b.className='beta-banner';
    b.innerHTML='<strong>SHAPE 2.0 • PRO BETA</strong><p>Você está testando uma versão em desenvolvimento. Envie suas sugestões pelo menu “Feedback Beta”.</p>';
    host.prepend(b);
  }
  function addFeedbackNav() {
    const nav=$('nav');
    if(!nav || $('shapeBetaFeedbackNav')) return;
    const b=document.createElement('button');b.id='shapeBetaFeedbackNav';b.type='button';
    b.innerHTML='<span class="ico">✎</span>Feedback Beta';
    b.addEventListener('click',renderFeedback);
    nav.appendChild(b);
  }
  async function renderFeedback() {
    try {
      const user=await currentUser();
      if(!user) return toast('Entre na sua conta para enviar feedback.',true);
      document.querySelectorAll('#nav button').forEach(b=>b.classList.remove('active'));
      $('shapeBetaFeedbackNav')?.classList.add('active');
      $('pageEyebrow').textContent='PROGRAMA DE TESTES';
      $('pageTitle').textContent='Feedback Beta';
      $('shapeBetaBanner')?.remove();
      const host=$('pageContent');
      host.innerHTML=`
        <div class="card"><div class="eyebrow">AJUDE A EVOLUIR O SHAPE</div>
          <h2 style="margin:6px 0 8px">Como está sendo sua experiência?</h2>
          <p class="muted">Conte o que funcionou bem, o que ficou confuso e o que você gostaria de melhorar.</p>
          <form id="shapeBetaFeedbackForm" class="beta-feedback">
            <div><label>O que você quer relatar?</label><select id="betaCategory" required>
              <option value="experiencia">Experiência geral</option><option value="treinos">Treinos</option>
              <option value="alunos">Gestão de alunos</option><option value="perfil">Cadastro / perfil</option>
              <option value="erro">Encontrei um erro</option><option value="ideia">Sugestão de melhoria</option>
            </select></div>
            <div><label>Como você avalia o Shape?</label><div class="beta-rating">
              ${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" ${n===5?'checked':''}> ${n}</label>`).join('')}
            </div></div>
            <div><label>Conte sua experiência</label><textarea id="betaMessage" required minlength="8" maxlength="3000" placeholder="Ex.: Tive dificuldade para..."></textarea></div>
            <button class="btn" type="submit">Enviar feedback</button>
            <p class="beta-note">Não inclua dados pessoais ou informações de saúde de alunos.</p>
          </form>
        </div>`;
      $('shapeBetaFeedbackForm').onsubmit=async e=>{
        e.preventDefault();
        const payload={user_id:user.id,category:$('betaCategory').value,rating:Number(new FormData(e.target).get('rating')||5),message:$('betaMessage').value.trim(),app_version:'Shape 2.0 Pro Beta'};
        const {error}=await db.from('shape_beta_feedback').insert(payload);
        if(error) return toast('Não foi possível enviar: '+error.message,true);
        toast('Feedback enviado. Obrigado!');
        e.target.reset();
      };
    } catch(error) {
      console.error('[Shape Beta] Erro ao abrir feedback:',error);
      toast('Não foi possível abrir o feedback: '+(error?.message||'erro inesperado'),true);
    }
  }
  function start() {
    addStyles();addFeedbackNav();showBanner();
    const host=$('pageContent');
    if(!host) return;
    const observer=new MutationObserver(()=>showBanner());
    observer.observe(host,{childList:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start);
  else start();
})();