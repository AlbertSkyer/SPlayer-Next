<script setup lang="ts">
defineOptions({ name: "DiscoverNew" });

import type { Track } from "@shared/types/player";
import type { CoverItem } from "@/types/artist";
import {
  fetchDiscoverNewAlbums,
  fetchDiscoverNewSongs,
  type DiscoverNewAlbumArea,
  type DiscoverNewSongArea,
} from "@/apis/discover/netease";
import { navigateToAlbum } from "@/utils/navigate";
import SongList from "@/components/list/SongList.vue";
import * as player from "@/core/player";
import IconLucideDisc3 from "~icons/lucide/disc-3";
import IconLucideMusic from "~icons/lucide/music";
import IconLucidePlay from "~icons/lucide/play";

const PAGE_SIZE = 50;

interface AreaOption {
  albumArea: DiscoverNewAlbumArea;
  songArea: DiscoverNewSongArea;
  labelKey: string;
}

const AREA_OPTIONS: AreaOption[] = [
  { albumArea: "ALL", songArea: 0, labelKey: "discover.area.all" },
  { albumArea: "ZH", songArea: 7, labelKey: "discover.area.zh" },
  { albumArea: "EA", songArea: 96, labelKey: "discover.area.ea" },
  { albumArea: "KR", songArea: 16, labelKey: "discover.area.kr" },
  { albumArea: "JP", songArea: 8, labelKey: "discover.area.jp" },
];

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const refreshKey = inject<Ref<number>>("discoverRefreshKey", ref(0));

const mode = ref<"albums" | "songs">(route.query.mode === "songs" ? "songs" : "albums");
const areaIndex = ref<number>(
  Math.min(
    AREA_OPTIONS.length - 1,
    Math.max(0, Number.isFinite(Number(route.query.area)) ? Number(route.query.area) : 0),
  ),
);

const modeTabs = computed(() => [
  { key: "albums", label: t("discover.new.albums") },
  { key: "songs", label: t("discover.new.songs") },
]);

const albums = shallowRef<CoverItem[]>([]);
const songs = shallowRef<Track[]>([]);
const loading = ref(false);
const loadingMore = ref(false);
const hasMore = ref(false);
const loadError = ref(false);
const offset = ref(0);

let requestSeq = 0;

const loadData = async (append = false): Promise<void> => {
  const seq = ++requestSeq;
  const area = AREA_OPTIONS[areaIndex.value] ?? AREA_OPTIONS[0];

  if (mode.value === "albums") {
    if (append) {
      if (loadingMore.value || !hasMore.value) return;
      loadingMore.value = true;
    } else {
      loading.value = true;
      loadError.value = false;
      offset.value = 0;
    }

    try {
      const res = await fetchDiscoverNewAlbums({
        area: area.albumArea,
        offset: append ? offset.value : 0,
        limit: PAGE_SIZE,
      });
      if (seq !== requestSeq) return;
      albums.value = append ? [...albums.value, ...res.items] : res.items;
      offset.value = albums.value.length;
      hasMore.value = res.hasMore && res.items.length > 0;
    } catch (error) {
      if (seq !== requestSeq) return;
      console.warn("[discover] load new albums failed:", error);
      if (!append) {
        albums.value = [];
        loadError.value = true;
      }
      hasMore.value = false;
    } finally {
      if (seq === requestSeq) {
        loading.value = false;
        loadingMore.value = false;
      }
    }
    return;
  }

  loading.value = true;
  loadError.value = false;
  hasMore.value = false;
  try {
    const list = await fetchDiscoverNewSongs(area.songArea);
    if (seq !== requestSeq) return;
    songs.value = list;
  } catch (error) {
    if (seq !== requestSeq) return;
    console.warn("[discover] load new songs failed:", error);
    songs.value = [];
    loadError.value = true;
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
    }
  }
};

