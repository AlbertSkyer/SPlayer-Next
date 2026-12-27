/**
 * 所有榜单内容摘要（无需登录）
 *
 * 响应：`{ code, list: [{ id, name, coverImgUrl, updateFrequency, ToplistType?, tracks }] }`
 */

import { createOption } from "../core/option";
import type { NeteaseModule } from "../core/types";

const toplistDetail: NeteaseModule = (query, request) =>
  request("/api/toplist/detail", {}, createOption(query, "weapi"));

export default toplistDetail;
