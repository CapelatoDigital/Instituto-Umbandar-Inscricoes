// App de inscrições do Instituto Cultural Umbandar
// Login com Google (Supabase Auth). Regras de acesso ficam no banco: supabase/schema.sql
'use strict';
const VERSAO = '1.0.0';

const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
});

const S = {
  cursos: [], user: null, aluno: null, minhas: [], coord: false, carregado: false, erro: false,
  insc: [], equipe: [], sel: null, int: new Set(), exp: new Set(), enviado: null, busy: false,
  papel: null, dono: false, hist: [], hPessoa: 'Todos', hPer: '30', hTipo: 'Tudo', fCurso: 'Todos', fStatus: 'Todos', fInt: 'Todos', busca: '', confirm: null
};
const STATUS = ['Inscrito', 'Confirmada', 'Paga', 'Lista de espera', 'Cancelada'];
const ST_INT = ['Interesse', 'Avisado'];
const COMO = ['Instagram', 'Indicação de amigo', 'WhatsApp', 'Já frequento o Umbandar', 'Google', 'Outro'];
const MODS = ['Presencial', 'Online ao vivo', 'Online gravado', 'Híbrido'];
const VIEWS = ['inscrever', 'inscritos', 'interesses', 'cursos', 'resumo', 'equipe', 'historico'];

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => (+n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => { let s = String(v ?? '').trim().replace(/\s|R\$/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isNaN(n) ? 0 : n; };
const pad = n => String(n).padStart(2, '0');
const dataBR = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return d ? `${d}/${m}/${y}` : s; };
const dh = s => { const d = new Date(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const pcls = s => 'p-' + String(s).split(' ')[0];
const fone = s => String(s || '').replace(/\D/g, '');
const wa = s => { let n = fone(s); if (n.length <= 11) n = '55' + n; return 'https://wa.me/' + n; };
const opts = (a, sel) => a.map(o => `<option${o === sel ? ' selected' : ''}>${esc(o)}</option>`).join('');
const curso = id => S.cursos.find(c => c.id === id);
const abertos = () => S.cursos.filter(c => c.aberto).sort((x, y) => (x.inicio || '9999').localeCompare(y.inicio || '9999') || (x.ordem ?? 999) - (y.ordem ?? 999));
const fechados = () => S.cursos.filter(c => !c.aberto);
const PAPEIS = [['master', 'Desenvolvedor master'], ['desenvolvedor', 'Desenvolvedor'], ['administrador', 'Administrador'], ['financeiro', 'Financeiro'], ['coordenacao', 'Coordenação'], ['visualizador', 'Visualizador']];
const nomePapel = k => (PAPEIS.find(p => p[0] === k) || [k, k])[1];
const dev = () => S.coord && ['master', 'desenvolvedor'].includes(S.papel);
const admin = () => S.coord && ['master', 'desenvolvedor', 'administrador'].includes(S.papel);
const edita = () => S.coord && S.papel !== 'visualizador';
const podeVer = v => v === 'historico' ? S.coord && S.dono : v === 'equipe' || v === 'cursos' ? admin() : v === 'resumo' ? admin() || (S.coord && S.papel === 'financeiro') : true;
const view = () => { const h = location.hash.slice(1); return S.coord && VIEWS.includes(h) && podeVer(h) ? h : 'inscrever'; };
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3000); }
function erroMsg(e) { console.error(e); return 'Não foi possível salvar. Verifique a internet e tente de novo.'; }
const GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

// Guarda a escolha antes de ir para o Google, para não perder na volta
function guardarEscolha() { try { sessionStorage.setItem('umb-sel', JSON.stringify({ sel: S.sel, int: [...S.int] })); } catch (e) {} }
function recuperarEscolha() { try { const v = JSON.parse(sessionStorage.getItem('umb-sel') || 'null'); if (v) { S.sel = v.sel; S.int = new Set(v.int || []); } sessionStorage.removeItem('umb-sel'); } catch (e) {} }

async function entrar() {
  guardarEscolha();
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
  if (error) toast('Não foi possível abrir o login do Google.');
}
async function sair() { await sb.auth.signOut(); location.hash = ''; }

/* ================= Tela do aluno ================= */
function metaCurso(c) {
  return [c.inicio ? `<span>Início <b>${esc(dataBR(c.inicio))}</b></span>` : '', c.horario ? `<span>${esc(c.horario)}</span>` : '', c.modalidade ? `<span>${esc(c.modalidade)}</span>` : '',
    +c.valor ? `<span><b>${brl(c.valor)}</b></span>` : '', c.vagas ? `<span>${+c.vagas} vagas</span>` : ''].join('');
}
function vInscrever() {
  if (S.enviado) {
    const e = S.enviado, ints = e.interesses || [];
    return `<section class="panel done"><div class="big">Inscrição recebida!</div><p class="lead" style="margin:12px auto 0">Obrigado, ${esc(e.nome.split(' ')[0])}. ${e.cursoNome ? `Sua inscrição em <b>${esc(e.cursoNome)}</b> foi registrada. ` : ''}${ints.length ? `Anotamos seu interesse em <b>${ints.map(esc).join(', ')}</b>. ` : ''}${e.cursoNome ? `A coordenação vai falar com você pelo WhatsApp ${esc(e.whatsapp)} para confirmar a vaga e o pagamento.` : `Enviaremos as datas e horários pelo WhatsApp ${esc(e.whatsapp)} assim que forem liberados.`}</p>${e.email ? '<p class="lead" style="margin:10px auto 0">Enviamos uma confirmação para o seu e-mail.</p>' : ''}<p class="lead" style="margin:10px auto 18px">Axé!</p><button class="btn" data-act="nova">Voltar</button></section>`;
  }
  const cs = abertos(), fs = fechados();
  const jaInsc = new Set(S.minhas.filter(m => m.tipo === 'inscricao' && m.status !== 'Cancelada').map(m => m.curso_id));
  const jaInt = new Set(S.minhas.filter(m => m.tipo === 'interesse').map(m => m.curso_id));
  const SEM = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const semana = d => { if (!d) return ''; const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number); return SEM[new Date(y, m - 1, dd).getDay()]; };
  const lista = cs.map(c => {
    const ja = jaInsc.has(c.id), on = S.sel === c.id, aberto = S.exp.has(c.id);
    const resumo = [c.inicio ? `<span>📅 <b>${esc(dataBR(c.inicio))}</b> (${esc(semana(c.inicio))})</span>` : '', c.horario ? `<span>🕐 ${esc(c.horario)}</span>` : '', c.modalidade ? `<span>📍 ${esc(c.modalidade)}</span>` : ''].join('');
    const mv = String(c.descricao || '').match(/\*\*(Valor:[^*]+?)\.?\*\*\n?/), desc = mv ? String(c.descricao).replace(mv[0], '') : c.descricao;
    const det = aberto ? `<div class="det">${mv ? `<div class="preco">${esc(mv[1])}</div>` : (+c.valor ? `<div class="preco">${brl(c.valor)}</div>` : '')}${mv || +c.valor ? `<div class="nota">*O pagamento da ${/matr[ií]cula/i.test(mv ? mv[1] : '') ? 'matrícula' : 'inscrição'} garante a vaga e deve ser feito antecipadamente.</div>` : ''}${desc ? `<div class="ds">${fmt(desc)}</div>` : ''}${c.local ? `<div class="ds"><b>Local: ${esc(c.local)}</b></div>` : ''}${c.vagas ? `<div class="ds"><b>Vagas:</b> ${+c.vagas}</div>` : ''}${c.requisitos ? `<div class="ds">${fmt(c.requisitos)}</div>` : ''}</div>` : '';
    return `<div class="curso${on ? ' on' : ''}${aberto ? ' aberto' : ''}"><button type="button" class="topo" data-act="exp" data-id="${esc(c.id)}" aria-expanded="${aberto}"><span class="tag">Turma aberta</span><div class="nm">${esc(c.nome)}</div><div class="meta">${resumo}</div></button>${det}
      <div class="cbtns"><button type="button" class="btn" data-act="exp" data-id="${esc(c.id)}">${aberto ? 'Menos informações' : 'Mais informações'}</button>${ja ? '<span class="ja">✓ Você já está inscrito</span>' : `<button type="button" class="btn pri" data-act="sel" data-id="${esc(c.id)}">${on ? '✓ Selecionado' : 'Inscrever-se'}</button>`}</div></div>`;
  }).join('');
  const ints = fs.map(c => { const ja = jaInt.has(c.id), on = S.int.has(c.id); return `<button type="button" class="int${on ? ' on' : ''}${ja ? ' on ja' : ''}" data-act="int" data-id="${esc(c.id)}" aria-pressed="${on || ja}" ${ja ? 'disabled title="Já marcado"' : ''}><span class="box"></span><span>${esc(c.nome)}${c.inicio ? `<small class="idt">${esc(dataBR(c.inicio).slice(0, 5))} · ${esc(semana(c.inicio).split('-')[0])}</small>` : (c.horario ? `<small class="idt">${esc(c.horario)}</small>` : '')}</span></button>`; }).join('');
  const meus = S.minhas.filter(m => !(m.tipo === 'interesse' && jaInsc.has(m.curso_id))).map(m => ({ ...m, nome: (curso(m.curso_id) || {}).nome || 'Curso' }));
  const c = curso(S.sel), n = S.int.size;
  const a = S.aluno || {}, meta = (S.user && S.user.user_metadata) || {};
  const d = { nome: a.nome || meta.full_name || meta.name || '', email: a.email || (S.user && S.user.email) || '', whatsapp: a.whatsapp || '', endereco: a.endereco || '', ja_fez: a.ja_fez || '', como: a.como || '' };

  let form;
  if (!S.user) {
    form = `<section class="panel stack" id="finsc"><h2 style="margin:0">2. Entre com sua conta Google</h2>
      ${c || n ? `<div class="sub" style="color:var(--accent);font-weight:700">${c ? 'Inscrição: ' + esc(c.nome) : ''}${c && n ? '<br>' : ''}${n ? `Interesse em ${n} ${n > 1 ? 'cursos' : 'curso'}` : ''}</div>` : ''}
      <p class="lead" style="margin:0">Para enviar sua inscrição, entre com sua conta Google. Assim você acompanha seus cursos e não precisa preencher tudo de novo.</p>
      <button type="button" class="google" data-act="entrar">${GOOGLE}Entrar com Google</button>
      <p class="sub" style="margin:0">Usamos apenas seu nome e e-mail do Google para identificar sua inscrição.</p></section>`;
  } else {
    form = `<form class="panel stack" id="finsc"><h2 style="margin:0">2. Seus dados</h2>
   ${c || n ? `<div class="sub" style="color:var(--accent);font-weight:700">${c ? 'Inscrição: ' + esc(c.nome) : ''}${c && n ? '<br>' : ''}${n ? `Interesse em ${n} ${n > 1 ? 'cursos' : 'curso'}` : ''}</div>` : '<div class="sub">Escolha ao lado os cursos que você tem interesse.</div>'}
   <div class="field"><label for="i_nome">Nome completo</label><input id="i_nome" required autocomplete="name" value="${esc(d.nome)}"></div>
   <div class="row"><div class="field"><label for="i_wpp">Telefone com WhatsApp</label><input id="i_wpp" required inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000" value="${esc(d.whatsapp)}"></div>
   <div class="field"><label for="i_mail">E-mail</label><input id="i_mail" type="email" value="${esc(d.email)}" readonly></div></div>
   ${c ? `<div class="field"><label for="i_end">Endereço completo</label><textarea id="i_end" rows="2" autocomplete="street-address" placeholder="Rua ou Av., número, complemento, bairro, cidade, estado, CEP">${esc(d.endereco)}</textarea></div>` : ''}
   <div class="field"><span class="lbl">Já fez algum curso no Umbandar?</span><div class="row" style="gap:8px">${['Sim', 'Não'].map(o => `<label class="check" style="flex:0 0 auto"><input type="radio" name="i_ja" value="${o}" ${d.ja_fez === o ? 'checked' : ''}> ${o}</label>`).join('')}</div></div>
   <div class="field"><label for="i_como">Como conheceu o Umbandar?</label><select id="i_como"><option value="">Selecione</option>${opts(COMO, d.como)}</select></div>
   <div class="field"><label for="i_obs">Dúvidas ou perguntas (opcional)</label><textarea id="i_obs" rows="2"></textarea></div>
   ${c ? `<label class="check"><input type="checkbox" id="i_ciente"> Estou ciente de que a inscrição não garante a vaga. A coordenação entra em contato para confirmar${c.entrevista ? ' e agendar a entrevista' : ''}.</label>` : ''}
   <label class="check"><input type="checkbox" id="i_ok"> Autorizo o Instituto Umbandar a usar meus dados para contato sobre os cursos.</label>
   <button class="btn pri wide" ${(c || n) && !S.busy ? '' : 'disabled'}>${S.busy ? 'Enviando…' : c ? 'Enviar inscrição' : 'Enviar'}</button>
  </form>`;
  }
  return `<div class="head"><div><p class="kick">Cursos livres</p><h1>Faça sua inscrição</h1><p class="lead">Escolha os cursos que você quer fazer, preencha seus dados e a coordenação do Instituto entra em contato com você.</p></div></div>
 ${meus.length ? `<section class="panel" style="margin-bottom:18px"><h2>Seus cursos</h2><div class="list">${meus.map(m => { const cc = curso(m.curso_id), pode = m.tipo === 'interesse' && cc && cc.aberto && !jaInsc.has(m.curso_id); return `<div class="item"><div class="main nm">${esc(m.nome)}</div><div class="acts"><span class="pill ${pcls(m.status)}">${esc(m.status === 'Avisado' ? 'Interesse' : m.status)}</span>${pode ? `<button type="button" class="btn sm pri" data-act="sel" data-id="${esc(m.curso_id)}">Inscrever-se</button>` : ''}</div></div>`; }).join('')}</div></section>` : ''}
 <div class="grid2">
  <section>${cs.length ? `<h2>Turmas abertas</h2><div class="cursos" style="margin-bottom:22px">${lista}</div>` : ''}
   ${fs.length ? `<h2>${cs.length ? 'Outros cursos' : '1. Escolha o curso'}</h2><div class="aviso">Marque os cursos que você tem interesse em fazer, quantos quiser. A data prevista aparece embaixo de cada nome. <b>Enviaremos os horários e todas as informações pelo WhatsApp assim que as inscrições abrirem.</b></div><div class="ints">${ints}</div>` : ''}
   ${!cs.length && !fs.length ? '<div class="panel empty"><b>Nenhum curso no momento</b>Acompanhe o Instagram @institutoumbandar.</div>' : ''}</section>
  ${form}
 </div>`;
}

