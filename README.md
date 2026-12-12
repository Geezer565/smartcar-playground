# SmartCar Playground · 智能车仿真实验场

**[打开三维仿真](https://geezer565.github.io/smartcar-playground/)**　·　[English UI](https://geezer565.github.io/smartcar-playground/#en)　·　[SmartCar Kit](https://github.com/Geezer565/smartcar-modular-kit)

浏览器内运行的智能车路径跟踪实验。支持三维全景、跟车和车载视角，可在同一场地比较不同参数下的行驶轨迹、用时和偏差。

[![折返弯模拟，录自浏览器内运行的三个视角](drive.gif)](https://geezer565.github.io/smartcar-playground/)

## 复现实验 · 指令延迟

1. 选择「折返弯」并恢复默认参数，开启「模拟底盘响应」。巡航速度为 0.45 m/s，指令延迟为 50 ms。
2. 点击「开始行驶」，到达终点后在「调参对比」中选择「设为基准」。
3. 只将指令延迟改为 300 ms，再次运行。对比两条轨迹和偏差曲线，使用「导出 CSV」保存逐步数据。

| 延迟 | 结果 | 模拟用时 | 最大偏差 | 均方根偏差 |
| ---: | --- | ---: | ---: | ---: |
| 50 ms | 到达 | 32.35 s | 10.4 cm | 3.2 cm |
| 300 ms | 到达 | 33.45 s | 21.5 cm | 5.1 cm |

表中数据来自默认折返弯的两次模拟。偏差为后轴中心到规划折线的最短距离，每 0.05 秒采样一次。比较用时前应先核对两次是否均到达终点。

[![同图对比、偏差曲线与参数设置](preview.png)](https://geezer565.github.io/smartcar-playground/)

## 操作

- **视角**　全景支持拖动旋转、缩放和复位。切换视角保留车辆状态。三维显示需要 WebGL 2，无法启用时自动使用二维视图。
- **地图**　选择「2D 编辑」后设置起终点、拖动画墙或擦除。场地 12 × 8 m，每格 0.2 m。规划时墙边预留两格。修改地图后清除基准。
- **运行**　暂停后可单步推进 0.05 秒。播放倍率只影响观看速度。调整参数会重置本次行驶，同图基准保留至清除或刷新。
- **图例**　橙色虚线为规划路径，黑色实线为本次轨迹，暗红色虚线为基准轨迹。圆环标记跟踪目标，砖红点表示模拟雷达回波。
- **数据**　导出表格包含两组设置、位置、朝向、目标与模拟车速、转向角速度、前轮转角、路线偏差和转弯受限标记。地图和记录仅在当前页面保留。

## 可调参数

| 项目 | 默认值 | 作用 |
| --- | --- | --- |
| 巡航速度、前视距离 | 0.45 m/s、0.42 m | 控制跟踪速度与选取前方目标的距离 |
| 指令延迟 | 50 ms | 速度和转向命令进入底盘前的等待时间，按 50 ms 递增 |
| 轴距、前轮最大转角 | 0.16 m、30° | 决定低速转弯半径 |
| 转向速度上限 | 180°/s | 限制舵机跟随命令的速度 |
| 加速、制动上限 | 0.65、0.85 m/s² | 限制车速变化，控制程序另有限速和加速约束 |
| 路面附着系数 | 0.8 | 近似限制加速、制动和转弯可用的总加速度 |

## 模型与适用范围

场景采用三维渲染，车辆采用平地单轨模型。控制周期 50 ms，运动积分与矩形车身碰撞检查每 10 ms 一次。车宽 0.17 m，前后悬各 0.05 m。全景中的车辆放大显示，跟车视角按模型比例显示。

纵向加速度优先使用附着预算，剩余部分限制横向加速度。「转弯受限」统计触及该限制的采样时长。抵达目标或检测到障碍时，停车指令经过延迟和制动过程。最终位置与目标相距不超过 0.12 m 且车速归零才记为到达。手动急停直接中断仿真。

关闭「模拟底盘响应」可运行原理想运动模型，使用半径 0.16 m 的圆形碰撞边界。两种模式均采用已知地图、理想定位与 36 方向模拟测距。车载视角只用于观察，控制器按规划路径跟踪。平台用于参数筛选，坡度、悬架、轮胎侧偏和真实传感器误差仍需另行建模，实车参数需独立标定。

## 相关项目

- [SmartCar Kit](https://github.com/Geezer565/smartcar-modular-kit) 提供路径规划、跟踪、模拟测距和停车判断。[实车只读预览](https://github.com/Geezer565/smartcar-modular-kit/blob/main/docs/ros-preview.md)用于查看真实传感器数据。
- [ImgRadarNet](https://github.com/Geezer565/ImgRadarNet) 为独立的图像与雷达融合示例，供延伸阅读。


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
- [vehicle.py](vehicle.py) 定义车辆运动和碰撞计算。
- [bridge.py](bridge.py) 把地图和操作交给 [core](https://github.com/Geezer565/smartcar-modular-kit/tree/933a06c1765643814e9a2459e1711bed732118e7)，逐步返回车的位置和速度。核心版本固定，更新需显式调整引用。
- [build.py](build.py) 将核心代码、Pyodide 和 Three.js 一起打包。访客无需另连软件包下载站。
- [check.py](check.py) 检查预设场地、无效地图、急停、车身碰撞和延迟对比。通过后由 [GitHub Pages](.github/workflows/pages.yml) 发布。

本项目使用 AI 辅助开发，采用 [MIT 许可](LICENSE)。浏览器运行环境的来源与许可另见 [软件说明](NOTICE.md)。
