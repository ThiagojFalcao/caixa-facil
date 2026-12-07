# Roteiro de apresentação — Caixa Fácil (8 a 10 minutos)

> Abra também `apresentacao/index.html` no navegador: os slides têm as mesmas mensagens e notas do apresentador (tecla **N**). O deploy na AWS está detalhado em `guia-aws/index.html`.
>
> **Antes de apresentar:** rode `node scripts/seed-demo.mjs` contra a produção para deixar o caixa aberto com dados realistas. O roteiro abaixo assume esse estado.

## Divisão sugerida (5 integrantes)

| Integrante | Bloco | Tempo |
|---|---|---|
| 1 | Abertura, problema e visão geral | 1,5 min |
| 2 | Demo do fluxo do caixa | 2,5 min |
| 3 | Arquitetura, Docker e banco | 1,5 min |
| 4 | Git, branches, CI/CD e AWS | 2 min |
| 5 | Monitoramento, Postman e resultados | 2 min |

Se a equipe tiver menos integrantes, o bloco 2 pode ser dividido entre 1 e 3, e o bloco 5 entre 4 e 5.

## Roteiro falado

### Slide 1 — Abertura (0:00–0:30) — Integrante 1

> "Boa noite. Somos o grupo do Caixa Fácil. Nosso projeto é uma aplicação web de controle de caixa e fechamento diário para pequenos negócios, entregue com todo o ciclo DevOps: código, containers, Git, deploy automático na AWS, monitoramento e testes de API."

### Slide 2 — O problema (0:30–1:15) — Integrante 1

> "Pequenos comércios ainda fecham o caixa no caderno. No fim do dia, o dono precisa somar dinheiro, Pix, débito e crédito, descontar sangrias e conferir a gaveta. É lento e sujeito a erro. A pergunta que o sistema responde é simples: quanto deveria ter na gaveta e quanto efetivamente tem?"

### Slide 3 — A solução (1:15–1:45) — Integrante 1

> "O Caixa Fácil tem quatro telas principais: Caixa, Nova venda, Produtos e Histórico, além do relatório do dia. O fluxo é: abrir o caixa com o fundo de troco, registrar vendas, lançar sangrias e suprimentos, e fechar informando o dinheiro contado. O sistema calcula a diferença e guarda tudo no PostgreSQL. Também importamos e exportamos arquivos JSON, que é um requisito da disciplina."

### Slide 4 — Demo (1:45–4:15) — Integrante 2

Sequência ensaiada (não pule etapas):

1. Abrir `http://77.112.137.230` e mostrar o dashboard do caixa fechado.
2. Abrir o caixa com R$ 100,00.
3. Ir em **Nova venda**, adicionar 2 cafés e 1 pão de queijo, escolher **Pix** e finalizar.
4. Registrar uma venda em **dinheiro**.
5. Voltar ao **Caixa** e mostrar o resumo por forma de pagamento.
6. Lançar uma **sangria** de R$ 10,00 e um **suprimento** de R$ 5,00.
7. Clicar em **Fechar caixa**, mostrar o dinheiro esperado e confirmar com o valor exato.
8. Mostrar o resultado "sem diferença" e o **Histórico** com exportação JSON.
9. Em **Produtos**, mostrar o botão **Importar JSON** e a exportação do catálogo.

Frase de transição:

> "Tudo o que vocês viram roda em containers Docker e foi publicado automaticamente a partir do GitHub. Vou passar para o [Integrante 3] explicar a arquitetura."

### Slide 5 — Arquitetura (4:15–5:15) — Integrante 3

> "Temos uma instância EC2 t3.small na AWS com Docker Compose. Duas stacks de aplicação: produção na porta 80 e staging na 8080. Cada uma tem front em React servido por Nginx e API Node/Express. O Nginx faz proxy de /api para a API, então não há CORS. O PostgreSQL é único, com bancos separados para produção, staging, testes e Zabbix. A stack de monitoramento roda ao lado: Zabbix, Grafana, Prometheus, cAdvisor e Node Exporter."

Mostrar o diagrama do slide.

> "A aplicação grava produtos, sessões de caixa, vendas, itens e movimentos. O fechamento usa transação e calcula tudo em centavos para não ter erro de arredondamento. O banco não é exposto para a internet."

### Slide 6 — Docker (5:15–5:45) — Integrante 3

> "Cada parte tem seu Dockerfile: o front usa build multi-stage com Node e é servido por Nginx; a API usa imagem Node Alpine e roda como usuário não-root; o banco é PostgreSQL 16; e o monitoramento usa imagens oficiais. O Compose declara redes, volumes, healthchecks, limites de memória e políticas de restart. Um comando sobe tudo."

### Slide 7 — Git e branches (5:45–6:15) — Integrante 4

> "Usamos Git com três branches principais: develop para integração, staging para homologação e master para produção, além de branches feature. O repositório está público no GitHub. Cada mudança entra por feature, vai para develop, depois staging e master."

### Slide 8 — CI/CD e AWS (6:15–7:00) — Integrante 4

