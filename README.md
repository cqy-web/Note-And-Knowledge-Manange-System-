# 知序 · 智能学习笔记与知识管理系统

一个本地优先、无需构建的纯静态学习笔记项目。使用原生 HTML、CSS 与 JavaScript ES Modules 开发，可直接部署到 GitHub Pages，适合课程作业展示与后续功能迭代。

## 功能清单

- **笔记管理**：新建、编辑、阅读、删除、删除后撤销、未保存草稿恢复。
- **知识组织**：自定义分类名称与颜色、标签、收藏、知识目录、标签索引。
- **搜索筛选**：同时搜索标题、正文、分类和标签；支持分类与标签筛选、结果清空。
- **排序布局**：最近更新、最近创建、标题、收藏优先；卡片与列表布局。
- **Markdown**：标题、粗体、斜体、删除线、高亮、引用、列表、任务清单、表格、链接、行内代码与代码块。
- **编辑体验**：编辑、分栏、预览三种模式，快捷排版工具栏，文章大纲，字数与阅读时长统计。
- **本地保存**：笔记、分类、主题和布局偏好使用 localStorage 持久化。
- **数据迁移**：JSON 完整备份与合并导入；单篇 Markdown 导入导出；全部 Markdown 合集导出。
- **界面体验**：响应式侧栏、移动端全屏编辑器、深浅色主题、键盘快捷键、空状态和操作提示。

## 项目结构

```text
人工智能应用作业/
├── index.html                 # 页面结构、SVG 图标、各类对话框
├── css/
│   └── style.css              # 设计变量、组件样式、深浅色与响应式布局
├── js/
│   ├── app.js                 # 视图渲染、交互事件、导入导出、编辑器与阅读器
│   ├── store.js               # 数据模型、localStorage、分类与笔记操作
│   ├── markdown.js            # 安全 Markdown 渲染与文章大纲提取
│   ├── data.js                # 首次启动的示例分类与笔记
│   └── utils.js               # 格式化、转义、下载、统计等通用函数
├── assets/
│   └── favicon.svg            # 网站图标
├── .github/
│   └── workflows/
│       └── deploy.yml         # GitHub Pages 自动部署工作流
├── .nojekyll                  # 禁止 Jekyll 处理，原样发布静态文件
├── .gitignore                 # 忽略系统与编辑器临时文件
└── README.md                  # 使用、部署与迭代说明
```

## 本地运行

由于浏览器对 `file://` 页面加载 ES Modules 有安全限制，请不要直接双击 `index.html`，而是在项目目录启动一个静态服务器。

### 方式一：Python

```bash
python -m http.server 8000
```

### 方式二：Node.js

```bash
npx serve .
```

随后访问终端显示的本地地址，例如 `http://localhost:8000`。项目没有 npm 依赖，也不需要执行构建命令。

## GitHub Pages 部署

所有资源均使用相对路径，部署到用户站点或 `https://用户名.github.io/仓库名/` 都不需要修改基础路径。

### 方式 A：使用 GitHub Actions 自动部署（推荐）

1. 在 GitHub 新建一个空仓库，不要添加任何已有文件。
2. 在当前项目目录执行：

   ```bash
   git init
   git add .
   git commit -m "feat: complete Zhixu learning notes app"
   git branch -M main
   git remote add origin https://github.com/你的用户名/你的仓库名.git
   git push -u origin main
   ```

3. 打开 GitHub 仓库的 **Settings → Pages**。
4. 在 **Build and deployment → Source** 中选择 **GitHub Actions**，保存设置。
5. 进入 **Actions**，等待 `Deploy static site to GitHub Pages` 工作流完成。
6. 打开 Pages 页面显示的访问地址。以后每次推送到 `main` 分支都会自动重新部署。

工作流文件已包含在 `.github/workflows/deploy.yml`，无需额外安装依赖。

### 方式 B：直接从 main 分支发布

1. 按上述命令推送代码。
2. 打开 **Settings → Pages**。
3. Source 选择 **Deploy from a branch**。
4. Branch 选择 `main`，目录选择 `/(root)`，点击保存。
5. 等待片刻后访问 Pages 给出的地址。

也可以在 GitHub 仓库网页选择 **Add file → Upload files**，直接上传本项目文件。上传时需保留 `.github`、`.nojekyll` 等配置及原有目录结构。

## 数据说明与备份建议

- 数据只存储在当前浏览器的 localStorage，不会上传到 GitHub 或任何服务器。
- 更换浏览器、设备或清理网站数据前，请先使用右上角 **导出 → 完整备份**。
- **JSON 导入采用合并模式**：保留当前笔记和分类，相同 ID 的导入笔记会生成新 ID，不覆盖现有内容。
- **JSON 备份**适合完整恢复；**Markdown 合集**适合阅读、归档和迁移到其他编辑器，不建议把合集重新作为单篇笔记导入。
- 单篇 Markdown 支持带有 `title`、`category`、`tags`、`favorite` 等字段的 YAML Front Matter；普通 `.md` 文件也可直接导入。
- localStorage 容量由浏览器决定，通常约为 5–10 MB。本项目适合文字笔记，不建议存储大型图片或附件。
- 首次打开会载入示例内容，方便展示功能。示例笔记可像普通笔记一样编辑或删除。

## 快捷键

| 操作 | Windows | macOS |
| --- | --- | --- |
| 新建笔记 | Ctrl + N | Cmd + N |
| 聚焦搜索 | Ctrl + K | Cmd + K |
| 保存编辑器内容 | Ctrl + S | Cmd + S |
| 关闭弹窗或移动侧栏 | Esc | Esc |

## 代码迭代指南

- **修改主题和配色**：编辑 `css/style.css` 顶部的 `:root` 与 `[data-theme="dark"]` 变量。
- **修改首次示例内容**：编辑 `js/data.js`。已产生本地数据的浏览器需清理该站点的 localStorage 后才会重新载入示例。
- **扩展数据字段**：在 `js/store.js` 的 `normalizeNote` 中增加字段与校验，再修改编辑器和卡片模板。
- **增加 Markdown 语法**：在 `js/markdown.js` 中扩展块级或行内解析，并继续对原始 HTML 和链接做安全处理。
- **接入云端同步**：当前 `NoteStore` 已集中管理数据操作，可在 `commit()` 后增加远端同步；需另外设计账户、冲突合并与错误恢复机制。
- **增加搜索索引**：当笔记数量较大时，可在 `getVisibleNotes()` 前增加预计算索引或 Web Worker，避免每次输入都扫描全部正文。

## 浏览器支持

建议使用较新版本的 Chrome、Edge、Firefox 或 Safari。项目使用 ES Modules、原生 `<dialog>`、CSS 变量与 `color-mix()`，不提供旧版 Internet Explorer 支持。

## 课程展示建议

可按“新建笔记 → 添加分类和标签 → Markdown 分栏编辑 → 搜索筛选 → 收藏与知识目录 → JSON 导出与导入”的顺序演示，完整覆盖系统的主要使用闭环。