async function enviar(ev) {
  ev.preventDefault();
  const c = curso(S.sel); const ids = [...S.int].filter(curso);
  if ((!c && !ids.length) || S.busy || !S.user) return;
  const g = id => { const e = $(id); return e ? e.value.trim() : ''; };
  const d = { nome: g('#i_nome'), whatsapp: g('#i_wpp'), ja_fez: (document.querySelector('input[name=i_ja]:checked') || {}).value || '', como: $('#i_como').value };
  const obs = g('#i_obs');
  if (c) d.endereco = g('#i_end');
  if (!d.nome || fone(d.whatsapp).length < 10) { toast('Confira o nome e o WhatsApp com DDD'); return; }
  if (c && (!d.endereco || !d.ja_fez)) { toast('Preencha o endereço e se já fez curso'); return; }
  if (!$('#i_ok').checked || (c && !$('#i_ciente').checked)) { toast(c ? 'Marque as duas confirmações para enviar' : 'Marque a autorização para enviar'); return; }
  S.busy = true; render();
  try {
    const { error: e1 } = await sb.from('alunos').upsert({ user_id: S.user.id, email: S.user.email || '', ...d, atualizado_em: new Date().toISOString() });
    if (e1) throw e1;
    const rows = [];
    if (c) rows.push({ user_id: S.user.id, curso_id: c.id, tipo: 'inscricao', status: 'Inscrito', obs });
    ids.forEach(id => rows.push({ user_id: S.user.id, curso_id: id, tipo: 'interesse', status: 'Interesse', obs }));
    const { error: e2 } = await sb.from('inscricoes').upsert(rows, { onConflict: 'user_id,curso_id,tipo', ignoreDuplicates: true });
    if (e2) throw e2;
    // e-mail de confirmação (não trava o envio se falhar)
    sb.functions.invoke('enviar-confirmacao', { body: { cursos: rows.map(r => r.curso_id) } })
      .then(r => { if (r && r.data && r.data.enviado && S.enviado) { S.enviado.email = true; render(); } }).catch(() => {});
    S.enviado = { nome: d.nome, whatsapp: d.whatsapp, cursoNome: c ? c.nome : '', interesses: ids.map(i => curso(i).nome) };
    S.sel = null; S.int = new Set(); scrollTo(0, 0);
    await carregarMeus();
  } catch (err) { toast(erroMsg(err)); }
  S.busy = false; render();
}

