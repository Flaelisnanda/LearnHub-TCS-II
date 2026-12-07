# Política de Privacidade — LearnHub

**Última atualização:** Dezembro de 2026

O **LearnHub** é uma plataforma educacional multiplataforma desenvolvida na disciplina **Tecnologia de Construção de Software II**. Esta política descreve como os dados do usuário são tratados.

## 1. Dados coletados
- **Cadastro e autenticação:** nome de exibição, endereço de e-mail, perfil de acesso (`Estudante` ou `Professor`) e senha protegida no servidor por derivação criptográfica (`scrypt` + salt aleatório).
- **Progresso acadêmico:** cursos matriculados, módulos concluídos, plano demonstrativo selecionado e certificados emitidos.
- **Foto de perfil (opcional):** capturada pela câmera ou selecionada da galeria apenas mediante autorização explícita do usuário.

## 2. Armazenamento e segurança
- **Dispositivo:** tokens de sessão (JWT HS256) são armazenados exclusivamente no cofre criptografado do sistema operacional (**Keychain** no iOS / **Keystore** no Android) por meio do `expo-secure-store`, com expiração automática (TTL) e revogação ao encerrar sessão.
- **Servidor:** dados persistidos em banco relacional SQLite (`data/learnhub.sqlite`) com consultas parametrizadas (*Prepared Statements*).
- **Comunicação:** serviços externos exigem obrigatoriamente protocolo seguro **HTTPS**.

## 3. Permissões do dispositivo
- **Câmera (`CAMERA` / `NSCameraUsageDescription`)** e **Galeria (`READ_MEDIA_IMAGES` / `NSPhotoLibraryUsageDescription`)** são solicitadas apenas quando o usuário toca nos respectivos botões na tela **Conta**. A recusa não impede o uso de nenhuma outra funcionalidade do aplicativo.
- O aplicativo **não** coleta localização em segundo plano nem dados financeiros reais (todos os planos operam em modo demonstrativo).

## 4. Remoção de dados
O usuário pode remover matrículas, excluir a foto de perfil e encerrar sua sessão (revogando o token) a qualquer momento dentro do aplicativo.
