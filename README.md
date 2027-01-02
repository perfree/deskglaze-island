# 官方灵动岛 · Dynamic Island

在 DeskGlaze 的插件商店搜索「灵动岛」，安装并启用。如果已经有其他岛，打开插件详情，点击「切换到这个灵动岛」。默认空闲时只留细线。需要常驻时手动开启「平常也显示」。

## 2.1 体验

默认贴住屏幕上沿。鼠标停在细线上直接展开，移出收起。点击齿轮可改为悬停预览后单击展开，或只响应单击。

音乐默认显示歌名和歌手。在「音乐显示」中选择「歌词」即可在收起时看歌词。纯黑外观使用不透明背景，半透明外观可单独选择。进度条边的锁表示播放器不支持跳转，没有时长时只显示已播放时间。默认开启「联网查歌词」，宿主可能将歌曲信息发送给歌词服务。可在设置中关闭联网查询。

以下选项需要同时更新主程序和插件。

- 「首页和空闲胶囊布局」默认为「丰富 · 四项」，也可选单项或两项。可逐项选择时钟、日期、星期、天气、CPU、内存、电量或留空。关闭「平常也显示」后，展开首页仍按所选布局显示。
- 拖动「水平位置」可左右移动灵动岛，0 为居中。在「音乐显示」中选择「歌词」后，可将歌词胶囊宽度设为 160 到 960 个逻辑像素，填 0 恢复自动。
- 「外观」可选毛玻璃，系统不支持时回退到半透明背景。可填写背景色（如 `#173148`）和不透明度（0–100%），留空跟随外观。细线单独设置。
- 可以分别开关音乐、文件中转站、音量页、天气页和通知页。倒计时和秒表可在收起时隐藏，展开后仍可控制。
- 窗口全屏或遮住灵动岛时，默认收为细线。普通最大化且未遮挡时不收起。全屏时细线默认不拦截鼠标。窗口遮挡时可选保持原样或鼠标穿透，穿透时按住 Shift 约一秒再移入。可额外填写应用名，如 `Code.exe,chrome.exe`。
- 首页显示资源占用和最多两条活动摘要。点击资源圆环打开监控，点击摘要切到对应页面。关闭「首页显示资源和活动摘要」可恢复紧凑首页。
- 在通知页点右侧的 × 可删除单条通知。显示多条通知时，「清空本页」会清除当前页的通知，并同步移除 Windows 通知中心里的对应消息。未显示的通知保留。
- 开启「同时显示几个活动」后，下方会出现并排活动的数量和宽度上限。关闭时会记住这两项设置。主活动优先保留。

## 日期、天气和剪贴板

- 想只看时间和星期，把前两个位置分别设为「时钟」和「星期」，其余位置留空。原来的「日期」保留显示效果，改名为「日期和星期」。
- 展开后点太阳图标查看天气，点铅笔设置城市。实况和未来三天的预报共用 Open-Meteo 数据。城市留空时不会查询天气。
- 打开「记录复制过的文字」后，可在「灵动岛剪贴板历史快捷键」中指定组合键。按一次直达第一页，再按一次收起。快捷键默认关闭。
- DeskGlaze 0.2.8 继续使用原有文字列表。支持图片历史的主程序会显示双行文字和颜色预览。开启文字记录后，可再打开「同时记录复制的图片」。它默认关闭，只在内存中记录截图或复制的图像。直接在资源管理器中复制图片文件不会加入图片历史。
- DeskGlaze 0.2.8–0.3.1 可继续使用原来的剪贴板。旧版点击「清空」会一并删除固定项，升级插件不会改变此行为。
- 在支持新版剪贴板的主程序中，选择「全部」「文字」「图片」「文件」或「固定」筛选记录。点击搜索框可输入文字或文件名。回车保留筛选，Esc 清除搜索。点击清空后，五秒内再次点击红色按钮才会删除所有匹配的未固定项。切换分类或收起面板会取消确认。
- 「同时记录复制的文件」默认关闭。开启后只在内存里保存路径。点击一组文件重新复制整组，需要原文件仍在原处。进入搜索会结束本次 Win + V 快选，搜索后的点击只复制。
- 如果主程序提供「Win + V 打开灵动岛剪贴板」，开启后可按数字键 1–6 选择当前页的条目。启用直接粘贴时，按住 Shift 点击可仅复制。
- 支持预览时长设置的主程序可将「截图飞入灵动岛」设为关闭或 1–5 秒。旧版开启后仍预览 5 秒。

