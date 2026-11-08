# Etapa 6 — Integração com API ou serviço externo

## Objetivo

Integrar a aplicação a um serviço externo utilizando comunicação por rede, demonstrando consulta, envio e atualização de dados em tempo real.

## Serviço externo utilizado

A aplicação usa a API pública JSONPlaceholder:

- URL base: `https://jsonplaceholder.typicode.com`
- Recurso principal: `/posts`

Essa API foi escolhida porque oferece acesso público, sem autenticação, e suporta as operações necessárias para a demonstração de comunicação HTTP em um contexto didático.

## Formato dos dados trocados

A comunicação usa JSON, com o seguinte formato para cada item:

```json
{
  "userId": 1,
  "id": 1,
  "title": "sunt aut facere repellat provident occaecati excepturi optio reprehenderit",
  "body": "quia et suscipit..."
}
```

## Operações implementadas

### Consulta de dados

- `GET https://jsonplaceholder.typicode.com/posts?userId=1`
- Retorna uma lista de itens para apresentar na interface.

### Envio de dados

- `POST https://jsonplaceholder.typicode.com/posts`
- Cria um novo registro de demonstração com título e corpo do feedback.

### Atualização de dados

- `PUT https://jsonplaceholder.typicode.com/posts/:id`
- Atualiza um item existente para validar a comunicação de escrita e alteração.

## Tratamento de estados

A aplicação implementa os estados de comunicação:

- carregamento: apresenta a mensagem “Carregando recomendações externas...”;
- sucesso: exibe os dados retornados em cartões na tela;
- erro: mostra uma mensagem com a falha da consulta ou da escrita;
- ausência de dados: exibe aviso quando a API responde vazia.

## Implementação no frontend

A integração foi adicionada na tela inicial do LearnHub, na seção “Comunidade externa”.

A lógica usa `fetch` para fazer as chamadas HTTP e alterar o estado local da interface conforme a resposta da API.

## Validação

A comunicação foi validada com acesso real à API pública JSONPlaceholder e com o uso de operação de leitura, criação e atualização em sequência.

## Entrega

Repositório: https://github.com/Flaelisnanda/LearnHub-TCS-II

Após confirmar a implementação e os testes, basta publicar a tag da etapa:

```bash
git tag etapa-06
git push origin HEAD
git push origin etapa-06
```
