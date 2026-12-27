<script setup lang="ts">
defineOptions({ name: "DiscoverPlaylists" });

import type { CoverItem } from "@/types/artist";
import {
  fetchDiscoverPlaylists,
  fetchPlaylistCategories,
  type PlaylistCategoryData,
} from "@/apis/discover/netease";
import { navigateToPlaylist } from "@/utils/navigate";
import IconLucideChevronRight from "~icons/lucide/chevron-right";
import IconLucideFlame from "~icons/lucide/flame";
import IconLucideListMusic from "~icons/lucide/list-music";

const PAGE_SIZE = 50;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const refreshKey = inject<Ref<number>>("discoverRefreshKey", ref(0));

const categoryDialogOpen = ref(false);
const categoryData = ref<PlaylistCategoryData>({
  categories: {},
  cats: [],
  hqTags: [],
});
const activeCatGroup = ref("0");

const currentCat = ref<string>(
  typeof route.query.cat === "string" && route.query.cat.trim() ? route.query.cat.trim() : "全部",
);
const mode = ref<"normal" | "hq">(route.query.hq === "true" ? "hq" : "normal");

const items = shallowRef<CoverItem[]>([]);
const loading = ref(false);
const loadingMore = ref(false);
const hasMore = ref(false);
const loadError = ref(false);
const offset = ref(0);
const lasttime = ref<number | undefined>(undefined);

let requestSeq = 0;

/** 当前分类是否支持精品歌单 */
const hasHqPlaylist = computed(() => {
  if (currentCat.value === "全部") return true;
  return categoryData.value.hqTags.includes(currentCat.value);
});

/** 分类弹窗的标签页配置 */
const categoryTabs = computed(() =>
  Object.entries(categoryData.value.categories).map(([key, label]) => ({
    key,
    label,
  })),
);

/** 当前分类按钮文案 */
const currentCatLabel = computed(() =>
  currentCat.value === "全部" ? t("discover.playlists.all") : currentCat.value,
);

/** 精品 / 推荐切换 tabs */
const modeTabs = computed(() => [
  { key: "normal", label: t("discover.playlists.recommended") },
  { key: "hq", label: t("discover.playlists.highQuality") },
]);

/** 某分组下的分类列表 */
const catsInGroup = (groupKey: string) =>
  categoryData.value.cats.filter((cat) => String(cat.category) === groupKey);

const loadCategories = async (): Promise<void> => {
  try {
    const data = await fetchPlaylistCategories();
    categoryData.value = data;
    const firstKey = Object.keys(data.categories)[0];
    if (firstKey) activeCatGroup.value = firstKey;
  } catch (error) {
    console.warn("[discover] load playlist categories failed:", error);
  }
};

