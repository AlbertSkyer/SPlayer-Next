<script setup lang="ts">
defineOptions({ name: "DiscoverIndex" });

import IconLucideRefreshCw from "~icons/lucide/refresh-cw";

const { t } = useI18n();
const router = useRouter();
const route = useRoute();

const tabs = computed(() => [
  { key: "/discover/playlists", label: t("discover.tabs.playlists") },
  { key: "/discover/toplists", label: t("discover.tabs.toplists") },
  { key: "/discover/artists", label: t("discover.tabs.artists") },
  { key: "/discover/new", label: t("discover.tabs.new") },
]);

const activeTab = computed(() => {
  for (const tab of tabs.value) {
    if (route.path.startsWith(tab.key)) return tab.key;
  }
  return "/discover/playlists";
});

const switchTab = (key: string): void => {
  if (key !== activeTab.value) void router.push(key);
};

/** 刷新当前子页数据 */
const refreshKey = ref(0);
const handleRefresh = (): void => {
  refreshKey.value++;
};

provide("discoverRefreshKey", refreshKey);
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- 顶栏 -->
    <div class="shrink-0 px-5 pb-2">
      <div class="flex items-center justify-between mt-2 mb-4 gap-4">
        <h1 class="text-3xl font-bold text-on-surface shrink-0 text-balance">
          {{ t("nav.discover") }}
        </h1>
        <SButton variant="secondary" circle :title="t('discover.refresh')" @click="handleRefresh">
          <template #icon>
            <IconLucideRefreshCw />
          </template>
        </SButton>
      </div>
      <!-- 子页标签 -->
      <STabs :model-value="activeTab" :tabs="tabs" @update:model-value="switchTab" />
    </div>
    <!-- 子路由 -->
    <div class="flex-1 min-h-0">
      <router-view v-slot="{ Component }">
        <KeepAlive
          :max="4"
          :include="['DiscoverPlaylists', 'DiscoverToplists', 'DiscoverArtists', 'DiscoverNew']"
        >
          <component :is="Component" />
        </KeepAlive>
      </router-view>
    </div>
  </div>
</template>