> "O GitHub Actions roda testes do back-end com PostgreSQL, build do front e build das imagens Docker. Quando há push em staging, o workflow entra na VM por SSH, faz git fetch/reset, rebuilda os containers e valida o health check; no staging ele ainda roda o smoke test completo. Push em master faz o mesmo na porta 80. Os segredos ficam no GitHub: host, usuário e chave SSH. A máquina tem Elastic IP e Security Group restringindo SSH ao nosso IP."

Mostrar a aba Actions com os workflows verdes.

### Slide 9 — Monitoramento (7:00–7:45) — Integrante 5

> "O Zabbix roda em Docker e monitora a VM pelo agente, além das APIs de produção e staging por HTTP. O item consulta /api/health a cada 30 segundos; se o corpo não tiver status ok ou ficar sem dados por 3 minutos, o trigger de alta prioridade dispara. O Grafana é provisionado com Prometheus, cAdvisor e Node Exporter; os dashboards mostram CPU, memória, rede e disco por container e do host. Zabbix responde 'o serviço está no ar?'; Grafana responde 'como está o consumo e a tendência?'."

Mostrar Zabbix → Monitoring → Hosts e o dashboard de containers no Grafana.

### Slide 10 — Postman (7:45–8:15) — Integrante 5

> "A collection do Postman tem 17 requisições e 38 asserções. Ela cobre saúde, produtos, upload de JSON, abertura de caixa, sangria, suprimento, venda, fechamento, histórico e relatório. A collection é reexecutável e a documentação está publicada no Postman. No CI, o smoke test faz o fluxo completo de ponta a ponta."

Mostrar o Runner com 0 falhas (ou o print).

### Slide 11 — Resultados e aprendizados (8:15–8:45) — Todos

> "Entregamos todos os requisitos: GET/POST com JSON, front e back, banco, Docker, três branches, deploy automático na AWS, Zabbix, Grafana e Postman. Os maiores aprendizados foram entender a diferença entre rodar local e operar em produção, automatizar o provisionamento para não depender de cliques e usar o monitoramento para provar que o serviço está saudável."

### Slide 12 — Encerramento (8:45–9:00)

> "Obrigado. Estamos à disposição para perguntas."

## Perguntas prováveis e respostas

**Por que PostgreSQL e não MySQL?**
> "Precisávamos de transações fortes, JSONB para o snapshot do fechamento e constraints/índices parciais. O PostgreSQL atende bem e tem imagem oficial leve."

**Por que duas stacks na mesma VM?**
> "O requisito pede staging e master atualizando a nuvem. Duas stacks isoladas por porta e banco demonstram isso sem dobrar o custo. Em produção real, seriam duas VMs ou ECS."

**Como garantem que o deploy não quebra?**
> "O workflow roda testes e build antes do SSH; depois do deploy, faz health check e, no staging, o smoke test completo. Se o health falhar, o job fica vermelho e os logs são exibidos."

**O que acontece se o banco cair?**
> "O /api/health retorna 503, o Zabbix marca o item e dispara o trigger. O container da API continua de pé, mas o health check falha; o restart do Postgres é automático por `restart: unless-stopped`."

**Por que Zabbix e Grafana juntos?**
> "Zabbix é forte em disponibilidade, triggers e alertas; Grafana é forte em visualização e correlação de métricas. A disciplina pede os dois, e eles se complementam."

**Os dados são persistidos?**
> "Sim, volumes Docker para Postgres, Prometheus e Grafana. Recriar containers não apaga dados. O schema e o seed são idempotentes na inicialização."

**Como o JSON é transferido?**
> "A importação é multipart/form-data com um arquivo `.json`; a API valida e faz upsert. A exportação retorna `Content-Disposition: attachment` com o JSON formatado. O fechamento também pode ser exportado."

**Quanto custa?**
> "Uma t3.small em São Paulo custa cerca de US$ 0,03/hora; para dois dias, menos de US$ 2, coberto por créditos. A instância é parada depois da apresentação."

**O que fariam diferente com mais tempo?**
> "Autenticação, HTTPS com ACM, backups do RDS, deploy blue-green, alertas no Slack/e-mail e testes de carga."

## Plano B

- Levar o notebook com a stack local rodando (`docker compose up`) caso a internet falhe.
- Ter prints das telas e dos workflows em `docs/img/`.
- Ter o vídeo de 60 segundos do fluxo completo (opcional).
- Se o Zabbix/Grafana não abrir, mostrar os prints e os logs do `zabbix-check.py`.
- Se o deploy falhar ao vivo, mostrar a execução anterior verde no GitHub Actions.

## Checklist antes de entrar na sala

- [ ] Instância AWS ligada e Elastic IP associada.
- [ ] `http://77.112.137.230` e `:8080` respondendo.
- [ ] Zabbix e Grafana abrindo.
- [ ] Collection Postman importada e environment AWS selecionado.
- [ ] Login do GitHub e da AWS feitos no navegador.
- [ ] Slides abertos em tela cheia.
- [ ] Celular no silencioso e cronômetro iniciado.
