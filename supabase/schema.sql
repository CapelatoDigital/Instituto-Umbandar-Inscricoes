-- =====================================================================
-- App de inscrições do Instituto Cultural Umbandar — estrutura do banco
-- Já aplicado no projeto Supabase "instituto-umbandar".
-- Guardado aqui como referência (Supabase → SQL Editor, se precisar recriar).
-- =====================================================================

create extension if not exists pgcrypto;

-- Coordenação: quem administra o app (pelo e-mail da conta Google)
create table if not exists public.coordenacao (
  email     text primary key check (email = lower(email)),
  nome      text not null default '',
  ativo     boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Cursos. aberto = turma aberta para inscrição; fechado = aparece como curso de interesse
create table if not exists public.cursos (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  descricao  text not null default '',
  inicio     date,
  horario    text not null default '',
  modalidade text not null default 'Presencial',
  local      text not null default '',
  valor      numeric(10,2) not null default 0,
  vagas      integer not null default 0 check (vagas >= 0),
  requisitos text not null default '',
  entrevista boolean not null default false,
  aberto     boolean not null default false,
  ordem      integer not null default 999,
  criado_em  timestamptz not null default now()
);

-- Dados de cada pessoa (uma linha por conta Google)
create table if not exists public.alunos (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  email         text not null default '',
  nome          text not null default '',
  whatsapp      text not null default '',
  endereco      text not null default '',
  ja_fez        text not null default '',
  como          text not null default '',
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Inscrições (turma aberta) e interesses (curso ainda sem data)
create table if not exists public.inscricoes (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.alunos(user_id) on delete cascade,
  curso_id  uuid not null references public.cursos(id) on delete cascade,
  tipo      text not null check (tipo in ('inscricao','interesse')),
  status    text not null default 'Nova' check (status in ('Nova','Confirmada','Paga','Lista de espera','Cancelada','Interesse','Avisado')),
  obs       text not null default '',
  criado_em timestamptz not null default now(),
  unique (user_id, curso_id, tipo)
);
create index if not exists inscricoes_curso_idx on public.inscricoes (curso_id);
create index if not exists inscricoes_criado_idx on public.inscricoes (criado_em desc);

-- ---------- Funções de apoio ----------
create or replace function public.meu_email() returns text
language sql stable set search_path = '' as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create or replace function public.eh_coord() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coordenacao where email = public.meu_email() and ativo)
$$;

create or replace function public.curso_aberto(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select aberto from public.cursos where id = p), false)
$$;

revoke all on function public.eh_coord() from public, anon;
revoke all on function public.curso_aberto(uuid) from public, anon;
grant execute on function public.eh_coord() to authenticated;
grant execute on function public.curso_aberto(uuid) to authenticated;

-- ---------- Regras de acesso (Row Level Security) ----------
alter table public.coordenacao enable row level security;
alter table public.cursos      enable row level security;
alter table public.alunos      enable row level security;
alter table public.inscricoes  enable row level security;

create policy coord_ler on public.coordenacao for select to authenticated using (public.eh_coord() or email = public.meu_email());
create policy coord_admin on public.coordenacao for all to authenticated using (public.eh_coord()) with check (public.eh_coord());

-- Cursos: todos veem (até antes de entrar), só a coordenação altera
create policy cursos_ler on public.cursos for select to anon, authenticated using (true);
create policy cursos_admin on public.cursos for all to authenticated using (public.eh_coord()) with check (public.eh_coord());

-- Alunos: cada um vê e edita só os próprios dados; a coordenação vê todos
create policy alunos_ler on public.alunos for select to authenticated using (user_id = (select auth.uid()) or public.eh_coord());
create policy alunos_criar on public.alunos for insert to authenticated with check (user_id = (select auth.uid()));
create policy alunos_editar on public.alunos for update to authenticated using (user_id = (select auth.uid()) or public.eh_coord()) with check (user_id = (select auth.uid()) or public.eh_coord());
create policy alunos_apagar on public.alunos for delete to authenticated using (public.eh_coord());

-- Inscrições: o aluno cria as suas (inscrição só em turma aberta, sempre com status inicial),
-- vê as suas e pode tirar um interesse; status só a coordenação muda
create policy insc_ler on public.inscricoes for select to authenticated using (user_id = (select auth.uid()) or public.eh_coord());
create policy insc_criar on public.inscricoes for insert to authenticated with check (
  public.eh_coord() or (
    user_id = (select auth.uid()) and (
      (tipo = 'interesse' and status = 'Interesse') or
      (tipo = 'inscricao' and status = 'Nova' and public.curso_aberto(curso_id))
    )
  )
);
create policy insc_editar on public.inscricoes for update to authenticated using (public.eh_coord()) with check (public.eh_coord());
create policy insc_apagar on public.inscricoes for delete to authenticated using (public.eh_coord() or (user_id = (select auth.uid()) and tipo = 'interesse'));

