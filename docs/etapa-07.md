# Etapa 7 — Gerenciamento de estado global e recursos do dispositivo

## Objetivo

Implementar o gerenciamento de estado compartilhado entre diferentes partes da aplicação e integrar o LearnHub a recursos nativos do dispositivo.

## Mecanismo de gerenciamento de estado utilizado

O mecanismo escolhido é a **Context API do React combinada com `useReducer`**, implementada em dois arquivos:

| Arquivo | Responsabilidade |
| --- | --- |
| [src/state/learningReducer.js](../src/state/learningReducer.js) | Camada pura: estado inicial, `reducer`, transições de domínio e seletores. Não importa React nem executa entrada/saída. |
| [src/state/LearningProvider.js](../src/state/LearningProvider.js) | `LearningProvider`, que mantém o `useReducer`, coordena a persistência e aciona os recursos nativos. Expõe os hooks `useLearning`, `useProfile` e `useFilters`. |
| [src/state/persistence.js](../src/state/persistence.js) | Ligação do estado global com o armazenamento (backend local e `AsyncStorage`). |

A escolha pela Context API com `useReducer` evita uma dependência externa de gerenciamento de estado (como Redux ou Zustand) em um aplicativo com cinco telas, mantendo o mesmo resultado: uma única fonte de verdade, transições previsíveis e separação entre estado e interface.

O `LearningProvider` fica **acima do navegador de telas** em [App.js](../App.js), de modo que o estado sobrevive às trocas de tela:

```jsx
function App() {
  return <SafeAreaProvider>
    <LearningProvider>
      <AppShell />
    </LearningProvider>
  </SafeAreaProvider>;
}
```

Nenhuma tela é proprietária de dado compartilhado e nenhum dado compartilhado trafega por parâmetros de navegação.

### Fluxo de gravação

Toda alteração do estado persistido passa pela função `commit` do provedor, que **só publica a mudança no estado global depois que o armazenamento confirma o snapshot completo**:

1. a transição pura calcula o próximo snapshot a partir do snapshot atual;
2. `repository.save` valida e grava o snapshot;
3. em caso de sucesso, o `reducer` recebe `save/success` e publica o novo estado;
4. em caso de falha, o `reducer` recebe `save/failure`, o estado anterior permanece intacto e a interface informa que a alteração não foi aplicada.

Esse comportamento está coberto pelo teste `a state change is only published after storage confirms the snapshot`.

## Estados tratados globalmente

O estado global é dividido em três fatias, definidas em `createInitialState`:

### 1. Fatia persistida (`persisted`)

Espelhada no armazenamento e validada em [src/learningRepository.js](../src/learningRepository.js).

| Estado | Conteúdo | Telas que consomem |
| --- | --- | --- |
| `enrolled` | IDs dos cursos matriculados | Curso, Progresso, Perfil (compartilhamento) |
| `completed` | Índices dos módulos concluídos por curso | Curso, Progresso |
| `planId` | Plano selecionado | Planos, Progresso |
| `profile.displayName` | Nome de exibição do aluno | Perfil, Progresso, cabeçalho de todas as telas, compartilhamento |
| `profile.avatarUri` | Foto de perfil obtida da câmera ou da galeria | Perfil, Progresso, cabeçalho de todas as telas |
| `profile.avatarSource` | Origem da foto (`camera` ou `library`) | Perfil |
| `profile.avatarUpdatedAt` | Data e hora da captura | Perfil |

### 2. Fatia de sessão (`filters`)

| Estado | Conteúdo | Telas que consomem |
| --- | --- | --- |
| `filters.query` | Termo de busca | Início (campo de busca, lista de cursos, trilhas populares) |
| `filters.category` | Categoria selecionada | Início (chips de filtro, trilhas populares, lista de cursos) |

### 3. Fatia de dispositivo (`device`)

