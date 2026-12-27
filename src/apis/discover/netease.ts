import type { Track } from "@shared/types/player";
import type { CoverItem } from "@/types/artist";
import type { NeteaseSong } from "@shared/types/platform/netease";
import { netease as neteaseApi } from "@/apis/netease";
import { songsToTracks, toAlbum, toArtist, toPlaylist, withPicSize } from "@/utils/format/netease";
import { albumToCoverItem, artistToCoverItem, playlistToCoverItem } from "@/utils/format/coverItem";

/** 歌单单个分类 */
export interface PlaylistCategory {
  name: string;
  category: number;
  hot: boolean;
  resourceCount?: number;
}

/** 歌单分类与精品标签集合 */
export interface PlaylistCategoryData {
  categories: Record<string, string>;
  cats: PlaylistCategory[];
  hqTags: string[];
}

/** 发现歌单分页响应 */
export interface DiscoverPlaylistPage {
  items: CoverItem[];
  total: number;
  more: boolean;
  lasttime?: number;
}

/** 官方榜前三首摘要 */
export interface ToplistTrackPreview {
  first: string;
  second: string;
}

/** 官方榜卡片 */
export interface OfficialToplistItem {
  id: string;
  name: string;
  cover?: string;
  updateFrequency?: string;
  tracks: ToplistTrackPreview[];
}

/** 排行榜分组数据 */
export interface DiscoverToplists {
  official: OfficialToplistItem[];
  selected: CoverItem[];
}

/** 发现歌手分页响应 */
export interface DiscoverArtistPage {
  items: CoverItem[];
  more: boolean;
}

/** 新碟上架地区代码 */
export type DiscoverNewAlbumArea = "ALL" | "ZH" | "EA" | "KR" | "JP";

/** 新歌速递地区代码 */
export type DiscoverNewSongArea = 0 | 7 | 96 | 16 | 8;

/** 新碟上架分页响应 */
export interface DiscoverAlbumPage {
  items: CoverItem[];
  total: number;
  hasMore: boolean;
}

interface RawPlaylistItem {
  id: number | string;
  name: string;
  coverImgUrl?: string;
  description?: string;
  trackCount?: number;
  updateTime?: number;
  copywriter?: string;
  creator?: { nickname?: string };
}

interface RawToplistItem extends RawPlaylistItem {
  ToplistType?: string;
  updateFrequency?: string;
  tracks?: ToplistTrackPreview[];
}

const toDiscoverPlaylistCover = (raw: RawPlaylistItem): CoverItem => {
  const base = playlistToCoverItem(toPlaylist(raw));
  return {
    ...base,
    subtitle: raw.creator?.nickname || raw.copywriter || undefined,
  };
};

/** 归一化分类名：空值统一回退到接口所需的 "全部" */
const normalizePlaylistCat = (cat?: string): string => {
  const trimmed = cat?.trim();
  return !trimmed || trimmed === "全部歌单" ? "全部" : trimmed;
};

/**
 * 获取歌单分类与精品歌单标签
 */
export const fetchPlaylistCategories = async (): Promise<PlaylistCategoryData> => {
  const [catRes, hqRes] = await Promise.allSettled([
    neteaseApi.playlist_catlist<{
      categories?: Record<string, string>;
      sub?: { name?: string; category?: number; hot?: boolean; resourceCount?: number }[];
    }>(),
    neteaseApi.playlist_highquality_tags<{
      tags?: { name?: string }[];
    }>(),
  ]);

  const categories =
    catRes.status === "fulfilled" && catRes.value?.categories ? catRes.value.categories : {};
  const cats: PlaylistCategory[] =
    catRes.status === "fulfilled" && Array.isArray(catRes.value?.sub)
      ? catRes.value.sub
          .filter((item): item is Required<Pick<typeof item, "name">> & typeof item => !!item.name)
          .map((item) => ({
            name: item.name,
            category: Number(item.category ?? 0),
            hot: Boolean(item.hot),
            resourceCount: item.resourceCount,
          }))
      : [];

  const hqTags: string[] =
    hqRes.status === "fulfilled" && Array.isArray(hqRes.value?.tags)
      ? hqRes.value.tags.map((tag) => tag.name).filter((name): name is string => Boolean(name))
      : [];

  return { categories, cats, hqTags };
};