revoke all on public.coordenacao, public.alunos, public.inscricoes from anon;
revoke insert, update, delete on public.cursos from anon;
grant select on public.cursos to anon;

-- Atualização em tempo real para a coordenação
do $$ begin
  begin alter publication supabase_realtime add table public.inscricoes; exception when others then null; end;
  begin alter publication supabase_realtime add table public.cursos; exception when others then null; end;
end $$;

-- ---------- Coordenação inicial ----------
insert into public.coordenacao (email, nome) values
  ('capelatodigital@gmail.com', 'Felipe Capelato'),
  ('sacerdotefelipecapelato@gmail.com', 'Felipe Capelato')
on conflict (email) do nothing;

-- ---------- Os 16 cursos livres (rodar uma vez só) ----------
-- insert into public.cursos (nome, ordem) values
--   ('Rezas e Benzimentos', 1), ('Ervas na Umbanda – Módulo 1', 2), ('Ervas na Umbanda – Módulo 2', 3),
--   ('Ervas na Umbanda – Módulo 3', 4), ('Ervas na Umbanda – Módulo 4', 5), ('Workshop Vivencial de Jurema', 6),
--   ('Mandingas de Pretos Velhos', 7), ('Workshop - Patuás na Umbanda', 8), ('Workshop - Cores, Guias e Colares', 9),
--   ('Mistérios de Zé (Zé Pelintra)', 10), ('Exu e o Mistério Tranca Ruas', 11), ('Pombagira - O Sagrado Feminino', 12),
--   ('Exu Mirim - o Enigma', 13), ('Workshop - Exu do Ouro', 14), ('Magia do Ponto Riscado e Pembas', 15), ('Magia Divina', 16);

-- ===== Papéis da equipe (13/12/2026) =====
-- admin: acesso completo. atendimento: vê inscritos/interesses/resumo, altera status, não exclui, não mexe em cursos/equipe.
alter table public.coordenacao add column if not exists papel text not null default 'admin' check (papel in ('admin','atendimento'));
create or replace function public.eh_admin() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.coordenacao where email = public.meu_email() and ativo and papel = 'admin') $$;
create or replace function public.meu_papel() returns text language sql stable security definer set search_path to '' as $$
  select papel from public.coordenacao where email = public.meu_email() and ativo limit 1 $$;
drop policy if exists coord_admin on public.coordenacao;
create policy coord_admin on public.coordenacao for all using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists cursos_admin on public.cursos;
create policy cursos_admin on public.cursos for all using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists alunos_apagar on public.alunos;
create policy alunos_apagar on public.alunos for delete using (public.eh_admin());
drop policy if exists alunos_editar on public.alunos;
create policy alunos_editar on public.alunos for update using (user_id = (select auth.uid()) or public.eh_admin()) with check (user_id = (select auth.uid()) or public.eh_admin());
drop policy if exists insc_apagar on public.inscricoes;
create policy insc_apagar on public.inscricoes for delete using (public.eh_admin() or (user_id = (select auth.uid()) and tipo = 'interesse'));
drop policy if exists insc_criar on public.inscricoes;
create policy insc_criar on public.inscricoes for insert with check (public.eh_admin() or (user_id = (select auth.uid()) and ((tipo = 'interesse' and status = 'Interesse') or (tipo = 'inscricao' and status = 'Nova' and public.curso_aberto(curso_id)))));
-- insc_editar (alterar status) continua liberado para toda a equipe via eh_coord()

-- ===== Quatro funções (13/12/2026): desenvolvedor, administrador, coordenacao, visualizador =====
alter table public.coordenacao drop constraint if exists coordenacao_papel_check;
alter table public.coordenacao alter column papel set default 'coordenacao';
alter table public.coordenacao add constraint coordenacao_papel_check check (papel in ('desenvolvedor','administrador','coordenacao','visualizador'));
create or replace function public.eh_dev() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.coordenacao where email = public.meu_email() and ativo and papel = 'desenvolvedor') $$;
create or replace function public.eh_admin() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.coordenacao where email = public.meu_email() and ativo and papel in ('desenvolvedor','administrador')) $$;
create or replace function public.pode_editar() returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.coordenacao where email = public.meu_email() and ativo and papel in ('desenvolvedor','administrador','coordenacao')) $$;
drop policy if exists coord_admin on public.coordenacao;
create policy coord_admin on public.coordenacao for all using (public.eh_dev()) with check (public.eh_dev());
drop policy if exists coord_ler on public.coordenacao;
create policy coord_ler on public.coordenacao for select using (public.eh_dev() or email = public.meu_email());
drop policy if exists insc_editar on public.inscricoes;
create policy insc_editar on public.inscricoes for update using (public.pode_editar()) with check (public.pode_editar());