const applyQuery = (nextMode: "albums" | "songs", nextArea: number): void => {
  mode.value = nextMode;
  areaIndex.value = nextArea;
  void router.replace({
    name: "discover-new",
    query: {
      ...(nextMode !== "albums" ? { mode: nextMode } : {}),
      ...(nextArea !== 0 ? { area: String(nextArea) } : {}),
    },
  });
  void loadData(false);
};

const switchMode = (key: string): void => {
  const next = key === "songs" ? "songs" : "albums";
  if (next === mode.value) return;
  applyQuery(next, areaIndex.value);
};

const openAlbum = (item: CoverItem): void => {
  navigateToAlbum(item.title, { source: "netease", albumId: item.id });
};

const playAllSongs = (): void => {
  if (songs.value.length > 0) {
    player.playFrom(songs.value);
  }
};

watch(refreshKey, () => {
  void loadData(false);
});

onMounted(() => {
  void loadData(false);
});
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- 顶部切换与地区筛选 -->
    <div class="shrink-0 px-5 py-2 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <div class="w-44 shrink-0">
          <STabs
            :model-value="mode"
            :tabs="modeTabs"
            type="segment"
            size="small"
            round
            @update:model-value="switchMode"
          />
        </div>
        <SButton
          v-if="mode === 'songs'"
          type="primary"
          variant="secondary"
          size="small"
          round
          :disabled="songs.length === 0 || loading"
          @click="playAllSongs"
        >
          <template #icon>
            <IconLucidePlay />
          </template>
          {{ t("common.playAll") }}
        </SButton>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="(area, idx) in AREA_OPTIONS"
          :key="area.albumArea"
          type="button"
          class="px-3 py-1 rounded-full text-xs transition-colors cursor-pointer border-none"
          :class="
            areaIndex === idx
              ? 'bg-primary text-on-primary font-medium'
              : 'bg-on-surface/6 text-on-surface-variant hover:bg-on-surface/12 hover:text-on-surface'
          "
          @click="applyQuery(mode, idx)"
        >
          {{ t(area.labelKey) }}
        </button>
      </div>
    </div>

    <!-- 内容区 -->
    <div class="flex-1 min-h-0">
      <template v-if="mode === 'albums'">
        <CoverList
          v-if="albums.length > 0 && !loading"
          :items="albums"
          :padding-x="20"
          :padding-top="8"
          :padding-bottom="20"
          :has-more="hasMore"
          :loading-more="loadingMore"
          @click="openAlbum"
          @reach-bottom="loadData(true)"
        />
        <div
          v-else-if="loading"
          class="h-full flex items-center justify-center gap-2 text-sm text-on-surface-variant/60"
        >
          <SLoading class="size-5 text-primary" />
          <span>{{ t("common.loading") }}</span>
        </div>
        <div v-else class="h-full flex items-center justify-center">
          <div class="text-center text-on-surface-variant/60">
            <IconLucideDisc3 class="size-12 mx-auto mb-3 opacity-30" />
            <div class="text-sm mb-3">
              {{ loadError ? t("discover.loadFailed") : t("discover.empty") }}
            </div>
            <SButton
              v-if="loadError"
              variant="secondary"
              size="small"
              round
              @click="loadData(false)"
            >
              {{ t("common.retry") }}
            </SButton>
          </div>
        </div>
      </template>

      <template v-else>
        <SongList v-if="songs.length > 0 && !loading" :items="songs" source="netease" />
        <div
          v-else-if="loading"
          class="h-full flex items-center justify-center gap-2 text-sm text-on-surface-variant/60"
        >
          <SLoading class="size-5 text-primary" />
          <span>{{ t("common.loading") }}</span>
        </div>
        <div v-else class="h-full flex items-center justify-center">
          <div class="text-center text-on-surface-variant/60">
            <IconLucideMusic class="size-12 mx-auto mb-3 opacity-30" />
            <div class="text-sm mb-3">
              {{ loadError ? t("discover.loadFailed") : t("discover.empty") }}
            </div>
            <SButton
              v-if="loadError"
              variant="secondary"
              size="small"
              round
              @click="loadData(false)"
            >
              {{ t("common.retry") }}
            </SButton>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
