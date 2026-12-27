/**
 * 精品歌单列表（无需登录）
 *
 * params:
 * - cat    歌单分类，默认 "全部"
 * - limit  返回数量，默认 50
 * - before 分页游标（上一页最后一条歌单的 updateTime），默认 0
 *
 * 响应：`{ code, playlists, total, more, lasttime }`
 */

import { createOption } from "../core/option";
import type { NeteaseModule } from "../core/types";

const topPlaylistHighquality: NeteaseModule = (query, request) => {
  const data = {
    cat: query.cat || "全部",
    limit: query.limit ?? 50,
    lasttime: query.before ?? 0,
    total: true,
  };
  return request("/api/playlist/highquality/list", data, createOption(query, "weapi"));
};

export default topPlaylistHighquality;
