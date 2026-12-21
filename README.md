# 谁在游北京？

**范淼 · 数据新闻作品**

[阅读交互报道](https://master-fanmiao.github.io/beijing-inbound-tourism/)　[查看作品说明（PDF）](docs/methods.pdf)

2015 年至 2024 年间，美国九次位列北京单列外国客源国年度首位。2025 年，俄罗斯以 50.49 万人次超过美国。2026 年前十个月，来自俄罗斯的客流同比增加 49.02 万人次，占北京市入境游客净增量的 33.6%。

## 统计时段

- 2015—2025 年各用全年 1—12 月累计，2026 年只用 1—10 月实际数据。2026 年同比的基期为 2025 年 1—10 月。
- 2024 年起增加入境一日游。折线在口径变化处断开，2026 年未满全年，单独以空心点展示。
- 早期 1—2 月为合报。热力图将两个月合并显示，计算单月峰值时不参与比较。详细处理、2021 年原表差异与 2024 年统一口径见[数据说明](data/README.md)。
- “全年展望”单独试算 2026 年 11—12 月的情景。所有实际数据图均不纳入任何预测值。

## 数据和可复核材料

| 材料 | 内容 |
| --- | --- |
| [原始数据集（Excel）](submission/01_北京入境旅游原始数据集.xlsx) | 月份核对、132 期原表、5,280 条原始记录、网址及附文 |
| [清洗数据集（Excel）](submission/02_北京入境旅游清洗数据集.xlsx) | 年度实绩、5,320 条清洗记录、同比与贡献、差额复核和独立估算 |
| [网页原件](data/raw/pages.zip) 与 [采集索引](data/raw/manifest.json) | 北京市文化和旅游局的 12 个目录页与 132 份报表、采集时间和校验值 |
| [图表数据](data/tourism.json) 与 [CSV 表格](data/csv) | 年度、同期、分月和不同层级的客源记录 |
| [采集与处理代码](scripts) | 采集、清洗、导出与离线网页数据打包 |
| [图片署名与使用许可](assets/photos/credits.json) | 每张实拍原图的作者、日期、原作页面、授权版本和许可网址 |

## 在本地查看与复核

下载并解压整个项目，双击 `index.html` 即可浏览。图表、字体、图片和地图均随项目提供。使用 Python 3.10 以上版本可在项目根目录执行以下命令，按原始网页存档复算网站数据。

```sh
python -m pip install beautifulsoup4
python scripts/clean.py
python scripts/export_csv.py
python scripts/build_site.py
```

重新抓取需要系统提供 curl。请先在项目副本中运行 `python scripts/crawl.py --refresh`，再执行上面的数据处理脚本。网站会轮换链接，请以本次存档为准。

## 出处与使用许可

[北京市文化和旅游局](https://whlyj.beijing.gov.cn/zwgk/zxgs/tjxx/)发布统计数据。页面中每张历史照片下的摄影者姓名链接至原作。图片文件未改动，仅随版面裁切显示，版权归各作者。封面为 OpenAI 工具生成的[装饰插画](docs/cover-prompt.txt)。

| 作品 | 摄影者 | 许可 |
| --- | --- |
| [The Forbidden City - View from Coal Hill](https://commons.wikimedia.org/wiki/File:The_Forbidden_City_-_View_from_Coal_Hill.jpg) | Pixelflake | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [Tourists at the Temple of Heaven in Beijing](https://commons.wikimedia.org/wiki/File:Tourists_at_the_Temple_of_Heaven_in_Beijing.jpg) | FormalDude | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [A Beijing Street](https://commons.wikimedia.org/wiki/File:A_Beijing_Street.jpg) | Jorge Lascar | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |
| [The Great Wall of China - Badaling](https://commons.wikimedia.org/wiki/File:The_Great_Wall_of_China_-_Badaling.jpg) | Doyleconan | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Guomao Skyline](https://commons.wikimedia.org/wiki/File:Guomao_Skyline.jpg) | 郭友柏 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

底图使用 [Natural Earth 4.1.0](https://github.com/topojson/world-atlas) 海岸线，国别定位用 [Google Public Data](https://developers.google.com/public-data/docs/canonical/countries_csv) 的参考坐标。图表使用 [D3.js](assets/vendor/D3-LICENSE.txt)。[马善政毛笔楷体](assets/fonts/MaShan-OFL.txt)及[思源宋体](assets/fonts/SourceHanSerif-OFL.txt)均为网页字形子集。制作过程使用 Codex 辅助编程、数据复核及文字整理。
