// MusicFree 插件：使用巡回寺 QQ Music HD 接口。
// axios 由 MusicFree 提供，无需安装额外依赖。
const axios = require("axios");
const API_URL = "https://api.xunhuisi.store/API/QQMusic/Song.php";

async function requestApi(params) {
  const response = await axios.get(API_URL, {
    params: Object.assign({ type: "json" }, params),
    timeout: 9000,
  });
  const result = response.data;
  if (!result || Number(result.code) !== 200) {
    throw new Error("QQ 音乐接口请求失败：" + ((result && result.msg) || "未知错误"));
  }
  return result;
}

async function getSongDetails(musicItem, quality) {
  if (!musicItem || !musicItem.id) {
    throw new Error("缺少歌曲 ID");
  }
  return requestApi({ id: musicItem.id, quality: quality || "high" });
}

module.exports = {
  platform: "QQ 音乐",
  version: "0.0.1",
  supportedSearchType: ["music"],
  cacheControl: "no-cache",

  async search(query, page, type) {
    if ((type && type !== "music") || typeof query !== "string" || !query.trim()) {
      return { isEnd: true, data: [] };
    }
    const pageNumber = Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
    const pageSize = 20;
    const response = await axios.get("https://c.y.qq.com/soso/fcgi-bin/client_search_cp", {
      params: { p: pageNumber, n: pageSize, w: query.trim(), format: "json", t: 0 },
      headers: {
        "User-Agent": "Mozilla/5.0",
        Referer: "https://y.qq.com/",
      },
      timeout: 9000,
    });
    const result = response.data;
    if (!result || Number(result.code) !== 0) {
      throw new Error("QQ 音乐搜索失败：" + ((result && result.message) || "未知错误"));
    }
    const songs = result.data && result.data.song;
    if (!songs || !Array.isArray(songs.list)) {
      throw new Error("QQ 音乐接口返回的搜索结果格式不正确");
    }
    const total = Number(songs.totalnum);
    return {
      isEnd: songs.list.length < pageSize ||
        (songs.totalnum != null && Number.isFinite(total) && pageNumber * pageSize >= total),
      data: songs.list.filter(function (song) {
        return song && song.songmid && song.songname;
      }).map(function (song) {
        const singers = Array.isArray(song.singer) ? song.singer.map(function (singer) {
          return singer.name;
        }).filter(Boolean).join(", ") : "";
        return {
          id: String(song.songmid),
          title: song.songname,
          artist: singers || "未知歌手",
          album: song.albumname || "",
          artwork: song.albummid ?
            "https://y.gtimg.cn/music/photo_new/T002R300x300M000" + song.albummid + ".jpg" : "",
          duration: Number(song.interval) || 0,
        };
      }),
    };
  },

  async getMediaSource(musicItem, quality) {
    // 仅使用已验证的 M4A 档位；无损地址未确认可播放。
    if (quality && quality !== "standard" && quality !== "high") return null;
    const result = await getSongDetails(musicItem, quality || "high");
    if (typeof result.music_url !== "string" || !/^https?:\/\//i.test(result.music_url)) {
      throw new Error("QQ 音乐接口没有返回有效的播放地址");
    }
    return { url: result.music_url };
  },

  async getLyric(musicItem) {
    const result = await getSongDetails(musicItem);
    if (!result.lyric && !result.trans) return null;
    return { rawLrc: result.lyric || "", translation: result.trans || "" };
  },
};
