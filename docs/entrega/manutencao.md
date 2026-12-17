# Como atualizar o conteúdo

Faça as alterações no código-fonte, execute `npm run build` e revise a versão
local antes de substituir o site publicado. O projeto não tem painel administrativo.

## Planos e condições

Arquivo: `src/app/shared/model/plans.ts`.

- `name`: nome exibido e enviado no WhatsApp; `id`: identificador usado no rastreamento.
  Preserve o ID de um plano existente para manter a continuidade dos registros.
- `download` e `upload`: números em Mbps; use `null` para planos personalizados.
  Os cards exibem apenas download; o campo de upload permanece no cadastro.
- `price`: mensalidade numérica, com ponto decimal (ex.: `119.9` = R$ 119,90).
  Use `null` para “sob consulta”, nunca `0` para representar um preço desconhecido.
- `description` e `benefits`: descrição e lista de benefícios do card.
- `highlight: true` e `badge`: destaque visual; mantenha o 500 Mega destacado,
  a menos que o marketing aprove uma mudança.
- `includedInAllPlans`: equipamento, instalação, fidelidade e suporte dos planos residenciais.
  Os benefícios de cada oferta ficam em `plans[].benefits`. O plano de 500 Mbps usa `options`
  para a escolha exclusiva entre WatchTV e HUB de 6 IAs; o 170 Mbps não inclui SVA.
  O card de planos personalizados tem descrição própria e preço `null` (sob consulta).

Exemplo de alteração isolada: mudar `price: 119.9` para o novo valor aprovado no
objeto `id: '500'`. O card e o JSON-LD serão atualizados juntos. Não refaça artes.
Revise também as mensagens de WhatsApp se mudar o nome do plano.

Atualização de 11/12/2026: o pacote fixo `500-telefonia` de R$ 177,40 foi retirado.
Os quatro planos residenciais agora permitem montar um orçamento com quantidades
independentes de roteador extra, HUB de IA, câmera Wi-Fi e roteador Mesh adicional. Os benefícios inclusos
permanecem no preço-base; as quantidades representam unidades adicionais.

Fonte dos adicionais, franquias móveis e cálculo: `src/app/shared/model/plan-quote.ts`.
Os valores são armazenados em centavos para somar mensalidades sem arredondamento
intermediário. O 750 Mbps usa R$ 20,00 por roteador/câmera; os demais usam R$ 25,00.
O HUB de IA adicional custa R$ 50,00 por licença em todos os planos, inclusive
na chamada da seção de benefícios e na mensagem de WhatsApp correspondente.
Atualização de 17/12/2026: o roteador Mesh adicional custa R$ 50,00 mensais por
unidade em todos os planos. Ele tem contador próprio, separado do roteador extra
comum, e aparece no resumo do card e no orçamento do WhatsApp. Os valores de IA
e Mesh são definidos por `AI_HUB_MONTHLY_CENTS` e `MESH_ROUTER_MONTHLY_CENTS`.

Os cards têm a mesma altura. O botão “Adicionais e telefonia” abre um dropdown
compacto junto ao botão, sem expandir o card nem bloquear a página. As quantidades começam zeradas;
as alterações atualizam o orçamento imediatamente. Concluir, fechar ou pressionar
Escape mantém as escolhas para reabrir o dropdown ou enviar o orçamento.
Um clique fora também fecha o painel. O posicionamento se adapta ao espaço
acima ou abaixo do botão, com rolagem interna para acessar todos os serviços.
Ao selecionar extras, o card mostra um resumo compacto abaixo do botão, com
serviços, quantidades, franquia móvel e portabilidade. O resumo acompanha as
alterações e desaparece ao limpar a seleção, sem exibir tarifas móveis individuais.
A telefonia tem seletor com/sem portabilidade e um contador independente por
franquia, sem seletor de limite geral de linhas. Cada contador aceita livremente
quantidades inteiras não negativas. O número total de linhas é a soma das
quantidades: duas linhas de 3 GB e uma de 5 GB correspondem a três linhas.
O dropdown, o resumo do card e o WhatsApp mostram essa soma e as franquias.
Ao mudar a portabilidade, os contadores permanecem nas mesmas faixas de preço
e as franquias mudam conforme a tabela cadastrada. O botão Limpar zera todos
os contadores, preservando o benefício incluso escolhido no plano de 500 Mbps.

