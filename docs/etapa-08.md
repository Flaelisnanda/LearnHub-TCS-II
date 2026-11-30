# Etapa 8 — Segurança, Testes e Qualidade de Código

## Objetivo

Evoluir o LearnHub com foco em confiabilidade, segurança de dados e comunicação, organização modular por funcionalidade, análise estática automatizada (lint) e suíte de testes unitários e de componentes com cobertura superior a 70%.

---

## 1. Informações sensíveis existentes na aplicação e como são protegidas

Na aplicação existem três categorias de dados sensíveis ou críticos:

1. **Senhas de autenticação do usuário:**
   - **No cliente ([src/features/auth/LoginScreen.js](../src/features/auth/LoginScreen.js) e [src/features/auth/authClient.js](../src/features/auth/authClient.js)):** trafegam apenas no corpo da requisição de login/cadastro, nunca são gravadas em armazenamento local e são limpas da memória do formulário (`setPassword('')`) imediatamente após a autenticação.
   - **No servidor ([server.mjs](../server.mjs)):** nunca são armazenadas em texto puro. Utiliza-se derivação criptográfica `crypto.scryptSync` com **salt aleatório de 16 bytes** por usuário e verificação em tempo constante (`crypto.timingSafeEqual`) para mitigar ataques de temporização (*timing attacks*). A função `sanitizeUser` remove `passwordHash` antes de qualquer resposta HTTP.
2. **Tokens de sessão (`Bearer`):**
   - Nunca são exibidos integralmente na interface; a UI recebe apenas uma prévia mascarada via `maskToken` (ex.: `tok_...2345`), definida em [src/security/tokenManager.js](../src/security/tokenManager.js).
   - Mensagens de erro passam por `redactSensitiveText` em [src/security/secureHttp.js](../src/security/secureHttp.js), substituindo eventuais cabeçalhos `Bearer` ou chaves `password`/`token`/`secret` por `[REDACTED]`.