## 细线和音乐控制

在插件设置中拖动滑块调整细线长度和粗细。样式可选自动、灰白、纯黑、半透明、强调色或跟随封面颜色。选择「灰白」后，音乐播放期间细线也保持灰白色。输入 0–100 可指定不透明度，留空使用样式默认值。全屏时默认允许鼠标穿透。需要在全屏时展开，可在插件设置中打开「全屏时允许鼠标唤出灵动岛」，然后移到屏幕顶边中央。全屏时仍不弹出通知。

在「音乐显示」中选择「歌词」后，默认分两行显示歌词和歌手。没有歌词时显示歌名，胶囊宽度不随歌词变化。

DeskGlaze 0.2.9 及以上版本可在插件设置底部的「歌词样式」选择「仅歌词（单行）」或「歌词和歌手（一行）」。同行时歌手靠右显示，歌词过长时自动隐藏歌手。开启「歌词滚动与进度高亮」后，只有歌词随播放进度移动。DeskGlaze 0.2.8 沿用双行布局。

点击收起或展开状态下的封面可切回播放器。展开时，封面旁显示可用的播放来源图标，播放按钮、当前歌词、进度条和收起或展开时的律动音柱都使用封面配色。关闭「跳动动画」可隐藏音柱。

DeskGlaze 0.2.8 可继续使用。主程序没有提供封面色时，音柱使用强调色。全屏灰白细线、逐字歌词取色和截图时长设置需要配套的新版主程序。音乐页的静音按钮随系统状态切换图标，音量页的滑块与百分比由主程序实时绘制。

## 耳机电量与通知

需要 DeskGlaze 0.2.8 或更高版本（API 11）。请先升级主程序，再到「插件中心 → 已安装」更新插件。

- 打开「蓝牙耳机电量」后，连接耳机时可在音量页查看电量。点击耳机提示也可进入音量页。「耳机与音箱切换」控制连接提示。
- 检测到 AirPods 或 Beats 连接后，主程序会被动接收近距离蓝牙广播。左右耳和充电盒按 10% 档位显示，闪电表示充电中。开盖或取出耳机后才可能有读数。30 秒没有新广播会回退到系统电量，缺失值不显示。附近同系列设备可能影响匹配。
- 开启「通知显示在岛上」后，可独立设置时长、手动关闭、悬停暂停、消息数量和辉光。堆叠时新消息在前，合并模式按会话到达顺序显示，依次播放模式逐条展示。点数量查看最近通知，点正文打开来源，点 × 只收起当前预览。

活动顺序、屏蔽项、插件画布和点击由 DeskGlaze 统一转发。旧客户端继续从原商店条目安装兼容包。

从旧版升级主程序后，如果岛上提示「查看插件更新」，点击后在插件详情里确认新增权限即可。请保留原来的 `island` 目录和配置，无需先卸载。新版首页使用系统强调色，并按系统设置显示一周的日期。

支持 `surface.chrome=1` 时，这个插件负责收起态、小圆点、页签、右键菜单和提醒布局。通知图标由宿主按序号绘制。点「全部活动」可以找到被折叠的插件。

支持 `surface.motion=1` 时，插件用 `frame.transition` 定义开合时长和缓动曲线，用同名图层连接收起与展开时的封面位置。修改 `main.js` 的 `presentation` 和 `artwork` 即可调整动画。通知图标、音量柱和封面按权限由宿主提供，逐帧绘制无需调用脚本。

## 音乐播放器

新版宿主通过 Windows 系统媒体会话读取播放信息，优先显示正在播放的应用。支持识别汽水音乐、网易云音乐、QQ 音乐、酷狗音乐、波点音乐、Apple Music、Cloudy、Spotify、Lilt 和酷我音乐。播放器需要向 Windows 提供媒体会话，部分应用需先在播放器中开启系统媒体控制。点击封面可切回已打开的播放器窗口。灰色按钮表示当前会话未提供该操作。

