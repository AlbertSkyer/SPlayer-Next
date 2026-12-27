<script setup lang="ts">
defineOptions({ name: "DiscoverToplists" });

import type { CoverItem } from "@/types/artist";
import { fetchDiscoverToplists, type OfficialToplistItem } from "@/apis/discover/netease";
import { useFloatingPlayerBar } from "@/composables/useFloatingPlayerBar";
import { navigateToPlaylist } from "@/utils/navigate";
import IconLucideTrophy from "~icons/lucide/trophy";
import IconLucidePlay from "~icons/lucide/play";

const { t } = useI18n();
const { isFloatingBar } = useFloatingPlayerBar();

const refreshKey = inject<Ref<number>>("discoverRefreshKey", ref(0));

const official = shallowRef<OfficialToplistItem[]>([]);
const selected = shallowRef<CoverItem[]>([]);
const loading = ref(false);
const loadError = ref(false);

const loadToplists = async (): Promise<void> => {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await fetchDiscoverToplists();
    official.value = res.official;
    selected.value = res.selected;
  } catch (error) {
    console.warn("[discover] load toplists failed:", error);
    loadError.value = true;
  } finally {
    loading.value = false;
  }
};

const openOfficial = (item: OfficialToplistItem): void => {
  navigateToPlaylist(item.id, { source: "netease", name: item.name });
};

const openSelected = (item: CoverItem): void => {
  navigateToPlaylist(item.id, { source: "netease", name: item.title });
};

watch(refreshKey, () => {
  void loadToplists();
});

onMounted(() => {
  void loadToplists();
});
</script>

<template>
  <div class="h-full overflow-y-auto">
    <div
      v-if="!loading && (official.length > 0 || selected.length > 0)"
      class="flex flex-col gap-6 px-5 pt-2"
      :class="isFloatingBar ? 'pb-28' : 'pb-8'"
    >
      <!-- 官方榜 -->
      <section v-if="official.length > 0" class="flex flex-col gap-3">
        <div class="flex items-center gap-3">
          <h2 class="text-base font-semibold text-on-surface shrink-0">
            {{ t("discover.toplists.official") }}
          </h2>
          <SDivider class="flex-1" />
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <SCard
            v-for="item in official"
            :key="item.id"
            radius="xl"
            flush
            hoverable
            class="group overflow-hidden"
            @click="openOfficial(item)"
          >
            <div class="flex items-stretch gap-4 p-3.5">
              <!-- 榜单封面 -->
              <div class="relative size-28 shrink-0 overflow-hidden rounded-lg">
                <SImg
                  :src="item.cover"
                  :alt="item.name"
                  class="size-full transition-transform duration-300 group-hover:scale-106"
                />
                <div
                  class="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                >
                  <IconLucidePlay class="size-7 text-white" />
                </div>
              </div>
              <!-- 榜单信息与前三首 -->
              <div class="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-base font-semibold text-on-surface">
                    {{ item.name }}
                  </span>
                  <STag
                    v-if="item.updateFrequency"
                    type="default"
                    size="small"
                    round
                    class="shrink-0"
                  >
                    {{ item.updateFrequency }}
                  </STag>
                </div>
                <ol class="flex flex-col gap-1.5 mt-2">
                  <li
                    v-for="(track, index) in item.tracks"
                    :key="`${item.id}-${index}`"
                    class="flex items-baseline gap-1.5 text-xs min-w-0"
                  >
                    <span class="font-semibold tabular-nums text-primary/80 shrink-0">
                      {{ index + 1 }}.
                    </span>
                    <span class="truncate text-on-surface">{{ track.first }}</span>
                    <span
                      v-if="track.second"
                      class="truncate text-on-surface-variant/55 shrink-0 max-w-28"
                    >
                      - {{ track.second }}
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          </SCard>
        </div>
      </section>

      <!-- 精选榜 -->
      <section v-if="selected.length > 0" class="flex flex-col gap-3">
        <div class="flex items-center gap-3">
          <h2 class="text-base font-semibold text-on-surface shrink-0">
            {{ t("discover.toplists.selected") }}
          </h2>
          <SDivider class="flex-1" />
        </div>
        <CoverList :items="selected" :virtual="false" :gap="16" @click="openSelected" />
      </section>
    </div>

    <div
      v-else-if="loading"
      class="h-full flex items-center justify-center gap-2 text-sm text-on-surface-variant/60"
    >
      <SLoading class="size-5 text-primary" />
      <span>{{ t("common.loading") }}</span>
    </div>

    <div v-else class="h-full flex items-center justify-center">
      <div class="text-center text-on-surface-variant/60">
        <IconLucideTrophy class="size-12 mx-auto mb-3 opacity-30" />
        <div class="text-sm mb-3">
          {{ loadError ? t("discover.loadFailed") : t("discover.empty") }}
        </div>
        <SButton v-if="loadError" variant="secondary" size="small" round @click="loadToplists">
          {{ t("common.retry") }}
        </SButton>
      </div>
    </div>
  </div>
</template>
