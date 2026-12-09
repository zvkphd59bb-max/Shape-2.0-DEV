# Shape 2.0 DEV — Free v2

## Publicação
1. No Supabase DEV `zedmkgyymidzilhlptnt`, abra SQL Editor e execute `shape-free-v2-migration.sql`.
2. No GitHub `Shape-2.0-DEV`, branch `main`, substitua `index.html` e `manifest.webmanifest` pelos arquivos deste pacote.
3. Preserve o `config.js` que já existe no repositório. Ele contém a URL e a chave publishable do projeto DEV.
4. Aguarde o GitHub Pages publicar e faça os testes com uma conta de teste.

## O que esta versão inclui
- Cadastro, login, sessão persistente e recuperação de senha.
- Dashboard com resumo do dia e últimos registros.
- Alimentação: refeições, horários, alimentos, calorias e macros.
- Treinamento: sessão, grupo muscular, exercício, séries, repetições, carga e duração.
- Evolução: peso, altura, medidas e gráfico de peso.
- Metas: objetivos, categoria, valor e prazo.
- Perfil editável e preferência de tema.
- Criar, editar e excluir registros.

## Segurança / limitações
- O app usa `shape_records` e exige RLS por `auth.uid() = user_id`.
- O arquivo `config.js` existente deve ser mantido; nunca publique `sb_secret_` ou `service_role`.
- Este é um pacote de desenvolvimento. Antes de lojas, revisar schema e políticas, testar em aparelhos reais, criar build nativo, política de privacidade, termos, classificação etária e materiais das lojas.
