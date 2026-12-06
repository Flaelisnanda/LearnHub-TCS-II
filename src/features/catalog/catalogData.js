export const tracks = [
  {
    id: 1,
    name: 'Desenvolvimento Mobile Completo',
    level: 'Iniciante ao Avançado',
    courses: 3,
    color: '#0F766E',
    description: 'Construa aplicativos Android, iOS e Web com React Native, Expo, animações fluidas e publicação nas lojas.',
  },
  {
    id: 2,
    name: 'Engenharia Back-end Moderna',
    level: 'Intermediário',
    courses: 3,
    color: '#0284C7',
    description: 'Domine APIs REST, bancos relacionais, microsserviços, autenticação segura e observabilidade em produção.',
  },
  {
    id: 3,
    name: 'UX/UI Design e Produto Digital',
    level: 'Iniciante',
    courses: 2,
    color: '#D97706',
    description: 'Pesquisa com usuários, sistemas de design no Figma, usabilidade, acessibilidade WCAG e prototipação interativa.',
  },
];

// Search keywords preserved for automated filter test invariants:
// - Only 1 Backend course contains "node"
// - Only 1 course contains "interfaces" (course 3, UI/UX)
// - 0 Mobile courses contain "modulos"/"módulos"
export const courses = [
  {
    id: 1,
    title: 'React Native do Zero',
    subtitle: 'Crie aplicativos multiplataforma para iOS, Android e Web usando Expo, Hooks, Context API e recursos nativos.',
    category: 'Mobile',
    author: 'Ana Paula',
    authorRole: 'Mobile Tech Lead',
    duration: '16h 30m',
    rating: 4.9,
    students: 1860,
    price: 'R$ 69,90',
    badge: 'Em alta',
    updatedAt: '11/2026',
    image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80',
    progress: 72,
    modules: ['Fundamentos do Expo', 'Navegação', 'Cards e Listas', 'Persistência local'],
    outcomes: [
      'Estruturar projetos multiplataforma com Expo e React Native',
      'Implementar navegação em pilha e abas acessíveis',
      'Persistir dados offline com AsyncStorage e sincronizar com API',
      'Integrar câmera, galeria de fotos e compartilhamento nativo',
    ],
    description: 'Aprenda a construir apps mobile com React Native, navegação, componentes reutilizáveis e boas práticas de UX.',
  },
  {
    id: 2,
    title: 'API REST com Node.js',
    subtitle: 'Desenvolva servidores rápidos, autenticação segura, validação de dados, testes automatizados e deploy.',
    category: 'Backend',
    author: 'Lucas Mendes',
    authorRole: 'Engenheiro de Software Sênior',
    duration: '18h 05m',
    rating: 4.8,
    students: 2140,
    price: 'R$ 74,90',
    badge: 'Em alta',
    updatedAt: '10/2026',
    image: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=1200&q=80',
    progress: 48,
    modules: ['Express e rotas', 'Autenticação JWT', 'SQLite e Prisma', 'Deploy local'],
    outcomes: [
      'Projetar arquiteturas RESTful limpas e bem documentadas',
      'Proteger rotas com hash criptográfico de senhas e tokens',
      'Modelar bancos de dados relacionais e consultas eficientes',
      'Escrever testes de integração confiáveis para o servidor',
    ],
    description: 'Crie serviços web seguros, escaláveis e organizados com Node.js, Express e estrutura profissional de backend.',
  },
  {
    id: 3,
    title: 'Design de Interfaces para Web',
    subtitle: 'Domine hierarquia visual, tipografia, sistemas de cores, acessibilidade WCAG AA e protótipos de alta fidelidade.',
    category: 'UI/UX',
    author: 'Beatriz Lima',
    authorRole: 'Product Designer Principal',
    duration: '12h 50m',
    rating: 4.7,
    students: 980,
    price: 'R$ 59,90',
    badge: 'Recomendado',
    updatedAt: '11/2026',
    image: 'https://images.unsplash.com/photo-1522542550221-31fd19575a2d?auto=format&fit=crop&w=1200&q=80',
    progress: 89,
    modules: ['Layout funcional', 'Tipografia', 'Cores e contrastes', 'Prototipação'],
    outcomes: [
      'Construir grades responsivas para desktop, tablet e celular',
      'Combinar fontes e escalas tipográficas legíveis',
      'Garantir contraste acessível para baixa visão e leitores de tela',
      'Validar fluxos interativos antes da implementação em código',
    ],
    description: 'Descubra como criar interfaces mais claras, bonitas e eficientes para pessoas e negócios.',
  },
  {
    id: 4,
    title: 'Animações e Performance no React Native',
    subtitle: 'Eleve a fluidez do seu aplicativo com listas otimizadas, gestos nativos, transições suaves e profiling.',
    category: 'Mobile',
    author: 'Rafael Costa',
    authorRole: 'Especialista Mobile Performance',
    duration: '11h 20m',
    rating: 4.9,
    students: 1320,
    price: 'R$ 64,90',
    badge: 'Recomendado',
    updatedAt: '11/2026',
    image: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1200&q=80',
    progress: 0,
    modules: ['Renderização e FPS', 'Gestos e microinterações', 'Listas virtualizadas', 'Publicação nas lojas'],
    outcomes: [
      'Diagnosticar gargalos de renderização e uso de memória',
      'Criar transições táteis suaves a 60 quadros por segundo',
      'Otimizar carregamento de imagens e cache offline',
      'Configurar builds de produção Android e iOS com EAS',
    ],
    description: 'Domine técnicas avançadas de fluidez, gestos táteis e preparação profissional de aplicativos mobile.',
  },
  {
    id: 5,
    title: 'Flutter e Dart: Aplicativos Multiplataforma',
    subtitle: 'Construa aplicativos nativos compilados com widgets customizados, gerenciamento de estado e consumo HTTP.',
    category: 'Mobile',
    author: 'Camila Rocha',
    authorRole: 'Google Developer Expert • Flutter',
    duration: '21h 15m',
    rating: 4.8,
    students: 2490,
    price: 'R$ 79,90',
    badge: 'Em alta',
    updatedAt: '09/2026',
    image: 'https://images.unsplash.com/photo-1551650975-87deedd944c3?auto=format&fit=crop&w=1200&q=80',
    progress: 0,
    modules: ['Linguagem Dart moderna', 'Árvore de Widgets', 'Estado compartilhado', 'Integração HTTP e banco local'],
    outcomes: [
      'Escrever código Dart tipado, assíncrono e seguro contra nulos',
      'Compor telas adaptáveis seguindo Material 3 e Cupertino',
      'Consumir serviços externos com tratamento completo de falhas',
      'Testar regras de negócio e widgets de ponta a ponta',
    ],
    description: 'Aprenda desenvolvimento mobile multiplataforma com Flutter, arquitetura em camadas e testes.',
  },
  {
    id: 6,
    title: 'Python, FastAPI e Microsserviços',
    subtitle: 'Crie backends assíncronos de alta velocidade com validação Pydantic, documentação OpenAPI, Docker e filas.',
    category: 'Backend',
    author: 'Henrique Alves',
    authorRole: 'Arquiteto de Sistemas Distribuídos',
    duration: '15h 40m',
    rating: 4.9,
    students: 1750,
    price: 'R$ 69,90',
    badge: 'Em alta',
    updatedAt: '11/2026',
    image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80',
    progress: 0,
    modules: ['Rotas assíncronas FastAPI', 'Validação com Pydantic', 'Containers Docker', 'Mensageria e cache Redis'],
    outcomes: [
      'Desenvolver endpoints rápidos com documentação Swagger automática',
      'Validar payloads complexos e padronizar respostas de erro HTTP',
      'Empacotar serviços em containers reproduzíveis com Docker',
      'Aplicar cache e processamento em segundo plano com segurança',
    ],
    description: 'Construa serviços backend modernos com Python, FastAPI, containers e arquitetura limpa.',
  },
  {
    id: 7,
    title: 'SQL, PostgreSQL e Modelagem de Dados',
    subtitle: 'Do zero à otimização de queries complexas, índices, transações ACID, views materializadas e segurança.',
    category: 'Backend',
    author: 'Fernanda Prado',
    authorRole: 'DBA & Staff Data Engineer',
    duration: '14h 10m',
    rating: 4.8,
    students: 3120,
    price: 'R$ 54,90',
    badge: null,
    updatedAt: '10/2026',
    image: 'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=1200&q=80',
    progress: 0,
    modules: ['Modelagem relacional', 'Joins e agregações', 'Índices e EXPLAIN ANALYZE', 'Transações e backup'],
    outcomes: [
      'Modelar tabelas normalizadas sem redundância ou anomalias',
      'Escrever consultas analíticas com CTEs e Window Functions',
      'Acelerar buscas lentas usando índices B-Tree e compostos',
      'Garantir integridade transacional em cenários concorrentes',
    ],
    description: 'Domine bancos de dados relacionais com PostgreSQL, modelagem sólida e alta performance em consultas.',
  },
  {
    id: 8,
    title: 'UX Research, Figma e Acessibilidade Digital',
    subtitle: 'Conduza entrevistas, estruture Design Systems escaláveis com Auto Layout e aplique ergonomia e Lei de Fitts.',
    category: 'UI/UX',
    author: 'Juliana Martins',
    authorRole: 'Head de UX Research',
    duration: '13h 25m',
    rating: 4.9,
    students: 1410,
    price: 'R$ 62,90',
    badge: 'Novo',
    updatedAt: '11/2026',
    image: 'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=1200&q=80',
    progress: 0,
    modules: ['Pesquisa e jornadas', 'Componentes com Auto Layout', 'Acessibilidade e leitores de tela', 'Testes de usabilidade'],
    outcomes: [
      'Mapear dores reais de usuários com roteiros de pesquisa práticos',
      'Criar bibliotecas de componentes reutilizáveis e tokens no Figma',
      'Projetar fluxos inclusivos compatíveis com VoiceOver e TalkBack',
      'Conduzir testes moderados e transformar achados em melhorias',
    ],
    description: 'Una pesquisa com usuários, Figma avançado e acessibilidade prática em produtos digitais.',
  },
];