| Estado | Conteúdo | Telas que consomem |
| --- | --- | --- |
| `device.photo` | Resultado da última interação com a câmera ou a galeria | Perfil |
| `device.share` | Resultado da última tentativa de compartilhamento | Progresso |

Além disso, `status`, `busy`, `error` e `notice` são globais e descrevem, para qualquer tela, se os dados já foram carregados, se existe gravação em andamento, qual foi a última falha e qual foi a última confirmação de operação.

## Justificativa para o tratamento desses estados como globais

- **Matrículas, conclusões e plano (`enrolled`, `completed`, `planId`)**: são criados em uma tela e lidos em outras. A matrícula é feita em *Curso*, o percentual aparece em *Progresso*, o plano é escolhido em *Planos* e o resumo compartilhado é montado a partir dos três. Como estado local, cada tela precisaria reler o armazenamento ou receber os dados por parâmetro de navegação, abrindo espaço para divergência entre telas.
- **Perfil (`profile`)**: a foto e o nome são definidos apenas na tela *Perfil*, mas são exibidos no cabeçalho de **todas** as telas e no cartão de identificação da tela *Progresso*, além de compor o texto do compartilhamento. É o caso mais claro de estado que ultrapassa o escopo de uma única tela: um dado escrito em um lugar e lido em muitos.
- **Filtros (`filters`)**: a busca e a categoria são alteradas por três controles diferentes da tela *Início* (campo de busca, chips de categoria e cartões de trilha) e, com a navegação por pilha, a tela *Início* é remontada ao voltar de um curso. Mantidos no estado global, os filtros continuam valendo após a navegação, em vez de serem perdidos na desmontagem do componente.
- **Fatia de dispositivo (`device`)**: o resultado do acesso ao recurso nativo é consumido pela tela que o acionou, mas também determina mensagens e a desabilitação de botões enquanto a operação está em andamento. Centralizá-lo evita que duas telas disparem a câmera ao mesmo tempo e mantém a mensagem disponível após a troca de tela.
- **`status`, `busy`, `error` e `notice`**: descrevem o ciclo de vida da persistência, que é único para o aplicativo. A tela de carregamento inicial, o aviso de “Salvando dados...” e as mensagens de erro usam a mesma informação.

## Recursos nativos utilizados

Foram integrados dois recursos nativos, ambos com uso real dentro do aplicativo.

### Recurso principal: câmera e galeria de fotos

Implementado em [src/device/profilePhoto.js](../src/device/profilePhoto.js) com a biblioteca **`expo-image-picker`** (versão `~58.0.10`, compatível com o Expo SDK 58).

- `ImagePicker.launchCameraAsync` — captura uma foto com a câmera do dispositivo.
- `ImagePicker.launchImageLibraryAsync` — seleciona uma imagem da galeria.
- `ImagePicker.requestCameraPermissionsAsync` e `ImagePicker.requestMediaLibraryPermissionsAsync` — solicitam as permissões do sistema.

### Recurso secundário: compartilhamento do sistema

Implementado em [src/device/shareProgress.js](../src/device/shareProgress.js) com o módulo **`Share`** do React Native, usado na tela *Progresso* para enviar um resumo dos cursos do aluno pelo menu de compartilhamento do aparelho. Não exige permissão.

## Justificativa da escolha dos recursos

O LearnHub é uma plataforma de cursos com perfil de aluno e acompanhamento de progresso. A foto de perfil é a funcionalidade em que a câmera e a galeria têm uso natural: é um dado do próprio usuário, que só pode vir do dispositivo, e que o aplicativo já precisava exibir no cabeçalho e na tela de progresso. A alternativa de usar uma imagem fixa ou uma URL externa não acrescentaria nada ao aplicativo.

A escolha também é adequada ao escopo porque:

- o recurso é **opcional**: o aplicativo é integralmente utilizável sem conceder a permissão, o que permite demonstrar o tratamento de indisponibilidade sem quebrar nenhum fluxo;
- envolve **permissões reais** de câmera e de biblioteca de mídia, além da diferença de comportamento entre Android, iOS e web;
- o dado capturado **se integra ao estado global e à persistência** já existentes das etapas 4, 5 e 6, em vez de ficar isolado em uma tela.

O compartilhamento foi acrescentado porque reaproveita o estado global de matrículas e conclusões, mostrando o recurso nativo consumindo dados compartilhados entre telas, e porque exercita um caminho de degradação diferente (API do navegador, área de transferência e mensagem final).

## Permissões necessárias

As permissões estão declaradas em [app.json](../app.json).

### Android

| Permissão | Uso |
| --- | --- |
| `android.permission.CAMERA` | Tirar a foto de perfil com a câmera |
| `android.permission.READ_MEDIA_IMAGES` | Selecionar a foto de perfil na galeria (Android 13 ou superior) |

### iOS

| Chave do `Info.plist` | Texto apresentado ao usuário |
| --- | --- |
| `NSCameraUsageDescription` | “O LearnHub usa a câmera apenas para você tirar a foto do seu perfil de aluno. A foto é opcional e fica salva somente neste dispositivo.” |
| `NSPhotoLibraryUsageDescription` | “O LearnHub acessa suas fotos apenas para você escolher a foto do seu perfil de aluno. A foto é opcional e fica salva somente neste dispositivo.” |

As mesmas descrições são declaradas no plugin `expo-image-picker` em `app.json`, para que sejam aplicadas na geração do projeto nativo.

### Web

O navegador não usa o sistema de permissões do Expo: a autorização é pedida pelo próprio navegador no momento da captura, e a seleção de arquivos não exige permissão. O compartilhamento usa a Web Share API, disponível apenas em contexto seguro (HTTPS ou `localhost`).

## Fluxo de utilização do recurso

### Foto de perfil

1. O usuário abre a aba **Perfil** (ou toca no avatar do cabeçalho, presente em todas as telas).
2. A tela consulta `describeAvailability()` e só apresenta o botão **Usar a câmera** se o dispositivo oferecer câmera ao aplicativo; o botão **Escolher da galeria** aparece sempre que o seletor de imagens existir.
3. Ao tocar em um dos botões, o provedor registra `device.photo = { status: 'working' }` e a interface desabilita os controles enquanto a operação ocorre.
4. `capturePhoto` solicita a permissão correspondente à origem escolhida.
5. Com a permissão concedida, abre-se a interface nativa da câmera ou da galeria, com recorte quadrado (`allowsEditing`, `aspect: [1, 1]`) e compressão (`quality: 0.5`).
6. A imagem retornada é convertida em um URI de dados (`data:image/jpeg;base64,...`). Isso é necessário porque, na web, o `uri` original é um `blob:` que deixa de existir ao recarregar a página e, no nativo, o arquivo de cache pode ser descartado pelo sistema.
7. O tamanho é verificado contra o limite de 900 KB (`MAX_PHOTO_BYTES`) antes de qualquer gravação.
8. A transição pura `setAvatar` produz o novo snapshot, que é validado e gravado; só então a foto passa a valer no estado global.
9. O componente `ProfileAvatar` passa a exibir a foto no cabeçalho de todas as telas e na tela *Progresso*, sem que nenhum parâmetro de navegação seja usado.
10. O botão **Remover foto** executa `clearAvatar` e grava o snapshot sem a imagem.

### Compartilhamento do progresso

1. Na aba **Progresso**, o usuário toca em **Compartilhar meu progresso**.
2. `buildProgressSummary` monta o texto a partir do estado global (nome do perfil, cursos matriculados, módulos concluídos e progresso médio).
3. `shareProgress` abre o menu de compartilhamento do dispositivo.
4. O resultado é registrado em `device.share` e exibido em uma região com `accessibilityLiveRegion`.

## Tratamento de falhas ou indisponibilidade do recurso

