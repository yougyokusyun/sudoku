/* 小脑袋乐园 · Service Worker v16（核心优先预缓存版 + 语音/音效共享模块）
 *
 * 背景：v14 的 install 需要一次性拉完 181 条 / 7.39 MB（含 126 张游戏图片），
 * 在国内访问 GitHub Pages 时平均 746 ms/请求、最慢 17~31 s，首次安装要数分钟，
 * Safari 一旦切到后台 install 就被中断，缓存停在半途，表现为"还是没装上"。
 *
 * v15 策略：
 *  1) 预缓存只放核心文件（HTML / JS / CSS / manifest / 图标），约 1.9 MB，
 *     安装几十秒内即可完成，首页离线打开视觉完整。
 *  2) 126 张游戏图片不进预缓存，改为运行时缓存：同源 GET、response.ok、
 *     type 为 basic/default 时才 cache.put —— 打开过的游戏，图片会自动落地。
 *  3) sw.js 自身永不入缓存，避免更新被旧缓存拦住。
 *  4) 逐条容错 install + skipWaiting + 清理旧版本缓存 + clients.claim + 导航离线兜底。
 *
 * v16 变化：只新增 voice.js / sound.js / parent.html 三个条目，其余策略不变。
 * v18 变化：全站图片在平板上放大（7 个含图页面的内联样式已改），版本号 +1 以刷新缓存。
 * v19 变化：新增第二批 4 个页面（应用题 / 看图写话 / 自然科学 / 小古文）并加入预缓存。
 * v20 变化：新增幼儿园 5 个页面（安全 / 情绪 / 方位 / 关联配对 / 作息顺序），形状扩到 8 种。
 * v21 变化：新增现代语文基础、单词消消乐；补入阅读理解 / 近反义词 / 单词图配 / 钟表与人民币；移除调试页。
 * v22 变化：新增外链书架（只放站内链接与说明，不内嵌外部资源）。
 * v23 变化：移除成语分类页；去掉英语/古诗/语文百科的开始按钮（进入即出题）。
 * v24 变化：新增英语听力选择页（100 题，含细节辨图）。
 * v25 变化：英语听力页新增「细节辨图 30 题」练习模式（页内切换 + ?type=detail，含分年级小结）。
 * v26 变化：英语听力题库扩到 200 题（各年级 50 题），细节辨图增至 52 题，模式与小结随题量动态显示。
 * v27 变化：新增「找不同」页（100 关，内联 SVG/emoji 绘制，三档难度，点图找差异）。
 * v28 变化：新增 4 个游戏页（计时挑战 / 打地鼠认单词 / 看图选句 / 情景对话），加入预缓存。
 * v29 变化：阅读理解页扩到「60 篇基础 + 100 题新题型」，页面无新增，版本号 +1。
 * v30 变化：首页改为幼儿园 / 低年级 / 高年级 / 家长 四 tab，parent.html 年龄档同步，页面无新增。
 * v31 变化：逻辑推理页扩到 40 道（30 常规 + 10 挑战），逐题唯一解已校验，页面无新增。
 * v32 变化：新增共享洗牌模块 deck.js 并加入预缓存；幼儿园 / 低年级题库型页面开局顺序随机且不连续重复。
 * v33 变化：幼儿园档可用性改造——大图选项 kidopt.js、一次点一步排序 kidseq.js、
 *           动物叫声 animal-voice.js、全站右上角回首页 homebtn.js，均加入预缓存。
 * v34 变化：连续语速滑杆（0.5~2.0）、首页 5 入口单排、右上角统一工具条（🏠+🔊）、
 *           形状页首题修复、天气页 SVG 场景、全站配图放大、单词图配照片兜底结构、
 *           打地鼠放慢、逻辑推理线索全显；新增 img/words/index.json 入预缓存（照片不入）。
 * v35 变化：6 条真实动物录音 + animal-voice.js 优先真实录音；音频清单 CREDITS/index.json。
 * v36 变化：首页语速滑杆改为常显（0.5~2.0，步进 0.05）；每次朗读前重读 xnly_speed，
 *           讲解模式语速统一走滑杆值（取消 iOS/安卓两档）；voice.js / index.html / sudoku-ui.js 更新。
 *           打地鼠 whack-word 改为「命中即换词」（去掉 3 周期才换的 gate，同词第二只不重复计分）。
 * v37 变化：看图选句 90 题全部重做——emoji 拼贴改为 Unsplash 实景照片
 *           （games/img/sentences/q01~q90.webp，512×384，单张 ≤80 KB，总量 1.6 MB），
 *           图片不进预缓存，走运行时缓存；题目改为「图能唯一决定答案」。
 * v38 变化：看图选句四/五年级句子难度回调到年级水平——四年级由 5.6 词升至 8.5 词
 *           （现进时动作+状语 / there be / 情态），五年级由 5.8 词升至 9.6 词
 *           （because / when 从句、频率副词、be going to），四五年级 A1 裸指认句归零；
 *           图片与三年级题目不变，页面无新增文件。
 * v39 变化：① 答对后等语音播完再跳题：voice.js 新增 speakThen（按朗读队列 onend 回调，
 *              多句全部读完才触发；兜底 字数×220ms+1500ms；手动换题 cancel 不回调），
 *              21 个游戏页的 setTimeout 跳转改为语音完成回调；
 *           ② 成语页每题补 explain（≤30 字）与 source（出处），答对后弹出结果卡，
 *              122 条答案并集 100% 覆盖，朗读不念出处；
 *           ③ 全站朗读入口统一到右上角工具条一个 🔊，删除/隐藏 8 处页内重复按钮
 *              （beat-clock / bingju / wenyan / dialogue-choice / gushi /
 *              yuwen-baike / english 等），点选项即朗读行为保留；
 *           ④ idioms.html 横屏（≥900px 宽）改左图右题两栏，竖屏保持上下结构；
 *              图片容器按 1:1 预留空间（固定高度 + aspect-ratio + 占位底色），
 *              加载中/失败不塌陷、文字不下移，超高整体滚动不裁切。
 * v40 变化：① 四页图标放大到约 1.5 倍（count / big-small / more-less / number-match），
 *              1024×768 与 768×1024 均一屏放下；② shape-insert 改为触屏拖拽填空
 *              （Pointer Events + setPointerCapture，吸附/回弹，60px 容差，保留点选兜底）；
 *           ③ whack-word 改 60 秒一局，词库扩到 146 个小学常见词（12 主题，去重），
 *              同主题不重复干扰项、局内目标词不重复，结算显示得分/正确/错误；
 *           ④ animal-chess 更名「斗兽棋」，棋盘宽度铺满可视区（横屏≥88%、竖屏≥92%），
 *              横竖间距独立计算，棋子/文字同步放大且不裁边。
 * v41 变化：① 新增「写作赏析 · 好句积累」页（writing-showcase.html）：12 类场景 264 句，
 *              每句含原句/场景标签/适用题目提示，支持分组浏览 + 搜索 + 统一语音朗读，
 *              并迁移保留原看图写话的 40 组场景词库；
 *           ② 删除看图写话 / 应用题小博士 / 形近字找家三个页面及首页卡片、预缓存条目；
 *           ③ 首页与各年级 tab 按科目分组（语文/数学/英语/认知与科学/综合游戏），
 *              组内按难度从易到难，组间加分组标题与间距。
 * v42 变化：语文小百科新增「同类词语」14 组 210 条（词/读音/基本义/与同组词差别/例句），
 *           覆盖水名、道路、量词、手/看/说/走、山部位、建筑、风雨、声音、颜色、时间、心情；
 *           页面新增全站搜索框，可按词、读音、意思或例句检索。
 * v43 变化：① 动物找妈妈改为「成年妈妈 + 幼崽」两张不同的真实照片（20 组 40 张，
 *              512×384 WebP ≤80 KB，来源与授权见 games/img/pairs/CREDITS.md，图片不进预缓存）；
 *              妈妈图在版面中明显大于幼崽图。
 *           ② 成语闯关删除「配一配」「演一演」两种题型（数据、样式、模式入口、键盘 3/4 一并移除），
 *              只保留「猜一猜」「填一填」；24 张成语配图全部重做为统一儿童水彩绘本风，
 *              900×900，画面只表现字面情节、无文字无水印。
 * v44 变化：新增「成语大全」页（idioms-all.html）：数据放 data/idioms-all.json，
 *           首批 145 条（计划 500 条），拼音首字母索引 + 搜索 + 分页懒加载；
 *           释义为小学生可读短句，出处仅标注可核查者（17 条），其余不标。
 * v45 变化：删除「军棋 · 翻开版」页（games/junqi.html），同步移除首页卡片、科目映射
 *           与预缓存条目；其它页面无变化。
 * v46 变化：成语大全补至 265 条（新增 J–Q 120 条），新增条目补齐最终含义 / 例句 /
 *           近反义 / 来历 / 演变字段，卡片可点击「展开详解」；首字母索引与搜索覆盖新数据。
 * v47 变化：成语大全补至 380 条（新增 R–Z 115 条），字段与展示方式同上一批；
 *           去重后无重复，首字母索引与搜索随数据自动覆盖。
 * v48 变化：新增「谜语大全」页（games/riddles-all.html）；谜语数据抽成共享
 *           data/riddles.json（507 条，含谜目/解析/难度/年级），猜谜语游戏改为读同一份数据。
 * v49 变化：成语大全补齐到 507 条（超出目标 500），新增 A–H 批次 127 条；
 *           去重后无重复，有出处 77 条，首字母索引与搜索自动覆盖。
 * v50 变化：首页改回一整块连续卡片网格，去掉科目分组标题与分组容器；
 *           只保留「同一科目相邻」的排序（语文→数学→英语→认知与科学→综合游戏），
 *           各年级 tab 同样处理，卡片样式与列数不变。
 * v51 变化：成语大全补齐缺失字段（第 4 批 90 条）：来历 / 演变按可核查典故或如实说明，
 *           最终含义 / 例句 / 近反义一并补齐；数据仍为 507 条。
 * v52 变化：成语大全补齐缺失字段（第 5 批 88 条），口径同上一批；数据仍为 507 条。
 * v53 变化：成语大全补齐缺失字段（第 3 批 92 条），口径同上一批；数据仍为 507 条。
 * v54 变化：成语大全补齐缺失字段（第 1 批 87 条），口径同上一批；数据仍为 507 条。
 * v55 变化：成语大全补齐缺失字段（第 2 批 96 条 + 3 条无常用反义如实标注），
 *           释义 / 来历 / 演变 / 最终含义 / 例句 / 近义 / 反义 覆盖率均达 100%。
 * v56 变化：成语闯关 24 张配图由 900×900 JPEG 统一转码为 640×640 WebP（q78，单张 ≤80 KB），
 *           页面引用改为 .webp，原图移出仓库备份；新增配图规格文档与 CREDITS 登记。
 * v57 变化：首页把「猜谜语」与「谜语大全」调整为相邻（猜谜在前），仍为统一网格、按科目排序；
 *           新增 v56 上线总结报告 docs/release-v56.md。
 * v58 变化：大小比较 / 多少比较 / 数一数三页改为「一屏完整可见、无滚动」的自适应布局
 *           （高度 100dvh + 弹性填充，图按剩余空间等比缩放到最大；横屏并排、竖屏上下）；
 *           表情字号按实测字形宽度（1.373em）计算，平板四视口横向与纵向滚动均为 0，内容不裁切。
 * v59 变化：语音设置收敛为全局设置 —— 首页右上角新增 44×48 齿轮，与「家长」同排；
 *           底部弹出设置面板含语速滑杆（0.5–2.0 / 0.05，沿用 xnly_speed）、朗读语音开关（xnly_voice_off）、
 *           音效开关（xnly_sound_off），全部持久化并跨页生效；首页不再常显语速滑杆；
 *           游戏页只保留工具条一个 🔊（长按调速已移除），parent.html 语速滑杆改为设置入口说明。
 * v60 变化：设置面板补上真实可用的音量滑杆（0–100%，默认 100 保持原有响度）——
 *           所有音效统一经一个主 GainNode 输出，滑杆直接改主增益并即时生效；
 *           新增持久化键 xnly_vol，跨页首次播放前读取；Web Speech 朗读同步使用 volume 参数。
 * v61 变化：游戏页顶部改为单行通栏（52px）：🏠 → 标题（省略号）→ 统计 → 本页功能图标（40±2px）
 *           → 🔊 → 全屏；页面 header 内的人机/双人、悔棋、重开、提示/线索等并入该行，原入口隐藏；
 *           新增全屏切换（requestFullscreen / webkitRequestFullscreen），不支持或被拒时降级为
 *           沉浸模式（隐藏顶栏、内容贴满视口），右上角半透明按钮或同一按钮退出，
 *           fullscreenchange / webkitfullscreenchange 同步图标状态。
 * v62 变化：顶栏合并前先移除页面自带的重听/朗读按钮，避免它被当作普通功能图标搬进顶栏，
 *           造成同一行出现两个 🔊 入口。
 * v63 变化：写作赏析页「看图写话·场景词库」由 40 组精简为 12 组最常用场景；
 *           新增「人物描写」「心理与动作」「行为动作」三类经典描写（31/32/31 条，共 94 条）；
 *           好句改为每类先渲染 10 条、点「再看」分批追加的懒加载，首屏 DOM 不一次塞满。
 * v64 变化：全站回首页入口统一 —— 顶栏最左侧 🏠 固定 42×42、left 8、top 5，标题起点固定 x=58；
 *           页面自带的 .back / .home / .home-link 及 header 内 index.html 链接在运行时一并移除，
 *           全站每页只保留顶栏一个返回入口（页内二级返回如“返回场景列表”不属于回首页，保留）。
 * v65 变化：答对/连对/最佳连对等答题统计统一收进顶栏 —— 内容区第一行的 .stats/.chips/.bar/.hud
 *           及页头里未被搬走的 .pill，运行时整体移入 .xnly-stats；统计胶囊统一 12px 字号、24px 高，
 *           与 idioms 同一位置/样式；内容区不保留第二份。猜谜语原内容区统计行删除，内容起点 96→60。
 * v66 变化：斗兽棋·翻翻棋棋盘改为正方形 —— 边长取可用宽高较小值，boardWrap 内水平/垂直居中；
 *           格子与棋子按正方形边长等比缩放，1024×768 / 768×1024 / 1024×1366 均无横向/纵向滚动。
 * v67 变化：开始入口统一为纯图标 —— 需要用户手势才计时的页面（beat-clock / whack-word）把「开始」
 *           挂到 window.XNLY_START，顶栏功能图标组里出现 42×42 ▶ 图标（aria-label/title「开始」，
 *           夹在 🔊 与 ⤢ 之间），点击后图标隐藏；沉浸模式下该图标浮到右上、z-index 99 可点。
 *           首页「点我开始」大卡片（141px）整块删除，改为主页右侧 42×42 图标按钮，无任何文字。
 * v68 变化：首页设置齿轮从年龄档行（家长之后）迁到标题右上，与 ▶ 并排 —— .hdrTools 右对齐、
 *           间距 8px，两个都是 42×42（▶ x=900 / ⚙️ x=950 @1024×768）；年龄档行只留 4 个档位、
 *           不再有空位；齿轮点开的面板与行为不变；点齿轮不再误触发“首次点击即开始”。
 * v69 变化：逻辑推理页新增「破译密码」模式 —— 23 题（入门 8 / 进阶 7 / 挑战 8，全部暴力枚举校验唯一解），
 *           4 位数字不重复，线索固定四种句式；顶部新增模式/难度切换，4 格密码框 + 0-9 键盘 + 删除键，
 *           线索常显在密码框下方；答错只提示“再试一次”，答对给一句推导；原有线索破案题库与流程不变。
 * v70 变化：全站 42 个题目型页面接入顶栏「⏭ 下一题」——跳过不判分、不清零连对、不泄题，
 *           跳过前取消当前朗读组；题目池耗尽时回到第 1 题。题库 puzzles.js 更新为 388 题（新增 D级73/74）。
 * v71 变化：修复 beat-clock 作答反馈期间点「下一题」会多跳一题的定时器竞态（跳过时先清掉待执行的自动跳题定时器）。
 * v72 变化：题库 puzzles.js 更新为 390 题（新增 A级207、B级37，其余题目不变），页面无需改动。
 * v73 变化：新增「英语听力选图」页（三档分级 1500 题 + 605 张内联 SVG 插画，约 1.19 MB），
 *           加入预缓存——是全站首个超 1 MB 的单页，预缓存总量约 +1.2 MB；若安装过慢可改为运行时缓存。
 * v74 变化：新增「英语过关考试」页（六大笔试题型 704 题 + 48 篇阅读短文 + 70 张内联 SVG，约 0.25 MB），
 *           满分 100、80 分过关、交卷自动批改并给逐题解析；加入预缓存，总量约再 +0.3 MB。
 * v75 变化：英语过关考试升级——新增听力题型（听音选图/听音选答/听对话选答，系统语音朗读），
 *           按 3/4 年级分卷分题库（每年级 625/690 题，≥卷面 50 题的 10 倍），卷面 50 题 100 分；
 *           最佳分/过关次数按年级分开记录。页面体积约 0.39 MB。
 * v76 变化：两页接入离线神经语音（audio/en 1874 段 mp3 + audio-en.js），播放失败回退系统语音；
 *           新增双人对话题库——听力选图每档 +40 题（20 选图 / 20 选答），考试听力池 +20 道对话选图。
 * v77 变化：考试听力每题自动播 2 遍、不可重听、不显示题号且不能回退；笔试区答题卡只读，
 *           仅「上一题 / 下一题」；练习模式答对自动跳下一题、答错停留看原文。
 * v78 变化：新增「英语抖音」页 games/english-douyin.html（3 个抖音账号分组练听力，答错给全文）并加入预缓存。
 * v95 变化：题库 puzzles.js 更新为 396 题（新增 2026-11-18 的 B级38/648、D级79/609，expert+evil），页面无需改动。
 * v94 变化：新增「2048 数字合并」页 games/game2048.html——5×5 滑动合并（非标准4×4），支持触屏滑动/
 *           鼠标拖拽/方向键，计分+最高分本地保存、撤销、达成2048与无路可走判定；加入预缓存。首页卡片同步新增。
 * v93 变化：「小学奥数思维」页题库扩充——低17/中17/高22 共 56 专题、560 题（新增割绳子、锯木爬楼、
 *           等量代换、盈亏、方阵、容斥、牛吃草、时钟、火车过桥、流水行船、数论、裂项、经济、统筹等 41 类），
 *           全部公式生成并校验；预缓存内容随 olympiad.html 更新。
 * v92 变化：新增「小学奥数思维」页 games/olympiad.html——低/中/高年级分 15 专题，150 题闯关 + 随机无限出题，
 *           答案全部由公式生成并校验，答对 1.1s 自动下一题、答错看解析；加入预缓存。首页卡片同步新增。
 * v91 变化：题库 puzzles.js 更新为 394 题（新增 2026-11-17 的 D级77/78，expert+evil），页面无需改动。
 * v90 变化：英语抖音 4 条「仅答案」记录按答案+关键词自编成正式题入库（【一】2/3/4集、【三】3集——
 *           踢足球 / 30元 / 农民 / 兔子玩具），题库 72→76，撤掉「仅答案」说明卡；补 4 段离线语音。
 * v89 变化：英语抖音答案验证后修正两处数据——第16集问题文字由「和谁去」改回问交通方式（How do they get
 *           to the library?），选项文字改「骑自行车/坐地铁」与内联原图（A自行车/B地铁）及答案 B 对齐；
 *           第95集修正英文听写错误（old woman / grandma / cook / rabbit toy），重生成对应离线语音。
 * v88 变化：英语抖音页升级——外部更新后题库扩到 72 道真题（英语学长 68 题带视频原图选项 + 木子 3 题 +
 *           五角星教育 1 题），本次按用户要求合并三个账号为一个题库随机出题（题面标注来源与集数），
 *           移除账号切换条；补齐 57 条缺失的离线神经语音，全站 audio/en 达 2237 段。
 * v81 变化：原「英语简单句型」（english.html 听句子选图）重做为 games/english-sentence.html——
 *           20 个生活场景的 A/B 对话逐句朗读（读完自动换下一个）、底部挂本场景核心句型；
 *           学完可直接做测试：对话补全（挖一句从 4 句里选）40 题 + 句内缺词 105 题，
 *           答对 0.9s 自动跳、答错给中文与正确答案。首页卡片改指新页。
 * v80 变化：英语抖音页去掉了抖音跳转与原声浮层，全部改为本地离线语音；
 *            选项从文字改为图片卡片（emoji 图标），答完自动进入下一题，并新增「下一题 ▶」按钮与进度显示。
 * v79 变化：英语抖音页与另两页统一——配色改青绿 #00897b，朗读换成 audio/en 的离线神经语音
 *           （15 条 mp3，-10% 语速），失败回退系统语音；首页卡片同色。
 *           附「在抖音里看」兜底链接；看原声期间暂停自动跳题，已答题关闭后 1.6s 继续。
 */
