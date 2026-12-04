'use strict';

const PLATFORMS = Object.freeze({
  bilibili: {
    name: 'B 站', folderPattern: /^(?:B\s*站|bilibili|哔哩哔哩)$/i,
    readMode: 'public',
    studio: 'https://member.bilibili.com/platform/upload/video/frame',
    dashboard: 'https://member.bilibili.com/platform/data-up',
  },
  douyin: {
    name: '抖音', folderPattern: /^(?:抖音|douyin)$/i,
    readMode: 'manual',
    studio: 'https://creator.douyin.com/creator-micro/content/upload',
    dashboard: 'https://creator.douyin.com/creator-micro/data/stats/overview',
  },
  youtube: {
    name: 'YouTube', folderPattern: /^YouTube$/i,
    readMode: 'public',
    studio: 'https://studio.youtube.com/', dashboard: 'https://studio.youtube.com/',
  },
  x: {
    name: 'X', folderPattern: /^(?:X|Twitter)$/i,
    readMode: 'public',
    studio: 'https://x.com/compose/post', dashboard: 'https://x.com/',
  },
  xiaohongshu: {
    name: '小红书', folderPattern: /^(?:小红书|xiaohongshu|rednote|xhs)$/i,
    readMode: 'manual',
    studio: 'https://creator.xiaohongshu.com/publish/publish', dashboard: 'https://creator.xiaohongshu.com/',
  },
});
Object.values(PLATFORMS).forEach(Object.freeze);
const PLATFORM_IDS = Object.freeze(Object.keys(PLATFORMS));
const MONITOR_PLATFORM_IDS = Object.freeze(PLATFORM_IDS.filter(id => PLATFORMS[id].readMode === 'public'));

module.exports = { PLATFORMS, PLATFORM_IDS, MONITOR_PLATFORM_IDS };
