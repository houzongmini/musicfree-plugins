// MusicFree 网易云音乐插件，使用巡回寺网易云点歌接口。
// axios 由 MusicFree 提供。
const axios = require("axios");
const API_URL = "https://api.xunhuisi.store/API/NetEaseMusic/Song.php";

async function requestApi(params) {
  const response = await axios.get(API_URL, {
    params: Object.assign({ type: "json" }, params),
    timeout: 9000,
  });
  const result = response.data;
  if (!result || Number(result.code) !== 200) {
    throw new Error("网易云音乐接口请求失败：" + ((result && result.msg) || "未知错误"));
  }
  return result;
}

async function getSongDetails(musicItem, quality) {
  if (!musicItem || !musicItem.id) throw new Error("缺少歌曲 ID");
  return requestApi({ id: musicItem.id, quality: quality || "high" });
}

module.exports = {
  platform: "网易云音乐",
  version: "0.0.1",
  supportedSearchType: ["music"],
  cacheControl: "no-cache",

  async search(query, page, type) {
    // 接口只能返回前 30 条搜索结果，不支持分页。
    if ((type && type !== "music") || page > 1 || typeof query !== "string" || !query.trim()) {
      return { isEnd: true, data: [] };
    }
    const result = await requestApi({ name: query.trim(), list: 30 });
    if (!Array.isArray(result.data)) throw new Error("网易云音乐搜索结果格式不正确");
    return {
      isEnd: true,
      data: result.data.filter(function (song) {
        return song && song.id && song.name;
      }).map(function (song) {
        return { id: String(song.id), title: song.name, artist: song.singer || "未知歌手" };
      }),
    };
  },

  async getMediaSource(musicItem, quality) {
    if (quality && quality !== "standard" && quality !== "high") return null;
    const result = await getSongDetails(musicItem, quality || "high");
    if (typeof result.music_url !== "string" || !/^https?:\/\//i.test(result.music_url)) {
      throw new Error("网易云音乐接口没有返回有效的播放地址");
    }
    return { url: result.music_url };
  },

  async getLyric(musicItem) {
    const result = await getSongDetails(musicItem);
    if (!result.lyric && !result.trans) return null;
    return { rawLrc: result.lyric || "", translation: result.trans || "" };
  },
};
