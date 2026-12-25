# Plano: aulas em vídeo via YouTube (não listado)

## 1. Situação atual (código + banco)

| Item | Situação |
|---|---|
| Curso "Conhecendo a Larsana Care" | Publicado, 3 módulos, 6 aulas |
| 4 aulas de vídeo | **Sem arquivo** (`storage_path` vazio) e **não publicadas** |
| 2 aulas PDF | Salvas com URL pública num bucket **privado** → link dá **HTTP 400** |
| Progresso | 0 matrículas e 0 progresso registrados (nenhum PP afetado) |
| `academy_lesson_progress` | Já tem `progress_percent` e `last_position_seconds` (prontos para rastrear o vídeo) |
| LarsanaPill (`larsanapill_contents`) | Mesma estrutura, tabela vazia |
| App mobile profissional | A aula mostra "Conteúdo disponível na versão web" (não toca vídeo) |
| CSP / `vercel.json` | Sem Content-Security-Policy → iframe do YouTube funciona sem ajuste |

## 2. O que a documentação do YouTube permite

| Ponto | O que acontece |
|---|---|
| **Não listado** | Pode incorporar no site. Não aparece em busca nem no canal |
| **Privado** | **Não** toca incorporado. Não serve |
| Restringir a domínio (só tocar no nosso site) | **Não existe** para conta comum. Só liga/desliga "Permitir incorporação" |
| `rel=0` | No fim, sugere só vídeos **do mesmo canal** (não dá para remover de vez) |
| `modestbranding` | Descontinuado: o logo do YouTube sempre aparece |
| IFrame Player API | Dá eventos (tocando, pausado, terminou) e `getCurrentTime()`/`getDuration()` → dá para medir quanto foi assistido |
| `youtube-nocookie.com` | Modo de privacidade aprimorada (menos cookies, melhor para LGPD) |
| Regras de uso | Player com no mínimo 200×200 px (recomendado 480×270) e **proibido colocar elemento por cima do player** |

> [!WARNING]
> **Não listado não é protegido.** Quem tiver o link (ou abrir o código da página) consegue assistir e compartilhar fora do sistema. Para treinamento interno isso costuma ser aceitável. Se o conteúdo for sigiloso (ex.: regras de comissionamento), a alternativa com proteção real é Vimeo (restrição por domínio, pago) ou Cloudflare Stream / Bunny (links assinados).

**Vantagens:** sem limite de tamanho, sem custo de armazenamento e tráfego, o YouTube comprime e ajusta a qualidade à internet de quem assiste, e funciona bem no celular.

**Desvantagens:** logo e marca do YouTube visíveis; o título pode levar para o youtube.com; o YouTube pode exibir anúncios mesmo em canal não monetizado; vídeos com música protegida podem ser bloqueados (Content ID).

## 3. Decisão de modelagem

Manter `content_type = 'video'` e adicionar a **origem do vídeo**. Assim não mexe no enum, nos ícones nem nos rótulos já usados na web e no mobile.

```sql
-- academy_lessons e larsanapill_contents
ALTER TABLE public.academy_lessons
  ADD COLUMN video_provider text NOT NULL DEFAULT 'storage'
    CHECK (video_provider IN ('storage', 'youtube')),
  ADD COLUMN video_external_id text,
  ADD CONSTRAINT academy_lessons_youtube_id_chk
    CHECK (video_provider <> 'youtube' OR video_external_id ~ '^[A-Za-z0-9_-]{11}$');
```

- Guardar **só o ID** do vídeo (11 caracteres), extraído de qualquer formato de link: `watch?v=`, `youtu.be/`, `shorts/`, `embed/`, `live/`.
- Miniatura sem API key: `https://i.ytimg.com/vi/{ID}/hqdefault.jpg`.
- Não precisa de chave da YouTube Data API.

## 4. Fases

### Fase 1: Banco
- Migration com as colunas acima nas duas tabelas (`academy_lessons`, `larsanapill_contents`).
- Regenerar `database.types.generated.ts` e atualizar `types/academy.ts`.

### Fase 2: Cadastro no admin (`/admin/academy/cursos/:id`)
Arquivos: `AcademyContentFormFields.tsx` (usado por `LessonFormModal` e `ContentFormModal`), `academyAdmin.ts`.
- Quando o tipo for **vídeo**, mostrar a escolha **"YouTube (recomendado)" ou "Enviar arquivo"**.
- Campo **"Link do YouTube"**: valida, extrai o ID e mostra uma **prévia do player** no próprio formulário.
- **Duração preenchida sozinha** pelo `getDuration()` da prévia.
- Texto de ajuda: "No YouTube Studio deixe o vídeo como **Não listado**, com **Permitir incorporação** ligado e marque **Não é conteúdo para crianças**."
- O upload continua disponível para arquivos pequenos.

### Fase 3: Player na web
Novo componente `YouTubeLessonPlayer.tsx`, usado em `AcademyLessonPlayer.tsx` e `LarsanaPillContentPlayer.tsx`.
- IFrame API em `youtube-nocookie.com` com `rel=0`, `playsinline=1`, `enablejsapi=1` e `origin` do site.
- Proporção 16:9, responsivo, sem nada sobre o player.
- **Retomar de onde parou** (`last_position_seconds`).
- **Salvar progresso** a cada ~15 s tocando, ao pausar e ao terminar (`progress_percent`, `last_position_seconds`).
- **"Concluir aula" liberado só depois de assistir ≥ 90%** ou quando o vídeo termina. Hoje o botão fica liberado direto.
- Mensagem amigável se o vídeo estiver indisponível (removido, privado ou com incorporação desligada).

### Fase 4: Apps mobile
- **Profissional** (`academy/aulas/[id].tsx`): hoje não toca nada. Adicionar `react-native-webview` + `react-native-youtube-iframe` e a mesma regra de progresso.
- **Paciente** (`LarsanaPillContentPlayer.tsx`): já tem `react-native-webview`. Tocar YouTube quando `video_provider = 'youtube'`.
- Exige novo build dos apps (dependência nativa).

### Fase 5: Correção dos PDFs (recomendada, mesmo trabalho)
- Trocar URL pública por **link assinado** gerado na hora de abrir, mantendo o bucket privado.
- Converter os 2 PDFs existentes para guardar só o caminho e apagar os 2 arquivos que sobraram no bucket.

### Fase 6: Testes e publicação
- Testes unitários do extrator de ID e da regra dos 90%.
- Validar no admin: cadastrar as 4 aulas com links reais, publicar e assistir como PP (web e mobile).

## 5. Checklist para quem cuida do canal

1. Criar o canal numa **Conta de Marca da empresa** (não em conta pessoal), para não perder acesso se alguém sair.
2. Usar um **canal só para treinamentos**: no fim do vídeo o YouTube sugere outros vídeos do mesmo canal.
3. Cada vídeo: **Não listado**, **Permitir incorporação** ligado, **Não é para crianças**.
4. Evitar música com direitos autorais.
5. Copiar o link do vídeo e colar no cadastro da aula.

## 6. Pontos para decidir

1. O fato de quem tiver o link poder assistir fora do sistema é aceitável para esses conteúdos?
2. A regra de conclusão de **90% assistido** está boa?
3. Entra o **app mobile** agora (exige novo build) ou só a web nesta etapa?
4. Faço a **correção dos PDFs** junto?
