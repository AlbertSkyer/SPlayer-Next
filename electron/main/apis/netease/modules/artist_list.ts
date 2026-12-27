/**
 * 歌手分类列表（无需登录）
 *
 * params:
 * - type    歌手类型（-1:全部 1:男歌手 2:女歌手 3:乐队）
 * - area    地区（-1:全部 7:华语 96:欧美 8:日本 16:韩国 0:其他）
 * - initial 首字母索引（-1:热门 A-Z:字母 0:#）
 * - offset  偏移量，默认 0
 * - limit   返回数量，默认 50
 *
 * 响应：`{ code, artists, more }`
 */

import { createOption } from "../core/option";
import type { NeteaseModule } from "../core/types";

const normalizeInitial = (value: unknown): number => {
  if (value === undefined || value === null || value === "") return -1;
  const str = String(value).trim();
  if (str === "-1" || str === "0") return Number(str);
  if (/^[a-zA-Z]$/.test(str)) return str.toUpperCase().charCodeAt(0);
  const num = Number(str);
  return Number.isFinite(num) ? num : -1;
};

const artistList: NeteaseModule = (query, request) => {
  const data = {
    initial: normalizeInitial(query.initial),
    offset: query.offset ?? 0,
    limit: query.limit ?? 50,
    total: true,
    type: query.type ?? -1,
    area: query.area ?? -1,
  };
  return request("/api/v1/artist/list", data, createOption(query, "weapi"));
};

export default artistList;
