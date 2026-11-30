# Evidências de Funcionamento, Qualidade e Testes

## Análise Estática (ESLint)

O projeto utiliza **ESLint 9** (`eslint.config.mjs`) com `@eslint/js` e `eslint-plugin-react`, aplicando regras de qualidade e segurança (`no-eval`, `no-implied-eval`, `no-new-func`, `eqeqeq`, `no-unused-vars`).

```bash
npm run lint
```

## Testes Automatizados e Cobertura (`>= 70%`)

A suíte automatizada (`npm test` e `npm run test:coverage`) exercita todos os módulos de domínio, estado global, recursos nativos, segurança, rede HTTPS e API do servidor:

1. `tests/persistence.test.mjs`: criação, restauração, atualização, remoção e validação estrita de snapshots e perfis.
2. `tests/globalState.test.mjs`: reducer puro, filtros globais, transições imutáveis e seletores.
3. `tests/deviceResource.test.mjs`: câmera, galeria, permissões, limites de tamanho e compartilhamento nativo.
4. `tests/authAndExternal.test.mjs`: validação de login/cadastro, degradação offline e integração HTTPS externa (`GET`, `POST`, `PUT`).
5. `tests/security.test.mjs`: variáveis de ambiente, bloqueio de HTTP externo inseguro, redação de segredos, `SecureStore`, expiração de token e revogação automática em `401`.
6. `tests/catalogAndServer.test.mjs`: geração de materiais (Vídeo + PDF), hash `scrypt` com salt, cabeçalhos HTTP de segurança, ciclo de autenticação e proteção contra força bruta (`429`).

Para executar com relatório de cobertura:

```bash
npm run test:coverage
```
