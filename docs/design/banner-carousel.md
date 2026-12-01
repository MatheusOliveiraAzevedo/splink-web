# Banner principal e arte estática de avaliações

## Estado atual — 01/12/2026

A integração com Google Places foi retirada da página inicial e do banner.
O componente de comentários não é mais importado/renderizado na home. O serviço
antigo permanece no código-fonte, sem consumidores na aplicação publicada.
Não há busca de configuração, carregamento do SDK, consultas de nota/comentários
ou preconnects para Places. `public/google-places.json` foi removido.
O mapa de cobertura incorporado via My Maps continua separado dessa integração.

O carrossel agora exibe quatro slides: **Tramandaí**, **Imbé**, **Telefonia** e **Internet**.
As seis artes entregues em 27/11/2026 foram convertidas para WebP em qualidade 90,
sem recorte ou alteração da composição, com versões desktop, tablet e celular.
As duas artes informam nota **4.8**, com a chamada “a melhor avaliada” e o WhatsApp
(51) 99532-0037. As legendas reproduzem esse conteúdo fornecido pelo marketing.
A área inteira de cada arte é um link para o WhatsApp (51) 99532-0037, em nova aba,
com rótulo acessível por unidade e registro do clique na posição `hero` pelo
mesmo `GeneralUtils` dos outros contatos do site. Os controles não fazem parte do link.
Não foi acrescentada quantidade de avaliações nem data de consulta, pois não constam
nas artes. A data da entrega dos arquivos não é uma data de verificação da nota.

## Briefing para o marketing

A arte substituirá **um slide completo**, incluindo composição, logo, títulos e
pontuações; não é apenas uma imagem para os antigos cartões.

| Versão | Arquivo mestre | Proporção | Seleção no site |
| --- | --- | --- | --- |
| Desktop | **1920 × 1080 px** | 16:9 | A partir de 992 px |
| Tablet (recomendada) | **1440 × 1080 px** | 4:3 | De 576 a 991 px |
| Celular | **1080 × 1440 px** | 3:4 | Até 575 px |

- Criar composições próprias para cada proporção. A versão de celular precisa ter
  textos legíveis na tela de 320 px; não reduzir simplesmente o arquivo desktop.
- Entregar PNG/JPG em alta qualidade e, se possível, o editável. Exportaremos os
  arquivos finais otimizados em WebP/AVIF, mantendo a legibilidade das notas.
- Manter textos e logos com margem de segurança de cerca de 10% das bordas.
- As artes preenchem toda a largura do banner com `object-fit: cover`. A altura
  da área de imagem acompanha a versão selecionada (16:9, 4:3 ou 3:4), evitando
  margens e recortes dos textos. Os controles ficam em uma linha abaixo da arte,
  sem cobrir o telefone. O slide Internet mantém sua altura e apresentação próprias;
  a altura da seção pode mudar ao alternar entre as artes e esse slide.
- Entregar junto a transcrição de **todo o texto** aprovado da arte: chamadas,
  nomes das unidades, nota de cada unidade na escala de 5, quantidade de avaliações
  se constar e data de conferência. Não somar nem tirar média entre unidades.
- As notas são uma fotografia da data informada e precisam de revisão manual.
  Alterações futuras devem atualizar imagem e transcrição juntas.
- Não afirmar liderança de mercado (ex.: “mais bem avaliada”) sem comprovação.

## Configuração das artes

As duas unidades são configuradas na lista `googleRatingsArtworks` em
`src/app/components/banner-principal/google-ratings-artwork.ts`. Cada item define
`id`, `desktop`, `tablet`, `mobile` e `description` (transcrição acessível).
Os arquivos publicados são `src/assets/banner/avaliacoes-{tramandai,imbe}-{desktop,tablet,mobile}.webp`.
A transcrição considera a marca, a chamada principal, a pontuação, a cidade e o
WhatsApp; textos incidentais dentro das fotos das fachadas não são uma oferta do banner.

O preload em `src/index.html` antecipa somente a variante de Tramandaí adequada
à tela. A primeira arte tem prioridade alta; os demais slides têm carga lazy.
Ao mudar a primeira arte, atualizar o preload junto. A posição dos controles se
adapta à quantidade de slides, mantendo os alvos de 44 px separados no celular.

O `p-carousel` do PrimeNG controla setas, indicadores, navegação circular e autoplay
ativo por padrão, a cada 8 segundos. Mouse sobre o banner e navegação manual não
desativam a rotação. Foco por teclado e aba oculta pausam temporariamente; a troca
automática é retomada ao sair do foco ou retornar à aba. O botão de pausa mantém a
escolha do visitante até clicar em Iniciar. A preferência por movimento reduzido
inicia o carrossel pausado, com opção de iniciar manualmente.
A diretiva de toque preserva a rolagem vertical. Slides
inativos ficam `inert`. Se as artes forem removidas da lista, o banner Internet
continua disponível. Se restar apenas o slide Internet, os controles de rotação são ocultados.

## Campanha de telefonia

`telefonia-banner.component.*` insere as três imagens recebidas em 01/12/2026,
otimizadas em WebP, com a mesma seleção de tamanho e preenchimento dos outros
slides de arte. O texto é HTML visível, selecionável e acessível sobre a imagem,
transcrito de `A3_SP Link OK.pdf`:

> A internet mais bem avaliada da cidade agora também no teu celular!
>
> Vem pra SP-Link!

A tipografia destaca “mais bem avaliada” e “celular”, como no PDF. O texto ocupa
a área livre à esquerda e se adapta a desktop, tablet e celular. A área inteira
do slide abre o WhatsApp com uma mensagem de interesse em telefonia móvel e
origem `hero`. Não são acrescentados planos, preços ou condições ausentes no PDF.

## Texto acessível e indexação

A transcrição fica em um `figcaption` com a classe Bootstrap `visually-hidden`:
é HTML textual disponível para leitores de tela e para o processamento da página,
sem interferir no layout. A imagem tem `alt=""` porque seu equivalente completo já
está na legenda, evitando leitura duplicada. Não usar `display:none`, `hidden`
ou `aria-hidden` nessa legenda.

A legenda deve corresponder ao que qualquer visitante pode ler na imagem. Não é
um espaço para palavras-chave extras. Isso ajuda o Google a compreender o conteúdo,
mas não garante indexação nem estrelas nos resultados. Não foi acrescentado schema
de avaliações: as notas antigas sem confirmação foram retiradas do JSON-LD.

Referências:
- [Google: imagens e texto alternativo](https://developers.google.com/search/docs/appearance/google-images)
- [Google: texto oculto e acessibilidade](https://developers.google.com/search/docs/essentials/spam-policies#hidden-text-and-link-abuse)

## Validação

```sh
npm run build
node tools/performance/google-reviews.mjs dist/splink-web/browser /tmp/splink-no-places
node tools/performance/hero-carousel.mjs /tmp/splink-hero-carousel
```

O teste `google-reviews.mjs` agora verifica a **ausência** da integração em quatro
larguras, inclusive após rolar a página. Não permite chamadas externas reais.
O teste do banner verifica os quatro slides, as duas transcrições e o texto visível
do PDF na campanha de telefonia, a seleção de
imagens e preload por dispositivo, controles sem sobreposição e preenchimento
com as proporções originais das artes, sem recortar textos.
O teste unitário cobre a transcrição escapada e o modo de um único slide.
