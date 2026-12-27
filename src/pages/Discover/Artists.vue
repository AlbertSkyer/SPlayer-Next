<script setup lang="ts">
defineOptions({ name: "DiscoverArtists" });

import type { CoverItem } from "@/types/artist";
import { fetchDiscoverArtists } from "@/apis/discover/netease";
import { navigateToArtist } from "@/utils/navigate";
import IconLucideUser from "~icons/lucide/user";

const PAGE_SIZE = 50;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const refreshKey = inject<Ref<number>>("discoverRefreshKey", ref(0));

/** 首字母选项 */
const initialOptions = computed(() => [
  { key: "-1", label: t("discover.artists.hot") },
  ...Array.from({ length: 26 }, (_, i) => {
    const ch = String.fromCharCode(65 + i);
    return { key: ch, label: ch };
  }),
  { key: "0", label: "#" },
]);

/** 地区选项 */
const areaOptions = computed(() => [
  { key: -1, label: t("discover.area.all") },
  { key: 7, label: t("discover.area.zh") },
  { key: 96, label: t("discover.area.ea") },
  { key: 8, label: t("discover.area.jp") },
  { key: 16, label: t("discover.area.kr") },
  { key: 0, label: t("discover.area.other") },
]);

/** 类型选项 */
const typeOptions = computed(() => [
  { key: -1, label: t("discover.artists.typeAll") },
  { key: 1, label: t("discover.artists.male") },
  { key: 2, label: t("discover.artists.female") },
  { key: 3, label: t("discover.artists.band") },
]);

const parseQueryNumber = (val: unknown, fallback: number): number => {
  const num = Number(val);
  return Number.isFinite(num) && val !== undefined && val !== "" ? num : fallback;
};

const selectedInitial = ref<string>(
  typeof route.query.initial === "string" && route.query.initial ? route.query.initial : "-1",
);
const selectedArea = ref<number>(parseQueryNumber(route.query.area, -1));
const selectedType = ref<number>(parseQueryNumber(route.query.type, -1));

const items = shallowRef<CoverItem[]>([]);
const loading = ref(false);
const loadingMore = ref(false);
const hasMore = ref(false);
const loadError = ref(false);
const offset = ref(0);

let requestSeq = 0;

const loadArtists = async (append = false): Promise<void> => {
  const seq = ++requestSeq;
  if (append) {
    if (loadingMore.value || !hasMore.value) return;
    loadingMore.value = true;
  } else {
    loading.value = true;
    loadError.value = false;
    offset.value = 0;
  }

  try {
    const res = await fetchDiscoverArtists({
      type: selectedType.value,
      area: selectedArea.value,
      initial: selectedInitial.value,
      offset: append ? offset.value : 0,
      limit: PAGE_SIZE,
    });
    if (seq !== requestSeq) return;
    items.value = append ? [...items.value, ...res.items] : res.items;
    offset.value = items.value.length;
    hasMore.value = res.more && res.items.length > 0;
  } catch (error) {
    if (seq !== requestSeq) return;
    console.warn("[discover] load artists failed:", error);
    if (!append) {
      items.value = [];
      loadError.value = true;
    }
    hasMore.value = false;
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
};

const applyFilter = (next: { initial?: string; area?: number; type?: number }): void => {
  if (next.initial !== undefined) selectedInitial.value = next.initial;
  if (next.area !== undefined) selectedArea.value = next.area;
  if (next.type !== undefined) selectedType.value = next.type;

  void router.replace({
    name: "discover-artists",
    query: {
      ...(selectedInitial.value !== "-1" ? { initial: selectedInitial.value } : {}),
      ...(selectedArea.value !== -1 ? { area: String(selectedArea.value) } : {}),
      ...(selectedType.value !== -1 ? { type: String(selectedType.value) } : {}),
    },
  });
  void loadArtists(false);
};

const openArtist = (item: CoverItem): void => {
  navigateToArtist(item.title, { source: "netease", artistId: item.id });
};

watch(refreshKey, () => {
  void loadArtists(false);
});

onMounted(() => {
  void loadArtists(false);
});
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- 筛选区 -->
    <div class="shrink-0 px-5 pt-2 pb-3 flex flex-col gap-2.5">
      <!-- 地区与类型 -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="opt in areaOptions"
            :key="opt.key"
            type="button"
            class="px-3 py-1 rounded-full text-xs transition-colors cursor-pointer border-none"
            :class="
              selectedArea === opt.key
                ? 'bg-primary text-on-primary font-medium'
                : 'bg-on-surface/6 text-on-surface-variant hover:bg-on-surface/12 hover:text-on-surface'
            "
            @click="applyFilter({ area: opt.key })"
          >
            {{ opt.label }}
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="opt in typeOptions"
            :key="opt.key"
            type="button"
            class="px-3 py-1 rounded-full text-xs transition-colors cursor-pointer border-none"
            :class="
              selectedType === opt.key
                ? 'bg-primary text-on-primary font-medium'
                : 'bg-on-surface/6 text-on-surface-variant hover:bg-on-surface/12 hover:text-on-surface'
            "
            @click="applyFilter({ type: opt.key })"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <!-- 首字母索引 -->
      <div class="flex flex-wrap items-center gap-1">
        <button
          v-for="opt in initialOptions"
          :key="opt.key"
          type="button"
          class="min-w-7 h-7 px-2 rounded-full text-xs transition-colors cursor-pointer border-none"
          :class="
            selectedInitial === opt.key
              ? 'bg-primary/15 text-primary font-semibold'
              : 'bg-transparent text-on-surface-variant hover:bg-on-surface/8 hover:text-on-surface'
          "
          @click="applyFilter({ initial: opt.key })"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 歌手列表 -->
    <div class="flex-1 min-h-0">
      <CoverList
        v-if="items.length > 0 && !loading"
        :items="items"
        type="artist"
        :min-size="130"
        :padding-x="20"
        :padding-top="8"
        :padding-bottom="20"
        :has-more="hasMore"
        :loading-more="loadingMore"
        @click="openArtist"
        @reach-bottom="loadArtists(true)"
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
          <IconLucideUser class="size-12 mx-auto mb-3 opacity-30" />
          <div class="text-sm mb-3">
            {{ loadError ? t("discover.loadFailed") : t("discover.empty") }}
          </div>
          <SButton
            v-if="loadError"
            variant="secondary"
            size="small"
            round
            @click="loadArtists(false)"
          >
            {{ t("common.retry") }}
          </SButton>
        </div>
      </div>
    </div>
  </div>
</template>
