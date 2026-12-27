import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@main/utils/proxy", () => ({ fetchWithProxy: vi.fn() }));
vi.mock("../core/device", () => ({ getAnonymousToken: () => "", getDeviceId: () => "device" }));

import playlistCatlist from "./playlist_catlist";
import playlistHighqualityTags from "./playlist_highquality_tags";
import topPlaylist from "./top_playlist";
import topPlaylistHighquality from "./top_playlist_highquality";
import toplistDetail from "./toplist_detail";
import artistList from "./artist_list";
import topSong from "./top_song";
import albumNew from "./album_new";
import { modules } from "./index";

const response = { status: 200, body: { code: 200 }, cookie: [] };
const request = vi.fn();

describe("发现音乐网易云接口模块", () => {
  beforeEach(() => request.mockReset().mockResolvedValue(response));

  it("在 modules 注册表中暴露全部发现页接口", () => {
    for (const name of [
      "playlist_catlist",
      "playlist_highquality_tags",
      "top_playlist",
      "top_playlist_highquality",
      "toplist_detail",
      "artist_list",
      "top_song",
      "album_new",
    ]) {
      expect(typeof modules[name]).toBe("function");
    }
  });

  it("歌单分类与精品标签调用对应 weapi 路径", async () => {
    await playlistCatlist({}, request);
    await playlistHighqualityTags({}, request);
    expect(request.mock.calls[0][0]).toBe("/api/playlist/catalogue");
    expect(request.mock.calls[0][2]).toMatchObject({ crypto: "weapi" });
    expect(request.mock.calls[1][0]).toBe("/api/playlist/highquality/tags");
    expect(request.mock.calls[1][2]).toMatchObject({ crypto: "weapi" });
  });

  it("推荐歌单与精品歌单透传分页参数", async () => {
    await topPlaylist({ cat: "华语", limit: 30, offset: 60 }, request);
    await topPlaylistHighquality({ cat: "欧美", limit: 20, before: 1700000000000 }, request);
    expect(request.mock.calls[0]).toEqual([
      "/api/playlist/list",
      { cat: "华语", order: "hot", limit: 30, offset: 60, total: true },
      expect.objectContaining({ crypto: "weapi" }),
    ]);
    expect(request.mock.calls[1]).toEqual([
      "/api/playlist/highquality/list",
      { cat: "欧美", limit: 20, lasttime: 1700000000000, total: true },
      expect.objectContaining({ crypto: "weapi" }),
    ]);
  });

  it("排行榜详情调用 /api/toplist/detail", async () => {
    await toplistDetail({}, request);
    expect(request.mock.calls[0]).toEqual([
      "/api/toplist/detail",
      {},
      expect.objectContaining({ crypto: "weapi" }),
    ]);
  });

  it.each([
    [-1, -1],
    ["-1", -1],
    [0, 0],
    ["0", 0],
    ["a", 65],
    ["Z", 90],
    [undefined, -1],
  ])("歌手分类正确归一化首字母参数 (%s -> %s)", async (initial, expected) => {
    await artistList({ type: 1, area: 7, initial, offset: 50, limit: 50 }, request);
    expect(request.mock.calls[0]).toEqual([
      "/api/v1/artist/list",
      { type: 1, area: 7, initial: expected, offset: 50, limit: 50, total: true },
      expect.objectContaining({ crypto: "weapi" }),
    ]);
  });

  it("新歌速递与新碟上架透传地区和分页参数", async () => {
    await topSong({ type: 7 }, request);
    await albumNew({ area: "JP", offset: 50, limit: 50 }, request);
    expect(request.mock.calls[0]).toEqual([
      "/api/v1/discovery/new/songs",
      { areaId: 7, total: true },
      expect.objectContaining({ crypto: "weapi" }),
    ]);
    expect(request.mock.calls[1]).toEqual([
      "/api/album/new",
      { area: "JP", offset: 50, limit: 50, total: true },
      expect.objectContaining({ crypto: "weapi" }),
    ]);
  });
});