在配套新版主程序上，打开「联网查歌词」后，播放汽水音乐时会优先尝试原生逐字歌词。主程序只读本机汽水音乐的播放队列，将曲目编号发送到汽水音乐公开的曲目信息接口，并在本地缓存歌词。展开音乐页，当前行会按字高亮，长句自动滚动。没有逐字数据时沿用普通同步歌词。可关闭「联网查歌词」来停用此适配。

在配套新版主程序上，网易云音乐会按歌曲编号查询 YRC，兼容旧版 klyric。QQ 音乐使用本机已有的 QRC 歌词时间。酷狗音乐会在 KuGou.ini 的 LyricPath 下按歌手和歌名匹配可读的 KRC 文本，不支持加密 KRC。Lilt 会读取它缓存目录里的歌词（QRC 逐字歌词或普通 LRC）：缓存位置取自 Lilt 的 settings.json 的 cacheDir，未设置时为 %LOCALAPPDATA%\Lilt\songs\lyrics，关闭「联网查歌词」时也可使用。缺少逐字时间时仍按行显示，时间点不会由字数估算。

也可将 UTF-8 文本格式的 .yrc、.qrc、.krc 放到下方目录，分别供网易云、QQ 音乐和酷狗使用，命名方式与 LRC 相同。

本地同步歌词使用 UTF-8 的 LRC 文件，放在 %APPDATA%\DeskGlaze\lyrics 目录。按「歌手 - 歌名.lrc」「歌名 - 歌手.lrc」「歌名.lrc」的顺序匹配。支持毫秒偏移标记。遇到同名歌曲，建议用带歌手的文件名。联网匹配可能找不到对应版本，展开页会提示「暂无同步歌词」。

## 安装和开发