var CACHE = 'xnly-v129' // v129: 摸鼻子/脚(头以下或快速点击)算打猫：3D用点击位置+节奏识别+摇头反应，2D给鼻子/脚加独立点击区，搞笑求饶台词+躲闪动画；v128: 新增4种可吃食物(苹果/香蕉/葡萄/蛋糕,emoji图标)+flyFood支持emoji+互动语音全面夸张逗趣化；v127: 换装按钮从食物物品栏移到底部dock主操作栏（dock改为5列）；v126: 底部5个动作按钮合并为一键随机动作（手动滑动猫仍按真实手势）；v125: 换装改为点一下随机变装（去掉选择面板）+ 古诗扩充到22首三年级以下简单诗；v124: 合并 sudoku1 的3D版会说话的小猫（Three.js 猫 + 换装/跳舞/场景，含2D回退）；v122: 小猫手机竖屏改为整行大学话按钮+四个宽活动键，首页图标放大；v121 新增「会说话的小猫」本地变声复读与无广告互动 // 2026-12-09: 题库 D级104/105 // 20261130 经典长对话听力（100 段/300 题 + 双音色音频）; // v109: puzzles.js +2

var PRECACHE = [
  './',
  'games/24point.html',
  'games/game2048.html',
  'games/legend2048.html',
  'games/animal-chess.html',
  'games/animal-feed.html',
  'games/talking-cat.html',
  'vendor/cat3d.js',
  'games/animals-learn.html',
  'games/animals-mom.html',
  'games/big-small.html',
  'games/bingju.html',
  'games/blackjack.html',
  'games/bubble.html',
  'games/color.html',
  'games/chinese-basics.html',
  'games/clock-money.html',
  'games/count.html',
  'games/daily-order.html',
  'games/emotions.html',
  'games/english-sentence.html',
  'games/english.html',
  'games/english-listening.html',
  'games/english-douyin.html',
  'games/english-pep.html',
  'games/english-long-dialogue.html',
  'games/find-diff.html',
  'games/beat-clock.html',
  'games/picture-sentence.html',
  'games/whack-word.html',
  'games/writing-showcase.html',
  'games/idioms-all.html',
  'games/riddles-all.html',
  'games/dialogue-choice.html',
  'games/english-listen-pick.html',
  'games/english-exam.html',
  'games/gomoku.html',
  'games/guess-number.html',
  'games/gushi.html',
  'games/idioms.html',
  'data/idioms-all.json',
  'data/riddles.json',
  'games/img/icon-180.png',
  'games/img/icon-192.png',
  'games/img/icon-512.png',
  'games/img/talking-cat-icon.svg',
  'games/img/talking-cat-180.png',
  'games/img/talking-cat-192.png',
  'games/img/talking-cat-512.png',
  'games/img/cat-icons/feed.png',
  'games/img/cat-icons/bath.png',
  'games/img/cat-icons/talk.png',
  'games/img/cat-icons/play.png',
  'games/img/cat-icons/pet.png',
  'games/img/cat-icons/sleep.png',
  'games/img/cat-icons/fish.png',
  'games/img/cat-icons/milk.png',
  'games/img/cat-icons/cookie.png',
  'games/img/cat-icons/replay.png',
  'games/img/cat-icons/stop.png',
  'games/img/cat-icons/energy.png',
  'games/img/cat-icons/lock.png',
  'games/img/cat-icons/cat.png',
  'games/img/cat-icons/toothbrush.png',
  'games/img/cat-icons/toothpaste.svg',
  'games/img/cat-icons/mirror.png',
  'games/img/cat-icons/towel.svg',
  'games/img/cat-icons/water.png',
  'games/img/cat-icons/meal.png',
  'games/img/cat-icons/cup.png',
  'games/img/cat-icons/napkin.svg',
  'games/img/cat-icons/toilet.png',
  'games/img/cat-icons/paper.png',
  'games/img/cat-icons/basket.png',
  'games/klondike.html',
  'games/links.html',
  'games/logic-clues.html',
  'games/memory-match.html',
  'games/more-less.html',
  'games/music-pad.html',
  'games/near-syn.html',
  'games/number-match.html',
  'games/odd-one.html',
  'games/olympiad.html',
  'games/english-words.html',
  'games/pairs.html',
  'games/path-connect.html',
  'games/pattern.html',
  'games/reaction.html',
  'games/rhythm.html',
  'games/read-comp.html',
  'games/riddle.html',
  'games/safety.html',
  'games/science-nature.html',
  'games/scene-words.html',
  'games/sequence.html',
  'games/shadow.html',
  'games/shape-insert.html',
  'games/shapes-learn.html',
  'games/shapes-panel.html',
  'games/shapes.html',
  'games/slide15.html',
  'games/sort-home.html',
  'games/spatial.html',
  'games/steps.html',
  'games/weather.html',
  'games/wenyan.html',
  'games/word-match.html',
  'games/xiangqi.html',
  'games/xiangxingzi.html',
  'games/yuwen-baike.html',
  'games/yuwen-data.js',
  'games/yuwen-similar.js',
  'animal-voice.js',
  'audio/animals/index.json',
  'deck.js',
  'homebtn.js',
  'img/words/index.json',
  'index.html',
  'kidopt.js',
  'kidseq.js',
  'manifest.json',
  'parent.html',
  'puzzles.js',
  'sound.js',
  'style.css',
  'sudoku-core.js',
  'sudoku-ui.js',
  'sudoku.html',
  'voice.js',
  'audio-en.js',
];

