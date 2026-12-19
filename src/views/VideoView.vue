<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'
import VPlayer from '@/components/player/VPlayer.vue'
import StatPanel from '@/components/player/StatPanel.vue'
import ListRow from '@/components/ListRow.vue'
import Loading from '@/components/Loading.vue'
import { videoInfo, playlistItems, search, playerInfo } from '@/service'
import { downloadUrl, downloadEnabled } from '@/config'
import { videoIdOf, timeBefore, timeDuration, formatCount, formatDuration, applyRouteTitle } from '@/utils'
import { toast } from '@/utils/toast'
import type { Fastloader, ListResponse, LoadItem, PlayerInfo, Snippet, VideoItem } from '@/types'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const info = ref<VideoItem>({})
const listdata = ref<ListResponse>({ items: [] })
const pinfo = ref<Partial<PlayerInfo>>({})
const showStat = ref(false)
const loadItems = ref<LoadItem[]>([])
const statPanel = ref<InstanceType<typeof StatPanel> | null>(null)

const id = computed(() => route.params.id as string)
const listId = computed(() => route.query.list as string | undefined)
const loading = computed(() => !info.value.snippet && !pinfo.value.id && !pinfo.value.error)
const v = computed<Snippet>(() => info.value.snippet ?? {
  title: pinfo.value.title || id.value,
  channelTitle: pinfo.value.author,
})
const date = computed(() => timeBefore(v.value.publishedAt))
const duration = computed(() => formatDuration(info.value.contentDetails?.duration) ||
  (pinfo.value.duration ? timeDuration(pinfo.value.duration) : ''))
const viewcount = computed(() => info.value.statistics?.viewCount ? formatCount(info.value.statistics.viewCount) : '')

/** 侧栏列表:排除当前视频与未发布条目 */
const items = computed(() =>
  listdata.value.items.filter((item) => {
    if (!item.snippet || videoIdOf(item) === id.value) return false
    return !item.snippet.resourceId || !item.contentDetails || !!item.contentDetails.videoPublishedAt
  }),
)

/** 请求序号:视频快速切换时丢弃过期响应(信息与播放信息各自独立计数) */
let infoSeq = 0
let playerSeq = 0
let listSeq = 0

async function getInfo(vid: string) {
  const cur = ++infoSeq
  try {
    const { ok, data } = await videoInfo(vid)
    if (cur !== infoSeq || !ok) return
    info.value = data.items[0] ?? {}
    if (info.value.snippet?.title) document.title = info.value.snippet.title
  } catch (e) {
    if (cur === infoSeq) console.warn('videoInfo', e)
  }
}

async function getPlayer(vid: string) {
  const cur = ++playerSeq
  try {
    pinfo.value = {}
    const { ok, data } = await playerInfo(vid)
    if (cur !== playerSeq) return
    if (!ok) {
      pinfo.value = { error: data.msg || t('video.parseFailed') }
      return
    }
    pinfo.value = data
    if (!info.value.snippet?.title && data.title) document.title = data.title
  } catch (e) {
    if (cur !== playerSeq) return
    const msg = e instanceof Error ? e.message : String(e)
    pinfo.value = { error: msg || t('video.parseFailed') }
    toast.error(msg)
  }
}

async function getList(lid?: string, channel?: string) {
  const cur = ++listSeq
  listdata.value = { items: [] }
  if (!lid && !channel) return
  try {
    // u2data 会忽略 relatedToVideoId, 用它支持的 channelId 查询同频道视频。
    const { ok, data } = lid ? await playlistItems(lid) : await search(undefined, undefined, channel)
    if (cur === listSeq && ok) listdata.value = data
  } catch (e) {
    if (cur === listSeq) toast.error(e instanceof Error ? e.message : String(e))
  }
}

function toChannel() {
  if (!v.value.channelId) return
  router.push({ name: 'channel.uploads', params: { id: v.value.channelId } })
}

function onLoad(items: LoadItem[]) {
  loadItems.value = items
}