export const plans = [
  {
    id: 1,
    name: 'Mensal',
    subtitle: 'Flexibilidade para focar em uma trilha',
    price: 'R$ 29,90',
    period: '/mês',
    description: 'Acesso completo a todos os cursos, trilhas, apostilas em PDF e exercícios práticos.',
    features: [
      'Acesso aos 8 cursos do catálogo',
      'Apostilas em PDF e aulas demonstrativas',
      'Sincronização entre Web e Mobile',
      'Cancelamento livre (modo demonstração)',
    ],
  },
  {
    id: 2,
    name: 'Anual Completo',
    subtitle: 'Ideal para evolução contínua ao longo do ano',
    price: 'R$ 239,90',
    period: '/ano (R$ 19,99/mês)',
    description: 'Economize 33% com acesso anual ilimitado a todas as trilhas, atualizações e recursos mobile.',
    features: [
      'Tudo do plano Mensal incluso',
      'Economia equivalente a 4 meses grátis',
      'Trilhas guiadas do iniciante ao avançado',
      'Compartilhamento de progresso nativo',
    ],
  },
  {
    id: 3,
    name: 'Pro & Mentoria',
    subtitle: 'Preparação intensiva para o mercado',
    price: 'R$ 99,90',
    period: '/mês',
    description: 'Tudo do plano anual somado a roteiros de portfólio, desafios práticos e suporte prioritário.',
    features: [
      'Acesso irrestrito a todo o catálogo',
      'Projetos guiados para portfólio',
      'Prioridade no mural da comunidade',
      'Acompanhamento consolidado de metas',
    ],
  },
];