从 [Releases](https://github.com/perfree/deskglaze-island/releases) 下载 ZIP，解压到 `%APPDATA%\DeskGlaze\plugins\island`，确保 `plugin.ini` 与 `main.js` 在这一层。也可以通过商店安装。请先备份同名目录中的本地修改。

本插件按当前页面读取媒体、任务进度、音频、设备状态、文件名、剪贴板历史和通知。剪贴板记录只保存在内存，可在设置里关闭。天气和在线歌词是按用户设置启用的宿主功能。插件脚本没有联网和执行外部命令的权限。

使用 Node.js 22 运行 `node --test` 和 `node tools/package.mjs`。发布时推送与 `plugin.ini` 版本相符的 `vX.Y.Z` 标签。参见[开发手册](https://github.com/perfree/deskglaze-plugins/blob/main/docs/writing.md#制作灵动岛)。

## English

Update DeskGlaze and the plugin together. **Home and idle slots** applies to both views even when the idle pill is hidden. Use **Position** to move the island left or right. Select **Lyrics** to set the pill width to 160–960 logical pixels, or 0 for automatic sizing. Enable **Show several activities at once** to reveal the count and width limits.

**Frosted** falls back to a translucent background if unavailable. Set a color such as `#173148` and an opacity from 0 to 100, or leave either field blank to use the style default. You can hide music, the file shelf, audio, weather or notifications. A timer or stopwatch hidden from the pill stays available in the expanded view.

Click × beside a notification to dismiss it. With multiple notifications, **Clear page** dismisses the visible entries and removes the matching notifications from Windows Notification Center. Other notifications are preserved.

Set the first two slots to **Clock** and **Weekday** for a time-only view with the day of the week. **Date + weekday** preserves the original format. Use the sun tab to see current conditions and the next three days, and the pencil to set a city. With **Remember copied text** enabled, the optional **Island clipboard history** shortcut opens or closes text history. Update both the provider and DeskGlaze for these options.

Update both DeskGlaze and the plugin for these controls. Adjust the indicator length and thickness with the sliders. Choose a style and leave opacity blank for its default, or enter a value from 0 to 100. Full-screen input passes through by default. You can enable mouse activation at the top center of the screen in the island settings.

Select **Lyrics** under **Music shows** to see the current line or the track title above the artist. DeskGlaze 0.2.8 keeps this layout. On DeskGlaze 0.2.9 or later, **Lyric style** at the bottom of the plugin settings also offers **Lyrics only** and **Lyrics and artist inline**. The artist stays on the right if the line fits. Longer lines use the full width. Scrolling and highlighting affect only the lyric.

Click the cover to switch to the player. The expanded view shows the source icon when available. Playback controls and moving bars use the cover color. The mute icon follows system audio, and the host draws the volume slider and percentage while you drag.

Install **Dynamic Island** from the DeskGlaze store or extract the release ZIP to `%APPDATA%\DeskGlaze\plugins\island`. Reload, enable it and select it in plugin details. **Always visible** defaults to off. The island collapses to a thin line when idle.

By default the island sits at the screen edge, expands on hover and uses four preview slots. Music shows the title and artist. Choose **Lyrics** under **Music shows** for lyrics in the compact view. Black uses a fully opaque background. A lock next to the progress bar means seeking is unavailable. If the player omits the duration, only elapsed time appears. Online lyrics lookup is on by default and may send track details to lyrics services. You can disable it in settings.

Version 2.1 on the updated host offers optional hover previews, click to expand and a Home overview with live resource rings and shortcuts to up to two activities. By default, the island shrinks to a thin line in full screen or when a window overlaps it. Maximizing a window leaves the island unchanged if it stays clear. In full screen the line lets clicks through by default. If you select click-through, hold Shift for about a second before moving onto the indicator. Comma-separated executable names can trigger the indicator too.

DeskGlaze 0.2.8 keeps the original text history. On hosts with image history, enable text history first, then turn on **Also remember copied images** to keep screenshots and copied image data in memory. This option is off by default. Copying an image file in File Explorer does not add it to image history. If the host supports Win+V, press 1–6 to select an item on the current page. With direct paste enabled, Shift-click to copy only.

Requires DeskGlaze 0.2.8 or later with API 11. Update the app before the plugin. The audio page shows headset batteries, including nearby AirPods and Beats broadcasts while connected. Notifications support timed or manual dismissal, hover pause, grouping and stacking. The host keeps publisher canvases, actions, order and blocked activities consistent across providers.

The updated host also supports NetEase YRC and legacy klyric by track ID, word timing from existing QQ Music lyrics, readable KRC text in KuGou's configured lyric folder, and Lilt's cached lyrics (QRC word timing or plain LRC). Lilt's cache is read from `<cacheDir>\Lilt\songs\lyrics` when `cacheDir` is set in Lilt's `settings.json`, otherwise from `%LOCALAPPDATA%\Lilt\songs\lyrics`, even with online lyrics turned off. Encrypted KuGou files are unsupported. You can supply UTF-8 .yrc, .qrc or .krc text named Artist - Title in the DeskGlaze lyrics directory. Line timing is retained when word timing is unavailable.

With online lyrics enabled, the updated host reads the local Soda Music queue, matches the playing track, and uses its numeric ID to request timed text from Soda Music. The expanded view highlights words as they are sung. Lyrics are cached locally. Turn off online lyrics to disable this integration.

On DeskGlaze 0.2.8–0.3.1 the clipboard works as before, including Clear removing pinned items. Search, filters, file history and confirmation require an updated host.

Page-specific permissions cover media, task progress, audio, devices, dropped filenames, clipboard history and notifications. Clipboard history stays in memory and can be disabled. Weather and online lyrics are optional host features. The script has no network or command execution permission.

With `surface.chrome=1`, this plugin lays out compact activities, dots, tabs, context menus and alerts. The host draws notification icons by index. Open “All activities” for hidden tabs.

Use Node.js 22 to run `node --test` and `node tools/package.mjs`. See the [plugin handbook](https://github.com/perfree/deskglaze-plugins/blob/main/docs/writing.en.md#build-your-own-island).

If you see **View plugin update** after upgrading DeskGlaze, follow that link and review the new permissions. Keep your existing `island` folder and settings. The home page follows the accent color and first day of the week.

On hosts with `surface.motion=1`, edit `presentation` and `artwork` in `main.js` to change timing, easing and shared layers. The host interpolates the two layouts locally and supplies notification icons, levels and album art subject to permissions. No script timer is needed.
