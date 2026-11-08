# LearnHub

Aplicativo de cursos e trilhas de aprendizagem desenvolvido em React Native com Expo para Tecnologia de Construção de Software II.

**Status: Etapa 5 — Primeira versão funcional com backend.**

## Funcionalidades

- Catálogo com busca, filtros por categoria e acesso por trilhas.
- Detalhes do curso, matrícula de demonstração e conclusão manual de módulos.
- Fluxo completo de negócio com backend: matrícula, conclusão de módulos, seleção de plano e remoção de matrícula.
- Persistência local em AsyncStorage com sincronização para API REST no backend.
- Feedback de operação, validação básica de entradas e recuperação dos dados ao abrir a aplicação.
- Navegação completa, controles acessíveis e experiência de uso consistente.

## Executar

Requer Node.js e npm compatíveis com Expo SDK 57.

1. Abra um terminal na pasta do projeto e instale as dependências:

```bash
npm install
```

2. Inicie o backend em um terminal separado:

```bash
npm run server
```

3. Em outro terminal, rode a aplicação web ou mobile:

```bash
npm run web
```

Para desenvolvimento mobile, use `npm start` com Expo Go ou emulador configurado. O frontend usa `EXPO_PUBLIC_API_URL` para apontar para a API. O padrão é `http://localhost:3001/api` no navegador e `http://<seu-ip>:3001/api` em dispositivos físicos.

## Arquitetura da Etapa 5

A aplicação agora separa responsabilidades entre:

- frontend React Native/Expo: interface, navegação, ações do usuário e apresentação do estado;
- backend Express: API REST com estado em memória e fluxo de negócio completo;
- persistência local: AsyncStorage usado como fallback para manter a experiência em um dispositivo mesmo sem comunicação com o backend.

## Fluxo funcional implementado

O usuário pode realizar um processo completo de negócio:

1. abrir o catálogo;
2. matricular-se em um curso;
3. concluir um módulo;
4. escolher um plano;
5. remover a matrícula e verificar que a operação foi refletida.

Esse fluxo é controlado pela API e reaproveita as telas já existentes do aplicativo.

## Documentação e testes

Consulte a documentação da etapa anterior em [docs/etapa-04.md](docs/etapa-04.md) para detalhes de persistência local e testes de repositório. A documentação da etapa 5 está em [docs/etapa-05.md](docs/etapa-05.md).

Execute `npm test` para validar a lógica de persistência local. Para validar o backend, acesse a API em `http://localhost:3001/api/health` e use os endpoints de `learning`.

## Entregas

| Etapa | Identificação prevista | Conteúdo |
| --- | --- | --- |
| 1 | `etapa-01` | Proposta e planejamento |
| 2 | `etapa-02` | Protótipo de interface |
| 3 | `etapa-03` | Navegação, UX e acessibilidade |
| 4 | `etapa-04` | Persistência local, recuperação e remoção de dados |
| 5 | `etapa-05` | Primeira versão funcional com backend |

Repositório: https://github.com/Flaelisnanda/LearnHub-TCS-II

Os comandos para registrar e publicar a entrega seguem a documentação da etapa 5.
