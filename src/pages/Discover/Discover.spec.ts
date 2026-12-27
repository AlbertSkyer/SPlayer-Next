import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

const mocks = vi.hoisted(() => ({
  fetchPlaylistCategories: vi.fn(),
  fetchDiscoverPlaylists: vi.fn(),
  fetchDiscoverToplists: vi.fn(),
  fetchDiscoverArtists: vi.fn(),
  fetchDiscoverNewAlbums: vi.fn(),
  fetchDiscoverNewSongs: vi.fn(),
  navigateToPlaylist: vi.fn(),
  navigateToArtist: vi.fn(),
  navigateToAlbum: vi.fn(),
  playFrom: vi.fn(),
}));

vi.mock("@/apis/discover/netease", () => ({
  fetchPlaylistCategories: mocks.fetchPlaylistCategories,
  fetchDiscoverPlaylists: mocks.fetchDiscoverPlaylists,
  fetchDiscoverToplists: mocks.fetchDiscoverToplists,
  fetchDiscoverArtists: mocks.fetchDiscoverArtists,
  fetchDiscoverNewAlbums: mocks.fetchDiscoverNewAlbums,
  fetchDiscoverNewSongs: mocks.fetchDiscoverNewSongs,
}));

vi.mock("@/utils/navigate", () => ({
  navigateToPlaylist: mocks.navigateToPlaylist,
  navigateToArtist: mocks.navigateToArtist,
  navigateToAlbum: mocks.navigateToAlbum,
}));

vi.mock("@/core/player", () => ({
  playFrom: mocks.playFrom,
}));

vi.mock("@/composables/useFloatingPlayerBar", () => ({
  useFloatingPlayerBar: () => ({ isFloatingBar: ref(false), PLAYER_BAR_GAP: 96 }),
}));

import i18n from "@/i18n";
import DiscoverIndex from "./Index.vue";
import DiscoverPlaylists from "./Playlists.vue";
import DiscoverToplists from "./Toplists.vue";
import DiscoverArtists from "./Artists.vue";
import DiscoverNew from "./New.vue";

const createTestRouter = async (initialPath: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/discover/playlists",
        name: "discover-playlists",
        component: { template: "<div />" },
      },
      { path: "/discover/toplists", name: "discover-toplists", component: { template: "<div />" } },
      { path: "/discover/artists", name: "discover-artists", component: { template: "<div />" } },
      { path: "/discover/new", name: "discover-new", component: { template: "<div />" } },
    ],
  });
  await router.push(initialPath);
  await router.isReady();
  return router;
};

const commonStubs = {
  CoverList: {
    props: ["items"],
    emits: ["click", "reachBottom"],
    template:
      '<div class="cover-list-stub"><button v-for="item in items" :key="item.id" class="cover-item" @click="$emit(\'click\', item)">{{ item.title }}</button></div>',
  },
  SongList: {
    props: ["items"],
    template:
      '<div class="song-list-stub"><div v-for="item in items" :key="item.id" class="song-item">{{ item.title }}</div></div>',
  },
  SButton: {
    props: ["disabled"],
    emits: ["click"],
    template:
      '<button :disabled="disabled" @click="$emit(\'click\', $event)"><slot name="icon" /><slot /></button>',
  },
  STabs: {
    props: ["modelValue", "tabs"],
    emits: ["update:modelValue"],
    template:
      '<div class="tabs-stub"><button v-for="tab in tabs" :key="tab.key" :data-tab="tab.key" @click="$emit(\'update:modelValue\', tab.key)">{{ tab.label }}</button><slot :name="modelValue" /></div>',
  },
  SDialog: {
    props: ["open"],
    template: '<div v-if="open" class="dialog-stub"><slot /></div>',
  },
  SCard: {
    emits: ["click"],
    template: '<div class="card-stub" @click="$emit(\'click\', $event)"><slot /></div>',
  },
  SImg: {
    props: ["src", "alt"],
    template: '<img :src="src" :alt="alt" />',
  },
  STag: { template: "<span><slot /></span>" },
  SDivider: { template: "<hr />" },
  SLoading: { template: '<span class="loading-stub" />' },
};

