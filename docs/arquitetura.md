# Arquitetura do LearnHub

## Visão geral

O LearnHub é uma aplicação mobile/web multiplataforma construída em **React Native com Expo (SDK 58)**, integrada a um backend próprio em **Node.js + Express** (`server.mjs`), comunicação externa via **HTTPS** e persistência local offline-first via **AsyncStorage** e **Expo SecureStore**.

## Organização por Funcionalidade (`src/`)

Na Etapa 8, o código foi estruturado por domínio/funcionalidade (*feature-based architecture*), isolando responsabilidades de configuração, segurança, regras de negócio e interface:

```
src/
├── config/
│   └── env.js                      # Leitura validada de variáveis de ambiente (sem hardcode)
├── security/
│   ├── secureHttp.js               # Validação obrigatória de HTTPS externo, timeout e sanitização
│   └── tokenManager.js             # Ciclo de vida de tokens (TTL, máscara, SecureStore + fallback)
├── features/
│   ├── accessibility/              # Utilitário de anúncios e Guia de Acessibilidade (HelpScreen)
│   ├── auth/                       # Cliente HTTP de autenticação, SecureStore, AuthProvider e LoginScreen
│   ├── catalog/                    # Catálogo de cursos/trilhas/aulas (Vídeo + PDF), HomeScreen e DetailsScreen
│   ├── community/                  # Integração HTTPS externa (JSONPlaceholder)
│   ├── learning/                   # Repositório, reducer puro, LearningProvider, persistência, compartilhamento e ProgressScreen
│   ├── plans/                      # Tela de planos de estudo (PlansScreen)
│   └── profile/                    # Câmera/galeria nativas (profilePhoto), ProfileAvatar e ProfileScreen
└── shared/
    ├── components/                 # Controles compartilhados (Action, AppHeader, AppFooter)
    └── theme/                      # Tokens visuais e estilos da identidade LearnHub (styles.js)
```

## Camada de Segurança

1. **Sem hardcode de configurações/segredos:** URLs e limites residem em variáveis `EXPO_PUBLIC_*` e `process.env` documentadas em `.env.example`, mantendo `.env` e `data/` fora do versionamento.
2. **Transporte seguro (HTTPS):** `secureHttp.js` valida que toda chamada a serviços externos utilize `https://`, bloqueia credenciais embutidas em URLs, aplica `AbortController` para timeout e mascara tokens/segredos em mensagens de erro.
3. **Proteção de credenciais e tokens:**
   - No servidor (`server.mjs`): senhas derivadas com `crypto.scryptSync` + salt aleatório de 16 bytes, comparação em tempo constante (`crypto.timingSafeEqual`), cabeçalhos de segurança (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store`), expiração de sessão (`SESSION_TTL_MS`) e limitação de tentativas de login (*rate limiting*).
   - No cliente (`tokenManager.js` + `authService.js`): armazenamento criptografado via `expo-secure-store` (Keychain/Keystore) em dispositivos móveis, validação de formato e TTL ao restaurar a sessão e revogação automática em respostas `401`.