let runtimeCatalogCourses = [...courses];

export function getCatalogCourses() {
  return runtimeCatalogCourses;
}

export function setCatalogCourses(nextCourses) {
  if (!Array.isArray(nextCourses) || !nextCourses.length) {
    runtimeCatalogCourses = [...courses];
    return runtimeCatalogCourses;
  }
  const byId = new Map();
  for (const item of [...courses, ...nextCourses]) {
    if (item && item.id !== undefined) {
      byId.set(item.id, item);
    }
  }
  runtimeCatalogCourses = Array.from(byId.values());
  return runtimeCatalogCourses;
}

const TRACK_VIDEO_KEYS = {
  Mobile: 'videos/trilha-mobile.mp4',
  Backend: 'videos/trilha-backend.mp4',
  'UI/UX': 'videos/trilha-uiux.mp4',
};

export function getModuleLessons(course, moduleIndex) {
  const moduleName = course.modules[moduleIndex] || `Módulo ${moduleIndex + 1}`;
  const slug = moduleName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const custom = course.customMedia?.[moduleIndex] || {};
  const trackKey = TRACK_VIDEO_KEYS[course.category] || TRACK_VIDEO_KEYS.Mobile;

  return [
    {
      id: `${course.id}-${moduleIndex}-video`,
      type: 'video',
      trackCategory: course.category || 'Mobile',
      title: custom.videoTitle || `${moduleIndex + 1}.1 — Aula em vídeo: ${moduleName}`,
      meta: custom.videoMeta || '0:20 • HD MP4',
      preview: moduleIndex === 0,
      videoUrl: custom.videoUrl || `/api/media/video/${course.id}/${moduleIndex}`,
      storageProvider: custom.videoProvider || 'localstack-s3',
      s3Uri: custom.videoS3Uri || `s3://learnhub-media/${trackKey}`,
      summary:
        custom.videoSummary ||
        `Nesta aula prática de "${course.title}", ${course.author} apresenta os fundamentos e demonstra passo a passo como aplicar ${moduleName} em um projeto real.`,
      highlights: [
        `Conceitos essenciais e arquitetura de ${moduleName}`,
        'Implementação prática comentada linha a linha',
        'Boas práticas de segurança, acessibilidade e prevenção de bugs',
      ],
    },
    {
      id: `${course.id}-${moduleIndex}-pdf`,
      type: 'pdf',
      title: custom.pdfTitle || `${moduleIndex + 1}.2 — Apostila e guia rápido: ${moduleName}`,
      fileName: custom.pdfFileName || `learnhub-${slug || 'modulo'}-guia.pdf`,
      meta: custom.pdfMeta || `${8 + moduleIndex * 2} páginas • PDF`,
      preview: false,
      pdfUrl: custom.pdfUrl || `/media/handout/${course.id}/${moduleIndex}`,
      storageProvider: custom.pdfProvider || null,
      s3Uri: custom.pdfS3Uri || null,
      summary:
        custom.pdfSummary ||
        `Apostila complementar em PDF com resumo visual, trechos de código comentados e lista de exercícios práticos sobre ${moduleName}.`,
      highlights: [
        `Resumo esquemático de ${moduleName} para consulta rápida`,
        'Checklist de revisão antes de avançar para o próximo módulo',
        'Exercício prático guiado com critérios de verificação',
      ],
    },
  ];
}

export default {
  tracks,
  courses,
  plans,
  getModuleLessons,
};
