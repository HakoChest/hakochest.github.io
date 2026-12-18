# 使用实例：OsynicDownloader

[osynic_downloader](https://github.com/Osynicite/osynic_downloader) 是基于 [Vielpork](https://github.com/Islatri/vielpork) 的 osu! 谱面集下载工具与 TUI 应用，支持两种输入格式和并发下载。

![osynic_downloader.gif](https://s2.loli.net/2025/03/10/hasqOmgctyG4TWd.gif)

可以搭配 [osynic_serializer](https://github.com/Osynicite/osynic_serializer) 序列化 osu! 谱面数据。

![osynic_serializer.gif](https://s2.loli.net/2025/03/10/cwsgFnTEa76xiWQ.gif)

## 功能

- **双模式输入**：支持 osu! 谱面集 ID 列表和 Osynic 序列化后的 JSON。
- **下载源**：支持 OsuDirect、OsuApiV2、SayoApi 与 ChimuApi。
- **并发下载**：默认 4 线程；请遵守各镜像站的并发限制。
- **输出路径**：自动创建目录，可用 `--output` 指定保存路径。
- **终端进度**：使用 TUI 显示下载进度。
- **断点续传**：中断后重新运行可继续下载。

## 安装

### 从 crates.io 安装

```bash
cargo install osynic_downloader
```

### 从源码构建

```bash
git clone https://github.com/osynicite/osynic_downloader
cd osynic_downloader
cargo build --release
```

## 快速开始

### 基本使用

```bash
# 原生模式（ID列表）
osynic-dl --beatmapsets json/sets.json -o ./osu_maps -c 8

# Osynic模式（歌曲元数据）
osynic-dl --osynic-songs json/songs.json --output ./music
```

### 输入 JSON 示例

**sets.json**（Beatmapsets模式）:

```json
{
    "beatmapset_ids": ["114514", "1919810", "1538879"]
}
```

**songs.json**（Songs模式）（Osynic）:

```json
[
  {
    "song_id": 1985060,
    "artist_name": "ヒトリエ",
    "mapper_name": "flake",
    "song_name": "日常と地球の額縁 (wowaka x 初音ミク Edit)",
    "no_video": false
  },
    {
    "song_id": 1997071,
    "artist_name": "ナブナ",
    "mapper_name": "Ryuusei Aika",
    "song_name": "始発とカフカ",
    "no_video": false
  }
]
```

## 命令行参数

| 参数           | 简写 | 默认值      | 说明                                 |
| -------------- | ---- | ----------- | ------------------------------------ |
| --beatmapsets  | -b   | -           | 原生模式JSON文件路径                 |
| --osynic-songs | -n   | -           | Osynic模式JSON文件路径               |
| --source       | -s   | SayoApi     | osu!谱面下载源                       |
| --username     | -u   | -           | osu!账号（仅OsuDirect/OsuApiV2需要） |
| --password     | -p   | -           | osu!密码（仅OsuDirect/OsuApiV2需要） |
| --output       | -o   | beatmapsets | 下载目录（自动创建）                 |
| --concurrency  | -c   | 4           | 下载并发数（1-16）                   |
| --help         | -h   | -           | 显示帮助信息                         |

## 下载源

1. **OsuDirect**：osu!官方谱面下载源（需osu账号密码，做URL传参）
2. **OsuApiV2**: osu!lazer的谱面下载源（需osu账号密码，做Basic认证）
3. **SayoApi**（默认）：Sayobot谱面下载源（无需登录）
4. **ChimuApi**：Chimu.moe谱面下载源（无需登录）

## 注意事项

1. 视频下载适配（no_video）暂未实现，相关选项会被忽略
2. 下载文件命名遵循`{{filename}}`命名规则
3. 使用`Ctrl+C`中断下载进程后，可重新运行恢复下载
## 许可证

osynic_downloader 使用 [MIT License](https://github.com/Osynicite/osynic_downloader/blob/master/LICENSE)。使用 osu! 相关资源时请遵守 [osu! 社区准则](https://osu.ppy.sh/wiki/zh/Legal)。
