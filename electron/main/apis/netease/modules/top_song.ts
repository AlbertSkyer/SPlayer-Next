/**
 * 新歌速递（无需登录）
 *
 * params:
 * - type 地区类型（0:全部 7:华语 96:欧美 8:日本 16:韩国）
 *
 * 响应：`{ code, data: NeteaseSong[] }`
 */

import { createOption } from "../core/option";
import type { NeteaseModule } from "../core/types";

const topSong: NeteaseModule = (query, request) => {
  const data = {
    areaId: query.type ?? 0,
    total: true,
  };
  return request("/api/v1/discovery/new/songs", data, createOption(query, "weapi"));
};

export default topSong;
