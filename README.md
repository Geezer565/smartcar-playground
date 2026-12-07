# SmartCar Playground · 智能车实验场

**[▶ 打开实验场](https://geezer565.github.io/smartcar-playground/)**　·　[Try it in English](https://geezer565.github.io/smartcar-playground/#en)　·　[小车如何做决定](https://github.com/Geezer565/smartcar-modular-kit)

画一道墙，小车会从哪边绕？把车速调高，它还能顺利过弯吗？

用鼠标或手指改地图，直接在浏览器里试。无需登录或安装。首次打开会下载约 13 MB 的运行文件，加载时就可以编辑地图。地图和行驶计算留在当前页面，刷新会重置。

[![从起点到终点的浏览器运行录像，砖红点标出测到的障碍](drive.gif)](https://geezer565.github.io/smartcar-playground/)

上图录自浏览器中的一次模拟。点图进入实验场，可以改动地图，让规划与控制代码重新计算。[查看带仪表的截图](preview.png)

## 试一圈

1. **先看过弯。** 默认是「折返弯」。在车头接近第一道墙时暂停，点「单步」。每点一次，控制程序推进 0.05 秒。深色圆环标出正在跟踪的目标，砖红点标出这一步模拟雷达测到的障碍。
2. **自己出题。** 换到「空白」，选「起点」或「终点」后点击地图。拖动画墙，松手就能看到新路线。画错了可以擦除或撤销。
3. **换个速度。** 保持地图不变，分别试 0.30 和 0.60 m/s。观察小车在同一个弯道的速度，以及它能否到达终点。

**巡航速度**会影响行驶和停车。**1×、2×、4×**只改变观看速度。修改地图或巡航速度会回到起点。暂停可以继续，急停会结束当前行驶。手机上的地图选择和车速设置位于行驶按钮下方。

## 怎么看结果

| 画面或提示 | 含义和下一步 |
| --- | --- |
| 斜纹 | 给边界和障碍预留的空间。把起终点放在斜纹外 |
| 前方测距 | 正前方左右 45° 内的最短模拟扫描距离。量程为 3 米 |
| 转弯快慢 | 每秒车头转过的指令角度。正值向左，负值向右，暂停时保留上一条指令 |
| 路线不通 | 试着擦开一条至少 5 格宽的直通道 |
| 保护停车 | 小车靠障碍太近。降低车速，或把弯道画宽 |
| 到达终点 | 小车中心距离终点不超过 12 厘米，速度归零 |

默认折返弯在 0.45 m/s 下行驶约 **13.47 米**，模拟用时 **32.1 秒**。页面上的「距终点」是直线距离，绕路时可能暂时增加。

## 项目之间怎么连接

| 仓库 | 作用 |
| --- | --- |
| 本仓库 | 地图编辑、行驶画面和操作面板 |
| [SmartCar Kit](https://github.com/Geezer565/smartcar-modular-kit) | 提供网页实际运行的路线规划、跟踪、停车判断和模拟测距 |
| [ImgRadarNet](https://github.com/Geezer565/ImgRadarNet) | 延伸阅读，展示图像与雷达如何共同参与预测。网页没有调用这个模型 |

小车从已知地图出发。每步在地图上模拟 36 个方向的测距，规划、跟踪和停车判断均在浏览器运行。车身图标经过放大，实际碰撞检查使用半径 0.16 米的圆。实车接入需要车体尺寸、里程计和真实传感器数据，见[硬件接入说明](https://github.com/Geezer565/smartcar-modular-kit/blob/main/docs/hardware.md)。

## 本地运行与修改

需要 Git、Python 3.11+ 和 Node.js 22。Windows PowerShell 如果限制运行 npm 脚本，可用 `npm.cmd`。

```bash
git clone --recurse-submodules https://github.com/Geezer565/smartcar-playground.git
cd smartcar-playground
npm ci --ignore-scripts
python check.py
python build.py
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

打开 [本机页面](http://127.0.0.1:8000/)。已下载仓库但 `core` 为空时，运行 `git submodule update --init`。

- [web](web) 包含界面、绘图和浏览器后台任务。
- [bridge.py](bridge.py) 把地图和操作交给 [core](https://github.com/Geezer565/smartcar-modular-kit/tree/933a06c1765643814e9a2459e1711bed732118e7)，逐步返回车的位置和速度。核心版本固定，更新需显式调整引用。
- [build.py](build.py) 将核心代码与 Pyodide 一起放进静态网站。访客无需另连软件包下载站。
- [check.py](check.py) 检查三个示例、无效地图和急停。通过后由 [GitHub Pages](.github/workflows/pages.yml) 发布。

本项目使用 AI 辅助开发，采用 [MIT 许可](LICENSE)。浏览器运行环境的来源与许可另见 [软件说明](NOTICE.md)。
