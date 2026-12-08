# vertcaliz

![logo](assets/logo-v.svg)

> Ferramenta web simples e rápida para verticalizar conteúdos de editais de concurso, acompanhar o progresso de estudos e importar estruturas via Markdown — tudo salvo localmente no navegador.

## Solução

Vertcaliz é um site web extremamente simples, rápido e offline-first, criado exclusivamente para uma tarefa: verticalizar conteúdos de concurso e acompanhar o progresso de forma limpa. A proposta de valor é clara:

- Simples: sem contas, sem login, sem distrações
- Rápido: carrega instantaneamente e responde na hora
- Offline: funciona sem internet depois de aberto (dados no IndexedDB)
- Focado: resolve só o problema da verticalização e do progresso
- Inteligente na entrada: importa hierarquia via Markdown de forma automática
- Multiplos Editais: permite criar múltiplos editais e alternar entre eles facilmente.

## Funcionalidades

### Multiplos Editais

O usuário pode criar e gerenciar quantos editais quiser. Cada edital funciona como um projeto independente, com sua própria hierarquia de conteúdos, progresso, prioridades e anotações. Exemplos de uso:

- Estudar ao mesmo tempo para TRT e Câmara Municipal
- Guardar a verticalização de um edital antigo para reaproveitar em concursos parecidos
- Separar editais por banca ou por área (jurídica, administrativa, etc.)
- Manter um edital “modelo” e duplicar a estrutura para novos concursos

Na interface, o usuário escolhe o edital ativo no topo (seletor simples). Tudo o que ele vê e edita a partir daí pertence apenas àquele edital. É possível renomear, arquivar ou excluir editais, materias, assuntos, subasssuntos e temas.

### Hierarquia de Conteúdos

Dentro de cada edital, o usuário pode criar uma hierarquia de conteúdos com até 4 níveis:

| Nivel | Conceito   | Exemplo                           |
| ----- | ---------- | --------------------------------- |
| 1     | Matéria    | Direito Constitucional            |
| 2     | Assunto    | Direitos e Garantias Fundamentais |
| 3     | Subassunto | Direitos Individuais              |
| 4     | Tema       | Liberdade de Expressão            |

A hierarquia é flexivel: o usuário pode usar apenas 2 ou 3 níveis se preferir.

### Importação Inteligente via Markdown

Em vez de forçar o usuario a adicionar item por item através de diálogos, o Vertcaliz oferece uma textarea especial que interpreta Markdown:

- `#` para Matéria
- `##` para Assunto
- `###` para Subassunto
- `-` ou `*` para Tema

O usuário cola o edital (ou parte dele) já formatado, clica em "Importar" e o sistema cria toda a árvore automaticamente dentro do edital ativo. Isso elimina o maior atrito da verticalização.

### Acompanhamento de Progresso

Cada item da hierarquia pode ser marcado como concluído. O sistema calcula automaticamente:

- Progresso percentual por Matéria (dentro do edital ativo)
- Progresso geral do edital ativo • Contagem de itens concluídos vs total (ex: 47/112)
- Visão rápida do progresso de todos os editais na tela inicial
- Filtros: ver apenas pendentes, apenas concluídos, ou tudo.

### Prioridades e Status

- Prioridade: Muito Alta, Alta, Média, Baixa, Muito Baixa (cores diferentes para cada prioridade).

- Status: Não Iniciado, Em Progresso, Concluído, Revisar (cores diferentes para cada status).

### Exportação e Importação de Dados

Como os dados ficam apenas no navegador (IndexedDB), então:

- Exportar um edital específico em JSON
  = Exportar todos os editais de uma vez (backup completo)
- Exportar um edital em Markdown (para colar no Notion, Obsidian, etc.)
- Importar JSON (restaurar ou migrar para outro computador)
- Duplicar um edital ja existente (reaproveitar estrutura)

## Diferenciais em relação a outras ferramentas

| Aspecto                          | vertcaliz                                             | Notion                                                  | Obsidian                                      | Trello                                     |
| -------------------------------- | ----------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------- | ------------------------------------------ |
| Foco                             | Feito só para verticalizar editais                    | Ferramenta genérica (docs, bancos de dados, wikis)      | Notas e base de conhecimento                  | Gestão de tarefas em quadros Kanban        |
| Curva de aprendizado             | Nenhuma: abre e usa                                   | Média/alta (templates, propriedades, views)             | Média (plugins, sintaxe, configuração)        | Baixa                                      |
| Conta / login                    | Não precisa                                           | Obrigatório                                             | Não precisa (sync é pago)                     | Obrigatório                                |
| Funciona offline                 | Sim, totalmente (IndexedDB)                           | Limitado                                                | Sim                                           | Limitado                                   |
| Velocidade                       | Carrega e responde na hora                            | Pode ficar lento em páginas grandes                     | Rápido                                        | Rápido, mas depende da conexão             |
| Importação de edital             | Cola o Markdown e a árvore é criada automaticamente   | Importa Markdown como texto, sem estrutura de progresso | Arquivos Markdown, sem estrutura de progresso | Manual, cartão por cartão                  |
| Hierarquia (Matéria → Tema)      | Nativa, até 4 níveis                                  | Possível com páginas/relações, montada à mão            | Possível com pastas e headings, montada à mão | Rasa (quadro → lista → cartão → checklist) |
| Progresso automático             | % por matéria, por edital e contagem (ex: 47/112)     | Exige fórmulas e rollups                                | Exige plugins (ex: Dataview)                  | Só por checklist dentro do cartão          |
| Prioridade e status com cores    | Nativo                                                | Configurável manualmente                                | Via tags/plugins                              | Via etiquetas                              |
| Múltiplos editais                | Seletor simples no topo, com visão geral do progresso | Páginas/bancos separados                                | Pastas/vaults separados                       | Quadros separados                          |
| Onde ficam os dados              | Só no navegador do usuário                            | Servidores do Notion                                    | Arquivos locais                               | Servidores do Trello                       |
| Exportação                       | JSON (edital ou backup completo) e Markdown           | Markdown, HTML, PDF                                     | Já são arquivos Markdown                      | JSON/CSV (alguns recursos pagos)           |
| Sincronização entre dispositivos | Manual (exportar/importar JSON)                       | Automática                                              | Paga ou via serviços de terceiros             | Automática                                 |
| Custo                            | Gratuito                                              | Plano grátis com limites                                | Grátis (sync pago)                            | Plano grátis com limites                   |

## LICENSE

Voce pode usar, modificar e distribuir o Vertcaliz livremente, desde que mantenha a atribuição, consulte o arquivo [LICENSE](LICENSE) para mais detalhes.
