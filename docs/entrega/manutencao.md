# Como atualizar o conteúdo

Faça as alterações no código-fonte, execute `npm run build` e revise a versão
local antes de substituir o site publicado. O projeto não tem painel administrativo.

## Planos e condições

Arquivo: `src/app/shared/model/plans.ts`.

- `name`: nome exibido e enviado no WhatsApp; `id`: identificador usado no rastreamento.
  Preserve o ID de um plano existente para manter a continuidade dos registros.
- `download` e `upload`: números em Mbps; use `null` para planos personalizados.
- `price`: mensalidade numérica, com ponto decimal (ex.: `119.9` = R$ 119,90).
  Use `null` para “sob consulta”, nunca `0` para representar um preço desconhecido.
- `description` e `benefits`: descrição e lista de benefícios do card.
- `highlight: true` e `badge`: destaque visual; mantenha o 500 Mega destacado,
  a menos que o marketing aprove uma mudança.
- `includedInAllPlans`: equipamento, instalação, fidelidade e suporte dos planos residenciais.
  Os benefícios de cada oferta ficam em `plans[].benefits`. Os dois planos de 500 Mbps usam `options`
  para a escolha exclusiva entre WatchTV e HUB de 6 IAs; o 170 Mbps não inclui SVA.
  O card de planos personalizados tem descrição própria e preço `null` (sob consulta).

Exemplo de alteração isolada: mudar `price: 119.9` para o novo valor aprovado no
objeto `id: '500'`. O card e o JSON-LD serão atualizados juntos. Não refaça artes.
Revise também as mensagens de WhatsApp se mudar o nome do plano.

Em 01/12/2026 foi adicionado o plano `500-telefonia`, **500 Mega + Telefonia**,
por **R$ 177,40/mês**, ao lado do 500 Mega de R$ 119,90. Inclui escolha entre
licença do HUB de 6 IAs e WatchTV, 15 GB de dados móveis, ligações ilimitadas,
WhatsApp, Google Maps e Waze livres. Mantém as velocidades do 500 Mega existente
(500 Mbps de download e 250 Mbps de upload). Cada card guarda sua própria escolha
de benefício em `selectedOptions[plan.id]`. A contratação identifica
`500-telefonia-streaming` ou `500-telefonia-ia` no rastreamento e inclui o nome
do pacote e o benefício escolhido na mensagem de WhatsApp.

Validação focada: `node tools/performance/plans.mjs /tmp/splink-plans`.

**Antes da publicação:** confirmar uploads, fidelidade, comodato e o pacote exato
incluído no Watch TV. Esses dados continuam provisórios por orientação do responsável.
O texto atual não comprova a aprovação comercial dessas condições.

## Avaliações

A home agora tem um componente separado de avaliações via Google Places, carregado
ao chegar à seção. Para ativar a consulta real, preencher `public/google-places.json`
com chave de navegador restrita e Place IDs confirmados das duas unidades. Sem essa
configuração, a seção oferece links para os perfis. Consulte o
[guia de configuração e testes](../design/google-reviews.md).

As notas descritas abaixo são **dados legados do JSON-LD**, independentes da nova
seção. Não são atualizadas pelo componente e continuam pendentes de revisão.

As notas atuais estão em `src/index.html`, no bloco JSON-LD `InternetServiceProvider`:

| Local | `ratingValue` atual | `reviewCount` atual |
| --- | ---: | ---: |
| Agregado da empresa | 4.8 | 443 |
| `department` Tramandaí | 4.8 | 423 |
| `department` Imbé | 5.0 | 20 |

Esses são os valores encontrados no projeto, **não notas consultadas ou certificadas
na entrega**. Confirme fonte, data, unidade e quantidade antes de atualizar.

1. Consulte o perfil correto de cada unidade nos links de mapa de
   `src/app/shared/model/links.ts`; registre a data e a evidência da consulta.
2. Atualize `ratingValue` e `reviewCount` da unidade correspondente em `src/index.html`.
3. Revise também o `aggregateRating` da empresa. Não use média simples nem some
   avaliações sem confirmar que o agregado representa a mesma base, sem duplicação.
4. Atualize a descrição com as notas em **dois lugares**: `description` no JSON-LD
   de `src/index.html` e `data.description` da página inicial em `src/app/app.routes.ts`.
5. Confirme a afirmação “a melhor avaliação” antes de mantê-la. Uma nota isolada
   não demonstra comparação com todos os concorrentes.

O componente consulta comentários diretamente no Google quando configurado; não há
sincronização automática com o JSON-LD. Não invente comentários, autores ou números. Pesquise ocorrências antigas
com `rg -n 'ratingValue|reviewCount|estrelas|avaliação' src` depois da alteração.

## Bairros atendidos

Arquivo: `src/app/shared/model/coverage.ts`.

Preencha `neighborhoods` de Tramandaí e Imbé somente com a lista fornecida pela
operação. Exemplo de formato, que deve ser substituído por nomes reais aprovados:

```ts
{ name: 'Imbé', neighborhoods: ['NOME CONFIRMADO PELA OPERAÇÃO'] }
```

As listas vazias atuais indicam ausência da relação oficial, não ausência de cobertura.
Não deduza bairros do desenho do mapa. A página passa a exibir a lista automaticamente.
Mesmo com o bairro listado, a equipe continua confirmando a viabilidade de cada endereço.
O mapa é uma referência e o cadastro de expansão não promete prazo ou atendimento.

## Contatos e destinos

- WhatsApp, redes sociais, mapas, central, aplicativos e contratos:
  `src/app/shared/model/links.ts`.
- Rótulos de origem e mensagens: `src/app/shared/generalutils.ts`.
- E-mails/telefone/endereço visíveis: `src/app/components/footer/footer.component.html`.
  Para alterar dados da empresa, mantenha também o JSON-LD de `src/index.html` consistente.
- Destino do currículo: `src/app/shared/services/contact-form.service.ts`.
  O responsável pela API precisa validar o recebimento real e a resposta de sucesso.

## Verificação após editar

```sh
npm run build
node tools/performance/check.mjs dist/splink-web/browser docs/entrega/interface after
node tools/performance/delivery.mjs dist/splink-web/browser docs/entrega
```

Os testes de navegador usam as dependências isoladas de `tools/performance` e o
navegador configurado em `CHROME_PATH` (Brave no Mac por padrão). Veja
`tools/performance/README.md`. Os testes interceptam os envios: não substituem a
validação de recebimento pela equipe. Depois de uma alteração, gere uma nova versão
para aprovação; o pacote de 05/10/2026 é uma cópia fixa e não se atualiza sozinho.

Atualização de 05/11/2026: 170 Mbps R$ 84,90; 250 Mbps R$ 99,90; 500 Mbps R$ 119,90 com escolha de Streaming ou IA; 750 Mbps R$ 145,00 com WatchTV, HUB de IAs e segundo roteador. Oferta de 1 Gbps retirada. WhatsApp registra `500-streaming` ou `500-ia` e inclui o benefício escolhido na mensagem.
