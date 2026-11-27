/** Marketing supplies the artwork and its exact textual equivalent together. */
export interface GoogleRatingsArtwork {
  id: 'tramandai' | 'imbe';
  desktop: string;
  tablet?: string;
  mobile: string;
  /** Textual equivalent of the supplied artwork, without adding unshown claims. */
  description: string;
}

// Marketing artwork supplied on 27/11/2026. Scores are static, with no API calls.
export const googleRatingsArtworks: GoogleRatingsArtwork[] = [
  {
    id: 'tramandai',
    desktop: 'assets/banner/avaliacoes-tramandai-desktop.webp',
    tablet: 'assets/banner/avaliacoes-tramandai-tablet.webp',
    mobile: 'assets/banner/avaliacoes-tramandai-mobile.webp',
    description: 'SP-Link Telecom. Internet nota 4.8 no Google, a melhor avaliada em Tramandaí! WhatsApp: (51) 99532-0037.',
  },
  {
    id: 'imbe',
    desktop: 'assets/banner/avaliacoes-imbe-desktop.webp',
    tablet: 'assets/banner/avaliacoes-imbe-tablet.webp',
    mobile: 'assets/banner/avaliacoes-imbe-mobile.webp',
    description: 'SP-Link Telecom. Internet nota 4.8 no Google, a melhor avaliada em Imbé! WhatsApp: (51) 99532-0037.',
  },
];
