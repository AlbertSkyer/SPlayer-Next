/**
 * 歌单分类列表（无需登录）
 *
 * 响应：`{ code, all, sub: [...], categories: Record<string, string> }`
 */

import { createOption } from "../core/option";
import type { NeteaseModule } from "../core/types";

const playlistCatlist: NeteaseModule = (query, request) =>
  request("/api/playlist/catalogue", {}, createOption(query, "weapi"));

export default playlistCatlist;
