# LearnHub

Aplicativo de cursos e trilhas de aprendizagem desenvolvido em React Native com Expo para Tecnologia de Construção de Software II.

**Status: Etapa 6 — Integração com API externa.**

## Funcionalidades

- Catálogo com busca, filtros por categoria e acesso por trilhas.
- Detalhes do curso, matrícula de demonstração e conclusão manual de módulos.
- Fluxo de negócio com backend local e persistência local em AsyncStorage.
- Integração com a API pública JSONPlaceholder para consulta, envio e atualização de dados.
- Tratamento de estados de carregamento, sucesso, erro e ausência de dados.
- Feedback de operação, validação básica e experiência de uso consistente.

## Executar

Requer Node.js e npm compatíveis com Expo SDK 57.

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

Execute `npm test` para validar a lógica de persistência local. A comunicação externa foi validada por consulta real à API pública JSONPlaceholder.

## Entregas

| Etapa | Identificação prevista | Conteúdo |
| --- | --- | --- |
| 1 | `etapa-01` | Proposta e planejamento |
| 2 | `etapa-02` | Protótipo de interface |
| 3 | `etapa-03` | Navegação, UX e acessibilidade |
| 4 | `etapa-04` | Persistência local, recuperação e remoção de dados |
| 5 | `etapa-05` | Primeira versão funcional com backend |
| 6 | `etapa-06` | Integração com API externa |

Repositório: https://github.com/Flaelisnanda/LearnHub-TCS-II

Os comandos para registrar e publicar a entrega seguem a documentação da etapa 6.