As funções de dispositivo **nunca lançam exceção para a interface**: elas retornam um objeto `{ outcome, message, photo }`, de modo que cada situação produz uma mensagem específica em vez de uma tela em branco.

| Situação | `outcome` | Comportamento do aplicativo |
| --- | --- | --- |
| Módulo nativo ausente na plataforma | `unavailable` | Os botões de foto não são apresentados e um aviso explica a indisponibilidade |
| Dispositivo sem câmera (ex.: navegador de desktop) | `unavailable` | Apenas a galeria é oferecida, com aviso orientando o uso dela |
| Plataforma sem API de permissão | `unavailable` | Mensagem informando que a permissão não é suportada |
| Permissão negada, com possibilidade de nova solicitação | `denied` | Mensagem informando que a foto é opcional e que o restante do aplicativo continua funcionando |
| Permissão negada permanentemente | `denied` | Mensagem orientando a liberar o acesso nas configurações do sistema |
| Erro ao consultar a permissão | `failed` | Mensagem de falha com sugestão de nova tentativa |
| Usuário cancelou a captura | `canceled` | Nenhuma alteração; mensagem informa que a foto anterior foi mantida (não é tratado como erro) |
| Erro ao abrir a câmera ou a galeria | `failed` | Mensagem de falha, orientando verificar se outro aplicativo está usando o recurso |
| Recurso retornou sem imagem | `failed` | Mensagem de falha com sugestão de nova tentativa |
| Imagem maior que o limite | `failed` | Mensagem informando o tamanho da imagem e o limite, antes de qualquer gravação |
| Imagem ilegível pelo aplicativo | `failed` | Mensagem pedindo a escolha de outra foto |
| Foto obtida, mas gravação falhou | `problem` | A foto anterior é mantida e a mensagem informa que a nova não pôde ser salva |
| URI salvo deixou de resolver (cache limpo, arquivo removido) | — | O `onError` do componente `ProfileAvatar` substitui a imagem pelas iniciais do nome, sem área em branco |
| Nenhuma foto definida | — | O avatar exibe as iniciais do nome, ou `LH` quando não há nome |

Para o compartilhamento:

| Situação | `outcome` | Comportamento do aplicativo |
| --- | --- | --- |
| Compartilhamento concluído | `shared` | Mensagem de confirmação |
| Usuário fechou o menu | `dismissed` | Mensagem informando que nada foi enviado |
| Navegador sem Web Share API | `copied` | O resumo é copiado para a área de transferência, com aviso explicando a substituição |
| Área de transferência bloqueada | `failed` | Mensagem de falha orientando verificar as permissões do navegador |
| Nenhum recurso disponível | `unavailable` | Mensagem informando que o resumo permanece visível na tela |
| Erro ao abrir o menu nativo | `failed` | Mensagem de falha com sugestão de nova tentativa |

Todas as mensagens são publicadas em elementos com `accessibilityLiveRegion="polite"` e anunciadas por leitor de tela, mantendo a acessibilidade implementada na etapa 3.

### Compatibilidade com os dados das etapas anteriores

Snapshots gravados antes desta etapa não possuem o campo `profile`. A função `validateProfile` trata `profile` ausente ou nulo como um perfil vazio, de modo que os dados das etapas 4, 5 e 6 continuam sendo lidos sem perda. A versão do formato permanece `1` e snapshots com `profile` inválido continuam sendo recusados sem sobrescrever o registro existente.

## Instruções para execução e teste

### Requisitos

Node.js e npm compatíveis com o Expo SDK 58.

```bash
npm install
```

### Execução na web

```bash
npm run server   # opcional: backend local em http://localhost:3001
npm run web
```

Na web, a galeria funciona por meio do seletor de arquivos do navegador. O botão da câmera aparece apenas em navegadores que expõem `navigator.mediaDevices.getUserMedia`, normalmente em dispositivos móveis.

### Execução em dispositivo físico