function onLoadersready(loaders: Fastloader[], dispatchs: unknown[]) {
  statPanel.value?.onLoadersready(loaders, dispatchs)
}

function initPlayer() {
  showStat.value = false
  nextTick(() => {
    showStat.value = true
  })
}

watch(
  id,
  (vid) => {
    if (!vid) return
    window.scrollTo(0, 0)
    info.value = {}
    // 详情和播放相互独立, 内容 API 超时或配额不足时仍能播放。
    void getPlayer(vid)
    void getInfo(vid)
  },
  { immediate: true },
)

watch(
  [listId, () => listId.value ? undefined : info.value.snippet?.channelId],
  ([lid, channel]) => void getList(lid, channel),
  { immediate: true },
)

onBeforeRouteLeave(() => {
  pinfo.value = {}
  applyRouteTitle()
})

onBeforeUnmount(() => {
  infoSeq++
  playerSeq++
  listSeq++
  applyRouteTitle()
})
</script>

<template>
  <div class="pt-4">
    <Loading v-if="loading" />
    <div v-else class="grid gap-6 lg:grid-cols-3">
      <!-- 主区:播放器 + 信息 -->
      <div class="lg:col-span-2">
        <h1 class="m-title mb-4 mt-2 text-xl font-medium break-all text-zinc-800 sm:text-2xl">{{ v.title }}</h1>

        <div class="relative overflow-hidden rounded-lg bg-zinc-900">
          <VPlayer
            v-if="pinfo.id"
            :player-info="(pinfo as PlayerInfo)"
            @init="initPlayer"
            @load="onLoad"
            @loadersready="onLoadersready"
          />
          <div v-else-if="pinfo.error" class="flex aspect-video items-center justify-center px-6 text-center text-lg text-rose-400">
            {{ pinfo.error }}
          </div>
          <div v-else class="flex aspect-video items-center justify-center">
            <div class="h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white"></div>
          </div>
        </div>

        <div class="mt-3">
          <button v-if="v.channelId" class="cursor-pointer text-sm font-medium text-zinc-800 transition-colors hover:text-brand-600" @click="toChannel">
            {{ v.channelTitle }}
          </button>
          <span v-else class="text-sm text-zinc-800">{{ v.channelTitle }}</span>
        </div>

        <div class="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span v-if="v.publishedAt" class="text-zinc-500">{{ t('listRow.publishedOn', { date }) }}</span>
          <span v-if="duration" class="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-700">{{ duration }}</span>
          <span v-if="viewcount" class="rounded-full bg-brand-100 px-2.5 py-1 text-brand-700">{{ viewcount }}</span>
          <a
            v-if="downloadEnabled"
            :href="downloadUrl(id)"
            target="_blank"
            rel="noopener"
            class="cursor-pointer rounded-full bg-rose-100 px-2.5 py-1 text-rose-600 hover:bg-rose-200"
          >
            {{ t('video.download') }}
          </a>
        </div>

        <p class="mt-4 text-sm whitespace-pre-line break-all text-zinc-600">{{ v.description }}</p>

        <div v-if="v.tags?.length" class="mt-3 flex flex-wrap gap-1.5">
          <span v-for="tag in v.tags" :key="tag" class="rounded-full bg-zinc-300 px-2.5 py-0.5 text-xs text-white">
            {{ tag }}
          </span>
        </div>

        <StatPanel
          v-if="showStat && pinfo.id"
          ref="statPanel"
          :title="pinfo.title ?? ''"
          :load-items="loadItems"
        />
      </div>

      <!-- 侧栏:相关视频/播放列表 -->
      <aside class="lg:col-span-1">
        <ListRow v-for="item in items" :key="item.etag ?? videoIdOf(item)" :item="item" :video="true" :mini="true" />
        <div v-if="!items.length" class="py-8 text-center text-sm text-zinc-400">{{ t('video.noRelated') }}</div>
      </aside>
    </div>
  </div>
</template>
