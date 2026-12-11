# Francine — definir senha na conta existente (leigo)

**Objetivo:** a Francine cria uma senha na **mesma** conta Premium vitalícia (mesmo e-mail, mesmo UUID, todos os dados). Google continua funcionando até o owner desligar o provedor.

**Proibido:** criar segunda conta; pedir/colar senha no chat; apagar identidade Google; alterar Auth na mão; testar exclusão nesta conta.

## Passos para a Francine

1. Abrir o app/preview UTime (URL que o Tiago enviar — tip do PR #70).  
2. Em **Entrar**, tocar em **“Já tenho conta com Google”** (ou abrir `/entrar-google`).  
3. Concluir o login com a conta Google dela.  
4. Ir em **Perfil** → ícone de engrenagem (**Configurações**).  
5. Tocar em **Definir senha**.  
6. Escolher uma senha (mín. 6 caracteres), confirmar e tocar **SALVAR SENHA**.  
7. **Não** enviar a senha a ninguém.  
8. Sair da conta (Perfil → Sair).  
9. Voltar em **Entrar** e entrar com **e-mail + a senha nova** (sem Google).  
10. Confirmar que o app abre normalmente (Premium / Woman Time / dados intactos).

## Checklist owner (PASS só após Francine)

Ver `artifacts/cadastro-simplificado-report.md` — seção checklist Francine.  
Prova de login real = **PENDING_OWNER** até ela completar os passos 1–10.

## Depois que PASS

1. Rodar `supabase/AUDIT-POST-FRANCINE-PASSWORD-READ-ONLY.sql` (esperar `google_only=0` ou Francine em `google_and_email`).  
2. Só então considerar desligar Google no Dashboard (ainda **SIM** separado; exclusão #69 usa Google reauth — avaliar antes).