```bash
npm start
```

Abra o projeto no Expo Go e escaneie o código. Para usar o backend local, defina `EXPO_PUBLIC_API_URL` com a URL acessível pelo aparelho.

### Roteiro de teste manual

1. Abra a aba **Perfil**.
2. Escreva um nome em **Nome de exibição** e toque em **Salvar nome**. Verifique que as iniciais passam a aparecer no avatar do cabeçalho em **todas** as telas.
3. Toque em **Usar a câmera** (ou **Escolher da galeria**) e conceda a permissão. A foto deve aparecer no avatar grande do perfil, no cabeçalho de todas as telas e no cartão de identificação da aba **Progresso**.
4. Feche e reabra o aplicativo: nome e foto devem continuar presentes, confirmando a persistência.
5. Repita a operação **negando** a permissão: o aplicativo deve exibir a mensagem explicativa e continuar funcionando normalmente, com as iniciais no lugar da foto.
6. Abra a câmera ou a galeria e **cancele**: o aplicativo deve informar que a foto anterior foi mantida.
7. Na aba **Progresso**, toque em **Compartilhar meu progresso** e confirme que o resumo traz o nome do perfil, os cursos matriculados e o progresso médio.
8. Para validar o estado global dos filtros: na aba **Início**, busque um termo ou escolha uma categoria, abra um curso e volte. O filtro deve continuar aplicado.

### Testes automatizados

```bash
npm test
```

São executados três arquivos, com 34 testes:

| Arquivo | Cobertura |
| --- | --- |
| [tests/persistence.test.mjs](../tests/persistence.test.mjs) | Repositório de persistência das etapas anteriores |
| [tests/globalState.test.mjs](../tests/globalState.test.mjs) | Estado global: estado inicial, `reducer`, filtros compartilhados, transições puras, perfil com foto e fatias de dispositivo |
| [tests/deviceResource.test.mjs](../tests/deviceResource.test.mjs) | Recursos nativos: disponibilidade, permissões, captura, cancelamento, limite de tamanho, falhas e degradação do compartilhamento |

Os módulos de dispositivo recebem suas dependências de plataforma por injeção (`picker`, `platformOS`, `navigator`, `share`), o que permite reproduzir no Node todos os caminhos de falha — inclusive permissão negada, recurso ausente e erro do sistema — sem precisar de um aparelho.

A compilação da aplicação foi verificada com `npx expo export --platform web`, e a persistência do perfil foi validada contra o backend local (`npm run server`) com operações reais de leitura, gravação, recusa de dado inválido e migração de snapshot sem `profile`.

## Arquivos relevantes desta etapa

| Arquivo | Conteúdo |
| --- | --- |
| [src/state/learningReducer.js](../src/state/learningReducer.js) | Estado inicial, `reducer`, transições puras e seletores |
| [src/state/LearningProvider.js](../src/state/LearningProvider.js) | Provedor de contexto, ações assíncronas e hooks de consumo |
| [src/state/persistence.js](../src/state/persistence.js) | Ligação do estado global com o armazenamento |
| [src/device/profilePhoto.js](../src/device/profilePhoto.js) | Integração com câmera e galeria, permissões e tratamento de falhas |
| [src/device/shareProgress.js](../src/device/shareProgress.js) | Integração com o compartilhamento do sistema |
| [src/learningRepository.js](../src/learningRepository.js) | Validação do perfil no snapshot persistido |
| [App.js](../App.js) | `LearningProvider` acima do navegador, `ProfileAvatar`, tela **Perfil** e consumo do estado global |
| [app.json](../app.json) | Permissões de câmera e de fotos e configuração do plugin |
| [server.mjs](../server.mjs) | Validação do perfil no backend local |

## Entrega

Repositório: https://github.com/Flaelisnanda/LearnHub-TCS-II

Tag desta etapa:

```bash
git tag etapa-07
git push origin HEAD
git push origin etapa-07
```
