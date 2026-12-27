import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  playlist_catlist: vi.fn(),
  playlist_highquality_tags: vi.fn(),
  top_playlist: vi.fn(),
  top_playlist_highquality: vi.fn(),
  toplist_detail: vi.fn(),
  artist_list: vi.fn(),
  album_new: vi.fn(),
  top_song: vi.fn(),
}));

vi.mock("@/apis/netease", () => ({
  netease: mocks,
}));

import {
  fetchDiscoverArtists,
  fetchDiscoverNewAlbums,
  fetchDiscoverNewSongs,
  fetchDiscoverPlaylists,
  fetchDiscoverToplists,
  fetchPlaylistCategories,
} from "./netease";

describe("发现音乐渲染层 API", () => {
  beforeEach(() => {
    for (const fn of Object.values(mocks)) fn.mockReset();
  });

  it("聚合歌单分类与精品标签，单侧失败不中断", async () => {
    mocks.playlist_catlist.mockResolvedValue({
      categories: { "0": "语种", "1": "风格" },
      sub: [
        { name: "华语", category: 0, hot: true, resourceCount: 100 },
        { name: "摇滚", category: 1, hot: false },
      ],
    });
    mocks.playlist_highquality_tags.mockRejectedValue(new Error("timeout"));

    const data = await fetchPlaylistCategories();
    expect(data.categories).toEqual({ "0": "语种", "1": "风格" });
    expect(data.cats).toHaveLength(2);
    expect(data.hqTags).toEqual([]);
  });

  it("推荐歌单与精品歌单正确转换封面与分页信息", async () => {
    mocks.top_playlist.mockResolvedValue({
      playlists: [
        {
          id: 101,
          name: "华语精选",
          coverImgUrl: "https://img/p1.jpg",
          trackCount: 40,
          creator: { nickname: "云音乐" },
        },
      ],
      total: 100,
      more: true,
    });
    const normal = await fetchDiscoverPlaylists({ cat: "全部歌单", offset: 0, limit: 50 });
    expect(mocks.top_playlist).toHaveBeenCalledWith({ cat: "全部", limit: 50, offset: 0 });
    expect(normal).toEqual({
      items: [
        {
          id: "101",
          title: "华语精选",
          cover: "https://img/p1.jpg?param=300y300",
          subtitle: "云音乐",
          trackCount: 40,
        },
      ],
      total: 100,
      more: true,
    });

    mocks.top_playlist_highquality.mockResolvedValue({
      playlists: [
        {
          id: 202,
          name: "精品歌单",
          coverImgUrl: "https://img/p2.jpg",
          trackCount: 25,
          updateTime: 1700000000123,
        },
      ],
      total: 1,
      more: false,
    });
    const hq = await fetchDiscoverPlaylists({ cat: "华语", hq: true, before: 0, limit: 50 });
    expect(mocks.top_playlist_highquality).toHaveBeenCalledWith({
      cat: "华语",
      limit: 50,
      before: 0,
    });
    expect(hq.more).toBe(false);
    expect(hq.lasttime).toBe(1700000000123);
  });

  it("排行榜按 ToplistType 区分官方榜与精选榜", async () => {
    mocks.toplist_detail.mockResolvedValue({
      list: [
        {
          id: 19723756,
          name: "飙升榜",
          coverImgUrl: "https://img/top1.jpg",
          updateFrequency: "每天更新",
          ToplistType: "S",
          tracks: [
            { first: "歌曲A", second: "歌手A" },
            { first: "歌曲B", second: "歌手B" },
          ],
        },
        {
          id: 991319590,
          name: "云音乐说唱榜",
          coverImgUrl: "https://img/top2.jpg",
          updateFrequency: "每周五更新",
          trackCount: 100,
        },
      ],
    });

    const result = await fetchDiscoverToplists();
    expect(result.official).toHaveLength(1);
    expect(result.official[0]).toMatchObject({
      id: "19723756",
      name: "飙升榜",
      updateFrequency: "每天更新",
      tracks: [
        { first: "歌曲A", second: "歌手A" },
        { first: "歌曲B", second: "歌手B" },
      ],
    });
    expect(result.selected).toHaveLength(1);
    expect(result.selected[0]).toMatchObject({
      id: "991319590",
      title: "云音乐说唱榜",
      subtitle: "每周五更新",
    });
  });

  it("歌手分类、新碟上架与新歌速递正确格式化数据", async () => {
    mocks.artist_list.mockResolvedValue({
      artists: [{ id: 6452, name: "周杰伦", img1v1Url: "https://img/ar.jpg", albumSize: 30 }],
      more: true,
    });
    const artists = await fetchDiscoverArtists({ type: 1, area: 7, initial: "Z", offset: 0 });
    expect(artists.more).toBe(true);
    expect(artists.items[0]).toMatchObject({ id: "6452", title: "周杰伦" });

    mocks.album_new.mockResolvedValue({
      albums: [
        {
          id: 300,
          name: "新专辑",
          picUrl: "https://img/al.jpg",
          artists: [{ name: "歌手甲" }],
          size: 10,
        },
      ],
      total: 100,
    });
    const albums = await fetchDiscoverNewAlbums({ area: "ZH", offset: 0, limit: 50 });
    expect(albums.hasMore).toBe(true);
    expect(albums.items[0]).toMatchObject({
      id: "300",
      title: "新专辑",
      subtitle: "歌手甲",
      trackCount: 10,
    });

    mocks.top_song.mockResolvedValue({
      data: [
        {
          id: 5001,
          name: "新歌一",
          artists: [{ id: 1, name: "歌手甲" }],
          album: { id: 300, name: "新专辑", picUrl: "https://img/al.jpg" },
          duration: 210000,
        },
      ],
    });
    const songs = await fetchDiscoverNewSongs(7);
    expect(songs).toHaveLength(1);
    expect(songs[0]).toMatchObject({
      id: "5001",
      source: "netease",
      title: "新歌一",
      duration: 210000,
    });
  });
});