/**
 * 获取发现页歌单列表（支持推荐 / 精品模式与分页）
 */
export const fetchDiscoverPlaylists = async (options: {
  cat?: string;
  hq?: boolean;
  limit?: number;
  offset?: number;
  before?: number;
}): Promise<DiscoverPlaylistPage> => {
  const cat = normalizePlaylistCat(options.cat);
  const limit = options.limit ?? 50;

  if (options.hq) {
    const body = await neteaseApi.top_playlist_highquality<{
      playlists?: RawPlaylistItem[];
      total?: number;
      more?: boolean;
      lasttime?: number;
    }>({
      cat,
      limit,
      before: options.before ?? 0,
    });
    const list = body?.playlists ?? [];
    const lasttime = body?.lasttime ?? list[list.length - 1]?.updateTime;
    return {
      items: list.map(toDiscoverPlaylistCover),
      total: body?.total ?? list.length,
      more: Boolean(body?.more),
      lasttime,
    };
  }

  const offset = options.offset ?? 0;
  const body = await neteaseApi.top_playlist<{
    playlists?: RawPlaylistItem[];
    total?: number;
    more?: boolean;
  }>({
    cat,
    limit,
    offset,
  });
  const list = body?.playlists ?? [];
  const total = body?.total ?? list.length;
  return {
    items: list.map(toDiscoverPlaylistCover),
    total,
    more: body?.more !== undefined ? Boolean(body.more) : offset + list.length < total,
  };
};

/**
 * 获取排行榜详情（拆分官方榜与精选榜）
 */
export const fetchDiscoverToplists = async (): Promise<DiscoverToplists> => {
  const body = await neteaseApi.toplist_detail<{ list?: RawToplistItem[] }>();
  const list = body?.list ?? [];
  const official: OfficialToplistItem[] = [];
  const selected: CoverItem[] = [];

  for (const raw of list) {
    if (raw.ToplistType) {
      official.push({
        id: String(raw.id),
        name: raw.name,
        cover: withPicSize(raw.coverImgUrl),
        updateFrequency: raw.updateFrequency || undefined,
        tracks: Array.isArray(raw.tracks) ? raw.tracks.slice(0, 3) : [],
      });
    } else {
      selected.push({
        id: String(raw.id),
        title: raw.name,
        cover: withPicSize(raw.coverImgUrl),
        subtitle: raw.updateFrequency || undefined,
        trackCount: raw.trackCount ?? 0,
      });
    }
  }

  return { official, selected };
};

/**
 * 获取分类歌手列表
 */
export const fetchDiscoverArtists = async (options: {
  type?: number;
  area?: number;
  initial?: number | string;
  offset?: number;
  limit?: number;
}): Promise<DiscoverArtistPage> => {
  const body = await neteaseApi.artist_list<{
    artists?: unknown[];
    more?: boolean;
  }>({
    type: options.type ?? -1,
    area: options.area ?? -1,
    initial: options.initial ?? -1,
    offset: options.offset ?? 0,
    limit: options.limit ?? 50,
  });
  const list = body?.artists ?? [];
  return {
    items: list.map((raw) => artistToCoverItem(toArtist(raw))),
    more: Boolean(body?.more),
  };
};

/**
 * 获取新碟上架列表
 */
export const fetchDiscoverNewAlbums = async (options: {
  area?: DiscoverNewAlbumArea;
  offset?: number;
  limit?: number;
}): Promise<DiscoverAlbumPage> => {
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;
  const body = await neteaseApi.album_new<{
    albums?: unknown[];
    total?: number;
  }>({
    area: options.area ?? "ALL",
    limit,
    offset,
  });
  const list = body?.albums ?? [];
  const total = body?.total ?? list.length;
  return {
    items: list.map((raw) => albumToCoverItem(toAlbum(raw))),
    total,
    hasMore: offset + list.length < total,
  };
};

/**
 * 获取新歌速递列表
 */
export const fetchDiscoverNewSongs = async (area: DiscoverNewSongArea = 0): Promise<Track[]> => {
  const body = await neteaseApi.top_song<{ data?: NeteaseSong[] }>({ type: area });
  return songsToTracks(body?.data);
};
