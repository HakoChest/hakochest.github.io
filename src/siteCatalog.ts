export type Accent = 'blue' | 'cyan' | 'pink' | 'purple'

export interface CatalogLink {
  label: string
  href: string
}

export interface CatalogCard {
  id: string
  title: string
  description: string
  accent: Accent
  links: CatalogLink[]
}

export const siteMeta = {
  name: "HakoChest's Books",
  subtitle: 'Documentation & Knowledge Base',
  heading: '欢迎来到 HakoChest 的文档中心',
  description: 'GXCI、Vielpork 与 Osynic API 的中英文文档入口。',
  licenseUrl: 'https://github.com/HakoChest/hakochest.github.io/blob/main/LICENSE',
} as const

export const accentClasses: Record<
  Accent,
  { border: string; title: string; link: string }
> = {
  blue: {
    border: 'hover:border-blue-500',
    title: 'text-blue-400',
    link: 'bg-blue-600 hover:bg-blue-700',
  },
  cyan: {
    border: 'hover:border-cyan-500',
    title: 'text-cyan-400',
    link: 'bg-cyan-600 hover:bg-cyan-700',
  },
  pink: {
    border: 'hover:border-pink-500',
    title: 'text-pink-400',
    link: 'bg-pink-600 hover:bg-pink-700',
  },
  purple: {
    border: 'hover:border-purple-500',
    title: 'text-purple-400',
    link: 'bg-purple-600 hover:bg-purple-700',
  },
}

export const catalog: CatalogCard[] = [
  {
    id: 'gxci',
    title: 'GXCI Documentation',
    description: '大恒相机 Rust HAL 与 raw wrapper 的使用指南和 API 说明。',
    accent: 'blue',
    links: [
      { label: '中文文档', href: '/gxci-cn/' },
      { label: 'English documentation', href: '/gxci-en/' },
    ],
  },
  {
    id: 'vielpork',
    title: 'Vielpork Documentation',
    description: 'Vielpork 多线程 HTTP 下载器的指南与自定义组件参考。',
    accent: 'cyan',
    links: [
      { label: '中文文档', href: '/vielpork-cn/' },
      { label: 'English documentation', href: '/vielpork-en/' },
    ],
  },
  {
    id: 'osynic-osuapi',
    title: 'Osynic OSU API',
    description: 'osynic_osuapi 的 TypeDoc API 参考。',
    accent: 'pink',
    links: [
      { label: 'TypeDoc reference', href: '/osynic-osuapi/' },
    ],
  },
  {
    id: 'osynic-osudb',
    title: 'Osynic osu!.db',
    description: 'osynic_osudb 格式定义与类型的 TypeDoc 参考。',
    accent: 'purple',
    links: [
      { label: 'TypeDoc reference', href: '/osynic-osudb/' },
    ],
  },
]