/* ================= Coordenação ================= */
const aluno = i => i.alunos || {};
function filtrar(tipo, fCurso, fStatus) {
  const q = S.busca.toLowerCase();
  return S.insc.filter(i => i.tipo === tipo && (fCurso === 'Todos' || i.curso_id === fCurso) && (!fStatus || fStatus === 'Todos' || i.status === fStatus) &&
    (!q || [aluno(i).nome, aluno(i).whatsapp, aluno(i).email, aluno(i).endereco].join(' ').toLowerCase().includes(q)));
}
function linha(i, sts) {
  const a = aluno(i), conf = S.confirm === i.id;
  return `<div class="item"><div class="main"><div class="nm">${esc(a.nome || a.email)} <span class="pill ${pcls(i.status)}">${esc(i.status)}</span></div>
  <div class="sub">${esc((curso(i.curso_id) || {}).nome || '—')} · ${dh(i.criado_em)}</div>
  <div class="sub">${esc(a.whatsapp)}${a.email ? ' · ' + esc(a.email) : ''}${a.ja_fez ? ' · já fez curso: ' + esc(a.ja_fez) : ''}${a.como ? ' · veio por ' + esc(a.como) : ''}</div>
  ${i.tipo === 'inscricao' && a.endereco ? `<div class="sub">${esc(a.endereco)}</div>` : ''}${i.obs ? `<div class="sub duvida"><b>Dúvida:</b> ${esc(i.obs)}</div>` : ''}</div>
  <div class="acts">${edita() ? `<select data-act="status" data-id="${esc(i.id)}" aria-label="Status">${opts(sts, i.status)}</select>` : ''}
  ${a.whatsapp ? `<a class="btn sm" href="${wa(a.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
  ${admin() ? `<button class="btn sm danger" data-act="excluir" data-id="${esc(i.id)}">${conf ? 'Confirmar' : 'Excluir'}</button>` : ''}</div></div>`;
}
function chipsCursos(tipo, atual, act) {
  const cont = {}; S.insc.filter(i => i.tipo === tipo).forEach(i => cont[i.curso_id] = (cont[i.curso_id] || 0) + 1);
  return `<div class="chips"><button class="chip${atual === 'Todos' ? ' on' : ''}" data-act="${act}" data-c="Todos">Todos os cursos</button>${S.cursos.filter(c => cont[c.id]).map(c => `<button class="chip${atual === c.id ? ' on' : ''}" data-act="${act}" data-c="${esc(c.id)}">${esc(c.nome)} · ${cont[c.id]}</button>`).join('')}</div>`;
}
function vInscritos() {
  const fs = filtrar('inscricao', S.fCurso, S.fStatus), tot = S.insc.filter(i => i.tipo === 'inscricao').length;
  return `<div class="head"><div><h1>Inscritos</h1><div class="sub">${fs.length} de ${tot} inscrições em turmas abertas</div></div><button class="btn" data-act="copiar" data-t="inscricao" ${fs.length ? '' : 'disabled'}>Copiar lista</button></div>
  ${chipsCursos('inscricao', S.fCurso, 'fc')}
  <div class="chips">${['Todos', ...STATUS].map(s => `<button class="chip${S.fStatus === s ? ' on' : ''}" data-act="fs" data-c="${esc(s)}">${esc(s)}</button>`).join('')}</div>
  <section class="panel"><div class="field" style="margin-bottom:8px"><input id="busca" placeholder="Buscar por nome, telefone, e-mail ou endereço" value="${esc(S.busca)}"></div>
  <div class="list">${fs.map(i => linha(i, STATUS)).join('') || (tot ? '<div class="empty">Ninguém nesse filtro.</div>' : '<div class="empty"><b>Nenhuma inscrição ainda</b>As inscrições em turmas abertas aparecem aqui.</div>')}</div></section>`;
}
function pessoasInteresse() {
  const q = S.busca.toLowerCase(), por = new Map();
  S.insc.filter(i => i.tipo === 'interesse').forEach(i => {
    if (!por.has(i.user_id)) por.set(i.user_id, { user_id: i.user_id, a: aluno(i), itens: [], ult: '' });
    const p = por.get(i.user_id); p.itens.push(i); if (String(i.criado_em) > p.ult) p.ult = String(i.criado_em);
  });
  const ordem = id => (curso(id) || {}).ordem ?? 999;
  return [...por.values()]
    .map(p => ({ ...p, itens: p.itens.sort((x, y) => ordem(x.curso_id) - ordem(y.curso_id)) }))
    .filter(p => (S.fInt === 'Todos' || p.itens.some(i => i.curso_id === S.fInt)) &&
      (!q || [p.a.nome, p.a.whatsapp, p.a.email].join(' ').toLowerCase().includes(q)))
    .sort((x, y) => y.ult.localeCompare(x.ult));
}
function vInteresses() {
  const all = S.insc.filter(i => i.tipo === 'interesse'), ps = pessoasInteresse(), tot = new Set(all.map(i => i.user_id)).size;
  const card = p => {
    const a = p.a, duv = [...new Set(p.itens.map(i => i.obs).filter(Boolean))], av = p.itens.filter(i => i.status === 'Avisado').length;
    const chips = p.itens.map(i => { const nm = (curso(i.curso_id) || {}).nome || '—', ok = i.status === 'Avisado', conf = S.confirm === i.id;
      return `<span class="ci${ok ? ' av' : ''}${S.fInt === i.curso_id ? ' hl' : ''}"><button type="button" ${edita() ? '' : 'disabled '}data-act="avisar" data-id="${esc(i.id)}" title="${ok ? 'Avisado — toque para desfazer' : 'Toque quando avisar esta pessoa'}">${ok ? '✓ ' : ''}${esc(nm)}</button>${admin() ? `<button type="button" class="x${conf ? ' on' : ''}" data-act="tirarInt" data-id="${esc(i.id)}" aria-label="Remover interesse em ${esc(nm)}">${conf ? 'Remover?' : '×'}</button>` : ''}</span>`; }).join('');
    return `<div class="pessoa"><div class="pinfo"><div class="nm">${esc(a.nome || a.email)}</div>
      <div class="sub">${esc(a.whatsapp)}${a.email ? ' · ' + esc(a.email) : ''}</div>
      <div class="sub">${[a.ja_fez ? 'já fez curso: ' + a.ja_fez : '', a.como ? 'veio por ' + a.como : '', 'desde ' + dataBR(p.ult)].filter(Boolean).map(esc).join(' · ')}</div>
      ${duv.length ? `<div class="sub duvida"><b>Dúvida:</b> ${duv.map(esc).join(' / ')}</div>` : ''}
      <div class="pacts">${a.whatsapp ? `<a class="btn sm" href="${wa(a.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<span class="sub">${p.itens.length} ${p.itens.length > 1 ? 'cursos' : 'curso'}${av ? ` · ${av} avisado${av > 1 ? 's' : ''}` : ''}</span></div></div>
      <div class="cis">${chips}</div></div>`;
  };
  return `<div class="head"><div><h1>Interesses</h1><div class="sub">Quem quer ser avisado quando abrir turma · ${tot} ${tot === 1 ? 'pessoa' : 'pessoas'}</div></div><button class="btn" data-act="copiarInt" ${ps.length ? '' : 'disabled'}>Copiar lista</button></div>
  ${chipsCursos('interesse', S.fInt, 'fi')}
  <section class="panel"><div class="field" style="margin-bottom:6px"><input id="busca" placeholder="Buscar por nome, telefone ou e-mail" value="${esc(S.busca)}"></div>
  <p class="sub" style="margin:0 0 6px">${!edita() ? 'Cursos em verde com ✓ são os que a coordenação já avisou.' : `Toque no curso quando avisar a pessoa: ele fica verde com ✓.${admin() ? ' O × remove aquele interesse.' : ''}`}</p>
  <div class="list">${ps.map(card).join('') || (all.length ? '<div class="empty">Ninguém nesse filtro.</div>' : '<div class="empty"><b>Nenhum interesse ainda</b>Quando alguém marcar cursos de interesse, aparece aqui.</div>')}</div></section>`;
}
function vCursos() {
  const rows = S.cursos.map(c => {
    const n = S.insc.filter(i => i.curso_id === c.id && i.tipo === 'inscricao' && i.status !== 'Cancelada').length;
    const ni = S.insc.filter(i => i.curso_id === c.id && i.tipo === 'interesse').length; const conf = S.confirm === c.id;
    return `<div class="item"><div class="main"><div class="nm">${esc(c.nome)} ${c.aberto ? '<span class="pill p-Aberto">Turma aberta</span>' : '<span class="pill p-Interesse">Só interesse</span>'}</div>
    <div class="sub">${[c.inicio ? 'início ' + dataBR(c.inicio) : '', c.horario, c.modalidade, +c.valor ? brl(c.valor) : ''].filter(Boolean).map(esc).join(' · ')}</div>
    <div class="sub">${n} inscritos${c.vagas ? ' de ' + (+c.vagas) + ' vagas' : ''} · ${ni} interessados</div></div>
    <div class="acts"><button class="btn sm" data-act="toggle" data-id="${esc(c.id)}">${c.aberto ? 'Fechar inscrições' : 'Abrir inscrições'}</button><button class="btn sm" data-act="editar" data-id="${esc(c.id)}">Editar</button><button class="btn sm danger" data-act="excluirC" data-id="${esc(c.id)}">${conf ? 'Confirmar' : 'Excluir'}</button></div></div>`;
  }).join('');
  return `<div class="head"><div><h1>Cursos</h1><div class="sub">Cursos com turma aberta recebem inscrição. Os outros aparecem como curso de interesse.</div></div><button class="btn pri" data-act="novo">Novo curso</button></div>
  <section class="panel"><div class="list">${rows || '<div class="empty"><b>Nenhum curso cadastrado</b>Toque em “Novo curso”.</div>'}</div></section>`;
}
function barras(obj) {
  const e = Object.entries(obj).sort((a, b) => b[1] - a[1]), m = e[0]?.[1] || 1;
  return e.length ? e.map(([k, v]) => `<div class="brow"><div class="t"><span>${esc(k)}</span><b>${v}</b></div><div class="bar"><i style="width:${Math.max(3, v / m * 100)}%"></i></div></div>`).join('') : '<div class="empty">Sem dados ainda.</div>';
}
function vResumo() {
  const ins = S.insc.filter(i => i.tipo === 'inscricao' && i.status !== 'Cancelada'), it = S.insc.filter(i => i.tipo === 'interesse');
  const conf = ins.filter(i => i.status === 'Confirmada' || i.status === 'Paga').length;
  const rec = ins.filter(i => i.status === 'Paga').reduce((s, i) => s + (+(curso(i.curso_id) || {}).valor || 0), 0);
  const proc = {}; it.forEach(i => { const k = (curso(i.curso_id) || {}).nome || '—'; proc[k] = (proc[k] || 0) + 1; });
  const como = {}; const vistos = new Set(); S.insc.forEach(i => { if (vistos.has(i.user_id)) return; vistos.add(i.user_id); const k = aluno(i).como || 'Não informado'; como[k] = (como[k] || 0) + 1; });
  const ocup = S.cursos.filter(c => c.aberto).map(c => { const n = ins.filter(i => i.curso_id === c.id).length, t = +c.vagas || 0; return `<div class="brow"><div class="t"><span>${esc(c.nome)}</span><b>${n}${t ? ' / ' + t : ''}</b></div><div class="bar"><i style="width:${t ? Math.min(100, n / t * 100) : Math.min(100, n * 5)}%"></i></div></div>`; }).join('');
  return `<div class="head"><h1>Resumo</h1></div>
  <div class="tiles"><div class="tile"><div class="k">Inscrições ativas</div><div class="v">${ins.length}</div></div>
  <div class="tile"><div class="k">Aguardando contato</div><div class="v">${ins.filter(i => i.status === 'Inscrito' || i.status === 'Nova').length}</div></div>
  <div class="tile"><div class="k">Confirmadas ou pagas</div><div class="v">${conf}</div></div>
  <div class="tile"><div class="k">Recebido (status Paga)</div><div class="v">${brl(rec)}</div></div>
  <div class="tile"><div class="k">Pessoas com interesse</div><div class="v">${new Set(it.map(i => i.user_id)).size}</div></div></div>
  <div class="grid2"><section class="panel"><h2>Cursos mais procurados (interesse)</h2>${barras(proc)}${ocup ? `<h2 style="margin-top:18px">Ocupação das turmas abertas</h2>${ocup}` : ''}</section>
  <section class="panel"><h2>Como conheceram o Umbandar</h2>${barras(como)}</section></div>`;
}
const FUNCOES = [
  ['Desenvolvedor master', 'Acesso total. Só ele libera, muda ou tira a função Desenvolvedor. Exclusivo de capelatodigital e sacerdotefelipecapelato.'],
  ['Desenvolvedor', 'Acesso total: inscritos, interesses, cursos, resumo e equipe. Adiciona Administradores, Financeiro, Coordenação e Visualizadores.'],
  ['Administrador', 'Altera status, exclui inscritos e interesses, cria e edita cursos. Na Equipe, adiciona Administradores, Financeiro, Coordenação e Visualizadores.'],
  ['Financeiro', 'Inscritos, Interesses e Resumo (valores e ocupação). Altera status, marca avisados e chama no WhatsApp. Não exclui nem adiciona ninguém.'],
  ['Coordenação', 'Inscritos e Interesses. Altera status, marca avisados e chama no WhatsApp. Não vê o Resumo, não exclui nem adiciona ninguém.'],
  ['Visualizador', 'Só consulta Inscritos e Interesses. Não vê o Resumo, não altera status, não exclui nem adiciona ninguém.']
].map(([t, d]) => `<div><b>${t}</b><span>${d}</span></div>`).join('');
function vEquipe() {
  const eu = (S.user.email || '').toLowerCase();
  return `<div class="head"><div><h1>Equipe</h1><div class="sub">Escolha a função de cada pessoa. Quem entra com o e-mail do Google listado aqui vê o painel conforme a função.</div></div></div>
  <section class="panel"><form class="row" id="feq" style="margin-bottom:12px"><div class="field" style="flex:3 1 220px"><label for="eq_mail">E-mail Google</label><input id="eq_mail" type="email" required placeholder="nome@gmail.com"></div><div class="field" style="flex:2 1 160px"><label for="eq_nome">Nome</label><input id="eq_nome"></div><div class="field" style="flex:1 1 150px"><label for="eq_papel">Acesso</label><select id="eq_papel">${PAPEIS.filter(([k]) => k !== 'master' && (k !== 'desenvolvedor' || S.dono)).map(([k, l]) => `<option value="${k}"${k === 'coordenacao' ? ' selected' : ''}>${l}</option>`).join('')}</select></div><button class="btn pri" style="flex:0 0 auto;align-self:end">Adicionar</button></form>
  <div class="funcoes">${FUNCOES}</div>
  <div class="list">${S.equipe.map(p => `<div class="item"><div class="main"><div class="nm">${esc(p.nome || p.email)}${p.email === eu ? ' (você)' : ''}</div><div class="sub">${esc(p.email)}</div></div>${p.email === eu || p.papel === 'master' || (p.papel === 'desenvolvedor' && !S.dono) ? `<span class="pill p-Aberto">${esc(nomePapel(p.papel))}</span>` : `<div class="acts"><select data-act="papel" data-id="${esc(p.email)}" aria-label="Acesso de ${esc(p.nome || p.email)}">${PAPEIS.filter(([k]) => k !== 'master' && (k !== 'desenvolvedor' || S.dono)).map(([k, l]) => `<option value="${k}"${p.papel === k ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm danger" data-act="tirarEq" data-id="${esc(p.email)}">${S.confirm === p.email ? 'Confirmar' : 'Remover'}</button></div>`}</div>`).join('')}</div></section>`;
}

/* ================= Histórico (só masters) ================= */
function filtrarHist() {
  const lim = S.hPer === 'Tudo' ? 0 : S.hPer === 'hoje' ? new Date().setHours(0, 0, 0, 0) : Date.now() - (+S.hPer) * 864e5;
  const q = S.busca.toLowerCase();
  return S.hist.filter(h => (S.hPessoa === 'Todos' || (h.email || 'sistema') === S.hPessoa) && (!lim || new Date(h.quando) >= lim) &&
    (S.hTipo === 'Tudo' || (S.hTipo === 'Acessos' ? h.acao === 'Acesso' : h.acao !== 'Acesso')) &&
    (!q || [h.nome, h.email, h.descricao, h.area].join(' ').toLowerCase().includes(q)));
}
function vHistorico() {
  const pessoas = [...new Map(S.hist.map(h => [h.email || 'sistema', h.nome || h.email || 'Sistema'])).entries()];
  const fs = filtrarHist();
  const chip = (act, val, atual, txt) => `<button class="chip${atual === val ? ' on' : ''}" data-act="${act}" data-c="${esc(val)}">${esc(txt)}</button>`;
  const ac = { Acesso: 'p-Aberto', Criou: 'p-Nova', Alterou: 'p-Lista', Excluiu: 'p-Cancelada' };
  return `<div class="head"><div><h1>Histórico</h1><div class="sub">Tudo o que a equipe faz no painel, registrado automaticamente. Só os Desenvolvedores master veem esta aba.</div></div><div class="row" style="flex:0 0 auto;gap:8px"><button class="btn" data-act="atualizarHist">Atualizar</button><button class="btn pri" data-act="baixarHist" ${fs.length ? '' : 'disabled'}>Baixar planilha</button></div></div>
  <div class="chips">${chip('hper', 'hoje', S.hPer, 'Hoje')}${chip('hper', '7', S.hPer, 'Últimos 7 dias')}${chip('hper', '30', S.hPer, 'Últimos 30 dias')}${chip('hper', 'Tudo', S.hPer, 'Tudo')}</div>
  <div class="chips">${chip('htipo', 'Tudo', S.hTipo, 'Acessos e alterações')}${chip('htipo', 'Alteracoes', S.hTipo, 'Só alterações')}${chip('htipo', 'Acessos', S.hTipo, 'Só acessos')}</div>
  <div class="chips">${chip('hpes', 'Todos', S.hPessoa, 'Toda a equipe')}${pessoas.map(([e, n]) => chip('hpes', e, S.hPessoa, n)).join('')}</div>
  <section class="panel"><div class="field" style="margin-bottom:8px"><input id="busca" placeholder="Buscar por pessoa, aluno ou curso" value="${esc(S.busca)}"></div>
  ${fs.length ? `<div class="list">${fs.map(h => `<div class="item hist"><div class="main"><div class="sub">${esc(dh(h.quando))} · <b>${esc(h.nome || h.email || 'Sistema')}</b>${h.papel ? ' · ' + esc(nomePapel(h.papel)) : ''}</div><div class="nm" style="font-weight:500">${esc(h.descricao)}</div></div><div class="acts"><span class="pill ${ac[h.acao] || ''}">${esc(h.acao)}</span>${h.area ? `<span class="sub">${esc(h.area)}</span>` : ''}</div></div>`).join('')}</div>` : '<div class="empty"><b>Nada registrado neste filtro</b>O histórico começa a contar a partir de 13/12/2026.</div>'}</section>`;
}
function baixarHist() {
  const fs = filtrarHist(), cl = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const linhas = [['Data', 'Hora', 'Pessoa', 'E-mail', 'Função', 'Ação', 'Área', 'Descrição']].concat(fs.map(h => {
    const d = new Date(h.quando);
    return [`${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`, h.nome || 'Sistema', h.email || '', h.papel ? nomePapel(h.papel) : '', h.acao, h.area || '', h.descricao];
  }));
  const csv = '\ufeff' + linhas.map(l => l.map(cl).join(';')).join('\r\n');
  const a = document.createElement('a'), hoje = new Date();
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `historico-equipe-umbandar-${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}.csv`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast('Planilha baixada – abre no Excel ou Google Planilhas');
}

/* ================= Render ================= */
function render() {
  const v = view();
  $('#nav').hidden = !S.coord; document.body.classList.toggle('coord', S.coord);
  document.querySelectorAll('#nav a').forEach(a => { a.classList.toggle('on', a.dataset.v === v); a.hidden = !podeVer(a.dataset.v); });
  const ativo = document.querySelector('#nav a.on'); if (ativo && innerWidth <= 900) ativo.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const u = S.user, meta = (u && u.user_metadata) || {};
  $('#conta').innerHTML = u ? `${meta.avatar_url ? `<img src="${esc(meta.avatar_url)}" alt="" referrerpolicy="no-referrer">` : ''}<span class="nome">${esc((meta.full_name || u.email || '').split(' ')[0])}</span><button class="sair" data-act="sair">Sair</button>` : '';
  if (!S.carregado) return;
  const fe = document.activeElement, fid = fe && fe.id, pos = fid && fe.selectionStart;
  const keep = {}; document.querySelectorAll('#finsc input,#finsc select,#finsc textarea,#feq input').forEach(e => { if (e.id) keep[e.id] = e.type === 'checkbox' ? e.checked : e.value; });
  const ja = (document.querySelector('input[name=i_ja]:checked') || {}).value;
  $('#app').innerHTML = (S.erro ? '<div class="banner">Não foi possível carregar os dados. Verifique a internet e recarregue a página.</div>' : '') +
    ({ inscrever: vInscrever, inscritos: vInscritos, interesses: vInteresses, cursos: vCursos, resumo: vResumo, equipe: vEquipe, historico: vHistorico }[v])();
  for (const [k, val] of Object.entries(keep)) { const e = document.getElementById(k); if (e && !e.readOnly) { if (e.type === 'checkbox') e.checked = val; else e.value = val; } }
  if (ja) { const e = document.querySelector(`input[name=i_ja][value="${ja}"]`); if (e) e.checked = true; }
  if (fid) { const el = document.getElementById(fid); if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } }
}

/* ================= Inscrição rápida (aluno já cadastrado) ================= */
function confirmarRapida(c) {
  if (!c) return;
  const a = S.aluno, m = $('#modal');
  const mv = String(c.descricao || '').match(/\*\*(Valor:[^*]+?)\.?\*\*/);
  const falta = { end: !a.endereco, ja: !a.ja_fez };
  m.innerHTML = `<form class="box" id="frap"><h1 style="font-size:36px;margin:0">Confirmar inscrição</h1>
  <div class="rap-curso"><div class="nm">${esc(c.nome)}</div><div class="sub">${[c.inicio ? '📅 ' + esc(dataBR(c.inicio)) : '', c.horario ? '🕐 ' + esc(c.horario) : '', c.modalidade ? '📍 ' + esc(c.modalidade) : ''].filter(Boolean).join(' · ')}</div>${mv ? `<div class="preco" style="margin-top:6px">${esc(mv[1])}</div>` : ''}</div>
  <div class="rap-dados"><span class="lbl">Seus dados</span>
   <div><b>${esc(a.nome)}</b></div><div>WhatsApp: ${esc(a.whatsapp)}</div><div>${esc(a.email || (S.user && S.user.email) || '')}</div>${a.endereco ? `<div>${esc(a.endereco)}</div>` : ''}
   <button type="button" class="linkbtn" data-act="editarDados" data-id="${esc(c.id)}">Alterar meus dados</button></div>
  ${falta.end ? `<div class="field"><label for="r_end">Endereço completo</label><textarea id="r_end" rows="2" autocomplete="street-address" placeholder="Rua ou Av., número, complemento, bairro, cidade, estado, CEP"></textarea></div>` : ''}
  ${falta.ja ? `<div class="field"><span class="lbl">Já fez algum curso no Umbandar?</span><div class="row" style="gap:8px">${['Sim', 'Não'].map(o => `<label class="check" style="flex:0 0 auto"><input type="radio" name="r_ja" value="${o}"> ${o}</label>`).join('')}</div></div>` : ''}
  <div class="field"><label for="r_obs">Dúvidas ou perguntas (opcional)</label><textarea id="r_obs" rows="2"></textarea></div>
  <label class="check"><input type="checkbox" id="r_ciente"> Confirmo que quero me inscrever neste curso e estou ciente de que a inscrição não garante a vaga. A coordenação entra em contato para confirmar${c.entrevista ? ' e agendar a entrevista' : ''}.</label>
  <div class="row" style="margin-top:6px"><button type="button" class="btn" data-act="fechar">Cancelar</button><button class="btn pri" id="r_ok">Confirmar inscrição</button></div></form>`;
  m.hidden = false;
  $('#frap').onsubmit = async ev => {
    ev.preventDefault();
    if (S.busy) return;
    const upd = {};
    if (falta.end) { upd.endereco = $('#r_end').value.trim(); if (!upd.endereco) { toast('Preencha o endereço'); return; } }
    if (falta.ja) { upd.ja_fez = (document.querySelector('input[name=r_ja]:checked') || {}).value || ''; if (!upd.ja_fez) { toast('Responda se já fez curso no Umbandar'); return; } }
    if (!$('#r_ciente').checked) { toast('Marque a confirmação para continuar'); return; }
    S.busy = true; $('#r_ok').disabled = true; $('#r_ok').textContent = 'Enviando…';
    try {
      if (Object.keys(upd).length) { const { error } = await sb.from('alunos').update({ ...upd, atualizado_em: new Date().toISOString() }).eq('user_id', S.user.id); if (error) throw error; }
      const { error } = await sb.from('inscricoes').upsert([{ user_id: S.user.id, curso_id: c.id, tipo: 'inscricao', status: 'Inscrito', obs: $('#r_obs').value.trim() }], { onConflict: 'user_id,curso_id,tipo', ignoreDuplicates: true });
      if (error) throw error;
      sb.functions.invoke('enviar-confirmacao', { body: { cursos: [c.id] } })
        .then(r => { if (r && r.data && r.data.enviado && S.enviado) { S.enviado.email = true; render(); } }).catch(() => {});
      S.enviado = { nome: a.nome, whatsapp: a.whatsapp, cursoNome: c.nome, interesses: [] };
      S.sel = null; fechar(); scrollTo(0, 0);
      await carregarMeus();
    } catch (err) { toast(erroMsg(err)); }
    S.busy = false; render();
  };
}

/* ================= Modal de curso ================= */
function abrirCurso(c) {
  const e = c || { modalidade: 'Presencial', aberto: false }, m = $('#modal');
  m.innerHTML = `<form class="box" id="fcur"><h1 style="font-size:40px">${c ? 'Editar curso' : 'Novo curso'}</h1>
  <div class="field"><label for="c_nome">Nome do curso</label><input id="c_nome" required value="${esc(e.nome)}"></div>
  <div class="field"><label for="c_desc">Descrição (use **texto** para negrito)</label><textarea id="c_desc" rows="3" placeholder="O que o aluno vai aprender, para quem é…">${esc(e.descricao)}</textarea></div>
  <div class="row"><div class="field"><label for="c_ini">Data de início</label><input id="c_ini" type="date" value="${esc(e.inicio || '')}"></div>
  <div class="field"><label for="c_hor">Dias e horário</label><input id="c_hor" value="${esc(e.horario)}" placeholder="Ex.: Sábados, 14h às 17h"></div></div>
  <div class="row"><div class="field"><label for="c_mod">Modalidade</label><select id="c_mod">${opts([...new Set([...MODS, e.modalidade])], e.modalidade)}</select></div>
  <div class="field"><label for="c_loc">Local ou link</label><input id="c_loc" value="${esc(e.local)}" placeholder="Ex.: Mooca · SP"></div></div>
  <div class="row"><div class="field"><label for="c_val">Valor (R$)</label><input id="c_val" inputmode="decimal" value="${+e.valor ? String(e.valor).replace('.', ',') : ''}" placeholder="0,00"></div>
  <div class="field"><label for="c_vag">Vagas (opcional)</label><input id="c_vag" inputmode="numeric" value="${+e.vagas || ''}"></div></div>
  <div class="field"><label for="c_req">Requisitos e observações (opcional)</label><textarea id="c_req" rows="2" placeholder="Ex.: roupa branca, trazer material para anotações">${esc(e.requisitos)}</textarea></div>
  <label class="check"><input type="checkbox" id="c_ent" ${e.entrevista ? 'checked' : ''}> Exige entrevista antes de confirmar a vaga</label>
  <label class="check"><input type="checkbox" id="c_ab" ${e.aberto ? 'checked' : ''}> Turma aberta para inscrição (desmarcado = só lista de interesse)</label>
  <div class="row" style="margin-top:6px"><button type="button" class="btn" data-act="fechar">Cancelar</button><button class="btn pri">${c ? 'Salvar' : 'Cadastrar curso'}</button></div></form>`;
  m.hidden = false; $('#c_nome').focus();
  $('#fcur').onsubmit = async ev => {
    ev.preventDefault();
    const d = { nome: $('#c_nome').value.trim(), descricao: $('#c_desc').value.trim(), inicio: $('#c_ini').value || null, horario: $('#c_hor').value.trim(), modalidade: $('#c_mod').value, local: $('#c_loc').value.trim(),
      valor: num($('#c_val').value), vagas: Math.max(0, Math.round(num($('#c_vag').value))), requisitos: $('#c_req').value.trim(), entrevista: $('#c_ent').checked, aberto: $('#c_ab').checked };
    if (!d.nome) return;
    if (!c) d.ordem = Math.max(0, ...S.cursos.map(x => +x.ordem || 0)) + 1;
    const { error } = c ? await sb.from('cursos').update(d).eq('id', c.id) : await sb.from('cursos').insert(d);
    if (error) { toast(erroMsg(error)); return; }
    toast(c ? 'Curso atualizado' : 'Curso cadastrado'); fechar(); await carregarCursos();
  };
}
function fechar() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }

