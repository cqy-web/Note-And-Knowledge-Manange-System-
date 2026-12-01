export const DEFAULT_CATEGORIES = [
  { id: "cat-general", name: "随想收集", color: "#8b7355" },
  { id: "cat-coding", name: "编程开发", color: "#347a64" },
  { id: "cat-learning", name: "学习科学", color: "#c36b43" },
  { id: "cat-language", name: "语言学习", color: "#5573a7" },
  { id: "cat-review", name: "复盘总结", color: "#8a628f" },
];

export function createSeedData() {
  const now = Date.now();
  const iso = (daysAgo, hours = 0) => new Date(now - daysAgo * 86400000 - hours * 3600000).toISOString();
  return {
    categories: DEFAULT_CATEGORIES.map((category) => ({ ...category })),
    notes: [
      {
        id: "welcome-to-zhixu",
        title: "欢迎使用知序：让知识慢慢生长",
        category: "cat-general",
        tags: ["使用指南", "知识管理"],
        favorite: true,
        createdAt: iso(12),
        updatedAt: iso(0, 2),
        content: `# 欢迎使用知序\n\n这里不是信息仓库，而是你的**思考工作台**。记录、连接，再定期回顾，让零散的笔记逐渐形成自己的知识体系。\n\n## 从一篇笔记开始\n\n点击左侧「新建笔记」，你可以：\n\n- 使用 **Markdown** 记录文字、清单与代码\n- 用分类建立稳定的知识框架\n- 用标签连接跨分类的主题\n- 收藏重要内容，方便随时回到重点\n\n> 少即是多。与其追求记录一切，不如写下真正值得再次阅读的内容。\n\n## 常用快捷键\n\n| 操作 | Windows | macOS |\n| --- | --- | --- |\n| 新建笔记 | Ctrl + N | Cmd + N |\n| 聚焦搜索 | Ctrl + K | Cmd + K |\n| 保存编辑 | Ctrl + S | Cmd + S |\n\n## 数据始终属于你\n\n所有内容默认存储在当前浏览器的 localStorage 中，不会上传服务器。建议定期通过右上角「导出」制作 **JSON 完整备份**。\n\n- [x] 创建第一篇笔记\n- [ ] 建立你的知识分类\n- [ ] 导出一次本地备份\n\n现在开始，写下你最近真正理解的一件事。`,
      },
      {
        id: "javascript-array-methods",
        title: "JavaScript 数组方法速查",
        category: "cat-coding",
        tags: ["JavaScript", "前端", "数组"],
        favorite: true,
        createdAt: iso(8),
        updatedAt: iso(1),
        content: `# JavaScript 数组方法速查\n\n选择数组方法时，先问自己：**需要转换、筛选，还是找到某一项？**\n\n## map：一对一转换\n\n\`\`\`js\nconst prices = [12, 25, 40];\nconst withTax = prices.map(price => price * 1.13);\n\`\`\`\n\n## filter：保留符合条件的项\n\n\`\`\`js\nconst activeUsers = users.filter(user => user.active);\n\`\`\`\n\n## reduce：聚合为一个结果\n\n\`\`\`js\nconst total = prices.reduce((sum, price) => sum + price, 0);\n\`\`\`\n\n### 选择建议\n\n1. 需要新数组且长度不变：\`map\`\n2. 需要过滤元素：\`filter\`\n3. 只需找到一项：\`find\`\n4. 需要布尔结果：\`some\` / \`every\`\n\n> 不要为了使用 reduce 而使用 reduce。可读性优先。`,
      },
      {
        id: "cognitive-load-theory",
        title: "认知负荷理论：为什么学得累不等于学得好",
        category: "cat-learning",
        tags: ["认知", "学习方法", "理论"],
        favorite: true,
        createdAt: iso(6),
        updatedAt: iso(2),
        content: `# 认知负荷理论\n\n工作记忆容量有限。学习的任务之一，是减少无关消耗，把有限资源留给真正重要的理解。\n\n## 三种认知负荷\n\n- **内在负荷**：材料本身的复杂程度\n- **外在负荷**：呈现方式造成的额外干扰\n- **相关负荷**：用于建构图式的有效投入\n\n## 对学习设计的启发\n\n### 1. 分解复杂任务\n\n先提供有完整步骤的示例，再逐步撤去脚手架。\n\n### 2. 减少注意力分散\n\n相关信息应在空间和时间上靠近，避免在多个窗口之间反复跳转。\n\n### 3. 利用双重编码\n\n合适的图示配合简洁文字，但不要机械重复朗读屏幕上的所有内容。\n\n> 流畅感可能具有欺骗性。重读让人觉得熟悉，却不一定带来长期保持。\n\n## 我的应用\n\n- 每次只处理一个核心问题\n- 学完用白纸复述，而不是立刻重看\n- 将复杂概念画成关系图`,
      },
      {
        id: "english-long-sentences",
        title: "英语阅读：长难句拆解流程",
        category: "cat-language",
        tags: ["英语", "阅读", "方法论"],
        favorite: false,
        createdAt: iso(4),
        updatedAt: iso(3),
        content: `# 英语长难句拆解\n\n不要从第一个词翻译到最后一个词。先找句子骨架，再补充修饰信息。\n\n## 四步拆解法\n\n1. 找谓语动词，判断从句数量\n2. 找连接词，标记句子边界\n3. 提取主干：主语 + 谓语 + 宾语\n4. 将定语、状语和插入语填回主干\n\n## 示例\n\n> The book that I borrowed from the library, which was recommended by my professor, has changed the way I think about learning.\n\n**主干**：The book has changed the way.\n\n**修饰信息**：\n- that I borrowed from the library → 修饰 book\n- which was recommended by my professor → 补充说明 book\n- I think about learning → 修饰 way\n\n## 练习原则\n\n先保证结构判断正确，再追求译文优雅。`,
      },
      {
        id: "weekly-learning-review",
        title: "本周学习复盘模板",
        category: "cat-review",
        tags: ["复盘", "周计划", "模板"],
        favorite: false,
        createdAt: iso(1),
        updatedAt: iso(0, 8),
        content: `# 本周学习复盘\n\n## 本周最重要的进展\n\n写下 1–3 件真正推进理解或项目的事，而不是罗列所有活动。\n\n## 我真正理解了什么？\n\n- 能用自己的话解释：\n- 能解决的新问题：\n- 仍然模糊的地方：\n\n## 什么占用了不必要的精力？\n\n记录环境、工具或计划上的问题。\n\n## 下周调整\n\n- [ ] 继续保持：\n- [ ] 停止做：\n- [ ] 开始尝试：\n\n> 复盘不是评价过去的自己，而是改善下一次行动。`,
      },
    ],
  };
}
