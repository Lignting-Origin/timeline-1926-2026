# 编辑稿存档

`raw/<year>.json` 是年份卷的编辑稿，按 `src/data/events/<year>.json` 的编译前结构保存，进入版本管理以免丢失。新增年份先写在这里，经 `node scripts/check-raw.mjs` 校验，再由图片流水线和编译脚本生成正式卷。

现状说明：图像下载依赖 Wikimedia Commons，本工作区当前无法联网访问；编辑稿中的 `wikiTitle`、`imageQuery`、`imageAlt` 是待配图检索线索，未核验授权前不进入 `src/data/events/`。
