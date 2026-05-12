# 在线刷题 AI 导师

一个用于在线刷题场景的前后端原型项目。前端使用 React、TailwindCSS 和 Monaco Editor 构建左右分栏刷题界面；后端使用 FastAPI 负责接收题目、代码、聊天上下文，并调用大模型生成“严厉但有耐心”的算法导师回复。

## 功能特性

- 左右两栏布局，左侧为题目与导师聊天区，右侧为代码编辑器。
- Monaco 深色主题代码编辑器。
- 支持 C++ 和 Python 两种语言模板。
- 切换语言时保留各语言各自的代码草稿。
- 聊天发送时自动携带当前题目、编辑器代码、编程语言和最近对话历史。
- 后端内置算法导师 System Prompt。
- 未配置 `OPENAI_API_KEY` 时，后端会返回本地调试回复，方便联调前端。

## 技术栈

前端：

- React
- Vite
- TailwindCSS
- Monaco Editor
- lucide-react

后端：

- Python
- FastAPI
- Uvicorn
- OpenAI Python SDK
- python-dotenv

## 项目结构

```text
.
├── backend/
│   └── main.py              # FastAPI 后端与 LLM 对话逻辑
├── src/
│   ├── App.jsx              # 主界面、编辑器、聊天逻辑
│   ├── main.jsx             # React 入口
│   └── styles.css           # Tailwind 入口样式
├── .env.example             # 环境变量示例
├── index.html
├── package.json             # 前端依赖与启动脚本
├── requirements.txt         # 后端 Python 依赖
├── tailwind.config.js
└── vite.config.js           # Vite 配置与 /api 代理
```

## 环境要求

- Node.js
- npm
- Python 3.10+

当前项目已在 Python 3.12 环境下验证。

## 安装依赖

安装前端依赖：

```powershell
npm.cmd install
```

安装后端依赖：

```powershell
python -m pip install -r requirements.txt
```

## 配置 OpenAI API Key

复制环境变量示例文件：

```powershell
Copy-Item .env.example .env
```

编辑项目根目录下的 `.env`：

```env
OPENAI_API_KEY=你的_api_key
OPENAI_MODEL=gpt-4o-mini
```

如果不配置 `OPENAI_API_KEY`，后端仍然可以运行，但会返回本地调试导师回复，不会真正请求 LLM。

## 启动项目

启动后端：

```powershell
npm.cmd run dev:backend
```

后端默认地址：

```text
http://127.0.0.1:8000
```

健康检查：

```text
http://127.0.0.1:8000/api/health
```

启动前端：

```powershell
npm.cmd run dev:frontend
```

前端默认地址：

```text
http://127.0.0.1:5174
```

Vite 已配置 `/api` 代理到 `http://127.0.0.1:8000`。

## 构建前端

```powershell
npm.cmd run build
```

构建产物会输出到 `dist/`。

## 后端接口

### `GET /api/health`

用于检查后端是否正常运行。

响应示例：

```json
{
  "status": "ok"
}
```

### `POST /api/chat`

用于向算法导师发送一轮对话。

请求体示例：

```json
{
  "message": "导师，我这个 while 循环哪里不对？",
  "code": "class Solution:\n    def twoSum(self, nums, target):\n        pass",
  "language": "Python",
  "problem": {
    "id": "two-sum",
    "title": "两数之和",
    "difficulty": "简单",
    "description": "给定数组和目标值，返回两数之和的下标。",
    "examples": [],
    "constraints": []
  },
  "history": []
}
```

响应示例：

```json
{
  "reply": "先别急着要答案。你当前思路的时间复杂度是多少？"
}
```

## 算法导师 Prompt 设计

后端在 [backend/main.py](backend/main.py) 中内置了 System Prompt，核心约束包括：

- 不直接给完整代码。
- 指出代码中的逻辑漏洞、边界条件和实现风险。
- 追问时间复杂度与空间复杂度。
- 提示是否存在降阶空间。
- 学生卡住时只给极小提示。
- 使用中文回答，语气严厉但保持耐心。

## 当前限制

- 目前题库数据仍写在前端 `src/App.jsx` 中，后续可以迁移到后端数据库或题库 JSON。
- 当前聊天接口是非流式响应，后续可以改成 SSE 或 WebSocket 流式输出。
- 目前没有登录、提交判题、历史记录持久化等功能。
- 代码编辑器只做输入与上下文传递，尚未接入真实编译运行或判题沙箱。

## 常用命令

```powershell
npm.cmd run dev:frontend
npm.cmd run dev:backend
npm.cmd run build
python -m py_compile backend\main.py
```