A interface mostra os preços unitários dos adicionais e o total mensal, **sem
exibir valores individuais dos planos móveis** (nem nas opções, nem nos rótulos
acessíveis). O WhatsApp recebe plano, benefício incluso, adicionais e quantidades,
franquia/portabilidade e total, sem discriminar o preço da telefonia.
O JSON-LD mantém os preços-base; os orçamentos não alteram os dados do catálogo.
As configurações ficam separadas por card durante a página atual.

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

### Arquivo do currículo

Política do site em `src/app/shared/model/resume-upload.ts`: PDF, DOC e DOCX,
até 5 MiB (exibidos como 5 MB no formulário). O arquivo não pode estar vazio.
A verificação considera extensão, MIME declarado e indicadores do conteúdo:
cabeçalho/final de PDF, contêiner DOC com marcador WordDocument ou diretório ZIP
com as entradas esperadas de DOCX. DOCX com entrada `vbaProject.bin` é recusado.
São verificações de formato, não uma análise antivírus nem validação completa
de todos os recursos internos de documentos Office/PDF.

Uma seleção inválida limpa o anexo anterior e bloqueia o envio. A verificação
assíncrona de uma seleção antiga não substitui a seleção mais recente.
O arquivo é validado novamente antes de codificar/enviar, com MIME canônico,
preservando os campos e o destino da API existente.

**Pendência no servidor:** o `doPost` atual do Apps Script não está neste
repositório. A API deve aplicar as mesmas restrições e controles de abuso;
validação no navegador não impede requisições diretas ao endpoint. Para alterar
essa camada, é necessário revisar o handler existente e suas regras de armazenamento.

## Preferências de cookies

O controle está em `src/app/shared/services/cookie-consent.service.ts`.
GTM, Google Ads e Meta Pixel são inseridos somente após a aceitação. O
`src/index.html` não contém carregamento antecipado dessas tags, nem pixels
alternativos em `noscript`. Os IDs existentes das ferramentas foram preservados.

A chave `cookiePreferences` do localStorage guarda `accepted` ou `rejected`.
Quando esse armazenamento está bloqueado, o cookie essencial
`splink_cookie_preference` guarda a escolha por até um ano. Na ausência de uma
preferência válida, o marketing permanece bloqueado e o aviso solicita a escolha.
Somente a aceitação dispensa a repetição do aviso. Após uma recusa, o aviso
reaparece dois segundos após recarregar a página, mantendo o marketing bloqueado
até uma aceitação explícita. Recusar fecha o aviso durante a visita atual.

Os quatro sinais do Consent Mode V2 começam como `denied`: `analytics_storage`,
`ad_storage`, `ad_user_data` e `ad_personalization`. Somente a aceitação os muda
para `granted` e carrega as ferramentas. Eventos comerciais de
`src/app/shared/generalutils.ts` não são enfileirados antes do consentimento.

“Preferências de cookies”, no rodapé, permite revisar a escolha. Retirar uma
aceitação salva a recusa, revoga o consentimento e recarrega a página para
interromper scripts que já estavam em execução. O aviso informa a perda de dados
ainda não enviados em formulários nesse recarregamento. Alterações pelo
localStorage também são observadas nas outras abas abertas.

A recusa limpa identificadores de marketing acessíveis ao site, preservando
tema, sessionStorage e cookies de atendimento. Não é uma limpeza de todos os
cookies do navegador. O atendimento Opa Suite permanece como integração funcional.
Configurações remotas do contêiner GTM e dos fornecedores não são administradas
por este código e precisam acompanhar a política definida pelo responsável.

Validação local, com fornecedores simulados e sem enviar rastreamento real:
`node tools/performance/cookie-consent.mjs /tmp/splink-cookie-consent`.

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
