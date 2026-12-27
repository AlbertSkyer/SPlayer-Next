/**
 * 精品歌单标签列表（无需登录）
 *
 * 响应：`{ code, tags: [{ id, name, type, category, hot }] }`
 */

import { createOption } from "../core/option";
import type { NeteaseModule } from "../core/types";

const playlistHighqualityTags: NeteaseModule = (query, request) =>
  request("/api/playlist/highquality/tags", {}, createOption(query, "weapi"));

export default playlistHighqualityTags;