-- ===== Só os donos liberam a função Desenvolvedor (13/12/2026) =====
create or replace function public.eh_dono() returns boolean language sql stable security definer set search_path to '' as $$
  select public.meu_email() in ('capelatodigital@gmail.com','sacerdotefelipecapelato@gmail.com')
    and exists (select 1 from public.coordenacao where email = public.meu_email() and ativo and papel = 'desenvolvedor') $$;
drop policy if exists coord_admin on public.coordenacao;
create policy coord_criar on public.coordenacao for insert with check (public.eh_dev() and (papel <> 'desenvolvedor' or public.eh_dono()));
create policy coord_editar on public.coordenacao for update using (public.eh_dev() and (papel <> 'desenvolvedor' or public.eh_dono())) with check (public.eh_dev() and (papel <> 'desenvolvedor' or public.eh_dono()));
create policy coord_apagar on public.coordenacao for delete using (public.eh_dev() and (papel <> 'desenvolvedor' or public.eh_dono()));

-- ===== Função "master" (13/12/2026): capelatodigital e sacerdotefelipecapelato =====
-- master: acesso total e único que libera/muda/tira Desenvolvedor. Ninguém pelo app cria, muda ou remove um master.
alter table public.coordenacao drop constraint if exists coordenacao_papel_check;
alter table public.coordenacao add constraint coordenacao_papel_check check (papel in ('master','desenvolvedor','administrador','coordenacao','visualizador'));
update public.coordenacao set papel = 'master' where email in ('capelatodigital@gmail.com','sacerdotefelipecapelato@gmail.com');
-- eh_dono(): e-mail na lista E papel master. eh_dev/eh_admin/pode_editar incluem 'master'.
-- Políticas coord_criar/editar/apagar: eh_dev() and papel <> 'master' and (papel <> 'desenvolvedor' or eh_dono())

-- ===== Administrador também gerencia a Equipe (13/12/2026) =====
-- Administrador/Desenvolvedor/master dão administrador, coordenacao, visualizador. Só master dá desenvolvedor. Ninguém dá master.
create or replace function public.pode_dar_papel(p text) returns boolean language sql stable security definer set search_path to '' as $$
  select (public.eh_admin() and p in ('administrador','coordenacao','visualizador'))
      or (public.eh_dono() and p = 'desenvolvedor') $$;
drop policy if exists coord_ler on public.coordenacao;
drop policy if exists coord_criar on public.coordenacao;
drop policy if exists coord_editar on public.coordenacao;
drop policy if exists coord_apagar on public.coordenacao;
create policy coord_ler on public.coordenacao for select using (public.eh_admin() or email = public.meu_email());
create policy coord_criar on public.coordenacao for insert with check (public.pode_dar_papel(papel));
create policy coord_editar on public.coordenacao for update using (public.pode_dar_papel(papel)) with check (public.pode_dar_papel(papel));
create policy coord_apagar on public.coordenacao for delete using (public.pode_dar_papel(papel));

-- ===== Histórico da equipe (13/12/2026) =====
-- Tabela public.historico, preenchida só por gatilhos (security definer) em inscricoes, cursos, coordenacao e alunos,
-- e pela função registrar_acesso() (no máximo 1 acesso a cada 30 min por pessoa). Leitura só para eh_dono() (masters).
-- Ações de alunos nos próprios dados não entram. Mudanças feitas direto no banco aparecem como "Sistema (manutenção técnica)".
-- Ver migrations "historico_equipe" e "historico_nomes_funcoes" no Supabase para o código completo.

-- ===== Status "Nova" passa a se chamar "Inscrito" (13/12/2026) =====
alter table public.inscricoes drop constraint if exists inscricoes_status_check;
update public.inscricoes set status = 'Inscrito' where status = 'Nova';
alter table public.inscricoes add constraint inscricoes_status_check check (status in ('Inscrito','Confirmada','Paga','Lista de espera','Cancelada','Interesse','Avisado'));
alter table public.inscricoes alter column status set default 'Inscrito';
create or replace function public.normaliza_status() returns trigger language plpgsql set search_path to '' as $$
begin if new.status = 'Nova' then new.status := 'Inscrito'; end if; return new; end $$;
create trigger t_normaliza before insert or update on public.inscricoes for each row execute function public.normaliza_status();
drop policy if exists insc_criar on public.inscricoes;
create policy insc_criar on public.inscricoes for insert with check (public.eh_admin() or (user_id = (select auth.uid()) and ((tipo = 'interesse' and status = 'Interesse') or (tipo = 'inscricao' and status in ('Inscrito','Nova') and public.curso_aberto(curso_id)))));

-- ===== Função "financeiro" (13/12/2026): igual à coordenação + aba Resumo =====
alter table public.coordenacao drop constraint if exists coordenacao_papel_check;
alter table public.coordenacao add constraint coordenacao_papel_check check (papel in ('master','desenvolvedor','administrador','financeiro','coordenacao','visualizador'));
-- pode_editar() inclui 'financeiro'; pode_dar_papel(): admin/dev/master dão administrador, financeiro, coordenacao, visualizador.
