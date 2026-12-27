/**
 * 分类歌单列表（网友精选碟，无需登录）
 *
 * params:
 * - cat    歌单分类，默认 "全部"
 * - order  排序："hot" | "new"，默认 "hot"
 * - limit  返回数量，默认 50
 * - offset 偏移量，默认 0
 *
 * 响应：`{ code, playlists, total, more, cat }`
 */

import { createOption } from "../core/option";
import type { NeteaseModule } from "../core/types";

const topPlaylist: NeteaseModule = (query, request) => {
  const data = {
    cat: query.cat || "全部",
    order: query.order || "hot",
    limit: query.limit ?? 50,
    offset: query.offset ?? 0,
    total: true,
  };
  return request("/api/playlist/list", data, createOption(query, "weapi"));
};

export default topPlaylist;