const loadPlaylists = async (append = false): Promise<void> => {
  const seq = ++requestSeq;
  if (append) {
    if (loadingMore.value || !hasMore.value) return;
    loadingMore.value = true;
  } else {
    loading.value = true;
    loadError.value = false;
    offset.value = 0;
    lasttime.value = undefined;
  }

  try {
    const isHq = mode.value === "hq" && hasHqPlaylist.value;
    const res = await fetchDiscoverPlaylists({
      cat: currentCat.value,
      hq: isHq,
      limit: PAGE_SIZE,
      offset: append ? offset.value : 0,
      before: append ? lasttime.value : 0,
    });
    if (seq !== requestSeq) return;
    items.value = append ? [...items.value, ...res.items] : res.items;
    offset.value = items.value.length;
    lasttime.value = res.lasttime;
    hasMore.value = res.more && res.items.length > 0;
  } catch (error) {
    if (seq !== requestSeq) return;
    console.warn("[discover] load playlists failed:", error);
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

const selectCategory = (cat: string): void => {
  categoryDialogOpen.value = false;
  const nextHq = mode.value === "hq" && (cat === "全部" || categoryData.value.hqTags.includes(cat));
  currentCat.value = cat;
  mode.value = nextHq ? "hq" : "normal";
  void router.replace({
    name: "discover-playlists",
    query: {
      ...(cat !== "全部" ? { cat } : {}),
      ...(nextHq ? { hq: "true" } : {}),
    },
  });
  void loadPlaylists(false);
};

const switchMode = (nextMode: string): void => {
  const resolved = nextMode === "hq" ? "hq" : "normal";
  if (resolved === mode.value) return;
  mode.value = resolved;
  void router.replace({
    name: "discover-playlists",
    query: {
      ...(currentCat.value !== "全部" ? { cat: currentCat.value } : {}),
      ...(resolved === "hq" ? { hq: "true" } : {}),
    },
  });
  void loadPlaylists(false);
};

const openPlaylist = (item: CoverItem): void => {
  navigateToPlaylist(item.id, { source: "netease", name: item.title });
};

watch(refreshKey, () => {
  void loadPlaylists(false);
});

onMounted(() => {
  void loadCategories();
  void loadPlaylists(false);
});
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- 筛选栏 -->
    <div class="shrink-0 px-5 py-2 flex items-center justify-between gap-3">
      <SButton variant="secondary" round size="small" @click="categoryDialogOpen = true">
        <span>{{ currentCatLabel }}</span>
        <IconLucideChevronRight class="size-4 opacity-60" />
      </SButton>

      <div v-if="hasHqPlaylist" class="w-36 shrink-0">
        <STabs
          :model-value="mode"
          :tabs="modeTabs"
          type="segment"
          size="small"
          round
          @update:model-value="switchMode"
        />
      </div>
    </div>

    <!-- 歌单网格 -->
    <div class="flex-1 min-h-0">
      <CoverList
        v-if="items.length > 0 && !loading"
        :items="items"
        :padding-x="20"
        :padding-top="8"
        :padding-bottom="20"
        :has-more="hasMore"
        :loading-more="loadingMore"
        @click="openPlaylist"
        @reach-bottom="loadPlaylists(true)"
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
          <IconLucideListMusic class="size-12 mx-auto mb-3 opacity-30" />
          <div class="text-sm mb-3">
            {{ loadError ? t("discover.loadFailed") : t("discover.empty") }}
          </div>
          <SButton
            v-if="loadError"
            variant="secondary"
            size="small"
            round
            @click="loadPlaylists(false)"
          >
            {{ t("common.retry") }}
          </SButton>
        </div>
      </div>
    </div>

    <!-- 分类选择弹窗 -->
    <SDialog
      v-model:open="categoryDialogOpen"
      :title="t('discover.playlists.categoryTitle')"
      width="620px"
    >
      <div class="flex flex-col gap-4 pb-2">
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-3 py-1.5 rounded-full text-sm transition-colors cursor-pointer border-none"
            :class="
              currentCat === '全部'
                ? 'bg-primary text-on-primary font-medium'
                : 'bg-on-surface/8 text-on-surface hover:bg-on-surface/14'
            "
            @click="selectCategory('全部')"
          >
            {{ t("discover.playlists.all") }}
          </button>
        </div>

        <STabs
          v-if="categoryTabs.length > 0"
          v-model="activeCatGroup"
          :tabs="categoryTabs"
          type="segment"
          size="small"
          round
        >
          <template v-for="tab in categoryTabs" :key="tab.key" #[tab.key]>
            <div class="flex flex-wrap gap-2 pt-3">
              <button
                v-for="cat in catsInGroup(tab.key)"
                :key="cat.name"
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm transition-colors cursor-pointer border-none"
                :class="
                  currentCat === cat.name
                    ? 'bg-primary text-on-primary font-medium'
                    : 'bg-on-surface/8 text-on-surface hover:bg-on-surface/14'
                "
                @click="selectCategory(cat.name)"
              >
                <IconLucideFlame
                  v-if="cat.hot"
                  class="size-3.5 shrink-0"
                  :class="currentCat === cat.name ? 'text-on-primary' : 'text-primary'"
                />
                <span>{{ cat.name }}</span>
              </button>
            </div>
          </template>
        </STabs>

        <div v-else class="py-6 text-center text-sm text-on-surface-variant/60">
          {{ t("common.loading") }}
        </div>
      </div>
    </SDialog>
  </div>
</template>