/* ================= Ações ================= */
document.addEventListener('submit', async ev => {
  if (ev.target.id === 'finsc') return enviar(ev);
  if (ev.target.id === 'feq') {
    ev.preventDefault();
    const email = $('#eq_mail').value.trim().toLowerCase(), nome = $('#eq_nome').value.trim(), papel = $('#eq_papel').value;
    if (!email) return;
    const { error } = await sb.from('coordenacao').upsert({ email, nome, ativo: true, papel });
    if (error) { toast(erroMsg(error)); return; }
    $('#eq_mail').value = ''; $('#eq_nome').value = ''; toast('Adicionado à equipe'); await carregarEquipe();
  }
});
document.addEventListener('click', async ev => {
  if (ev.target.id === 'modal') { fechar(); return; }
  const b = ev.target.closest('[data-act]'); if (!b || b.tagName === 'SELECT') return;
  const a = b.dataset.act, id = b.dataset.id;
  if (!['excluir', 'excluirC', 'tirarEq', 'tirarInt'].includes(a)) S.confirm = null;
  if (a === 'entrar') entrar();
  else if (a === 'sair') sair();
  else if (a === 'int') { S.int.has(id) ? S.int.delete(id) : S.int.add(id); render(); }
  else if (a === 'exp') { S.exp.has(id) ? S.exp.delete(id) : S.exp.add(id); render(); }
  else if (a === 'sel') { if (S.user && S.aluno && S.aluno.nome && S.aluno.whatsapp && S.sel !== id) { confirmarRapida(curso(id)); return; } S.sel = S.sel === id ? null : id; render(); if (S.sel) $('#finsc')?.scrollIntoView({ behavior: 'smooth' }); }
  else if (a === 'editarDados') { fechar(); S.sel = id; render(); $('#finsc')?.scrollIntoView({ behavior: 'smooth' }); }
  else if (a === 'nova') { S.enviado = null; render(); }
  else if (a === 'hper') { S.hPer = b.dataset.c; render(); }
  else if (a === 'htipo') { S.hTipo = b.dataset.c; render(); }
  else if (a === 'hpes') { S.hPessoa = b.dataset.c; render(); }
  else if (a === 'atualizarHist') { await carregarHist(); toast('Histórico atualizado'); }
  else if (a === 'baixarHist') baixarHist();
  else if (a === 'fc') { S.fCurso = b.dataset.c; render(); }
  else if (a === 'fs') { S.fStatus = b.dataset.c; render(); }
  else if (a === 'fi') { S.fInt = b.dataset.c; render(); }
  else if (a === 'novo') abrirCurso();
  else if (a === 'editar') abrirCurso(curso(id));
  else if (a === 'fechar') fechar();
  else if (a === 'toggle') { const c = curso(id); const { error } = await sb.from('cursos').update({ aberto: !c.aberto }).eq('id', id); if (error) toast(erroMsg(error)); else { toast(c.aberto ? 'Inscrições fechadas' : 'Turma aberta para inscrição'); await carregarCursos(); } }
  else if (a === 'excluir' || a === 'excluirC' || a === 'tirarEq') {
    if (S.confirm !== id) { S.confirm = id; render(); return; } S.confirm = null;
    const q = a === 'excluir' ? sb.from('inscricoes').delete().eq('id', id) : a === 'excluirC' ? sb.from('cursos').delete().eq('id', id) : sb.from('coordenacao').delete().eq('email', id);
    const { error } = await q; if (error) { toast(erroMsg(error)); return; }
    toast('Excluído'); a === 'excluir' ? await carregarAdmin() : a === 'excluirC' ? await carregarCursos() : await carregarEquipe();
  }
  else if (a === 'avisar') {
    const i = S.insc.find(x => x.id === id); if (!i) return; const novo = i.status === 'Avisado' ? 'Interesse' : 'Avisado';
    const { error } = await sb.from('inscricoes').update({ status: novo }).eq('id', id);
    if (error) { toast(erroMsg(error)); return; } i.status = novo; toast(novo === 'Avisado' ? 'Marcado como avisado' : 'Voltou para interesse'); render();
  }
  else if (a === 'tirarInt') {
    if (S.confirm !== id) { S.confirm = id; render(); return; } S.confirm = null;
    const { error } = await sb.from('inscricoes').delete().eq('id', id);
    if (error) { toast(erroMsg(error)); return; } S.insc = S.insc.filter(x => x.id !== id); toast('Interesse removido'); render();
  }
  else if (a === 'copiarInt') {
    const cl = v => String(v || '').replace(/[\t\n]+/g, ' ');
    const txt = 'Nome\tWhatsApp\tE-mail\tCursos de interesse\tJá avisado em\n' + pessoasInteresse().map(p => [p.a.nome, p.a.whatsapp, p.a.email,
      p.itens.map(i => (curso(i.curso_id) || {}).nome).join('; '), p.itens.filter(i => i.status === 'Avisado').map(i => (curso(i.curso_id) || {}).nome).join('; ')].map(cl).join('\t')).join('\n');
    try { await navigator.clipboard.writeText(txt); toast('Lista copiada – uma linha por pessoa'); } catch (e) { toast('Não foi possível copiar'); }
  }
  else if (a === 'copiar') {
    const t = b.dataset.t, cl = v => String(v || '').replace(/[\t\n]+/g, ' ');
    const fs = t === 'inscricao' ? filtrar('inscricao', S.fCurso, S.fStatus) : filtrar('interesse', S.fInt);
    const txt = 'Nome\tWhatsApp\tE-mail\tEndereço\tJá fez curso\tCurso\tStatus\tData\n' + fs.map(i => { const x = aluno(i); return [x.nome, x.whatsapp, x.email, x.endereco, x.ja_fez, (curso(i.curso_id) || {}).nome, i.status, dataBR(i.criado_em)].map(cl).join('\t'); }).join('\n');
    try { await navigator.clipboard.writeText(txt); toast('Lista copiada – cole numa planilha'); } catch (e) { toast('Não foi possível copiar'); }
  }
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.dataset.act === 'papel') {
    const { error } = await sb.from('coordenacao').update({ papel: t.value }).eq('email', t.dataset.id);
    if (error) { toast(erroMsg(error)); return; }
    const p = S.equipe.find(x => x.email === t.dataset.id); if (p) p.papel = t.value; toast('Acesso alterado'); render(); return;
  }
  if (t.dataset.act === 'status') {
    const { error } = await sb.from('inscricoes').update({ status: t.value }).eq('id', t.dataset.id);
    if (error) { toast(erroMsg(error)); return; }
    const i = S.insc.find(x => x.id === t.dataset.id); if (i) i.status = t.value; toast('Status: ' + t.value); render();
  }
});
document.addEventListener('input', ev => { if (ev.target.id === 'busca') { S.busca = ev.target.value; render(); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#modal').hidden) fechar(); });
addEventListener('hashchange', () => { S.confirm = null; S.busca = ''; render(); scrollTo(0, 0); if (view() === 'historico') carregarHist(); });

/* ================= Dados ================= */
async function carregarCursos() {
  const { data, error } = await sb.from('cursos').select('*').order('ordem').order('nome');
  if (error) { S.erro = true; console.error(error); } else { S.cursos = data; S.erro = false; }
  if (S.sel && !abertos().some(c => c.id === S.sel)) S.sel = null;
  render();
}
async function carregarMeus() {
  if (!S.user) { S.aluno = null; S.minhas = []; return; }
  const [a, m] = await Promise.all([
    sb.from('alunos').select('*').eq('user_id', S.user.id).maybeSingle(),
    sb.from('inscricoes').select('id,curso_id,tipo,status,criado_em').eq('user_id', S.user.id)
  ]);
  S.aluno = a.data || null; S.minhas = m.data || [];
}
async function carregarHist() {
  if (!S.dono) return;
  const { data, error } = await sb.from('historico').select('id,quando,email,nome,papel,acao,area,descricao').order('quando', { ascending: false }).limit(5000);
  if (!error) { S.hist = data || []; render(); }
}
async function carregarAdmin() {
  if (S.dono) carregarHist();
  if (!S.coord) return;
  const { data, error } = await sb.from('inscricoes').select('id,user_id,curso_id,tipo,status,obs,criado_em,alunos(nome,email,whatsapp,endereco,ja_fez,como)').order('criado_em', { ascending: false }).limit(5000);
  if (!error) S.insc = data; render();
}
async function carregarEquipe() {
  if (!S.coord) return;
  const { data } = await sb.from('coordenacao').select('*').eq('ativo', true).order('nome'); S.equipe = data || []; render();
}
let canal = null, t0 = null;
function tempoReal() {
  if (canal || !S.coord) return;
  canal = sb.channel('coord').on('postgres_changes', { event: '*', schema: 'public', table: 'inscricoes' }, () => { clearTimeout(t0); t0 = setTimeout(carregarAdmin, 600); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cursos' }, () => carregarCursos()).subscribe();
}
async function aoMudarSessao(session) {
  const u = session ? session.user : null;
  const mudou = (u && u.id) !== (S.user && S.user.id);
  S.user = u; if (!mudou) { render(); return; }
  S.coord = false; S.papel = null; S.dono = false; S.insc = [];
  if (canal) { sb.removeChannel(canal); canal = null; }
  if (u) {
    recuperarEscolha();
    const { data } = await sb.rpc('meu_papel'); S.papel = data || null; S.coord = !!data;
    await carregarMeus();
    if (S.coord) { carregarAdmin(); sb.rpc('registrar_acesso').then(() => {}, () => {});
    if (admin()) { S.dono = !!(await sb.rpc('eh_dono')).data; carregarEquipe(); if (S.dono) carregarHist(); } tempoReal(); }
  }
  render();
}

(async () => {
  render();
  const tm = setTimeout(() => { if (!S.carregado) { S.carregado = true; S.erro = true; render(); } }, 12000);
  sb.auth.onAuthStateChange((_e, session) => { setTimeout(() => aoMudarSessao(session), 0); });
  const { data } = await sb.auth.getSession();
  await carregarCursos();
  clearTimeout(tm); S.carregado = true;
  await aoMudarSessao(data.session);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