describe("发现音乐页面组件", () => {
  beforeEach(() => {
    for (const fn of Object.values(mocks)) fn.mockReset();
  });

  it("歌单广场加载歌单并支持切换精品模式与打开详情", async () => {
    mocks.fetchPlaylistCategories.mockResolvedValue({
      categories: { "0": "语种" },
      cats: [{ name: "华语", category: 0, hot: true }],
      hqTags: ["华语"],
    });
    mocks.fetchDiscoverPlaylists.mockResolvedValue({
      items: [{ id: "1001", title: "华语精选歌单", trackCount: 30 }],
      total: 1,
      more: false,
    });

    const router = await createTestRouter("/discover/playlists");
    const wrapper = mount(DiscoverPlaylists, {
      global: { plugins: [router, i18n], stubs: commonStubs },
    });
    await flushPromises();

    expect(wrapper.find(".cover-item").text()).toBe("华语精选歌单");
    await wrapper.find(".cover-item").trigger("click");
    expect(mocks.navigateToPlaylist).toHaveBeenCalledWith("1001", {
      source: "netease",
      name: "华语精选歌单",
    });

    await wrapper.find('[data-tab="hq"]').trigger("click");
    await flushPromises();
    expect(mocks.fetchDiscoverPlaylists).toHaveBeenLastCalledWith(
      expect.objectContaining({ cat: "全部", hq: true }),
    );
  });

  it("排行榜展示官方榜前三首与精选榜，并支持跳转歌单", async () => {
    mocks.fetchDiscoverToplists.mockResolvedValue({
      official: [
        {
          id: "19723756",
          name: "飙升榜",
          updateFrequency: "每天更新",
          tracks: [{ first: "热歌一", second: "歌手一" }],
        },
      ],
      selected: [{ id: "991319590", title: "说唱榜", trackCount: 50 }],
    });

    const router = await createTestRouter("/discover/toplists");
    const wrapper = mount(DiscoverToplists, {
      global: { plugins: [router, i18n], stubs: commonStubs },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("飙升榜");
    expect(wrapper.text()).toContain("热歌一");
    await wrapper.find(".card-stub").trigger("click");
    expect(mocks.navigateToPlaylist).toHaveBeenCalledWith("19723756", {
      source: "netease",
      name: "飙升榜",
    });
  });

  it("歌手页按地区与首字母筛选并发起请求", async () => {
    mocks.fetchDiscoverArtists.mockResolvedValue({
      items: [{ id: "6452", title: "周杰伦", trackCount: 0 }],
      more: false,
    });

    const router = await createTestRouter("/discover/artists");
    const wrapper = mount(DiscoverArtists, {
      global: { plugins: [router, i18n], stubs: commonStubs },
    });
    await flushPromises();

    expect(wrapper.find(".cover-item").text()).toBe("周杰伦");
    const letterZ = wrapper.findAll("button").find((btn) => btn.text() === "Z");
    expect(letterZ).toBeDefined();
    await letterZ!.trigger("click");
    await flushPromises();

    expect(mocks.fetchDiscoverArtists).toHaveBeenLastCalledWith(
      expect.objectContaining({ initial: "Z", area: -1, type: -1 }),
    );
  });

  it("最新音乐支持在新碟上架与新歌速递间切换", async () => {
    mocks.fetchDiscoverNewAlbums.mockResolvedValue({
      items: [{ id: "300", title: "新专辑", trackCount: 10 }],
      total: 1,
      hasMore: false,
    });
    mocks.fetchDiscoverNewSongs.mockResolvedValue([
      { id: "5001", source: "netease", title: "新歌一", artists: [], duration: 180000 },
    ]);

    const router = await createTestRouter("/discover/new");
    const wrapper = mount(DiscoverNew, {
      global: { plugins: [router, i18n], stubs: commonStubs },
    });
    await flushPromises();

    expect(wrapper.find(".cover-item").text()).toBe("新专辑");
    await wrapper.find('[data-tab="songs"]').trigger("click");
    await flushPromises();

    expect(mocks.fetchDiscoverNewSongs).toHaveBeenCalledWith(0);
    expect(wrapper.find(".song-item").text()).toBe("新歌一");
  });

  it("发现音乐容器页展示四个标签并支持切换路由", async () => {
    const router = await createTestRouter("/discover/playlists");
    const wrapper = mount(DiscoverIndex, {
      global: { plugins: [router, i18n], stubs: commonStubs },
    });
    await flushPromises();

    expect(wrapper.findAll(".tabs-stub button")).toHaveLength(4);
    await wrapper.find('[data-tab="/discover/toplists"]').trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.path).toBe("/discover/toplists");
  });
});
