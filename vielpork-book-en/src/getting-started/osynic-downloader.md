# Usage Example: OsynicDownloader

[osynic_downloader](https://github.com/Osynicite/osynic_downloader) is an osu! beatmapset downloader and TUI application based on [Vielpork](https://github.com/Islatri/vielpork). It supports two input formats and concurrent downloads.

![osynic_downloader.gif](https://s2.loli.net/2025/03/10/hasqOmgctyG4TWd.gif)

It can be used with [osynic_serializer](https://github.com/Osynicite/osynic_serializer) to serialize osu! beatmap data.

![osynic_serializer.gif](https://s2.loli.net/2025/03/10/cwsgFnTEa76xiWQ.gif)

## Features

- **Two input formats**: osu! beatmapset ID lists and JSON produced by Osynic serialization.
- **Download sources**: OsuDirect, OsuApiV2, SayoApi, and ChimuApi.
- **Concurrency**: Four threads by default; respect each mirror's concurrency limits.
- **Output path**: Automatically create directories and use `--output` to choose the destination.
- **Terminal progress**: Show download progress in a TUI.
- **Resume**: Rerun after an interruption to continue the download.

## Installation

### Install from crates.io

```bash
cargo install osynic_downloader
```

### Build from source

```bash
git clone https://github.com/osynicite/osynic_downloader
cd osynic_downloader
cargo build --release
```

## Quick Start

### Basic usage

```bash
# Native mode (ID list)
osynic-dl --beatmapsets json/sets.json -o ./osu_maps -c 8
# Osynic mode (song metadata)
osynic-dl --osynic-songs json/songs.json --output ./music
```

### Input JSON examples

**sets.json** (native mode):

```json
{
    "beatmapset_ids": ["114514", "1919810", "1538879"]
}
```

**songs.json** (Osynic mode):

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

## Command Line Options

| Option         | Short | Default     | Description                    |
| -------------- | ----- | ----------- | ------------------------------ |
| --beatmapsets  | -b    | -           | Path to native mode JSON file  |
| --osynic-songs | -n    | -           | Path to Osynic mode JSON file  |
| --source       | -s    | SayoApi     | osu! beatmap download source   |
| --username     | -u    | -           | osu! account (only for OsuDirect/OsuApiV2) |
| --password     | -p    | -           | osu! password (only for OsuDirect/OsuApiV2) |
| --output       | -o    | beatmapsets | Download directory (auto-created) |
| --concurrency  | -c    | 4           | Download concurrency (1-16)    |
| --help         | -h    | -           | Display help information        |

## Download Sources

1. **OsuDirect**: Official osu! beatmap download source (osu username and password required)
2. **OsuApiV2**: osu!lazer beatmap download source (osu username and password required, Basic authentication)
3. **SayoApi** (default): Sayobot beatmap download source (no login required)
4. **ChimuApi**: Chimu.moe beatmap download source (no login required)

## Notes

1. Video download adaptation (no_video) is not yet implemented, and related options will be ignored
2. Download file naming follows the `{{filename}}` naming rule
3. Interrupting the download process with `Ctrl+C` and then rerunning will resume the download
## License

osynic_downloader is licensed under the [MIT License](https://github.com/Osynicite/osynic_downloader/blob/master/LICENSE). When using osu! resources, follow the [osu! community guidelines](https://osu.ppy.sh/wiki/zh/Legal).
