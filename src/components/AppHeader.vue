<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Menu, Home, Settings, Globe } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { saveLang, type LangCode } from '@/locales'
import { applyHtmlLang, applyRouteTitle } from '@/utils'
import SearchBox from './SearchBox.vue'

const { t, locale } = useI18n()
const router = useRouter()
const route = useRoute()
const open = ref(false)
const langOpen = ref(false)
const langRef = ref<HTMLElement>()

const links = [
  { to: '/', label: 'header.home', icon: Home },
  { to: '/setting', label: 'header.setting', icon: Settings },
]

const langs: { code: LangCode; label: string }[] = [
  { code: 'zh', label: '中文' },
  { code: 'en', label: 'English' },
  { code: 'ko', label: '한국어' },
  { code: 'ja', label: '日本語' },
]

function go(to: string) {
  open.value = false
  router.push(to)
}

function setLang(code: LangCode) {
  locale.value = code
  saveLang(code)
  langOpen.value = false
  applyHtmlLang(code)
  // 内容页(视频/频道)的标题由页面维护,切语言时不能覆盖
  if (route.meta.title) applyRouteTitle(route.meta.title)
}

function onDocPointerDown(e: PointerEvent) {
  if (!langOpen.value) return
  if (!langRef.value?.contains(e.target as Node)) langOpen.value = false
}

onMounted(() => document.addEventListener('pointerdown', onDocPointerDown))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocPointerDown))
</script>

<template>
  <header class="fixed inset-x-0 top-0 z-[9401] bg-brand-600 text-white shadow">
    <div class="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4">
      <button
        class="cursor-pointer rounded p-2 hover:bg-white/10 md:hidden"
        :aria-label="t('header.menu')"
        @click="open = !open"
      >
        <Menu class="h-5 w-5" />
      </button>
      <!-- LOGO:胶片 + 播放键,描边与填充取 currentColor,随头部文字色 -->
      <router-link to="/" class="flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-white/10">
        <svg viewBox="0 0 32 32" fill="none" class="h-7 w-7" aria-hidden="true">
          <rect x="2" y="5" width="28" height="22" rx="4.5" stroke="currentColor" stroke-width="2.2" />
          <rect x="5.6" y="9" width="2.6" height="3.4" rx="0.9" fill="currentColor" />
          <rect x="5.6" y="14.3" width="2.6" height="3.4" rx="0.9" fill="currentColor" />
          <rect x="5.6" y="19.6" width="2.6" height="3.4" rx="0.9" fill="currentColor" />
          <rect x="23.8" y="9" width="2.6" height="3.4" rx="0.9" fill="currentColor" />
          <rect x="23.8" y="14.3" width="2.6" height="3.4" rx="0.9" fill="currentColor" />
          <rect x="23.8" y="19.6" width="2.6" height="3.4" rx="0.9" fill="currentColor" />
          <path d="M12.6 10.8 L21 16 L12.6 21.2 Z" fill="currentColor" />
        </svg>
        <span class="text-lg font-bold tracking-wide">USTREAM</span>
      </router-link>
      <div class="flex-1"></div>
      <SearchBox class="hidden sm:flex" />
      <div class="relative" ref="langRef">
        <button
          class="cursor-pointer rounded p-2 hover:bg-white/10"
          :aria-label="t('header.lang')"
          @click="langOpen = !langOpen"
        >
          <Globe class="h-5 w-5" />
        </button>
        <div
          v-if="langOpen"
          class="absolute top-12 right-0 z-[9600] w-32 overflow-hidden rounded-lg bg-white py-1 text-sm text-zinc-700 shadow-lg"
        >
          <button
            v-for="l in langs"
            :key="l.code"
            class="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-brand-50"
            :class="locale === l.code ? 'font-medium text-brand-600' : ''"
            @click="setLang(l.code)"
          >
            {{ l.label }}
          </button>
        </div>
      </div>
      <nav class="hidden items-center gap-1 md:flex">
        <router-link
          v-for="l in links"
          :key="l.to"
          :to="l.to"
          class="relative rounded px-3 py-2 text-sm hover:bg-white/10"
        >
          {{ t(l.label) }}
        </router-link>
      </nav>
    </div>

    <!-- 移动端抽屉 -->
    <transition name="drawer">
      <div v-if="open" class="absolute inset-x-0 top-14 border-t border-white/10 bg-brand-700 shadow-lg md:hidden">
        <div class="p-3">
          <SearchBox class="mb-2 sm:hidden" />
          <div class="mb-2 flex gap-1">
            <button
              v-for="l in langs"
              :key="l.code"
              class="flex-1 cursor-pointer rounded px-2 py-1 text-xs hover:bg-white/10"
              :class="locale === l.code ? 'bg-white/20 font-medium' : ''"
              @click="setLang(l.code)"
            >
              {{ l.label }}
            </button>
          </div>
          <button
            v-for="l in links"
            :key="l.to"
            class="flex w-full cursor-pointer items-center gap-3 rounded px-3 py-2.5 text-sm hover:bg-white/10"
            @click="go(l.to)"
          >
            <component :is="l.icon" class="h-4 w-4" />
            {{ t(l.label) }}
          </button>
        </div>
      </div>
    </transition>
    <button v-if="open" class="fixed inset-0 -z-10 cursor-default" :aria-label="t('header.closeMenu')" @click="open = false"></button>
  </header>
</template>

<style scoped>
.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.2s ease;
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}
</style>
