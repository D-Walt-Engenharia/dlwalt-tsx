import type { Post } from '../types';

export const reajusteEnergisa: Post = {
    id: -1,
    slug: 'reajuste-energisa-rondonia-2026',
    title: 'Reajuste da Energisa Rondônia em 2026',
    excerpt: 'Tarifa residencial sobe 17,14% a partir de 13 de dezembro. Confira os índices por classe e o que observar na próxima fatura.',
    thumbnailUrl: '/editorial/reajuste-energisa-rondonia-2026/capa.jpg',
    status: 'published',
    createdAt: '2026-12-09T19:15:29.000Z',
    updatedAt: '2026-12-09T19:15:29.000Z',
    content: '',
};

export async function blogArchivePage(
    cmsPosts: Post[], page: number, totalPages: number, previousPage: () => Promise<Post[]>,
) {
    const publishedAt = Date.parse(reajusteEnergisa.createdAt);
    const firstOlder = cmsPosts.findIndex(post => Date.parse(post.createdAt) <= publishedAt);
    let includeEditorial = firstOlder >= 0 || page === totalPages;

    // When this entire page predates the article, the preceding page determines its boundary.
    if (firstOlder === 0 && page > 1) {
        const prior = await previousPage();
        const last = prior.at(-1);
        includeEditorial = Boolean(last && Date.parse(last.createdAt) > publishedAt);
    }

    const posts = cmsPosts.slice();
    if (includeEditorial) posts.splice(firstOlder < 0 ? posts.length : firstOlder, 0, reajusteEnergisa);
    // This URL serves the approved editorial. A later CMS record at the same URL must not add a second card.
    return posts.filter(post => post.status !== 'draft' && (post.slug !== reajusteEnergisa.slug || post === reajusteEnergisa));
}
