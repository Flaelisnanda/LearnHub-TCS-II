# Teste da navegação no iPhone

A navegação usa React Navigation Native Stack. O gesto começa na borda esquerda;
o botão Voltar continua disponível. Matrículas, conclusões e filtros são mantidos
no estado compartilhado durante a sessão.

## Verificação manual no Expo Go

1. Na tela inicial, abra um curso. Arraste da borda esquerda para a direita e
   confirme que retorna ao início.
2. Abra o curso novamente. Arraste apenas um pouco e solte voltando à borda:
   o gesto deve ser cancelado, mantendo os detalhes abertos.
3. Role os detalhes verticalmente e toque nos botões: isso não deve voltar a tela.
4. Faça a matrícula, abra os módulos e conclua um. Volte por gesto e confira o
   progresso. Repita usando o botão Voltar.
5. Abra e feche a ajuda por gesto e pelo botão. Confira que os filtros da busca
   permanecem selecionados ao retornar ao início.
6. Na primeira tela, arrastar da borda não deve remover a tela inicial.
7. Ative o VoiceOver. Navegue pelos controles, abra um curso e use o botão Voltar.
   Confira a leitura do título ao entrar e retornar, sem anúncio duplicado.
   Os gestos de leitura do VoiceOver têm prioridade sobre gestos comuns.
8. Na versão web, abra cursos e ajuda; confira Voltar e Avançar do navegador.
9. No Android, confira o botão Voltar do sistema.

Compilação não substitui estes testes no dispositivo.
