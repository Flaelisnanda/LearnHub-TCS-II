# Etapa 2 — Implementação do protótipo de interface

## Objetivo

Transformar a proposta inicial do LearnHub em uma primeira versão visual e navegável da aplicação, com organização visual consistente, elementos de entrada e separação entre telas e componentes reutilizáveis.

## Telas implementadas

1. **Início (`HomeScreen`)**: apresenta o banner principal, busca textual, filtros por categoria, trilhas populares e lista de cursos disponíveis.
2. **Detalhes do Curso (`DetailsScreen`)**: exibe imagem ilustrativa, categoria, instrutor, avaliação, quantidade de alunos, duração, descrição, módulos e botão de matrícula.
3. **Progresso (`ProgressScreen`)**: mostra resumo quantitativo (cursos matriculados e progresso médio), barras de progresso por curso e atalhos para módulos.
4. **Planos (`PlansScreen`)**: apresenta os planos disponíveis em modo demonstração com seleção visual.
5. **Perfil (`ProfileScreen`)** e **Ajuda (`HelpScreen`)**: adicionadas na evolução incremental para gerenciamento de perfil e instruções de acessibilidade.
6. **Login / Cadastro (`LoginScreen`)**: tela de entrada com alternância entre autenticação, criação de conta e modo visitante.

## Principais componentes utilizados

- `SafeAreaView`, `ScrollView`, `View`, `Text`, `TextInput`, `Image`, `TouchableOpacity` (React Native).
- Ícones vetoriais via `lucide-react-native`.
- Navegação nativa em pilha via `@react-navigation/native` e `@react-navigation/native-stack`.

## Componentes reutilizáveis

- [src/components/Action.js](../src/components/Action.js): botão acessível com área mínima de toque (`48x48`), anel de foco e estado desabilitado compartilhado.
- [src/components/ProfileAvatar.js](../src/components/ProfileAvatar.js): avatar circular reutilizado no cabeçalho de todas as telas, em Progresso e em Perfil, com fallback para iniciais.

## Elementos de entrada de dados

- Campo de busca de cursos por título, categoria ou descrição na tela Início.
- Filtros por chips de categoria (`Todos`, `Mobile`, `Backend`, `UI/UX`).
- Campo de nome de exibição na tela Perfil.
- Formulário de login e cadastro (nome, e-mail e senha) na tela Login.

## Adaptação a diferentes tamanhos de tela

- Contêiner centralizado com `maxWidth: 800` e `width: '100%'`, adaptando-se de telas pequenas de celular até tablets e navegadores desktop.
- Uso de `flexWrap: 'wrap'` em linhas de chips, botões de ação e itens de módulo para evitar cortes horizontais.
- `SafeAreaProvider` e `SafeAreaView` para respeitar áreas seguras (notch e barra de status).

## Instruções para execução

```bash
npm install
npm run web
```
