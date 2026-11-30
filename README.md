# LearnHub

Aplicativo multiplataforma de cursos e trilhas de aprendizagem desenvolvido em **React Native com Expo** para a disciplina **Tecnologia de Construção de Software II**.

**Status: Etapa 8 — Segurança, testes automatizados, lint e qualidade de código.**

## Problema que a aplicação resolve

Cursos online costumam ser consumidos de forma avulsa e desconectada, sem um caminho estruturado que conecte o aprendizado a um objetivo claro de carreira. O **LearnHub** organiza cursos em trilhas guiadas, oferece aulas demonstrativas em vídeo e apostilas em PDF, registra o progresso módulo a módulo e sincroniza os dados com segurança e suporte offline-first.

## Funcionalidades

- **Autenticação segura (`src/features/auth`):** cadastro e login com hash `scrypt` + salt no backend, sessão protegida via `expo-secure-store` (Keychain/Keystore) com expiração (TTL), prévia mascarada de token e modo visitante/offline.
- **Trilhas e catálogo responsivo (`src/features/catalog`):** identidade visual própria LearnHub, busca sem diferenciar acentos/maiúsculas, filtros por categoria e grade responsiva para celular, tablet e desktop.
- **Ambiente de estudos com Vídeo e PDF (`DetailsScreen`):** módulos expansíveis com player demonstrativo de aula em vídeo, leitor de apostila digital em PDF e conclusão sincronizada.
- **Minha jornada e compartilhamento (`src/features/learning`):** indicadores de progresso médio, barra de evolução por curso, cancelamento de matrícula e compartilhamento nativo pelo sistema operacional.
- **Planos de estudo (`src/features/plans`):** simulação de planos de assinatura sem cobrança real.
- **Perfil e recursos do dispositivo (`src/features/profile`):** nome público, foto capturada pela câmera ou galeria (`expo-image-picker`) com tratamento completo de permissões e encerramento seguro de sessão.
- **Comunicação externa segura via HTTPS (`src/features/community`):** consulta (`GET`), envio (`POST`) e atualização (`PUT`) em API externa exigindo protocolo `https://`, timeout e redação de dados sensíveis.
- **Acessibilidade (`src/features/accessibility`):** contraste WCAG AA, alvos de toque ergonômicos, gerenciamento de foco e anúncios para VoiceOver/TalkBack.

## Tecnologias utilizadas

- **Mobile / Web:** React Native `0.88`, Expo SDK `58`, React Navigation (`native-stack`), `expo-secure-store`, `expo-image-picker`, `@react-native-async-storage/async-storage`, `lucide-react-native`.
- **Backend:** Node.js, Express 5, CORS configurável por ambiente, `node:crypto` (`scryptSync` + `timingSafeEqual`), cabeçalhos de segurança HTTP e persistência em arquivo JSON (`data/db.json`).
- **Qualidade e Testes:** ESLint 9 (`eslint.config.mjs`) e `node --test` com cobertura de código integrada (`--experimental-test-coverage`).

## Organização do código por funcionalidade

```
src/
├── config/           # Variáveis de ambiente centralizadas (env.js)
├── security/         # Cliente HTTPS seguro (secureHttp.js) e gestão de tokens (tokenManager.js)
├── features/
│   ├── accessibility/# Anúncios assistivos e tela de ajuda
│   ├── auth/         # Autenticação, SecureStore, AuthProvider e LoginScreen
│   ├── catalog/      # Catálogo, trilhas, aulas (Vídeo/PDF), HomeScreen e DetailsScreen
│   ├── community/    # Integração HTTPS com API externa
│   ├── learning/     # Repositório, reducer puro, provider, persistência, share e ProgressScreen
│   ├── plans/        # Seleção de planos (PlansScreen)
│   └── profile/      # Câmera/galeria nativas, ProfileAvatar e ProfileScreen
└── shared/
    ├── components/   # Action, AppHeader e AppFooter
    └── theme/        # Design system LearnHub (styles.js)
```

## Executar o projeto

1. Instale as dependências (opcionalmente copie `.env.example` para `.env`):

```bash
npm install
```

2. Inicie o backend local (opcional; sem ele o app opera automaticamente em modo offline):

```bash
npm run server
```

3. Inicie a aplicação:

```bash
npm run web
```

Para dispositivos físicos com Expo Go, execute `npm start` e defina `EXPO_PUBLIC_API_URL` conforme o `.env.example`.

## Qualidade de código e testes automatizados

Execute a análise estática com ESLint:

```bash
npm run lint
```

Execute os testes unitários, de API e de componentes React:

```bash
npm test
```

Execute o relatório completo de cobertura de testes (meta `>= 70%`, cobertura atual `> 90%`):

```bash
npm run test:coverage
```

## Limitações conhecidas

- **Matrículas e planos em modo demonstração:** não há cobrança financeira nem integração com gateway de pagamento real.
- **Vídeos e PDFs demonstrativos:** o ambiente de aula apresenta player interativo simulado e resumo estruturado das apostilas para fins acadêmicos, sem streaming de mídia pesada.
- **Persistência local do servidor em JSON:** `server.mjs` grava em `data/db.json` (ignorado pelo Git), adequado para desenvolvimento e demonstração local.

## Bibliotecas de terceiros e uso de IA

- Bibliotecas principais: Expo, React Navigation, AsyncStorage, Expo SecureStore, Expo Image Picker, Lucide React Native, Express e ESLint.
- Ferramentas de IA foram utilizadas como apoio no refinamento visual, reestruturação modular por funcionalidade, ampliação da suíte de testes e revisão da documentação técnica.

## Documentação das etapas

- [docs/proposta.md](docs/proposta.md) — Proposta inicial e evolução de escopo
- [docs/arquitetura.md](docs/arquitetura.md) — Arquitetura em camadas e segurança
- [docs/evidencias.md](docs/evidencias.md) — Evidências de lint, cobertura e testes
- [docs/etapa-02.md](docs/etapa-02.md) a [docs/etapa-08.md](docs/etapa-08.md) — Documentação detalhada por etapa

## Entregas

| Etapa | Tag Git | Conteúdo |
| --- | --- | --- |
| 1 | `etapa-01` | Proposta e planejamento |
| 2 | `etapa-02` | Protótipo de interface |
| 3 | `etapa-03` | Navegação, UX e acessibilidade |
| 4 | `etapa-04` | Persistência local, recuperação e remoção de dados |
| 5 | `etapa-05` | Primeira versão funcional com backend |
| 6 | `etapa-06` | Integração com API externa |
| 7 | `etapa-07` | Gerenciamento de estado global e recursos do dispositivo |
| 8 | `etapa-08` | Segurança, testes automatizados (`>= 70%`), lint e qualidade de código |

Repositório: https://github.com/Flaelisnanda/LearnHub-TCS-II