3. **Configurações de ambiente e banco local (sem hardcode):**
   - Nenhuma chave privada, token ou credencial está fixa no código-fonte.
   - As variáveis de configuração são centralizadas em [src/config/env.js](../src/config/env.js) e documentadas no template [.env.example](../.env.example) (`PORT`, `CORS_ORIGIN`, `SESSION_TTL_MS`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_EXTERNAL_API_URL`, `EXPO_PUBLIC_HTTP_TIMEOUT_MS`).
   - Os arquivos `.env`, `.env.*` e o diretório `data/` (banco local do servidor) estão excluídos do controle de versão via [.gitignore](../.gitignore).

---

## 2. Estratégia utilizada para comunicação segura

Toda a comunicação HTTP passa pelo módulo [src/security/secureHttp.js](../src/security/secureHttp.js):

- **Obrigatoriedade de HTTPS para serviços externos:** a função `assertSecureUrl` exige o protocolo `https:` em todas as integrações externas (como [src/features/community/communityApi.js](../src/features/community/communityApi.js) com `allowLocalHttp: false`). Qualquer tentativa de usar `http:` para um host externo é bloqueada antes do envio da requisição.
- **Exceção controlada apenas para loopback de desenvolvimento:** o protocolo `http:` só é aceito quando `allowLocalHttp: true` **e** o destino é estritamente `localhost` / `127.0.0.1` / `::1` (usado para o backend local em ambiente acadêmico).
- **Bloqueio de credenciais na URL:** URLs contendo `usuario:senha@host` são rejeitadas.
- **Timeout de rede (`AbortController`):** toda requisição possui tempo limite configurável (padrão de `8000 ms`), evitando travamentos indefinidos da interface.
- **Cabeçalhos de segurança e proteção no servidor ([server.mjs](../server.mjs)):**
  - Remoção do cabeçalho `X-Powered-By`.
  - Inclusão de `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` e `Cache-Control: no-store` nas rotas de autenticação.
  - Limitação de tentativas de login (*rate limiting* em memória retornando `HTTP 429`) contra ataques de força bruta.

---

## 3. Estratégia de armazenamento e utilização de tokens e credenciais

Implementada em [src/security/tokenManager.js](../src/security/tokenManager.js), [src/features/auth/authService.js](../src/features/auth/authService.js) e [src/features/learning/apiStorage.js](../src/features/learning/apiStorage.js):

- **Formato JWT assinado (`Header.Payload.Signature` — HS256):** o backend ([server.mjs](../server.mjs)) emite tokens JWT assinados com HMAC-SHA256 (`signJwtHs256` / `verifyJwtHs256`), contendo `sub`, `jti`, `iat` e `exp`, mantendo também registro de revogação para invalidação imediata no logout.
- **Armazenamento criptografado nativo:** em dispositivos Android e iOS, a sessão é persistida no cofre seguro do sistema operacional (Keystore / Keychain) por meio da biblioteca **`expo-secure-store`**. Em navegadores Web (onde o módulo nativo não está disponível), `createSessionStore` aplica degradação controlada para `AsyncStorage`.
- **Validação de formato e expiração (TTL):** cada sessão recebe `expiresAt` (padrão de 24 horas) ou extrai `exp` do payload JWT via `decodeJwtPayload`. Ao abrir o aplicativo, `sessionStore.load()` verifica o formato do token (`isValidTokenFormat`) e a validade temporal (`isSessionExpired`); sessões expiradas ou adulteradas são apagadas automaticamente.
- **Envio e revogação automática:** o token trafega exclusivamente no cabeçalho `Authorization: Bearer <token>`. Caso o backend responda `401 Unauthorized` (sessão expirada ou revogada), o callback registrado via `setOnUnauthorized` limpa imediatamente o token em memória e no armazenamento seguro, redirecionando o usuário para novo login.

---

## 4. Principais melhorias de organização e separação de responsabilidades

O diretório `src/` foi reestruturado **por funcionalidade (*feature-based*)**, substituindo pastas genéricas por módulos coesos de domínio e isolando componentes visuais da lógica pura:

```
src/
├── config/
│   └── env.js                        # Leitura e validação de variáveis de ambiente
├── security/
│   ├── secureHttp.js                 # Cliente HTTPS, timeout e redação de dados sensíveis
│   └── tokenManager.js               # Validação, máscara, expiração e armazenamento de sessão
├── features/
│   ├── accessibility/                # Anúncios de leitor de tela e tela de ajuda (HelpScreen)
│   ├── auth/                         # Cliente HTTP de auth, SecureStore, AuthProvider e LoginScreen
│   ├── catalog/                      # Dados do catálogo/aulas, HomeScreen e DetailsScreen
│   ├── community/                    # Serviço HTTPS para API externa (communityApi)
│   ├── learning/                     # Repositório, reducer puro, provider, persistência, share e ProgressScreen
│   ├── plans/                        # Tela de planos (PlansScreen)
│   └── profile/                      # Câmera/galeria (profilePhoto), ProfileAvatar e ProfileScreen
└── shared/
    ├── components/                   # Action, AppHeader, AppFooter, SkeletonCard e StatusBanner
    └── theme/                        # Paleta e estilos da identidade visual própria LearnHub
```

A separação entre núcleos puros (`learningReducer.js`, `learningRepository.js`, `profilePhotoCore.js`, `shareProgressCore.js`, `authClient.js`, `secureHttp.js`, `tokenManager.js`) e adaptadores de plataforma/UI permite testar toda a regra de negócio sem acoplamento ao runtime nativo.

---

## 5. Mecanismo de lint e análise estática utilizado

Foi configurado o **ESLint 9** com Flat Config em [eslint.config.mjs](../eslint.config.mjs), utilizando `@eslint/js`, `eslint-plugin-react` e `globals`, cobrindo `App.js`, `server.mjs`, `src/**/*.js` e `tests/**/*.mjs`.

Principais regras ativas:
- Regras recomendadas do JavaScript (`@eslint/js`);
- Prevenção de execução dinâmica insegura: `no-eval`, `no-implied-eval`, `no-new-func`, `no-script-url`;
- Igualdade estrita obrigatória (`eqeqeq`);
- Verificação de variáveis não utilizadas (`no-unused-vars`) e uso correto de variáveis em JSX (`react/jsx-uses-vars`).

---

## 6. Testes automatizados desenvolvidos e módulos testados

Foram implementados **testes unitários, de integração HTTP/servidor e testes de componentes/widgets React** utilizando o runner nativo `node --test` com cobertura de código integrada:

| Arquivo de teste | Tipo | Módulos verificados |
| --- | --- | --- |
| [tests/security.test.mjs](../tests/security.test.mjs) | Unitário | `src/config/env.js`, `src/security/secureHttp.js`, `src/security/tokenManager.js`, `src/features/learning/apiStorage.js` |
| [tests/authAndExternal.test.mjs](../tests/authAndExternal.test.mjs) | Unitário / Rede | `src/features/auth/authClient.js`, `src/features/community/communityApi.js` |
| [tests/catalogAndServer.test.mjs](../tests/catalogAndServer.test.mjs) | Unitário / Integração API | `server.mjs` (`scrypt`, JWT HS256, cabeçalhos de segurança, sessão, rate limit `429`), `src/features/catalog/catalogData.js` |
| [tests/persistence.test.mjs](../tests/persistence.test.mjs) | Unitário | `src/features/learning/learningRepository.js` |
| [tests/globalState.test.mjs](../tests/globalState.test.mjs) | Unitário | `src/features/learning/learningReducer.js` |
| [tests/deviceResource.test.mjs](../tests/deviceResource.test.mjs) | Unitário | `src/features/profile/profilePhotoCore.js`, `src/features/learning/shareProgressCore.js` |
| [tests/uiComponents.test.mjs](../tests/uiComponents.test.mjs) | Componentes React Native | `src/shared/components/Action.js`, `src/shared/components/SkeletonCard.js`, `src/shared/components/StatusBanner.js`, `src/features/profile/ProfileAvatar.js`, `src/features/plans/PlansScreen.js`, `src/features/accessibility/HelpScreen.js` |

### Exemplos de cenários testados
- Bloqueio automático de URL `http://` em serviços externos e rejeição de credenciais embutidas na URL;
- Redação de tokens `Bearer` e senhas em mensagens de erro;
- Preferência pelo `SecureStore` quando disponível, limpeza automática de sessão expirada e revogação ao receber `HTTP 401`;
- Hash `scrypt` com salt aleatório, cabeçalhos `nosniff`/`DENY`/`no-store` e bloqueio `HTTP 429` após múltiplas tentativas inválidas de login;
- Renderização de componentes React (`Action`, `ProfileAvatar`, `PlansScreen`, `HelpScreen`), verificando atributos de acessibilidade (`aria-label`, `aria-selected`, `aria-disabled`) e fallback de iniciais.

---

## 7. Resultado da execução dos testes e cobertura

Resultado obtido com `npm run lint` e `npm run test:coverage`:

- **ESLint (`npm run lint`):** `0` erros e `0` avisos.
- **Testes automatizados (`npm run test:coverage`):** **56 testes executados, 56 aprovados, 0 falhas**.
- **Cobertura global (`all files`):** **91.71% de linhas**, **76.42% de branches** e **82.22% de funções** (superando a meta mínima de **70%** exigida na etapa).

Resumo por módulo principal:
- `src/config/env.js`: **100.00%** linhas | **100.00%** funções
- `src/security/secureHttp.js`: **99.01%** linhas
- `src/security/tokenManager.js`: **91.54%** linhas | **100.00%** funções
- `src/features/auth/authClient.js`: **98.47%** linhas | **100.00%** funções
- `src/features/community/communityApi.js`: **100.00%** linhas | **100.00%** funções
- `src/features/learning/learningReducer.js`: **100.00%** linhas | **100.00%** funções
- `src/features/learning/learningRepository.js`: **100.00%** linhas | **100.00%** funções
- `src/features/learning/shareProgressCore.js`: **100.00%** linhas | **100.00%** funções
- `src/features/profile/profilePhotoCore.js`: **97.37%** linhas
- `src/shared/components/Action.js`: **100.00%** linhas | **100.00%** funções
- `src/features/profile/ProfileAvatar.js`: **100.00%** linhas
- `src/features/plans/PlansScreen.js`: **97.33%** linhas
- `src/features/accessibility/HelpScreen.js`: **100.00%** linhas
- `server.mjs`: **83.01%** linhas | **88.89%** funções

---

## 8. Instruções para executar os testes e as ferramentas de qualidade

1. Instale as dependências:

```bash
npm install
```

2. Execute a análise estática de código (ESLint):

```bash
npm run lint
```

3. Execute a suíte completa de testes automatizados:

```bash
npm test
```

4. Execute os testes com relatório detalhado de cobertura (`>= 70%`):

```bash
npm run test:coverage
```
