# Francine — definir senha na conta existente (leigo)

**Objetivo:** a Francine cria uma senha na **mesma** conta Premium vitalícia (mesmo e-mail, mesmo UUID, todos os dados). Google continua funcionando até o owner desligar o provedor.

**Proibido:** criar segunda conta; pedir/colar senha no chat; apagar identidade Google; alterar Auth na mão; testar exclusão nesta conta.

## Passos para a Francine

1. Abrir o **preview tip** do PR #70 (URL nova após o fix — ver comentário Cloudflare).  
2. Em **Entrar**, tocar **“Já tenho conta com Google”** → concluir Google.  
3. Abrir a aba **Perfil**.  
4. Procurar o card **DEFINIR SENHA** (abaixo do e-mail) **ou** engrenagem → **Configurações** → **DEFINIR SENHA**.  
5. Tela: **Nova senha** · **Confirmar senha** · ícone mostrar/ocultar · **SALVAR SENHA**.  
6. Escolher a senha (mín. 6) — **só ela**; nunca colar no chat.  
7. Ver mensagem de sucesso → Sair.  
8. **Entrar** com e-mail + senha nova.  
9. Conferir Premium / Woman Time / dados intactos.

### Se o botão não aparecer

- Hard refresh / limpar cache do preview antigo.  
- Confirmar que a URL é o tip **depois** do fix de detecção Google (`needsPassword`).  
- Conta deve estar logada via Google na conta lifetime dela (mesmo e-mail).

## Checklist owner (PASS só após Francine)

Ver `artifacts/cadastro-simplificado-report.md` — seção checklist Francine.  
Prova de login real = **PENDING_OWNER** até ela completar os passos 1–10.

## Depois que PASS

1. Rodar `supabase/AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql` (esperar `google_only=0` ou Francine em `google_and_email`).  
2. Só então considerar desligar Google no Dashboard (ainda **SIM** separado; exclusão #69 usa Google reauth — avaliar antes).