/* 逐条预缓存：单条失败只跳过，不会让整个 install 失败 */
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(PRECACHE.map(function (url) {
        return fetch(url, { cache: 'no-cache' }).then(function (resp) {
          if (!resp || !resp.ok) return;
          return c.put(url, resp.clone());
        }).catch(function () {
          /* 忽略单条失败 */
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE;
      }).map(function (k) {
        return caches.delete(k);   /* 清掉 xnly-v88 / v14 等旧缓存 */
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* 是否可以写入运行时缓存 */
function cacheable(request, resp, url) {
  if (request.method !== 'GET') return false;
  if (!resp || !resp.ok || resp.status !== 200) return false;       // 失败/非 200 不缓存
  if (resp.type !== 'basic' && resp.type !== 'default') return false; // 跨域 opaque 不缓存
  if (url.origin !== self.location.origin) return false;            // 仅同源
  if (/\/sw\.js$/.test(url.pathname)) return false;                // 不缓存 sw.js 自身
  return true;
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var reqUrl = new URL(e.request.url);
  if (reqUrl.origin !== self.location.origin) return;               // 跨域交给浏览器

  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (resp) {
        if (cacheable(e.request, resp, reqUrl)) {
          var clone = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, clone); });
        }
        return resp;
      }).catch(function () {
        if (e.request.mode === 'navigate') {
          return caches.match('index.html').then(function (f) {
            return f || caches.match('./').then(function (g) {
              return g || new Response('离线中，且该页面尚未缓存', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' }
              });
            });
          });
        }
        return Response.error();
      });
    })
  );
});
// v100: puzzles.js 2026-11-25 题库新增
