# Inscrições · Instituto Cultural Umbandar

App de inscrição e lista de interesse dos cursos livres do Instituto Umbandar. Funciona como site e pode ser **instalado** no celular e no computador.

- **Site:** HTML/JS puro, sem etapa de build, publicado na **Vercel**
- **Banco e login:** **Supabase** (projeto `instituto-umbandar`, São Paulo), com login pelo Google
- **Alunos:** entram com a conta Google, escolhem os cursos e enviam os dados
- **Coordenação:** quem está na aba **Equipe** vê inscritos e interessados e administra os cursos

## Como funciona

- Curso com **turma aberta** recebe inscrição completa (endereço e o aviso de que a inscrição não garante vaga).
- Curso **sem turma aberta** aparece como **curso de interesse**: a pessoa marca quantos quiser e recebe o aviso *"Enviaremos as datas e horários assim que forem liberados"*.
- Para abrir uma turma: aba **Cursos → Editar** (data, horário, valor, vagas) → **Abrir inscrições**. A aba **Interesses** mostra quem avisar.

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html`, `styles.css`, `app.js` | O app |
| `config.js` | Endereço e chave pública do Supabase (já preenchido) |
| `manifest.webmanifest`, `sw.js`, `icons/` | O que torna o app instalável |
| `supabase/schema.sql` | Tabelas e regras de acesso (já aplicadas no projeto) |
| `vercel.json`, `.vercelignore` | Configuração da Vercel |

---

## Passo a passo da configuração (uma vez só)

O banco já está criado e com os 16 cursos. Faltam o login do Google e a publicação.

### 1. Google: criar o "Entrar com Google" do Umbandar

1. Entre em <https://console.cloud.google.com> e crie um projeto chamado `Instituto Umbandar`.
2. Abra **APIs e serviços → Tela de permissão OAuth** (ou **Google Auth Platform → Branding**):
   - Tipo: **Externo**. Nome do app: `Instituto Umbandar`. E-mail de suporte: o seu.
   - Logo (opcional): `icons/icon-512.png`.
   - No fim, em **Público-alvo**, clique em **Publicar app**. Sem isso, só e-mails de "testadores" conseguem entrar.
3. Vá em **Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**
   - **URIs de redirecionamento autorizados:** `https://xxpaxmeakvuehyohynep.supabase.co/auth/v1/callback`
4. Copie o **ID do cliente** e a **Chave secreta do cliente**.
5. No Supabase (projeto `instituto-umbandar`), em **Authentication → Sign In / Providers → Google**, ative, cole os dois valores e salve.

### 2. Vercel: publicar o site

1. Entre em <https://vercel.com> com a conta do GitHub e clique em **Add New → Project**.
2. Importe o repositório `Instituto-Umbandar-Inscricoes`.
3. Em **Framework Preset**, escolha **Other**. Deixe Build Command e Output Directory vazios e clique em **Deploy**.
4. Copie o endereço gerado, por exemplo `https://instituto-umbandar-inscricoes.vercel.app`. Se quiser, troque o nome em **Settings → Domains** (ex.: `inscricoes-umbandar.vercel.app`).

### 3. Supabase: autorizar o endereço do site

Em **Authentication → URL Configuration** (já feito):
- **Site URL:** https://inscricoes.institutoumbandar.com.br
- **Redirect URLs:** adicione `https://SEU-ENDERECO.vercel.app/**`

### 4. Primeiro acesso

1. Abra o site e clique em **Entrar com Google** com `capelatodigital@gmail.com` ou `sacerdotefelipecapelato@gmail.com`. Os dois já são da coordenação.
2. Na aba **Equipe**, adicione o Gmail de quem mais vai atender os alunos.
3. Divulgue o endereço do site (link da bio, WhatsApp, Stories).

---

## Situação atual (11/12/2026)

- Site no ar em **https://inscricoes.institutoumbandar.com.br** (também em instituto-umbandar-inscricoes.vercel.app).
- Login Google em produção, marca verificada: a tela mostra "Instituto Umbandar".
- Coordenação (aba Equipe): capelatodigital@gmail.com, sacerdotefelipecapelato@gmail.com, andregumieri@gmail.com, carolalencar.alencar@gmail.com.
- Contato da Coordenação de Cursos: WhatsApp (11) 91348-7777. Chave Pix dos cursos: (11) 96321-7777.

### Pendente: e-mail de confirmação para o aluno

A função `enviar-confirmacao` (Supabase Edge Functions) já está publicada e o app já a chama após cada envio. Ela só manda e-mail quando estas etapas estiverem concluídas:

1. **DNS na Cloudflare** (institutoumbandar.com.br) — registros do Resend:
   - TXT `resend._domainkey` = valor mostrado em Resend → Domains → institutoumbandar.com.br
   - CNAME `send` → `send.forge.rmta.net` (DNS only)
   - CNAME `rsend` → `rsend-sae1.forge.rmta.net` (DNS only)
   - TXT `_dmarc` = `v=DMARC1; p=none;` (só se ainda não existir)
2. **Resend** (conta institutoumbandar@gmail.com): em Domains, clicar em verificar o domínio.
3. **Resend → API Keys**: criar chave "App inscrições", permissão Sending access, domínio institutoumbandar.com.br.
4. **Supabase → Edge Functions → Secrets**: criar o secret `RESEND_API_KEY` com essa chave.
5. Testar: entrar no site, marcar um curso e enviar. O e-mail sai de `inscricoes@institutoumbandar.com.br`.

Enquanto isso não estiver pronto, o app funciona normalmente e simplesmente não envia e-mail (a tela não promete e-mail).

## Quem pode o quê

| | Aluno | Coordenação |
|---|:-:|:-:|
| Ver os cursos | ✓ (até sem entrar) | ✓ |
| Inscrever-se em turma aberta / marcar interesse | ✓ | ✓ |
| Ver os próprios cursos e status | ✓ | ✓ |
| Ver todos os inscritos e interessados | | ✓ |
| Mudar status, excluir inscrição | | ✓ |
| Cadastrar, editar e abrir cursos | | ✓ |
| Gerenciar a equipe | | ✓ |

As regras ficam no banco de dados (`schema.sql`), não só na tela. Um aluno não consegue ver dados de outra pessoa, mudar o próprio status nem se inscrever em curso sem turma aberta, mesmo mexendo no código do navegador.

## Atualizar o app

Cada alteração enviada ao GitHub (branch `main`) é publicada automaticamente pela Vercel em cerca de 1 minuto. Ao mudar arquivos do app, troque também o nome do cache em `sw.js` (`umbandar-v1` → `umbandar-v2`) para os aparelhos com o app instalado pegarem a versão nova.
