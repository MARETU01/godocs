const source = 'https://raw.githubusercontent.com/jgm/pandoc/3.10/'

export const pandocSHA256 = 'b47c9de52b5b45f103c2dac6fea52591aeafe3dd6cafed13331b67575233a2ff'
export const pandocNotices = [
  ['COPYING.md', source + 'COPYING.md', '9d56cac92294e206af026a5502bee0fed77200b08b51ec28aa63c9efda4dcfdd'],
  ['COPYRIGHT', source + 'COPYRIGHT', '842e33ef01625e93f85bebb8bac83aa570186b7aa77a09971257cc29f8f60740'],
]
export const pandocNoticeCache = new URL('./.engines/pandoc-3.10/', import.meta.url)
