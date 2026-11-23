# LearnHub

Aplicativo de cursos e trilhas de aprendizagem desenvolvido em React Native com Expo para Tecnologia de Construção de Software II.

**Status: Etapa 7 — Gerenciamento de estado global e recursos do dispositivo.**

## Funcionalidades

- Catálogo com busca, filtros por categoria e acesso por trilhas.
- Detalhes do curso, matrícula de demonstração e conclusão manual de módulos.
- Perfil do aluno com nome e foto obtida da câmera ou da galeria do dispositivo.
- Compartilhamento do progresso pelo menu de compartilhamento do sistema.
- Estado global compartilhado entre as telas com Context API e `useReducer`.
- Fluxo de negócio com backend local e persistência local em AsyncStorage.
- Integração com a API pública JSONPlaceholder para consulta, envio e atualização de dados.
- Tratamento de estados de carregamento, sucesso, erro e ausência de dados.
- Feedback de operação, validação básica e experiência de uso consistente.

## Executar

Requer Node.js e npm compatíveis com Expo SDK 58.

1. Instale as dependências:

```bash
npm install
```

2. Inicie o backend local (opcional, se quiser manter a API interna em funcionamento):

```bash
npm run server
```

3. Inicie a aplicação:

```bash
npm run web
```

Para dispositivos físicos, use `npm start` com Expo Go e ajuste a variável `EXPO_PUBLIC_API_URL` para a URL da API externa ou interna desejada.

## Gerenciamento de estado global

O estado compartilhado é gerenciado com a Context API do React e `useReducer`. O `LearningProvider` fica acima do navegador de telas, portanto o estado sobrevive às trocas de tela e nenhum dado compartilhado trafega por parâmetros de navegação.

- [src/state/learningReducer.js](src/state/learningReducer.js): estado inicial, `reducer`, transições puras e seletores.
- [src/state/LearningProvider.js](src/state/LearningProvider.js): provedor de contexto, ações assíncronas e os hooks `useLearning`, `useProfile` e `useFilters`.
- [src/state/persistence.js](src/state/persistence.js): ligação do estado global com o backend local e o AsyncStorage.

São tratados como globais: matrículas, módulos concluídos, plano selecionado, perfil do aluno (nome e foto), filtros de busca e categoria, o resultado do último acesso aos recursos do dispositivo e o ciclo de vida da persistência.

Uma alteração só é publicada no estado global depois que o armazenamento confirma a gravação do snapshot completo. Se a gravação falhar, o estado anterior é mantido e a interface informa que a alteração não foi aplicada.

## Recursos nativos do dispositivo

### Câmera e galeria de fotos

A foto de perfil do aluno é obtida com `expo-image-picker` em [src/device/profilePhoto.js](src/device/profilePhoto.js). A imagem é recortada em formato quadrado, comprimida, convertida em URI de dados e salva no mesmo snapshot persistido das etapas anteriores. O avatar resultante aparece no cabeçalho de todas as telas e na tela de progresso.

Permissões declaradas em [app.json](app.json):

| Plataforma | Permissão |
| --- | --- |
| Android | `android.permission.CAMERA`, `android.permission.READ_MEDIA_IMAGES` |
| iOS | `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription` |
| Web | Solicitada pelo próprio navegador no momento da captura |

A foto é opcional. Se o recurso não existir, a permissão for negada, o usuário cancelar, a imagem exceder o limite de tamanho ou o URI salvo deixar de resolver, o aplicativo exibe uma mensagem específica e segue funcionando com as iniciais do nome no lugar da foto.

### Compartilhamento do sistema

A tela de progresso compartilha um resumo dos cursos pelo menu de compartilhamento do aparelho, em [src/device/shareProgress.js](src/device/shareProgress.js). Em navegadores sem Web Share API, o resumo é copiado para a área de transferência; se nem isso estiver disponível, o aplicativo informa que o resumo permanece visível na tela.

## Integração com serviço externo

A aplicação integra a API pública JSONPlaceholder:

- Consulta: `GET https://jsonplaceholder.typicode.com/posts?userId=1`
- Envio: `POST https://jsonplaceholder.typicode.com/posts`
- Atualização: `PUT https://jsonplaceholder.typicode.com/posts/:id`

Os dados trafegam em JSON, com o seguinte formato principal:

```json
{
  "userId": 1,
  "id": 1,
  "title": "sunt aut facere repellat provident occaecati excepturi optio reprehenderit",
  "body": "quia et suscipit..."
}
```

A UI exibe cards com os dados retornados e também possibilita enviar e atualizar um item de demonstração na API externa.

## Estados de comunicação

A aplicação trata os seguintes estados de rede:

- carregamento: mostra mensagem de espera enquanto consulta a API;
- sucesso: exibe os dados retornados em card(s);
- erro: mostra mensagem informando que não foi possível carregar ou salvar os dados;
- ausência de dados: exibe aviso quando a API responde vazia.

## Documentação e testes

Consulte a documentação das etapas anteriores para detalhes de persistência e navegação:

- [docs/etapa-04.md](docs/etapa-04.md)
- [docs/etapa-05.md](docs/etapa-05.md)
- [docs/etapa-06.md](docs/etapa-06.md)
- [docs/etapa-07.md](docs/etapa-07.md)

Execute `npm test` para rodar os 34 testes automatizados:

- [tests/persistence.test.mjs](tests/persistence.test.mjs): repositório de persistência local.
- [tests/globalState.test.mjs](tests/globalState.test.mjs): estado global, filtros compartilhados, transições puras e perfil.
- [tests/deviceResource.test.mjs](tests/deviceResource.test.mjs): permissões, captura, cancelamento, limites e falhas dos recursos nativos.

Os módulos de dispositivo recebem as dependências de plataforma por injeção, o que permite testar no Node todos os caminhos de falha sem um aparelho. A comunicação externa foi validada por consulta real à API pública JSONPlaceholder.

## Entregas

| Etapa | Identificação prevista | Conteúdo |
| --- | --- | --- |
| 1 | `etapa-01` | Proposta e planejamento |
| 2 | `etapa-02` | Protótipo de interface |
| 3 | `etapa-03` | Navegação, UX e acessibilidade |
| 4 | `etapa-04` | Persistência local, recuperação e remoção de dados |
| 5 | `etapa-05` | Primeira versão funcional com backend |
| 6 | `etapa-06` | Integração com API externa |
| 7 | `etapa-07` | Gerenciamento de estado global e recursos do dispositivo |

Repositório: https://github.com/Flaelisnanda/LearnHub-TCS-II

Os comandos para registrar e publicar a entrega seguem a documentação da etapa 7.
