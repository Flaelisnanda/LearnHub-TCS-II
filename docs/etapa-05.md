# Etapa 5 — Primeira versão funcional da aplicação com backend

## Objetivo

Integrar as funcionalidades desenvolvidas nas etapas anteriores em uma primeira versão funcional do LearnHub, considerando frontend e backend trabalhando em conjunto para um fluxo completo de negócio.

## Arquitetura

A aplicação passa a seguir uma divisão de responsabilidades:

- Frontend em React Native + Expo: interface, navegação, ações do usuário e apresentação da experiência.
- Backend em Express: API REST com estado em memória para regras de negócio e persistência funcional do fluxo principal.
- Persistência local: AsyncStorage continua sendo usado como fallback para manter o estado no dispositivo quando a API não estiver disponível.

## Backend

O serviço expõe endpoints para manipular o estado acadêmico do usuário:

- `GET /api/health`: verificação de disponibilidade do serviço.
- `GET /api/learning`: lê o estado atual do usuário.
- `PUT /api/learning`: salva o snapshot completo do aprendizado.
- `POST /api/learning/enroll`: matrícula em um curso.
- `POST /api/learning/complete`: conclui um módulo de um curso matriculado.
- `POST /api/learning/plan`: seleciona um plano de demonstração.
- `DELETE /api/learning/:courseId`: remove a matrícula e o progresso do curso.

A API mantém um único estado em memória para simular um backend funcional, com validação de dados e respostas em JSON.

## Fluxo funcional

O fluxo principal implementado cobre o cenário de negócio exigido:

1. abrir o catálogo de cursos;
2. matricular-se em um curso;
3. concluir um módulo do curso;
4. selecionar um plano;
5. remover a matrícula e verificar que o progresso foi apagado.

Esse percurso permite demonstrar os requisitos de criação, visualização, alteração e remoção dentro da aplicação.

## Frontend

O frontend já existente foi integrado com a API por meio de uma camada de armazenamento remoto, com fallback local para AsyncStorage.

A lógica de persistência agora usa as seguintes regras:

- tenta primeiro a API backend;
- se a API falhar, usa o AsyncStorage local;
- mantém os estados e mensagens de feedback já presentes na interface.

## Validação e teste

Para validar o backend localmente:

```bash
npm install
npm run server
```

Depois, em outra aba do terminal:

```bash
npm run web
```

A aplicação pode ser testada com o navegador e, em dispositivos, com o Expo Go ajustando a URL da API para o IP do computador na rede local.

## Entrega

Repositório: https://github.com/Flaelisnanda/LearnHub-TCS-II

Após a validação e o commit final, siga o padrão de versionamento do projeto para publicar a tag da etapa:

```bash
git tag etapa-05
git push origin HEAD
git push origin etapa-05
```

A tag deve identificar a versão final desta etapa e a documentação da etapa 5 deve acompanhar o commit de entrega.
