# 营地彩蛋

彩蛋以桌面体验为主，保持 Astro 静态输出，仅给必要交互加载页面脚本。

- 相册页的游戏摄影陈列柜由 `src/site.config.ts` 的 `albums.gamePhotography` 明确指定相册 slug、游戏名与文案，不按关键词猜测分类。相册仍保留原有公开地址；添加新游戏相册时在这里增加一项即可。主图优先使用相册封面，高清图加载时保留缩略图底图。
- 404 保持真实 HTTP 404 和 noindex，提供回到营地、归档和关键词搜索入口。
- 相册列表与详情均分别标注拍摄和发布时间。拍摄区间只来自照片元数据，缺失时显示“时间未记录”；没有发布时间时独立标注更新时间。日期按 Asia/Shanghai 展示。
- 搜索高亮以文本节点和 `<mark>` 渲染，不拼接 HTML；保留原始文字，支持多关键词、大小写、全半角与 Unicode 组合字符。

验证：`pnpm validate`；静态预览运行后执行 `pnpm verify:paths` 与 `pnpm verify:browser`。新增彩蛋回归在 `scripts/verify-camp.mjs`，已接入 `verify:browser`。可用 `BASE_URL` 指向独立预览端口。
