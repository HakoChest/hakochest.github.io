<template>
  <div class="min-h-screen bg-linear-to-br from-slate-900 via-slate-800 to-slate-900">
    <a
      class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[60] focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-slate-900 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-cyan-400"
      href="#main-content"
    >
      跳到主要内容
    </a>

    <header class="border-b border-slate-700 bg-slate-800/50 backdrop-blur-sm sticky top-0 z-50">
      <div class="max-w-6xl mx-auto px-6 py-4">
        <h1 class="text-3xl font-bold text-transparent bg-clip-text bg-linear-to-r from-blue-400 to-cyan-400">
          {{ siteMeta.name }}
        </h1>
        <p class="text-slate-400 mt-1">{{ siteMeta.subtitle }}</p>
      </div>
    </header>

    <main id="main-content" tabindex="-1" class="max-w-6xl mx-auto px-6 py-12 scroll-mt-24">
      <section class="mb-16">
        <div class="text-center mb-12">
          <h2 class="text-4xl font-bold text-white mb-4">{{ siteMeta.heading }}</h2>
          <p class="text-lg text-slate-300">{{ siteMeta.description }}</p>
        </div>
      </section>

      <section
        class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6 mb-12"
        aria-label="文档目录"
      >
        <article
          v-for="card in catalog"
          :key="card.id"
          :data-doc-group="card.id"
          class="bg-slate-800 rounded-lg border border-slate-700 transition-colors p-6"
          :class="accentClasses[card.accent].border"
        >
          <h3 class="text-2xl font-bold mb-4" :class="accentClasses[card.accent].title">
            {{ card.title }}
          </h3>
          <p class="text-slate-300 mb-6">{{ card.description }}</p>
          <div class="space-y-2">
            <a
              v-for="link in card.links"
              :key="link.href"
              :href="link.href"
              target="_blank"
              rel="noopener noreferrer"
              class="block px-4 py-2 text-white rounded transition-colors text-center"
              :class="accentClasses[card.accent].link"
            >
              {{ link.label }}
            </a>
          </div>
        </article>
      </section>

      <footer class="mt-16 pt-8 border-t border-slate-700">
        <div class="text-center text-slate-400 text-sm">
          <p>
            &copy; {{ currentYear }} HakoChest ·
            <a
              class="underline decoration-slate-500 underline-offset-4 hover:text-slate-200"
              :href="siteMeta.licenseUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              MIT License
            </a>
          </p>
          <p class="mt-2">Built with Vue, Tailwind CSS, mdBook and TypeDoc.</p>
        </div>
      </footer>
    </main>
  </div>
</template>

<script setup lang="ts">
import { accentClasses, catalog, siteMeta } from './siteCatalog'

const currentYear = new Date().getFullYear()
</script>
